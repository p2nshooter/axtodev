"""Model bahasa gratis (Gemini Flash dan Gemma 4) lewat pintu milik Media Bahari sendiri (portal-berita/src/pena.js): satu kunci milik pemilik per penyedia,
tersimpan terenkripsi di R2 Media Bahari, di dalam batas gratisnya.

Kuncinya tidak pernah sampai ke repositori ini maupun ke runner; mesin membuktikan diri dengan tanda dari kata sandi portal. Jawabannya
datang mengalir (SSE). Batas per menit ditunggu sambil memakai model lain, batas harian satu model membuat model itu berhenti sampai
besok; bila semuanya habis, `Habis` dilempar dan pekerjaan diteruskan jalur lain."""
import base64, hashlib, hmac, json, os, random, re, threading, time, urllib.error, urllib.request

URL = os.environ.get("PENA_URL") or "https://media-bahari.pages.dev/api/mesin"
# Model gratis menurut kegunaannya, yang terbaik di depan. Setiap model punya batas sendiri, jadi yang sedang penuh digantikan yang lain.
KUAT, CEPAT, RINGAN = "kuat", "cepat", "ringan"
KELAS = {
    KUAT: ("gemini-3.8-flash", "gemini-3.6-flash", "gemma-4-31b-it", "gemini-3.5-flash-lite", "gemma-4-26b-a4b-it"),
    CEPAT: ("gemini-3.5-flash-lite", "gemma-4-26b-a4b-it", "gemma-4-31b-it", "gemini-3.6-flash", "gemini-3.8-flash"),
    RINGAN: ("gemma-4-26b-a4b-it", "gemma-4-31b-it", "gemini-3.5-flash-lite"),   # perbaikan pendek: jatah Flash disimpan untuk pekerjaan panjang
}
KECIL = ("gemini-3.8-flash", "gemini-3.6-flash")   # jatahnya hanya 20 permintaan sehari
BANTU = ("qwen/qwen3.8-27b", "openai/gpt-oss-120b")   # Groq, paket gratis: 8.000 token per menit, jadi hanya untuk permintaan pendek
_g, _t = threading.Lock(), {}
BATAS = [float("inf")]   # sesudah waktu ini tidak ada permintaan baru: satu giliran tidak pernah melewati waktunya
_m = {m: {"habis": False, "jeda": 0.0, "jarak": 0.0, "n": 0, "masuk": 0, "keluar": 0, "tunda": 0, "sibuk": 0, "ber": 0} for m in (*KELAS[KUAT], *BANTU)}


class Habis(Exception): pass


def tanda(): return base64.b64encode(hmac.new((os.environ.get("PW") or "").strip().encode(), b"mesin", hashlib.sha256).digest()).decode()


def token(tujuan):
    """Token OIDC GitHub untuk satu tujuan (akun Cloudflare kedua, lukis.py); berumur beberapa menit dan diperbarui sebelum kedaluwarsa."""
    with _g:
        x = _t.get(tujuan)
        if x and time.time() < x[1]: return x[0]
        u, k = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
        if not u: return ""
        with urllib.request.urlopen(urllib.request.Request(f"{u}&audience={tujuan}", headers={"authorization": f"Bearer {k}"}), timeout=30) as r: v = json.load(r)["value"]
        print(f"::add-mask::{v}", flush=True); _t[tujuan] = (v, time.time() + 200); return v


def _dengar(r):
    """Jawaban yang mengalir -> (teks, tuntas, token masuk, token keluar)."""
    t, tuntas, masuk, keluar = [], False, 0, 0
    for b in r:
        if not b.startswith(b"data:"): continue
        b = b[5:].strip()
        if b == b"[DONE]": break
        j = json.loads(b); u = j.get("usageMetadata") or j.get("usage") or {}; masuk, keluar = u.get("promptTokenCount") or u.get("prompt_tokens") or masuk, u.get("candidatesTokenCount") or u.get("completion_tokens") or keluar
        for c in (j.get("choices") or [])[:1]:
            t.append((c.get("delta") or {}).get("content") or "")
            if c.get("finish_reason"): tuntas = c["finish_reason"] == "stop"
        for c in (j.get("candidates") or [])[:1]:
            t += [p.get("text") or "" for p in (c.get("content") or {}).get("parts") or [] if not p.get("thought")]
            if c.get("finishReason"): tuntas = c["finishReason"] == "STOP"
    return re.sub(r"(?s)<think>.*?</think>", "", "".join(t)).strip(), tuntas, masuk, keluar


def _pilih(kelas, token):
    """Model yang paling cepat bisa menjawab, dengan urutan kelasnya sebagai penentu; gilirannya langsung dipesan."""
    with _g:
        ada = [m for m in (*KELAS[kelas], *(BANTU if token < 7000 else ())) if not _m[m]["habis"]]
        if not ada: return None, 0
        kini = time.time(); m = min(ada, key=lambda x: max(0.0, _m[x]["jeda"] - kini) + ada.index(x) * 1.5); tunggu = max(0.0, _m[m]["jeda"] - kini)
        _m[m]["jeda"] = max(_m[m]["jeda"], kini) + _m[m]["jarak"]; return m, tunggu


