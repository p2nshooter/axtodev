"""Pengendali GPU: kirim pabrik.py dan daftar tugasnya ke runtime Colab (mulai, nyalakan), pantau, dan serahkan setiap hasil begitu jadi."""
import json, os, re, subprocess, sys, tarfile, tempfile, time

SESI = os.environ.get("SESI") or "berita"


def sensor(s):  # catatan kerja repositori ini publik
    s = re.sub(r"https?://[^\s\"')]+", "<url>", s); s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "<email>", s)
    return re.sub(r"[A-Za-z0-9_.-]{60,}|hf_[A-Za-z0-9]{10,}", "<disamarkan>", s)


def colab(*a, timeout=300):
    try: r = subprocess.run(["colab", *a], capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=timeout); return r.returncode, (r.stdout or "") + (r.stderr or "")
    except subprocess.TimeoutExpired: return 1, "kelamaan"


def jalankan(kode, timeout=180):
    with tempfile.NamedTemporaryFile("w", suffix=".py") as f:  # nama unik: penulis di runner dan pemantau bisa mengirim bersamaan
        f.write(kode); f.flush(); return colab("exec", "-s", SESI, "-f", f.name, "--timeout", "150", timeout=timeout)


def unggah(lokal, jauh, coba=3):
    for i in range(coba):
        k, o = colab("upload", "-s", SESI, lokal, jauh)
        if not k: return True
        time.sleep(5 * (i + 1))
    print("unggah ke Colab gagal: " + sensor(o)[-300:], flush=True); return False


def mulai(tugas):
    sini = os.path.dirname(os.path.abspath(__file__))
    with open("/tmp/tugas.json", "w") as f: json.dump(tugas, f, ensure_ascii=False)
    for a, b in ((sini + "/pabrik.py", "/content/pabrik.py"), (sini + "/juru_tulis.py", "/content/juru_tulis.py"), ("/tmp/tugas.json", "/content/tugas.json")):
        if not unggah(a, b): sys.exit(1)


def susulan(isi):
    """Berkas tambahan untuk pabrik yang sudah berjalan; ditulis dengan nama sementara supaya tidak terbaca setengah jadi."""
    with open("/tmp/susulan.json", "w") as f: json.dump(isi, f, ensure_ascii=False)
    return unggah("/tmp/susulan.json", "/content/susulan.tmp") and "beres" in jalankan("import os\nos.replace('/content/susulan.tmp', '/content/susulan.json')\nprint('beres')\n")[1]


def nyalakan():
    hf = os.environ.get("HF_TOKEN", "").strip()
    k, o = jalankan("import os, subprocess\nos.makedirs('/content/hasil', exist_ok=True)\n" + (f"os.environ['HF_TOKEN'] = {hf!r}\n" if hf else "")
                    + "subprocess.Popen('nohup python3 /content/pabrik.py > /content/log.txt 2>&1 &', shell=True)\nprint('mulai')\n")
    if "mulai" not in o: sys.exit("gagal memulai di Colab: " + sensor(o)[-500:])


# setiap putaran: catatan baru, hasil baru dalam satu berkas tar; tanda terima putaran sebelumnya ikut dikirim supaya tidak ada yang hilang
CEK = """import json, os, tarfile
D, ACK = '/content/hasil', __ACK__
p = '/content/.sudah.json'; s = set(json.load(open(p))) if os.path.exists(p) else set()
if ACK and os.path.exists('/content/.kirim.json'): s |= set(json.load(open('/content/.kirim.json'))); json.dump(sorted(s), open(p, 'w'))
b = [f for f in sorted(os.listdir(D)) if f[0] != '.' and f.endswith(('.json', '.webp', '.jpg')) and f not in s][:400]
json.dump(b, open('/content/.kirim.json', 'w'))
if b:
    with tarfile.open('/content/kirim.tar', 'w') as t:
        for f in b: t.add(D + '/' + f, f)
L = '/content/log.txt'; q = '/content/.pos'; n = int(open(q).read()) if os.path.exists(q) else 0
t = open(L, errors='replace').read() if os.path.exists(L) else ''; print(t[n:], end=''); open(q, 'w').write(str(len(t)))
print('\\n@@', 'selesai' if os.path.exists(D + '/SELESAI') else 'jalan', len(b))
"""


def pantau(terima, menit, jeda=40, folder="out"):
    """terima(berkas) dipanggil untuk setiap hasil baru. Kembali setelah pabrik selesai atau waktunya habis."""
    os.makedirs(folder, exist_ok=True); batas, ack, gagal = time.time() + menit * 60, 0, 0
    while time.time() < batas:
        time.sleep(jeda); k, o = jalankan(CEK.replace("__ACK__", str(ack))); m = re.search(r"@@ (\w+) (\d+)", o); ack = 0
        if k or not m:
            gagal += 1; print("cek Colab gagal", gagal, sensor(o)[-200:], flush=True)
            if gagal >= 6: return False
            continue
        gagal = 0
        for b in o[:m.start()].split("\n"):
            if b.strip() and "it/s]" not in b and "%|" not in b: print("  |", sensor(b.rstrip()), flush=True)
        if int(m[2]):
            k, o = colab("download", "-s", SESI, "/content/kirim.tar", "/tmp/kirim.tar")
            if k: print("unduh gagal, diulang", flush=True); continue
            with tarfile.open("/tmp/kirim.tar") as t: nama = t.getnames(); t.extractall(folder, filter="data")
            ack = 1
            for f in nama:
                try: terima(os.path.join(folder, f))
                except Exception as e: print("hasil tidak bisa dipakai:", type(e).__name__, sensor(str(e))[:160], flush=True)
        elif m[1] == "selesai": return True
    return False
