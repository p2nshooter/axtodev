"""Unggah ke YouTube @mediabahari (Data API v3). Kunci dibaca dari lingkungan, tidak pernah dicetak."""
import json, os, pathlib, time, urllib.error, urllib.parse, urllib.request

KANAL = "UCHjpSFYva1U4OUT3GPAmzBg"  # @mediabahari; unggahan ke kanal lain ditolak
_t = {"v": None, "exp": 0}


class Gagal(Exception): pass


def _buka(req, t=120):
    try:
        with urllib.request.urlopen(req, timeout=t) as r: return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e: return e.code, dict(e.headers), e.read()


def _alasan(b):
    try: e = json.loads(b)["error"]; return e if isinstance(e, str) else f"{(e.get('errors') or [{}])[0].get('reason', '')} {str(e.get('message', ''))[:140]}".strip()
    except Exception: return ""


def token():
    if _t["v"] and _t["exp"] > time.time() + 90: return _t["v"]
    k = {a: os.environ.get(b, "").strip() for a, b in (("client_id", "YT_ID"), ("client_secret", "YT_RAHASIA"), ("refresh_token", "YT_SEGAR"))}
    if not all(k.values()): raise Gagal("kunci YouTube Media Bahari belum lengkap di secret repo")
    s, _, b = _buka(urllib.request.Request("https://oauth2.googleapis.com/token", urllib.parse.urlencode({**k, "grant_type": "refresh_token"}).encode())); j = json.loads(b or b"{}")
    if not j.get("access_token"): raise Gagal(f"Google menolak token YouTube: {j.get('error', s)}")
    if os.environ.get("GITHUB_ACTIONS"): print(f"::add-mask::{j['access_token']}")
    _t.update(v=j["access_token"], exp=time.time() + int(j.get("expires_in", 3600))); return _t["v"]


def api(jalur):
    s, _, b = _buka(urllib.request.Request("https://www.googleapis.com/youtube/v3" + jalur, headers={"authorization": f"Bearer {token()}"}))
    if s != 200: raise Gagal(f"YouTube {jalur.split('?')[0]}: {s} {_alasan(b)}")
    return json.loads(b)


def periksa_kanal():
    i = (api("/channels?part=snippet,status,statistics&mine=true").get("items") or [{}])[0]
    if i.get("id") != KANAL: raise Gagal("token ini bukan milik kanal @mediabahari")
    s, _, b = _buka(urllib.request.Request("https://oauth2.googleapis.com/tokeninfo", urllib.parse.urlencode({"access_token": token()}).encode())); print("izin YouTube:", ", ".join(x.rsplit("/", 1)[-1] for x in str(json.loads(b or b"{}").get("scope", "?")).split()), flush=True)
    print(f"kanal: {i['snippet']['title']} · {i['statistics'].get('videoCount', '0')} video · unggahan panjang: {i['status'].get('longUploadsStatus')}", flush=True); return i


def unggah(berkas, m):
    """Unggahan bertahap 8 MB dengan pengulangan; hasilnya id video."""
    p = pathlib.Path(berkas); n = p.stat().st_size; bersih = lambda x: x.replace("<", "‹").replace(">", "›")
    isi = {"snippet": {"title": bersih(m["judul"])[:100], "description": bersih(m["uraian"]).encode()[:4900].decode("utf8", "ignore"), "tags": m["tag"], "categoryId": "25", "defaultLanguage": "id", "defaultAudioLanguage": "id"},
           "status": {"privacyStatus": m.get("privasi", "public"), "selfDeclaredMadeForKids": False, "embeddable": True, "license": "youtube", "containsSyntheticMedia": True}}
    lok = {k: {"title": bersih(v["judul"])[:100], "description": bersih(v["uraian"]).encode()[:4900].decode("utf8", "ignore")} for k, v in (m.get("bahasa") or {}).items()}
    for bagian, badan in ((("snippet,status,localizations", {**isi, "localizations": lok}),) if lok else ()) + (("snippet,status", isi),):
        s, h, b = _buka(urllib.request.Request(f"https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part={bagian}", json.dumps(badan, ensure_ascii=False).encode(), {"authorization": f"Bearer {token()}", "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": str(n)}))
        if s == 200: break
        print(f"mulai unggah ({bagian}): {s} {_alasan(b)}", flush=True)
        if s != 400: raise Gagal(f"mulai unggah: {s} {_alasan(b)}")
    else: raise Gagal("YouTube menolak keterangan video")
    url = next(v for k, v in h.items() if k.lower() == "location"); o, coba = 0, 0
    with p.open("rb") as f:
        while coba < 12:
            f.seek(o); c = f.read(8 << 20)
            try: s, h, b = _buka(urllib.request.Request(url, c, {"content-length": str(len(c)), "content-range": f"bytes {o}-{o + len(c) - 1}/{n}"}, method="PUT"), 300)
            except OSError: s, h, b = 0, {}, b""
            if s in (200, 201): return json.loads(b)["id"]
            if s not in (308, 0) and s < 500 and s != 429: raise Gagal(f"unggah: {s} {_alasan(b)}")
            if s != 308:
                coba += 1; time.sleep(min(60, 2 ** coba))
                try: s, h, b = _buka(urllib.request.Request(url, b"", {"content-range": f"bytes */{n}", "content-length": "0"}, method="PUT"))
                except OSError: continue
                if s in (200, 201): return json.loads(b)["id"]
                if s != 308: continue
            r = next((v for k, v in h.items() if k.lower() == "range"), None); o = int(r.split("-")[1]) + 1 if r else 0
    raise Gagal("unggahan tidak selesai")


def sampul(id, jpg):
    """Gambar sampul, juga untuk Shorts sesudah videonya selesai diproses. Kanal harus sudah diverifikasi lewat telepon, jadi kegagalannya tidak
    menghentikan apa pun. True terpasang, None kanal belum boleh memakai sampul sendiri, False gagal karena sebab lain."""
    s, _, b = _buka(urllib.request.Request(f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId={id}", pathlib.Path(jpg).read_bytes(), {"authorization": f"Bearer {token()}", "content-type": "image/jpeg"})); print("sampul:", "terpasang" if s == 200 else f"belum bisa ({s} {_alasan(b)})", flush=True); return True if s == 200 else None if s == 403 else False


def keadaan(id, tunggu=240):
    """Privasi dan pemrosesan dibaca kembali dari YouTube."""
    a = time.time(); x = None
    while time.time() - a < tunggu:
        i = (api(f"/videos?part=status,processingDetails,localizations&id={id}").get("items") or [None])[0]
        if i:
            x = {**i["status"], "bahasa": sorted(i.get("localizations") or {})}
            if x.get("uploadStatus") in ("processed", "failed", "rejected"): break
        time.sleep(15)
    return {"privasi": (x or {}).get("privacyStatus"), "unggahan": (x or {}).get("uploadStatus"), "bahasa": (x or {}).get("bahasa") or [], "alasan": (x or {}).get("rejectionReason") or (x or {}).get("failureReason")}
