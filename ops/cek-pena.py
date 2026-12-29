"""Model gratis mana yang menjawab lewat pintu pena, secepat apa, dan berapa batasnya. Tidak ada kunci di sini: hanya pertanyaan dan jawaban."""
import concurrent.futures as cf, json, os, sys, time, urllib.error, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "mesin-berita")); import pena


def pintu(b, d=200): return urllib.request.urlopen(urllib.request.Request(pena.URL, json.dumps(b).encode(), {"authorization": f"Bearer {pena.tanda()}", "content-type": "application/json", "user-agent": "mesin-berita"}), timeout=d)


def coba(m, n=60, isi="Tulis satu kalimat pendek tentang laut."):
    t = time.time()
    try: x, tuntas, a, b = pena._dengar(pintu({"act": "tulis", "model": m, "prompt": isi, "maxTokens": n})); return f"{'tuntas' if tuntas else 'terpotong'} {time.time() - t:.1f} dtk, {a}+{b} token: {x[:60]!r}"
    except urllib.error.HTTPError as e: return f"HTTP {e.code} {e.read().decode()[:260]}"
    except Exception as e: return f"{type(e).__name__} {str(e)[:80]}"


print("kunci:", json.load(pintu({"act": "kunci-cek"}))["kunci"])
for p in ("groq", "openrouter", "huggingface", "github"): print("uji", p, json.load(pintu({"act": "kunci-cek", "uji": p})).get("uji"), flush=True)
m = json.load(pintu({"act": "model"})).get("m") or []; print("model Google:", " ".join(m))
for x in dict.fromkeys((*pena.KELAS[pena.KUAT], *(y for y in m if "flash" in y and "image" not in y and "tts" not in y and "live" not in y and "preview" not in y), *pena.BANTU)): print(f"{x}: {coba(x)}", flush=True)
print("delapan permintaan bersamaan, panjang"); isi = "Tulis artikel berita panjang 700 kata dalam bahasa Indonesia tentang pelabuhan perikanan."
with cf.ThreadPoolExecutor(8) as k:
    for j, x in zip(range(8), k.map(lambda i: (pena.KELAS[pena.KUAT] * 2)[i] + ": " + coba((pena.KELAS[pena.KUAT] * 2)[i], 2500, isi), range(8))): print(" ", x, flush=True)
