#!/usr/bin/env python3
"""Mendorong satu skrip ke notebook Kaggle privat akun pemilik token, menunggu, lalu mengunduh hasilnya.

  python3 dorong.py <kernel.py> <folder-keluaran> [--nama slug] [--cpu] [--offline] [--model ref]...

Token: env KAGGLE_API_TOKEN (KGAT_…). Nama akun tidak pernah dicetak (repo publik).
Keluar 0 = notebook selesai · 2 = kuota GPU mingguan habis · 3 = token tidak bisa dipakai · 1 = gagal.
"""
import argparse, json, os, re, sys, tempfile, time
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("kode"); ap.add_argument("keluar")
ap.add_argument("--nama", default="mesin-artikel")
ap.add_argument("--cpu", action="store_true", help="tanpa GPU (tidak memakai jam GPU mingguan)")
ap.add_argument("--offline", action="store_true", help="tanpa internet (akun belum verifikasi telepon)")
ap.add_argument("--model", action="append", default=[], help="Kaggle Model yang dipasang, owner/model/framework/variasi/versi")
ap.add_argument("--tunggu-slot-menit", type=int, default=90)
ap.add_argument("--batas-menit", type=int, default=420)
ap.add_argument("--ekor", type=int, default=60, help="baris akhir log notebook yang ditampilkan")
a = ap.parse_args()
keluar = Path(a.keluar); keluar.mkdir(parents=True, exist_ok=True)

m = re.search(r"KGAT_[A-Za-z0-9_\-]+", os.environ.get("KAGGLE_API_TOKEN", ""))
for k in ("KAGGLE_USERNAME", "KAGGLE_KEY", "KAGGLE_API_TOKEN", "KAGGLE_CONFIG_DIR"):
    os.environ.pop(k, None)
if not m:
    print("kaggle: tidak ada token KGAT_ — jalur ini dilewati"); sys.exit(3)
os.environ["KAGGLE_API_TOKEN"] = m.group(0)
os.environ["KAGGLE_CONFIG_DIR"] = tempfile.mkdtemp()  # konfigurasi baru tiap jalan
try:
    from kaggle.api.kaggle_api_extended import KaggleApi
    api = KaggleApi(); api.authenticate(); api.kernels_list(mine=True, page_size=1)
    user = api.get_config_value("username") or ""
except BaseException as e:
    print(f"kaggle: token ditolak ({type(e).__name__})"); sys.exit(3)
if not user:
    print("kaggle: token diterima tapi nama akun tidak terbaca"); sys.exit(3)
print(f"::add-mask::{user}", flush=True)
bersih = lambda s: re.sub(r"KGAT_[A-Za-z0-9_\-]+", "KGAT_***", re.sub(re.escape(user), "***", str(s), flags=re.I))[:400]

slug = f"{a.nama}-{time.strftime('%m%d-%H%M', time.gmtime())}"
kerja = Path(tempfile.mkdtemp())
(kerja / "run.py").write_text(Path(a.kode).read_text(encoding="utf-8"), encoding="utf-8")
meta = {"id": f"{user}/{slug}", "title": slug, "code_file": "run.py", "language": "python", "kernel_type": "script",
        "is_private": True, "enable_gpu": not a.cpu, "enable_internet": not a.offline,
        "dataset_sources": [], "kernel_sources": [], "competition_sources": [], "model_sources": a.model}
if not a.cpu:
    meta["machine_shape"] = "NvidiaTeslaT4"
(kerja / "kernel-metadata.json").write_text(json.dumps(meta))

sampai = time.time() + a.tunggu_slot_menit * 60
while True:
    try:
        r = api.kernels_push(str(kerja)); err = getattr(r, "error", None)
    except BaseException as e:
        r, err = None, f"{type(e).__name__}: {e}"
    if not err:
        break
    if "session count" in str(err) and time.time() < sampai:
        print("kaggle: slot sesi sedang penuh, menunggu 2 menit", flush=True); time.sleep(120); continue
    if "quota" in str(err).lower():
        print("kaggle: kuota GPU mingguan akun ini habis"); (keluar / "kuota-habis").touch(); sys.exit(2)
    print("kaggle: notebook ditolak:", bersih(err)); sys.exit(1)
for f in ("invalid_model_sources", "invalid_dataset_sources"):
    if getattr(r, f, None):
        print(f"kaggle: {f}:", bersih(getattr(r, f)))
ref = f"{user}/{slug}"
print(f"kaggle: sesi {'CPU' if a.cpu else 'GPU'} dimulai ({slug})", flush=True)

t0, terakhir, status = time.time(), None, "?"
while time.time() - t0 < a.batas_menit * 60:
    time.sleep(45)
    try:
        status = str(api.kernels_status(ref).status).split(".")[-1].lower()
    except Exception:
        status = "unknown"
    if status != terakhir:
        print(f"kaggle: {status} setelah {int((time.time() - t0) / 60)} menit", flush=True); terakhir = status
    if status in ("complete", "error", "cancelacknowledged", "cancel_acknowledged"):
        break
try:
    api.kernels_output(ref, str(keluar), quiet=True)
except BaseException as e:
    print("kaggle: unduh hasil gagal:", bersih(e))
for f in keluar.glob("*.log"):
    try:
        baris = "".join(x.get("data", "") for x in json.loads(f.read_text()))
    except Exception:
        baris = f.read_text(errors="replace")
    isi = [t.rstrip().split("\r")[-1] for t in baris.split("\n")]
    isi = [t for t in isi if t.strip() and "NbConvertApp" not in t]
    for t in isi[-a.ekor:]:
        print("  |", bersih(t))
    f.unlink()  # log mentah tidak disimpan sebagai artefak
if status != "complete":
    try:
        pesan = getattr(api.kernels_status(ref), "failure_message", "") or ""
        if pesan:
            print("kaggle:", bersih(pesan))
    except Exception:
        pass
print(f"kaggle: selesai dengan status {status} setelah {int((time.time() - t0) / 60)} menit")
sys.exit(0 if status == "complete" else 1)
