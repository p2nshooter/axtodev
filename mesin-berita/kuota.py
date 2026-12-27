#!/usr/bin/env python3
"""Pilih token Kaggle (_1, _2, utama) yang kuota GPU-nya masih cukup. Nama akun tidak dicetak (huruf A/B/C saja)."""
import os, re, subprocess, sys, tempfile

CEK = ("from kaggle.api.kaggle_api_extended import KaggleApi\nimport hashlib\napi = KaggleApi(); api.authenticate()\n"
       "q = api.quota_view().gpu_quota\n"
       "print('OK', hashlib.sha256((api.get_config_value('username') or '').encode()).hexdigest()[:12], (q.total_time_allowed - q.time_used).total_seconds() / 3600)\n")
akun, pilih = {}, None
for i in ("1", "2", "0"):
    m = re.search(r"KGAT_[A-Za-z0-9_\-]+", os.environ.get("T" + i, ""))
    if not m: print(f"token {i}: kosong"); continue
    env = {k: v for k, v in os.environ.items() if k not in ("T0", "T1", "T2", "KAGGLE_USERNAME", "KAGGLE_KEY")}
    env.update(KAGGLE_API_TOKEN=m.group(0), KAGGLE_CONFIG_DIR=tempfile.mkdtemp())
    r = subprocess.run([sys.executable, "-c", CEK], env=env, capture_output=True, text=True, timeout=90)
    ok = re.search(r"OK (\w+) (-?[\d.]+)", r.stdout)
    if not ok: print(f"token {i}: tidak bisa dipakai"); continue
    huruf = akun.setdefault(ok[1], "ABC"[len(akun)]); sisa = float(ok[2])
    print(f"token {i}: akun {huruf}, sisa GPU {sisa:.1f} jam")
    if pilih is None and sisa >= 1: pilih = (i, min(100, int(sisa * 60) - 10))
if not pilih: sys.exit("tidak ada token dengan kuota GPU")
open(os.environ["GITHUB_OUTPUT"], "a").write(f"token={pilih[0]}\nmenit={pilih[1]}\n")
