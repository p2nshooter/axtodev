#!/usr/bin/env python3
"""Jalan di runtime GPU Google Colab (T4), di latar belakang. Tanpa kunci di dalam berkas: token Hugging Face (bila ada) datang
dari variabel lingkungan HF_TOKEN yang dipasang lewat `colab exec --env`, hanya untuk mengunduh model lebih cepat.

1. Ollama + model terbuka memeriksa apakah tiap topik memang berita bahari, lalu menulis berita bahasa Indonesia
   (min. 1500 kata) dari SUMBER saja dan menerjemahkannya ke bahasa Inggris.
2. SDXL-Lightning melukis 2 ilustrasi gaya anime per berita.
Berita yang sudah ditulis pusat (ulyah.com, pusat/: satu CPU menulis lebih dulu) datang sebagai {"siap": …}: GPU tinggal melukis.
NASKAH_SAJA=1 = giliran menulis di CPU pusat, tanpa GPU dan tanpa gambar.
Keluaran di /content/hasil: berita.json, *.webp, log.txt, dan SELESAI bila tuntas."""
import base64, datetime as dt, json, os, re, subprocess, time, urllib.request

T0 = time.time()
OUT = os.environ.get("OUT_DIR") or "/content/hasil"
NASKAH, OTAK = os.environ.get("NASKAH_SAJA") == "1", os.environ.get("OTAK") == "1"
os.makedirs(OUT, exist_ok=True)
MENIT, N = int("__MENIT__"), int("__N__")
BRIEFS = json.loads(base64.b64decode("__BRIEFS__"))
PERLU = any(not b.get("siap") for b in BRIEFS)  # masih ada berita yang harus ditulis
MODELS = ["gemma4:12b", "gemma3:12b", "qwen2.5:14b"]  # muat penuh di T4 16 GB; yang pertama berhasil diunduh dipakai
API = "http://127.0.0.1:11434"


def log(*a):
    print(f"[{(time.time() - T0) / 60:5.1f}m]", *a, flush=True)


