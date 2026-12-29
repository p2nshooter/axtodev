"""Pelukis tanpa GPU: ilustrasi berita dengan jatah gratis Workers AI (FLUX.2 klein 4B), lalu prosesor runner sendiri begitu jatah itu
habis (lukis_cpu.py, tanpa batas harian), dan perapian semua gambar sebelum tayang.

  berita(h, dua)   satu atau dua adegan untuk satu naskah -> nama gambarnya; [] bila belum bisa dilukis
  rapikan(n)       dari lukisan asli out/<n>.asli.webp: ukuran untuk situs dengan tanda air mediabahari.id. Lukisan aslinya, tanpa tanda
                   air, hanya tersimpan di berkas tertutup asli/ dan nanti menjadi milik pembeli karyanya.

Dua akun Cloudflare: akun repositori ini, lalu akun v-deo.my.id lewat Worker Penulis Mitra (pemilik, 28 Des 2026: „siapa tau worker AI di
CF nya bisa ke pake“). Keduanya berhenti sebelum jatah gratisnya habis."""
import base64, io, json, os, re, subprocess, sys, tempfile, threading, time, unicodedata, urllib.error, urllib.request, uuid

from PIL import Image

import awan, pena

MODEL, L, T = "@cf/black-forest-labs/flux-2-klein-4b", 1344, 768
NEURON = 104.2 * L * T / 1e6 + 1
MITRA = os.environ.get("MITRA_URL") or "https://mitra.v-deo.my.id"
GAYA = "Anime style illustration, 2D cel shading, detailed anime background art, vibrant colors, soft cinematic light. "
TUTUP = " Wide cinematic composition. No text, no letters, no logos, no watermark, no real or famous people."
AIR = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "portal-berita", "aset", "tanda-air.png")).convert("RGBA")
_g, _m = threading.Lock(), {"mitra": None, "jadi": 0, "gagal": 0, "cpu": 0}
BATAS = [float("inf")]   # sesudah waktu ini prosesor tidak menerima lukisan baru
_c = {"p": None, "map": "", "gembok": threading.Lock()}
PUSTAKA = ["torch==2.9.1"], ["diffusers==0.36.0", "transformers==4.57.3", "accelerate==1.12.0", "sentencepiece==0.2.1", "hf_transfer==0.1.9"]


def sisa():
    """Banyaknya gambar yang masih bisa dilukis hari ini di kedua akun."""
    with _g:
        if _m["mitra"] is None: _m["mitra"] = _jatah_mitra()
        return int(max(0, awan.sisa()) // NEURON + max(0, _m["mitra"]) // NEURON)


def _jatah_mitra():
    try:
        with urllib.request.urlopen(urllib.request.Request(MITRA + "/jatah", headers={"authorization": "Bearer " + pena.token("penulis-mitra"), "user-agent": "mesin-berita-mediabahari/3"}), timeout=60) as r: j = json.load(r)
        print(f"akun kedua: {j['terpakai']} neuron sudah terpakai hari ini, batas {j['batas']}", flush=True); return j["sisa"] - 200
    except Exception as e: print("akun kedua belum bisa dipakai:", type(e).__name__, str(e)[:60], flush=True); return 0


def _bentuk(isi):
    b = uuid.uuid4().hex; return b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in isi.items()) + f"--{b}--\r\n".encode(), f"multipart/form-data; boundary={b}"


def _gambar(r):
    g = Image.open(io.BytesIO(base64.b64decode(r["result"]["image"]))); g.load(); return g.convert("RGB")


def _lukis(adegan):
    """Satu lukisan, atau None. Neuronnya dipesan dulu supaya jatah gratis tidak pernah terlewati."""
    isi = {"prompt": GAYA + adegan.strip().rstrip(".") + "." + TUTUP, "width": L, "height": T}
    for i in range(3):
        sendiri = awan.pesan(NEURON)
        if not sendiri:
            with _g:
                if (_m["mitra"] or 0) < NEURON: return None
                _m["mitra"] -= NEURON
        try:
            if sendiri: d, tipe = _bentuk(isi); q = urllib.request.Request(f"{awan.API}/accounts/{awan.AKUN}/ai/run/{MODEL}", d, {**awan._kepala(), "content-type": tipe})
            else: q = urllib.request.Request(f"{MITRA}/ai/run/{MODEL}", json.dumps(isi).encode(), {"authorization": "Bearer " + pena.token("penulis-mitra"), "content-type": "application/json", "user-agent": "mesin-berita-mediabahari/3"})
            with urllib.request.urlopen(q, timeout=180) as r: g = _gambar(json.load(r))
            gelap, terang = g.resize((64, 36)).convert("L").getextrema()
            if terang - gelap > 40: return g
            sebab = "gambar kosong"
        except urllib.error.HTTPError as e:
            s = e.read().decode("utf8", "replace")[:400]; sebab = f"HTTP {e.code}"
            if re.search(r"daily free allocation|neurons|4006", s, re.I):
                if sendiri: awan.habis()
                else: _m["mitra"] = 0
                continue
            if e.code in (400, 422): isi["prompt"] = GAYA + re.sub(r"(?i)\b(war|weapon|gun|missile|soldier|military|army|police|blood|dead|victim|child(?:ren)?)\w*\b", "", adegan) + TUTUP  # adegan ditolak penyaring: dilunakkan
        except (OSError, ValueError, KeyError) as e: sebab = type(e).__name__
        time.sleep(3 * 2 ** i)
    print("lukisan gagal:", sebab, "·", adegan[:60], flush=True); return None


