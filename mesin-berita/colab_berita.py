#!/usr/bin/env python3
"""Runner GitHub Actions -> Colab: kirim tulis_colab.py ke runtime GPU, jalankan di latar belakang, pantau log tiap menit, unduh hasil.

  python3 colab_berita.py   (butuh briefs.json; env JUMLAH, MENIT, HF_TOKEN opsional)
Hasil: out/berita.json, out/*.webp, out/colab-log.txt. Log yang dicetak disaring (repo publik)."""
import base64, json, os, re, subprocess, sys, time

SESI = "berita"
N, MENIT = os.environ.get("JUMLAH") or "3", os.environ.get("MENIT") or "70"
os.makedirs("out", exist_ok=True)


def sensor(s):
    s = re.sub(r"https?://[^\s\"')]+", "<url>", s)
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "<email>", s)
    s = re.sub(r"hf_[A-Za-z0-9]{10,}", "<disamarkan>", s)
    return re.sub(r"[A-Za-z0-9_.-]{60,}", "<disamarkan>", s)


def colab(*a, timeout=300):
    r = subprocess.run(["colab", *a], capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=timeout)
    return r.returncode, (r.stdout or "") + (r.stderr or "")


def jalankan(kode, timeout=180):
    open("/tmp/sekali.py", "w").write(kode)
    try:
        return colab("exec", "-s", SESI, "-f", "/tmp/sekali.py", "--timeout", "120", timeout=timeout)
    finally:
        os.remove("/tmp/sekali.py")


s = open("tulis_colab.py").read()
for k, v in (("__MENIT__", MENIT), ("__N__", N), ("__BRIEFS__", base64.b64encode(open("briefs.json", "rb").read()).decode())):
    s = s.replace(k, v)
open("/tmp/tulis.py", "w").write(s)
kode, out = colab("upload", "-s", SESI, "/tmp/tulis.py", "/content/tulis.py")
print(sensor(out.strip()))
if kode:
    sys.exit("unggah ke Colab gagal")

hf = os.environ.get("HF_TOKEN", "").strip()
mulai = ("import os, subprocess\nos.makedirs('/content/hasil', exist_ok=True)\n"
         + (f"os.environ['HF_TOKEN'] = {hf!r}\n" if hf else "")
         + "subprocess.Popen('nohup python3 /content/tulis.py > /content/hasil/log.txt 2>&1 &', shell=True)\nprint('mulai')\n")
kode, out = jalankan(mulai)
if "mulai" not in out:
    sys.exit("gagal memulai di Colab: " + sensor(out)[-500:])
print("Colab: penulisan dimulai di latar belakang (token HF " + ("dipakai" if hf else "tidak ada") + ")", flush=True)

CEK = """import os
p = '/content/hasil/log.txt'
n = int(open('/content/.pos').read()) if os.path.exists('/content/.pos') else 0
t = open(p, errors='replace').read() if os.path.exists(p) else ''
print(t[n:], end='')
open('/content/.pos', 'w').write(str(len(t)))
print('\\n@@STATUS', 'selesai' if os.path.exists('/content/hasil/SELESAI') else 'jalan')
print('@@BERKAS', ' '.join(sorted(f for f in os.listdir('/content/hasil') if f.endswith(('.webp', '.json', '.txt')))))
"""
batas, status, berkas, gagal = time.time() + (int(MENIT) + 35) * 60, "jalan", [], 0
while time.time() < batas:
    time.sleep(60)
    try:
        kode, out = jalankan(CEK)
    except subprocess.TimeoutExpired:
        kode, out = 1, ""
    if kode or "@@STATUS" not in out:
        gagal += 1
        print("cek Colab gagal", gagal, sensor(out)[-300:], flush=True)
        if gagal >= 6:
            break
        continue
    gagal = 0
    for b in out.split("\n"):
        if b.startswith("@@STATUS"):
            status = b.split()[1]
        elif b.startswith("@@BERKAS"):
            berkas = b.split()[1:]
        elif b.strip() and "it/s]" not in b and "%|" not in b:
            print("  |", sensor(b.rstrip()), flush=True)
    if status == "selesai":
        break
print("status Colab:", status)
for f in berkas:
    tujuan = "out/colab-log.txt" if f == "log.txt" else f"out/{f}"
    kode, out = colab("download", "-s", SESI, f"/content/hasil/{f}", tujuan)
    if kode:
        print("unduh gagal:", f)
if os.path.exists("out/colab-log.txt"):
    t = open("out/colab-log.txt", errors="replace").read()
    t = "\n".join(sensor(b.split("\r")[-1]) for b in t.split("\n") if b.strip() and "it/s]" not in b and "%|" not in b)
    open("out/colab-log.txt", "w").write(t)
n = len(json.load(open("out/berita.json"))) if os.path.exists("out/berita.json") else 0
print("berita dari Colab:", n)
sys.exit(0 if n else 1)
