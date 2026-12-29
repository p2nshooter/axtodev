#!/usr/bin/env python3
"""Pabrik berita Media Bahari: berjalan di runtime GPU Google Colab (T4), di latar belakang.

Pemilik, 28–29 Des 2026: lebih dari 100 berita panjang sehari dari seluruh dunia; berita dicetak sudah lengkap enam bahasa.
Membaca /content/tugas.json dan menulis setiap hasil begitu selesai ke /content/hasil, sehingga penerbit di GitHub Actions bisa langsung
menayangkannya tanpa menunggu yang lain:

  terjemah   [{id, dari, ke: [bahasa], t, e, tn: [topik], body}]   ->  <id>.<bahasa>.json {t, e, tn, body}

Setiap terjemahan diperiksa: aksaranya benar, panjangnya wajar, jumlah paragrafnya sama. Yang tidak lolos diulang, lalu dilewati."""
import concurrent.futures as cf, json, os, re, shutil, subprocess, sys, threading, time, urllib.request

T0 = time.time()
OUT = os.environ.get("OUT_DIR") or "/content/hasil"
TUGAS = json.load(open(os.environ.get("TUGAS") or "/content/tugas.json"))
API = os.environ.get("OLLAMA_API") or "http://127.0.0.1:11434"
BATAS = T0 + float(TUGAS.get("menit") or 100) * 60
PARALEL = int(TUGAS.get("paralel") or 10)
os.makedirs(OUT, exist_ok=True)
hitung, kunci = {"masuk": 0, "keluar": 0, "tanya": 0}, threading.Lock()


def log(*a): print(f"[{(time.time() - T0) / 60:5.1f}m]", *a, flush=True)
def sh(c, **k): return subprocess.run(c, shell=True, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **k)


def taruh(nama, isi):
    """Tulis lalu ganti nama: penerbit tidak pernah membaca berkas yang baru setengah jadi."""
    with open(f"{OUT}/.{nama}", "w") as f: json.dump(isi, f, ensure_ascii=False)
    os.replace(f"{OUT}/.{nama}", f"{OUT}/{nama}")


# ── model bahasa lewat Ollama ──
def nyalakan(paralel, konteks):
    if not shutil.which("ollama"):
        sh("command -v zstd || (apt-get update -qq && apt-get install -y -qq zstd)")
        sh("curl -fsSL https://ollama.com/install.sh | sh")
    env = {**os.environ, "OLLAMA_MODELS": "/content/ollama", "OLLAMA_KEEP_ALIVE": "60m", "OLLAMA_NUM_PARALLEL": str(paralel), "OLLAMA_CONTEXT_LENGTH": str(konteks), "OLLAMA_FLASH_ATTENTION": "1", "OLLAMA_KV_CACHE_TYPE": "q8_0", "OLLAMA_MAX_LOADED_MODELS": "1"}
    p = subprocess.Popen(["ollama", "serve"], env=env, stdout=open("/tmp/ollama.log", "a"), stderr=subprocess.STDOUT)
    for _ in range(90):
        try: urllib.request.urlopen(API + "/api/tags", timeout=5); return p
        except Exception: time.sleep(1)
    raise SystemExit("ollama tidak menyala")


def unduh(*calon):
    for m in calon:
        try: sh(f"ollama pull {m}", timeout=900); log("model siap:", m); return m
        except Exception as e: log("model tidak bisa diunduh:", m, type(e).__name__)
    raise SystemExit("tidak ada model")