def tanya(sistem, isi, n=1500, bentuk_json=False, suhu=0.4, model=KUAT, coba=24):
    """Jawaban sebagai teks. Tanda tangan sama dengan juru_tulis.py; `model` adalah kelasnya: KUAT untuk menulis, CEPAT untuk pekerjaan ringan."""
    sebab, kelas, separuh, putus = "", model if model in KELAS else KUAT, "", 0
    for i in range(coba):
        if time.time() > BATAS[0]: raise Habis("waktu giliran ini habis")
        m, tunggu = _pilih(kelas, (len(sistem) + len(isi)) / 2.6 + n)
        if not m: raise Habis("batas gratis hari ini habis")
        if tunggu > 0: time.sleep(min(tunggu, 90) + random.random() * 2)
        try:
            b = json.dumps({"act": "tulis", "model": m, "system": sistem, "prompt": isi, "maxTokens": min(16384, int(n)), "temperature": suhu}, ensure_ascii=False).encode()
            with urllib.request.urlopen(urllib.request.Request(URL, b, {"authorization": f"Bearer {tanda()}", "content-type": "application/json", "user-agent": "mesin-berita"}), timeout=280) as r: t, tuntas, masuk, keluar = _dengar(r)
            with _g: _m[m]["n"] += 1; _m[m]["ber"] = 0; _m[m]["masuk"] += masuk; _m[m]["keluar"] += keluar
            # naskah yang terputus di tengah diminta lagi, dua kali; terjemahan yang terputus dipakai, sisanya diminta juru bahasa (bahasa.py)
            separuh = max(separuh, t, key=len); putus += bool(t) and not tuntas
            if t and (tuntas or not bentuk_json and kelas != KUAT): return t
            if not bentuk_json and putus > 2: return separuh
            sebab = "terpotong" if t else "kosong"; n = min(16384, int(n * 1.6)); continue
        except urllib.error.HTTPError as e:
            try: j = json.loads(e.read() or b"{}")
            except ValueError: j = {}
            galat = str(j.get("error", "")); sebab = f"{m} HTTP {e.code} {galat[:90]} {str(j.get('pesan', ''))[:90]}"
            if e.code == 401: raise Habis("pintu menolak tanda mesin")
            with _g:
                x = _m[m]
                if e.code == 429:
                    x["tunda"] += 1; besar = j.get("besar") or 0
                    if j.get("harian") or besar == 0 and x["tunda"] > 25: x["habis"] = True; print(f"pena: {m} mencapai batas harian {besar or ''}", flush=True)
                    else:
                        x["jeda"] = max(x["jeda"], time.time() + float(j.get("detik") or 30))
                        if 0 < besar <= 60: x["jarak"] = 60 / besar + 0.4   # besarnya batas per menit: permintaan berikutnya diberi jarak
                    continue
                if e.code == 503 and "terpasang" in galat:
                    x["habis"] = True
                    if all(_m[y]["habis"] for y in KELAS[KUAT]): raise Habis(galat)
                    continue
                if e.code == 503:   # server model sedang ramai: pindah model dulu; jedanya memanjang selama tetap ramai. Percobaan yang ditolak pun memakan jatah harian Flash, jadi Flash ditinggal lebih lama
                    x["sibuk"] += 1; x["ber"] += 1; x["jeda"] = max(x["jeda"], time.time() + (900 if m in KECIL else min(60, 6 * x["ber"]))); continue
                x["jeda"] = time.time() + 900   # 400/422: model ini menolak bentuk permintaannya, coba model lain
        except (OSError, ValueError, KeyError) as e:
            sebab = f"{m} {type(e).__name__}"
            with _g: _m[m]["jeda"] = max(_m[m]["jeda"], time.time() + 6)
    raise RuntimeError(f"pena tidak menjawab: {sebab}")


def siap():
    """Apakah lemari kunci punya kunci yang bisa bekerja. Server model yang sedang ramai bukan alasan untuk menyerah."""
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL, b'{"act":"kunci-cek"}', {"authorization": f"Bearer {tanda()}", "content-type": "application/json", "user-agent": "mesin-berita"}), timeout=60) as r: x = (json.load(r).get("kunci") or {}).get("google") or {}
            if x.get("jumlah", 0) > x.get("ditolak", 0): return True
            print("pena: belum ada kunci yang bekerja", flush=True); return False
        except Exception as e: print("pena belum bisa dipakai:", type(e).__name__, str(e)[:90], flush=True); time.sleep(5 * (i + 1))
    return False


def catatan(): return "pena: " + ", ".join(f"{m} {x['n']}\u00d7 ({x['masuk']}+{x['keluar']} token{f", {x['tunda']} kali menunggu" if x['tunda'] else ''}{f", {x['sibuk']} kali ramai" if x['sibuk'] else ''}{', habis' if x['habis'] else ''})" for m, x in _m.items() if x["n"] or x["tunda"] or x["sibuk"])
