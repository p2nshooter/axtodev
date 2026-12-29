"""Model bahasa Gemma 4 lewat pintu penulis di Worker ulyah.com (satu kunci Google AI Studio, di dalam batas gratis satu proyek).

Penelepon dibuktikan dengan token OIDC GitHub Actions; tidak ada kunci di repositori ini maupun di runner. Batas per menit ditunggu, batas
harian satu model membuat model itu berhenti sampai besok; bila semuanya habis, `Habis` dilempar dan pekerjaan diteruskan jalur lain."""
import json, os, random, re, threading, time, urllib.error, urllib.request

URL = os.environ.get("PENA_URL") or "https://api.ulyah.com/penulis/tulis"
KUAT, CEPAT = "gemma-4-31b-it", "gemma-4-26b-a4b-it"
_g, _t = threading.Lock(), {}
_m = {m: {"habis": False, "jeda": 0.0, "n": 0, "masuk": 0, "keluar": 0} for m in (KUAT, CEPAT)}


class Habis(Exception): pass


def token(tujuan="penulis-ulyah"):
    """Token OIDC untuk satu tujuan; berumur beberapa menit dan diperbarui sebelum kedaluwarsa."""
    with _g:
        x = _t.get(tujuan)
        if x and time.time() < x[1]: return x[0]
        u, k = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
        if not u: return os.environ.get("PENA_TOKEN") or ""
        with urllib.request.urlopen(urllib.request.Request(f"{u}&audience={tujuan}", headers={"authorization": f"Bearer {k}"}), timeout=30) as r: v = json.load(r)["value"]
        print(f"::add-mask::{v}", flush=True); _t[tujuan] = (v, time.time() + 200); return v


def tanya(sistem, isi, n=1500, bentuk_json=False, suhu=0.4, model=KUAT, coba=8):
    """Jawaban sebagai teks. Tanda tangan sama dengan juru_tulis.py; `model` didahulukan, model satunya menggantikan bila habis."""
    sebab = ""
    for i in range(coba):
        m = next((x for x in (model, *(y for y in _m if y != model)) if not _m[x]["habis"]), None)
        if not m: raise Habis("batas gratis hari ini habis")
        tunggu = _m[m]["jeda"] - time.time()
        if tunggu > 0: time.sleep(min(tunggu, 70) + random.random() * 3)
        try:
            b = json.dumps({"model": m, "system": sistem, "prompt": isi, "maxTokens": min(8192, int(n)), "temperature": suhu}, ensure_ascii=False).encode()
            with urllib.request.urlopen(urllib.request.Request(URL, b, {"authorization": f"Bearer {token()}", "content-type": "application/json", "user-agent": "mesin-berita-mediabahari/3"}), timeout=280) as r: j = json.load(r)
            with _g: _m[m]["n"] += 1; _m[m]["masuk"] += j.get("masuk") or 0; _m[m]["keluar"] += j.get("keluar") or 0
            t = re.sub(r"(?s)<think>.*?</think>", "", j["text"]).strip()
            if t and (j.get("tuntas", True) or not bentuk_json): return t
            sebab = "terpotong"; n = min(8192, int(n * 1.6)); continue
        except urllib.error.HTTPError as e:
            try: j = json.loads(e.read() or b"{}")
            except ValueError: j = {}
            sebab = f"HTTP {e.code} {str(j.get('error', ''))[:60]}"
            if e.code == 429:
                with _g:
                    if j.get("harian"): _m[m]["habis"] = True; print(f"pena: {m} mencapai batas harian", flush=True)
                    else: _m[m]["jeda"] = max(_m[m]["jeda"], time.time() + float(j.get("detik") or 30))
                continue
            if e.code == 404: raise Habis("pintu penulis tidak menerima mesin ini")
            if e.code == 503 and "kunci" in str(j.get("error", "")) and "diganti" not in str(j.get("error", "")): raise Habis(str(j["error"]))
            if e.code in (400, 422): raise RuntimeError(f"pintu penulis: {sebab}")
        except (OSError, ValueError, KeyError) as e: sebab = type(e).__name__
        time.sleep(min(45, 3 * 2 ** i) + random.random() * 2)
    raise RuntimeError(f"pena tidak menjawab: {sebab}")


def siap():
    """Satu pertanyaan kecil: apakah pintunya terbuka dan jatahnya masih ada."""
    try: return bool(tanya("Jawab satu kata.", "Tulis kata: siap", 20, coba=3))
    except Exception as e: print("pena belum bisa dipakai:", type(e).__name__, str(e)[:90], flush=True); return False


def catatan(): return "pena: " + ", ".join(f"{m} {x['n']} permintaan, {x['masuk']} token masuk, {x['keluar']} token keluar{' (habis)' if x['habis'] else ''}" for m, x in _m.items())