def tanya(model, isi, n=1200, suhu=0.1, fmt=None, sistem=None):
    b = {"model": model, "stream": False, "think": False, "options": {"num_predict": n, "temperature": suhu, "repeat_penalty": 1.0},
         "messages": [*([{"role": "system", "content": sistem}] if sistem else []), {"role": "user", "content": isi}], **({"format": fmt} if fmt else {})}
    r = urllib.request.Request(API + "/api/chat", json.dumps(b).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(r, timeout=900) as x: j = json.load(x)
    with kunci:
        hitung["masuk"] += j.get("prompt_eval_count", 0); hitung["keluar"] += j.get("eval_count", 0); hitung["tanya"] += 1
    return re.sub(r"(?s)<think>.*?</think>", "", j["message"]["content"]).strip(), j.get("done_reason") == "stop"


# ── juru bahasa ──
BHS = {"id": ("Indonesian", "id"), "en": ("English", "en"), "zh": ("Chinese", "zh-Hans"), "es": ("Spanish", "es"), "ar": ("Arabic", "ar"), "hi": ("Hindi", "hi")}
AKSARA = {"zh": r"[\u4e00-\u9fff]", "ar": r"[\u0600-\u06ff]", "hi": r"[\u0900-\u097f]"}
# kata tugas: tanda bahwa teks beraksara Latin memang dalam bahasa tujuannya
KATA = {"es": "de la que el en los las por con para una del se su al como más fue han entre sobre", "en": "the of and to in for that with was were is by from on as at has have",
        "id": "yang dan di dari untuk dengan pada ini itu akan tidak dalam oleh juga telah"}
# panjang wajar (huruf) dibanding teks Inggris atau Indonesianya
RASIO = {"zh": (0.2, 0.75), "es": (0.75, 1.7), "ar": (0.55, 1.4), "hi": (0.65, 1.7), "en": (0.6, 1.6), "id": (0.6, 1.6)}


def wajar(asli, hasil, bs, singkat=False):
    """Kosong bila hasilnya baik, atau alasan penolakannya."""
    if not hasil: return "kosong"
    if re.search(r"(?i)\b(here is the translation|translation:|as an ai|i cannot)\b|```", hasil): return "catatan model"
    huruf = re.findall(r"[^\W\d_]", hasil)
    if bs in AKSARA:
        # singkatan dan nama merek boleh tetap Latin; satu nama yang seluruhnya singkatan juga
        n = len(re.findall(AKSARA[bs], hasil)); perlu = 0.55 if bs == "zh" else 0.7
        if huruf and n / len(huruf) < perlu and not (singkat and re.fullmatch(r"[A-Z0-9 .&/-]{2,}", asli)): return f"aksara {n}/{len(huruf)}"
    elif not singkat and len(hasil) > 160:
        w = re.findall(r"[^\W\d_]+", hasil.lower()); ada = sum(x in KATA[bs].split() for x in w) / max(1, len(w))
        lain = max(sum(x in KATA[k].split() for x in w) / max(1, len(w)) for k in KATA if k != bs)
        if ada < 0.12 or lain > ada: return f"bahasa {ada:.2f}/{lain:.2f}"
    if len(asli) > 60:
        a, b = RASIO[bs]; r = len(hasil) / len(asli)
        if not a <= r <= b: return f"panjang {r:.2f}"
    if re.search(r"(.{12,}?)\1{3,}", hasil): return "berulang"
    return ""


def terjemahkan(model, teks, dari, ke, singkat=False):
    """Satu potong teks; tiga kali coba. Hasil None bila tetap tidak baik."""
    (a, ak), (b, bk) = BHS[dari], BHS[ke]
    p = (f"You are a professional {a} ({ak}) to {b} ({bk}) translator. Your goal is to accurately convey the meaning and nuances of the original {a} text while adhering to {b} grammar, vocabulary, and cultural sensitivities.\n"
         f"Produce only the {b} translation, without any additional explanations or commentary. Please translate the following {a} text into {b}:\n\n\n{teks}")
    for i in range(3):
        try: h, tuntas = tanya(model, p, 80 if singkat else min(3000, 200 + len(teks)), (0, 0.3, 0.6)[i])
        except Exception as e: sebab = type(e).__name__; continue
        h = h.strip().strip("`").strip(); sebab = wajar(teks, h, ke, singkat) or ("" if tuntas else "terpotong")
        if not sebab and not singkat and len(re.split(r"\n\s*\n", h)) != len(re.split(r"\n\s*\n", teks)): sebab = "jumlah paragraf"
        if not sebab: return h
    with kunci: hitung[f"gagal {ke} {sebab.split()[0]}"] = hitung.get(f"gagal {ke} {sebab.split()[0]}", 0) + 1
    return None


KET = {"id": "Ilustrasi AI bergaya animasi", "en": "AI illustration, anime style", "zh": "AI 插图，动画风格", "es": "Ilustración de IA, estilo anime", "ar": "رسم توضيحي بالذكاء الاصطناعي بأسلوب الأنمي", "hi": "एआई चित्रण, एनीमे शैली"}


def potong(body, maks=1500):
    """Paragraf berurutan digabung sampai `maks` huruf; tanda subjudul, daftar, dan kutipan dilepas dulu lalu dipasang lagi. Gambar berdiri sendiri: [(None, alamat)]."""
    kel, kini, n = [], [], 0
    for x in [x.strip() for x in re.split(r"\n\s*\n", body) if x.strip()]:
        g = re.fullmatch(r"!\[[^\]]*\]\((/media/[\w.-]+)\)", x)
        if g: kel += [kini] * bool(kini) + [[(None, g[1])]]; kini, n = [], 0; continue
        m = re.match(r"(## |> |- )?(.*)", x, re.S)
        if kini and n + len(x) > maks: kel.append(kini); kini, n = [], 0
        kini.append((m[1] or "", m[2].replace("\n", " ") if m[1] == "## " else m[2])); n += len(x)
    return kel + ([kini] if kini else [])


def satu_bahasa(model, a, ke, kolam):
    """Seluruh berita ke satu bahasa. Setiap potong berjalan sejajar; hasilnya hanya disimpan bila lengkap."""
    dari = a.get("dari") or "en"; f = lambda t, s=False: kolam.submit(terjemahkan, model, t, dari, ke, s)
    jt, je, jn, kel = f(a["t"]), f(a["e"]), [kolam.submit(terjemahkan, model, x, a.get("dari_tn") or dari, ke, True) for x in a.get("tn") or []], potong(a["body"])
    jb = [None if k[0][0] is None else f("\n\n".join(x for _, x in k)) for k in kel]

    def kumpul():
        t, e, tn = jt.result(), je.result(), [x.result() for x in jn]; bagian = []
        for k, j in zip(kel, jb):
            if j is None: bagian.append(f"![{KET[ke]}]({k[0][1]})"); continue
            h = j.result(); hs = re.split(r"\n\s*\n", h) if h else [terjemahkan(model, x, dari, ke, len(x) < 60) for _, x in k]  # gagal sepotong: satu per satu
            if not all(hs): return None
            bagian += [tanda + " ".join(x.split("\n")) if tanda == "## " else tanda + x for (tanda, _), x in zip(k, hs)]
        if not (t and e): return None
        t = re.sub(r"\s+", " ", t).strip(" .。।"); hasil = {"t": t[:160], "e": re.sub(r"\s+", " ", e)[:260], "tn": [re.sub(r"\s+", " ", x or "").strip(" .。।") for x in tn], "body": "\n\n".join(bagian)}
        return hasil if len(hasil["t"]) >= 4 and all(hasil["tn"]) else {**hasil, "tn": []} if len(hasil["t"]) >= 4 else None
    return kumpul


def nama_saja(model, a, kolam):
    """Nama topik saja, untuk berita lama yang bahasa Inggrisnya sudah ada."""
    l = [kolam.submit(terjemahkan, model, x, "id", "en", True) for x in a["tn"]]; l = [re.sub(r"\s+", " ", x.result() or "").strip(" .") for x in l]
    if all(l): taruh(f"{a['id']}.nama.json", {"tn": l})


def terjemah(daftar):
    model = unduh("translategemma:4b"); tanya(model, "Translate to Spanish: hello", 20); mulai = time.time(); n = gagal = 0
    # dua kolam: potongan teks berebut `PARALEL` tempat di GPU; pengumpul hanya menunggu
    with cf.ThreadPoolExecutor(PARALEL) as kolam, cf.ThreadPoolExecutor(6) as pengumpul:
        def kerja(a, ke):
            if time.time() > BATAS or os.path.exists(f"{OUT}/{a['id']}.{ke}.json"): return None
            h = satu_bahasa(model, a, ke, kolam)()
            if h: taruh(f"{a['id']}.{ke}.json", h)
            return bool(h)
        for a in daftar:
            if a.get("nama"): pengumpul.submit(nama_saja, model, a, kolam)
        jalan = {pengumpul.submit(kerja, a, ke): (a["id"], ke) for a in daftar for ke in a["ke"]}
        for j in cf.as_completed(jalan):
            try: h = j.result()
            except Exception as e: h = False; log("galat:", type(e).__name__, str(e)[:120])
            n += h is True; gagal += h is False; d = time.time() - mulai
            if (n + gagal) % 8 == 0: log(f"terjemahan {n} jadi, {gagal} gagal · {hitung['keluar'] / d:.0f} token/detik · {d / max(1, n):.0f} detik per terjemahan")
    log("terjemahan selesai:", n, "jadi,", gagal, "gagal ·", json.dumps(hitung)); return n


if __name__ == "__main__":
    try:
        srv = nyalakan(PARALEL, 4096)
        if TUGAS.get("terjemah"): terjemah(TUGAS["terjemah"])
        srv.terminate()
    finally:
        open(f"{OUT}/SELESAI", "w").write("ya"); log("SELESAI")