def siapkan_cpu():
    """Nyalakan pelukis prosesor bila belum; False bila tidak bisa dipasang."""
    if os.environ.get("LUKIS_CPU") != "1": return False
    with _c["gembok"]:
        if _c["p"] is None:
            t = time.time(); pip = [sys.executable, "-m", "pip", "install", "-q", "--disable-pip-version-check"]
            if subprocess.run([*pip, *PUSTAKA[0], "--index-url", "https://download.pytorch.org/whl/cpu"]).returncode or subprocess.run([*pip, *PUSTAKA[1]]).returncode: _c["p"] = False; print("pelukis prosesor belum bisa dipasang", flush=True)
            else: _c["map"] = tempfile.mkdtemp(prefix="lukis-"); _c["p"] = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lukis_cpu.py"), _c["map"]]); print(f"pelukis prosesor dipasang dalam {time.time() - t:.0f} detik", flush=True)
        return cpu_hidup()


def _lukis_cpu(adegan):
    """Satu lukisan dari prosesor runner, bergiliran; None bila waktunya habis atau prosesnya berhenti."""
    if time.time() > BATAS[0] or not siapkan_cpu(): return None
    d = f"{_c['map']}/{uuid.uuid4().hex}"; open(d + ".tulis", "w", encoding="utf-8").write(adegan); os.replace(d + ".tulis", d + ".minta"); habis = max(BATAS[0], time.time()) + 420
    while time.time() < habis and _c["p"].poll() is None:
        if os.path.exists(d + ".png"): g = Image.open(d + ".png").convert("RGB"); g.load(); os.remove(d + ".png"); _m["cpu"] += 1; return tanpa_pita(g)
        if os.path.exists(d + ".gagal"): print("lukisan prosesor gagal:", open(d + ".gagal").read(), flush=True); return None
        time.sleep(0.5)
    if os.path.exists(d + ".minta"): os.remove(d + ".minta")
    return None


def cpu_hidup(): return bool(_c["p"]) and _c["p"].poll() is None


def tanpa_pita(g):
    """Pita gelap polos di tepi atas dan bawah (gaya layar lebar) dibuang, lalu ukurannya dikembalikan."""
    a = g.convert("L").resize((96, g.height), Image.BILINEAR); d = a.tobytes(); polos = lambda y: (lambda r: max(r) < 62 and max(r) - min(r) < 22)(d[y * 96 + 6:y * 96 + 90]); atas = bawah = 0
    while atas < g.height * 0.16 and polos(atas): atas += 1
    while bawah < g.height * 0.16 and polos(g.height - 1 - bawah): bawah += 1
    if atas + bawah < 6: return g
    atas, bawah = atas + (6 if atas else 0), bawah + (6 if bawah else 0); t = g.height - atas - bawah; w = min(g.width, round(t * g.width / g.height)); x = (g.width - w) // 2
    return g.crop((x, atas, x + w, atas + t)).resize((g.width, g.height), Image.LANCZOS)


def tutup():
    """Akhiri pelukis prosesor supaya memorinya bebas."""
    if cpu_hidup():
        open(f"{_c['map']}/tutup", "w").close()
        try: _c["p"].wait(20)
        except subprocess.TimeoutExpired: _c["p"].kill()


def nama_berkas(h):
    d = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", h["t"]).encode("ascii", "ignore").decode().lower()).strip("-"); return (d[:56].rsplit("-", 1)[0] if len(d) > 56 else d) + "-" + h["id"]


def tandai(g):
    """Tanda air kecil di pojok kanan bawah; terbaca, tetapi tidak mengganggu gambarnya."""
    w = round(g.width * (0.165 if g.width > 700 else 0.27)); a = AIR.resize((w, round(w * AIR.height / AIR.width)), Image.LANCZOS); a.putalpha(a.getchannel("A").point(lambda x: round(x * 0.86)))
    g = g.copy(); tepi = round(g.width * 0.012); g.paste(a, (g.width - w - tepi, g.height - a.height - tepi), a); return g


def rapikan(n, folder="out"):
    """Ukuran untuk situs, semuanya bertanda air, dari lukisan aslinya."""
    g = Image.open(f"{folder}/{n}.asli.webp").convert("RGB")
    for akhir, (w, t), jenis, mutu in ((".webp", (1200, 675), "WEBP", 82), ("-k.webp", (400, 225), "WEBP", 76), ("-og.jpg", (1200, 675), "JPEG", 85)):
        tandai(g.resize((w, t), Image.LANCZOS)).save(f"{folder}/{n}{akhir}", jenis, quality=mutu, **({"method": 6} if jenis == "WEBP" else {"optimize": True, "progressive": True}))


def berita(h, dua=True, folder="out"):
    """`dua` boleh berupa fungsi, ditanyakan sesudah gambar pertama jadi."""
    os.makedirs(folder, exist_ok=True); nama, foto = nama_berkas(h), []
    for i, adegan in enumerate((h.get("gambar") or [h["kepala"].get("en", {}).get("t") or h["t"]])[:2]):
        if i and not (dua() if callable(dua) else dua): break
        g = _lukis(adegan) or _lukis_cpu(adegan)
        if not g: break
        n = f"{nama}-{i + 1}"; t = round(g.width * 9 / 16); y = max(0, (g.height - t) // 2); g.crop((0, y, g.width, y + min(t, g.height))).save(f"{folder}/{n}.asli.webp", "WEBP", quality=93, method=6); foto.append(n)
        with _g: _m["jadi"] += 1
    return foto


def catatan(): return f"pelukis: {_m['jadi']} lukisan, {_m['cpu']} di antaranya oleh prosesor runner"
