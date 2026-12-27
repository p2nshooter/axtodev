#!/usr/bin/env python3
"""Jalan di notebook Kaggle (tanpa kunci apa pun): gemma4:26b menulis ID lalu menerjemahkan ke EN (min. 1500 kata),
lalu SDXL-Lightning melukis ilustrasi gaya anime. Keluaran /kaggle/working: berita.json + *.webp"""
import base64, datetime as dt, json, os, re, subprocess, time, urllib.request
T0 = time.time()
MENIT, N = int("__MENIT__"), int("__N__")
BRIEFS = json.loads(base64.b64decode("__BRIEFS__"))
MODEL, API, OUT = "gemma4:26b", "http://127.0.0.1:11434", "/kaggle/working"
def log(*a): print(f"[{(time.time() - T0) / 60:5.1f}m]", *a, flush=True)
def sh(c): subprocess.run(c, shell=True, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

sh("command -v zstd || (apt-get update -qq && apt-get install -y -qq zstd)")
sh("curl -fsSL https://ollama.com/install.sh | sh")
os.environ.update(OLLAMA_MODELS="/tmp/ollama", OLLAMA_SCHED_SPREAD="1", OLLAMA_KEEP_ALIVE="30m", OLLAMA_CONTEXT_LENGTH="16384")
srv = subprocess.Popen(["ollama", "serve"], stdout=open("/tmp/ollama.log", "w"), stderr=subprocess.STDOUT)
for _ in range(90):
    try: urllib.request.urlopen(API + "/api/tags", timeout=5); break
    except Exception: time.sleep(2)
sh(f"ollama pull {MODEL}")
log("model siap")

def chat(sistem, isi, n=900, fmt=None):
    body = {"model": MODEL, "stream": False, "think": False, "options": {"num_predict": n, "temperature": 0.5},
            "messages": [{"role": "system", "content": sistem}, {"role": "user", "content": isi}]}
    if fmt: body["format"] = fmt
    req = urllib.request.Request(API + "/api/chat", json.dumps(body).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=1200) as r:
        return re.sub(r"(?s)<think>.*?</think>", "", json.load(r)["message"]["content"]).strip()

def angka(t): return {re.sub(r"\D", "", x) for x in re.findall(r"\d[\d.,]*\d", t)}
def norm(t): return " ".join(re.findall(r"\w+", t.lower()))

def saring(teks, sumber_n, boleh, gram):
    """Buang kalimat ber-angka atau berkutipan yang tak ada di sumber, atau yang menyalin 14 kata sumber berurutan."""
    hasil = []
    for par in re.split(r"\n\s*\n", teks):
        par = re.sub(r"[*#_`]+", "", par).strip()
        ok = []
        for k in re.split(r'(?<=[.!?])\s+(?=[A-Z“"0-9])', par):
            if not k or angka(k) - boleh: continue
            if any(norm(q) not in sumber_n for q in re.findall(r'[“"]([^“”"]{15,})[”"]', k)): continue
            w = norm(re.sub(r'[“"][^“”"]*[”"]', "", k)).split()
            if any(" ".join(w[i:i + 14]) in gram for i in range(len(w) - 13)): continue
            ok.append(k)
        if ok: hasil.append(" ".join(ok))
    return "\n\n".join(hasil)

SIS = ("Anda jurnalis senior Media Bahari. Tulis berita bahasa Indonesia baku, netral, dan jernih. Fakta, angka, nama, jabatan, dan kutipan "
       "HANYA dari SUMBER; dilarang mengarang. Tulis ulang dengan kalimat sendiri, jangan menyalin. Sebut atribusi (menurut Antara, dikutip Tempo). "
       "Latar dan penjelasan umum boleh, tanpa angka baru dan tanpa menuduh siapa pun.")
ING = ("You are a professional news translator. Translate the Indonesian into natural journalistic English. Keep every name, number and quote. "
       "Translate completely, do not summarise. Output only the translation.")
TAMBAHAN = ["Latar Belakang", "Dampak bagi Masyarakat", "Peran Berbagai Pihak", "Yang Perlu Dicermati", "Rangkuman"]

def tulis(b):
    sumber = "\n\n".join(f"[{r['n']}] {r['judul']}\n{r['teks']}" for r in b["refs"])
    m = json.loads(chat(SIS, f"SUMBER:\n{sumber}\n\nBuat rencana artikel sebagai JSON dengan kunci: judul (maks 90 karakter), ringkasan (maks 220 karakter), "
                        "subjudul (array 8 string), gambar (array 2 string bahasa Inggris, masing-masing maks 30 kata: adegan untuk ilustrasi, "
                        "tanpa tokoh nyata, tanpa tulisan atau logo).", 800, "json"))
    s_n = norm(sumber); w = s_n.split()
    gram = {" ".join(w[j:j + 14]) for j in range(len(w) - 13)}
    boleh = angka(sumber) | {str(dt.date.today().year + d) for d in (-1, 0, 1)}
    bagian = []
    for sub in [str(x) for x in m["subjudul"]][:8] + TAMBAHAN:
        if sum(len(t.split()) for _, t in bagian) >= 1700: break
        ekor = " ".join(bagian[-1][1].split()[-80:]) if bagian else "(ini pembuka: rangkum apa, siapa, di mana, kapan, mengapa, bagaimana)"
        t = saring(chat(SIS, f"SUMBER:\n{sumber}\n\nJudul: {m['judul']}\nBagian yang sudah ada: {[s for s, _ in bagian]}\nAkhir bagian sebelumnya: {ekor}\n\n"
                             f"Tulis HANYA isi bagian '{sub}', 260-320 kata, paragraf biasa tanpa subjudul. Jangan mengulang bagian lain.", 900), s_n, boleh, gram)
        if len(t.split()) > 60: bagian.append((sub, t))
    en = json.loads(chat(ING, "Translate the values and reply as JSON with the same keys:\n" + json.dumps(
        {"judul": m["judul"], "ringkasan": m["ringkasan"], "sub": [s for s, _ in bagian]}, ensure_ascii=False), 800, "json"))
    sub_en = en.get("sub") or []
    bagian_en = [(sub_en[j] if j < len(sub_en) else "", re.sub(r"[*#_`]+", "", chat(ING, t, 1100))) for j, (_, t) in enumerate(bagian)]
    susun = lambda bs: "\n\n".join(f"## {s}\n\n{t}" if s and j else t for j, (s, t) in enumerate(bs))
    return {"t": m["judul"], "e": m["ringkasan"], "t_en": en["judul"], "e_en": en["ringkasan"], "c": b["kategori"],
            "body": susun(bagian), "body_en": susun(bagian_en), "refs": [{"n": r["n"], "u": r["u"]} for r in b["refs"]],
            "gambar": [str(g) for g in m.get("gambar", [])][:2]}

berita, lama = [], 0
def simpan(): json.dump(berita, open(f"{OUT}/berita.json", "w"), ensure_ascii=False)
for i, b in enumerate(BRIEFS):
    if len(berita) >= N or time.time() - T0 + lama > (MENIT - 8) * 60: break
    mulai = time.time()
    try:
        a = tulis(b); a["id"] = f"{int(T0)}-{i}"; berita.append(a); simpan()
        log("selesai:", a["t"][:60], "· kata ID/EN", len(a["body"].split()), len(a["body_en"].split()))
    except Exception as e:
        log("gagal:", type(e).__name__, str(e)[:200])
    lama = time.time() - mulai

try:
    srv.terminate(); srv.wait(90)
    import torch
    from diffusers import StableDiffusionXLPipeline, UNet2DConditionModel, EulerDiscreteScheduler
    from huggingface_hub import hf_hub_download
    from safetensors.torch import load_file
    base = "stabilityai/stable-diffusion-xl-base-1.0"
    unet = UNet2DConditionModel.from_config(base, subfolder="unet").to("cuda", torch.float16)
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