def sh(c):
    subprocess.run(c, shell=True, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


srv, MODEL = None, "otak" if OTAK else None  # otak = penulis pusat (pusat/otak.py) sudah menjawab di alamat yang sama
if PERLU and not OTAK:
    sh("command -v zstd || (apt-get update -qq && apt-get install -y -qq zstd)")
    sh("command -v ollama || (curl -fsSL https://ollama.com/install.sh | sh)")
    os.environ.update(OLLAMA_MODELS="/content/ollama", OLLAMA_KEEP_ALIVE="30m", OLLAMA_CONTEXT_LENGTH="12288")
    srv = subprocess.Popen(["ollama", "serve"], stdout=open("/tmp/ollama.log", "w"), stderr=subprocess.STDOUT)
    for _ in range(90):
        try:
            urllib.request.urlopen(API + "/api/tags", timeout=5)
            break
        except Exception:
            time.sleep(2)
    for m in MODELS:
        try:
            sh(f"ollama pull {m}")
            MODEL = m
            break
        except Exception:
            log("model tidak bisa diunduh:", m)
    if not MODEL:
        raise SystemExit("tidak ada model")
    log("model siap:", MODEL)


def chat(sistem, isi, n=900, fmt=None):
    body = {"model": MODEL, "stream": False, "think": False, "options": {"num_predict": n, "temperature": 0.5},
            "messages": [{"role": "system", "content": sistem}, {"role": "user", "content": isi}]}
    if fmt:
        body["format"] = fmt
    req = urllib.request.Request(API + "/api/chat", json.dumps(body).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=3600 if NASKAH else 1200) as r:
        return re.sub(r"(?s)<think>.*?</think>", "", json.load(r)["message"]["content"]).strip()


def angka(t):
    return {re.sub(r"\D", "", x) for x in re.findall(r"\d[\d.,]*\d", t)}


def norm(t):
    return " ".join(re.findall(r"\w+", t.lower()))


def saring(teks, sumber_n, boleh, gram, ingat, media_asing, judul_judul):
    """Buang kalimat yang: ber-angka atau berkutipan yang tak ada di sumber; menyalin 14 kata sumber berurutan; menyebut media yang
    bukan sumber; mengulang kalimat atau kutipan yang sudah ada di artikel (ingat: daftar kalimat yang sudah dipakai)."""
    hasil = []
    for par in re.split(r"\n\s*\n", teks):
        par = re.sub(r"[*#_`]+", "", par).strip()
        if norm(par) in judul_judul:  # subjudul atau judul yang diulang sebagai paragraf
            continue
        ok = []
        for k in re.split(r'(?<=[.!?)])\s+(?=[A-Z“"0-9(])', par):
            if not k or angka(k) - boleh or any(m.lower() in k.lower() for m in media_asing):
                continue
            kutip = [norm(q) for q in re.findall(r'[“"]([^“”"]{15,})[”"]', k)]
            if any(q not in sumber_n or q in ingat["kutip"] for q in kutip):
                continue
            w = norm(re.sub(r'[“"][^“”"]*[”"]', "", k)).split()
            if any(" ".join(w[i:i + 14]) in gram for i in range(len(w) - 13)):
                continue
            ks = set(w)
            if len(ks) >= 5 and any(len(ks & x) / len(ks | x) >= 0.55 for x in ingat["kalimat"]):
                continue
            ingat["kalimat"].append(ks)
            ingat["kutip"].update(kutip)
            ok.append(k)
        if ok:
            hasil.append(" ".join(ok))
    return "\n\n".join(hasil)


SIS = ("Anda jurnalis senior Media Bahari, portal berita kelautan dan maritim Indonesia. Tulis berita bahasa Indonesia baku, netral, "
       "dan jernih. Fakta, angka, nama, jabatan, tanggal, dan kutipan HANYA dari SUMBER; dilarang mengarang. Tulis ulang dengan kalimat "
       "sendiri, jangan menyalin. Atribusi hanya boleh menyebut media yang tertulis dalam tanda [..] di SUMBER, tidak ada media lain. "
       "Latar dan penjelasan umum tentang dunia kelautan boleh, tanpa angka baru dan tanpa menuduh siapa pun.")
MEDIA = ["Antara", "CNN", "Tempo", "BBC", "gCaptain", "Splash", "Maritime Executive", "Hellenic", "Kompas", "Detik", "Reuters",
         "IDN Times", "Bloomberg", "Associated Press", "Lloyd", "TradeWinds", "Kumparan", "Liputan6", "Republika", "Okezone", "Tribun"]
ING = ("You are a professional news translator. Translate the Indonesian into natural journalistic English. Keep every name, number "
       "and quote. Translate completely, do not summarise. Output only the translation.")
TAMBAHAN = ["Latar Belakang", "Dampak bagi Nelayan dan Warga Pesisir", "Peran Berbagai Pihak", "Yang Perlu Dicermati", "Rangkuman"]


def layak(sumber):
    j = json.loads(chat("Anda redaktur Media Bahari. Jawab hanya JSON.",
                        f"SUMBER:\n{sumber[:6000]}\n\nApakah ini berita nyata tentang kelautan, maritim, pelayaran, pelabuhan, perikanan, "
                        "pesisir, atau keselamatan di laut, dan layak diberitakan tanpa gosip, SARA, atau tuduhan kriminal terhadap orang "
                        'bernama? Jawab {"layak": true/false, "alasan": "..."}', 120, "json"))
    return bool(j.get("layak")), str(j.get("alasan", ""))[:120]


def tulis(b):
    sumber = "\n\n".join(f"[{r['n']}] {r['judul']}\n{r['teks']}" for r in b["refs"])
    ok, alasan = layak(sumber)
    if not ok:
        log("dilewati (bukan berita bahari):", b["refs"][0]["judul"][:70], "·", alasan)
        return None
    m = json.loads(chat(SIS, f"SUMBER:\n{sumber}\n\nBuat rencana artikel sebagai JSON dengan kunci: judul (maks 90 karakter), ringkasan "
                        "(maks 220 karakter), subjudul (array 8 string), gambar (array 2 string bahasa Inggris, masing-masing maks 30 kata: "
                        "adegan laut atau pesisir untuk ilustrasi, tanpa tokoh nyata, tanpa tulisan atau logo).", 800, "json"))
    s_n = norm(sumber)
    w = s_n.split()
    gram = {" ".join(w[j:j + 14]) for j in range(len(w) - 13)}
    boleh = angka(sumber) | {str(dt.date.today().year + d) for d in (-1, 0, 1)}
    media_asing = [x for x in MEDIA if not any(x.lower() in r["n"].lower() for r in b["refs"])]
    ingat = {"kalimat": [], "kutip": set()}
    subs = [str(x) for x in m["subjudul"]][:8] + TAMBAHAN
    judul_judul = {norm(x) for x in subs + [m["judul"]]}
    bagian = []
    for sub in subs:
        if sum(len(t.split()) for _, t in bagian) >= 1700:
            break
        sudah = " ".join(" ".join(t for _, t in bagian).split()[-1400:]) or "(belum ada; ini pembuka: apa, siapa, di mana, kapan, mengapa, bagaimana)"
        t = saring(chat(SIS, f"SUMBER:\n{sumber}\n\nJudul: {m['judul']}\n\nARTIKEL SEJAUH INI:\n{sudah}\n\n"
                             f"Tulis HANYA isi bagian '{sub}', 260-320 kata, paragraf biasa tanpa subjudul dan tanpa mengulang judul. "
                             "DILARANG mengulang fakta, kalimat, atau kutipan yang sudah ada di ARTIKEL SEJAUH INI. Bila fakta baru dari "
                             "SUMBER sudah habis, isi dengan penjelasan latar umum yang relevan (aturan dan praktik keselamatan pelayaran, "
                             "cara kerja lembaga terkait, peran pelabuhan, dampak bagi nelayan dan warga pesisir) tanpa angka baru.", 900),
                   s_n, boleh, gram, ingat, media_asing, judul_judul)
        if len(t.split()) > 60:
            bagian.append((sub, t))
    en = json.loads(chat(ING, "Translate the values and reply as JSON with the same keys:\n" + json.dumps(
        {"judul": m["judul"], "ringkasan": m["ringkasan"], "sub": [s for s, _ in bagian]}, ensure_ascii=False), 800, "json"))
    sub_en = en.get("sub") or []
    bagian_en = [(sub_en[j] if j < len(sub_en) else "", re.sub(r"[*#_`]+", "", chat(ING, t, 1100))) for j, (_, t) in enumerate(bagian)]
    susun = lambda bs: "\n\n".join(f"## {s}\n\n{t}" if s and j else t for j, (s, t) in enumerate(bs))
    return {"t": m["judul"], "e": m["ringkasan"], "t_en": en["judul"], "e_en": en["ringkasan"], "c": b["kategori"],
            "body": susun(bagian), "body_en": susun(bagian_en), "refs": [{"n": r["n"], "u": r["u"]} for r in b["refs"]],
            "gambar": [str(g) for g in m.get("gambar", [])][:2]}


berita, lama = [b["siap"] for b in BRIEFS if b.get("siap")], 0
BRIEFS = [b for b in BRIEFS if not b.get("siap")]
N += len(berita)
if berita:
    log("naskah siap dari pusat:", len(berita))


def simpan():
    json.dump(berita, open(f"{OUT}/berita.json", "w"), ensure_ascii=False)


simpan()
for i, b in enumerate(BRIEFS):
    if len(berita) >= N or time.time() - T0 + lama > (MENIT - 8) * 60:
        break
    mulai = time.time()
    try:
        a = tulis(b)
        if a:
            a["id"] = f"{int(T0)}-{i}"
            berita.append(a)
            simpan()
            log("selesai:", a["t"][:70], "· kata ID/EN", len(a["body"].split()), len(a["body_en"].split()))
    except Exception as e:
        log("gagal:", type(e).__name__, str(e)[:200])
    lama = time.time() - mulai
log("berita tertulis:", len(berita))
if NASKAH:
    raise SystemExit(0)

try:
    if srv:
        srv.terminate()
        srv.wait(90)
    subprocess.run("pip install -q diffusers accelerate safetensors", shell=True, check=True)
    import torch
    from diffusers import StableDiffusionXLPipeline, UNet2DConditionModel, EulerDiscreteScheduler
    from huggingface_hub import hf_hub_download
    from safetensors.torch import load_file
    base = "stabilityai/stable-diffusion-xl-base-1.0"
    unet = UNet2DConditionModel.from_config(UNet2DConditionModel.load_config(base, subfolder="unet")).to("cuda", torch.float16)
    unet.load_state_dict(load_file(hf_hub_download("ByteDance/SDXL-Lightning", "sdxl_lightning_4step_unet.safetensors"), device="cuda"))
    pipe = StableDiffusionXLPipeline.from_pretrained(base, unet=unet, torch_dtype=torch.float16, variant="fp16").to("cuda")
    pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing="trailing")
    for a in berita:
        a["foto"] = []
        for j, g in enumerate(a["gambar"]):
            img = pipe("anime style illustration, 2D cel shading, detailed anime background art, vibrant colors, soft cinematic light, " + g,
                       num_inference_steps=4, guidance_scale=0, width=1344, height=768).images[0]
            nama = f"{a['id']}-{j + 1}.webp"
            img.resize((1200, 686)).crop((0, 5, 1200, 680)).save(f"{OUT}/{nama}", "WEBP", quality=75)
            a["foto"].append(nama)
        simpan()
    log("ilustrasi selesai")
except Exception as e:
    log("ilustrasi gagal:", type(e).__name__, str(e)[:300])
open(f"{OUT}/SELESAI", "w").write(str(len(berita)))
log("SELESAI")
