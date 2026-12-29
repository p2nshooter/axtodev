"""Model bahasa Gemma 4 lewat pintu milik Media Bahari sendiri (portal-berita/src/pena.js): satu kunci milik pemilik per penyedia,
tersimpan terenkripsi di R2 Media Bahari, di dalam batas gratisnya.

Kuncinya tidak pernah sampai ke repositori ini maupun ke runner; mesin membuktikan diri dengan tanda dari kata sandi portal. Jawabannya
datang mengalir (SSE). Batas per menit ditunggu, batas harian satu model membuat model itu berhenti sampai besok; bila semuanya habis,
`Habis` dilempar dan pekerjaan diteruskan jalur lain."""
import base64, hashlib, hmac, json, os, random, re, threading, time, urllib.error, urllib.request

URL = os.environ.get("PENA_URL") or "https://media-bahari.pages.dev/api/mesin"
KUAT, CEPAT = "gemma-4-31b-it", "gemma-4-26b-a4b-it"
BANTU = ("qwen/qwen3.8-27b", "openai/gpt-oss-120b")   # Groq, paket gratis: 8.000 token per menit, jadi hanya untuk permintaan pendek saat Gemma menunggu
_g, _t = threading.Lock(), {}
_m = {m: {"habis": False, "jeda": 0.0, "n": 0, "masuk": 0, "keluar": 0, "tunda": 0} for m in (KUAT, CEPAT, *BANTU)}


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


def tanya(sistem, isi, n=1500, bentuk_json=False, suhu=0.4, model=KUAT, coba=10):
    """Jawaban sebagai teks. Tanda tangan sama dengan juru_tulis.py; `model` didahulukan, model satunya menggantikan bila habis atau sedang penuh."""
    sebab = ""
    for i in range(coba):
        with _g:
            pendek = (len(sistem) + len(isi)) / 2.6 + n < 7000
            ada = [x for x in (model, *(y for y in (KUAT, CEPAT) if y != model), *(BANTU if pendek else ())) if not _m[x]["habis"]]
            m = min(ada, key=lambda x: max(0, _m[x]["jeda"] - time.time())) if ada else None
        if not m: raise Habis("batas gratis hari ini habis")
        tunggu = _m[m]["jeda"] - time.time()
        if tunggu > 0: time.sleep(min(tunggu, 70) + random.random() * 3)
        try:
            b = json.dumps({"act": "tulis", "model": m, "system": sistem, "prompt": isi, "maxTokens": min(16384, int(n)), "temperature": suhu}, ensure_ascii=False).encode()
            with urllib.request.urlopen(urllib.request.Request(URL, b, {"authorization": f"Bearer {tanda()}", "content-type": "application/json", "user-agent": "mesin-berita"}), timeout=280) as r: t, tuntas, masuk, keluar = _dengar(r)
            with _g: _m[m]["n"] += 1; _m[m]["masuk"] += masuk; _m[m]["keluar"] += keluar
            if t and (tuntas or not bentuk_json): return t
            sebab = "terpotong" if t else "kosong"; n = min(16384, int(n * 1.6)); continue
        except urllib.error.HTTPError as e:
            try: j = json.loads(e.read() or b"{}")
            except ValueError: j = {}
            sebab = f"HTTP {e.code} {str(j.get('error', ''))[:120]}"
            if e.code == 429:
                with _g:
                    _m[m]["tunda"] += 1
                    if j.get("harian"): _m[m]["habis"] = True; print(f"pena: {m} mencapai batas harian{' ' + str(j['besar']) if j.get('besar') else ''}", flush=True)
                    else: _m[m]["jeda"] = max(_m[m]["jeda"], time.time() + float(j.get("detik") or 30))
                continue
            if e.code == 401: raise Habis("pintu menolak tanda mesin")
            if e.code == 503 and "terpasang" in str(j.get("error", "")):
                with _g: _m[m]["habis"] = True
                if all(_m[x]["habis"] for x in (KUAT, CEPAT)): raise Habis(str(j["error"]))
                continue
            if e.code in (400, 422):
                if m not in BANTU: raise RuntimeError(f"pena: {sebab}")
                with _g: _m[m]["jeda"] = time.time() + 600
                continue
        except (OSError, ValueError, KeyError) as e: sebab = type(e).__name__
        time.sleep(min(45, 3 * 2 ** i) + random.random() * 2)
    raise RuntimeError(f"pena tidak menjawab: {sebab}")


def siap():
    """Satu pertanyaan kecil: apakah pintunya terbuka dan jatahnya masih ada."""
    try: return bool(tanya("Jawab satu kata.", "Tulis kata: siap", 20, coba=3))
    except Exception as e: print("pena belum bisa dipakai:", type(e).__name__, str(e)[:90], flush=True); return False


def catatan(): return "pena: " + ", ".join(f"{m} {x['n']} permintaan, {x['masuk']} token masuk, {x['keluar']} token keluar{f", {x['tunda']} kali menunggu" if x['tunda'] else ''}{' (habis)' if x['habis'] else ''}" for m, x in _m.items() if x["n"] or m not in BANTU)
