#!/usr/bin/env python3
"""Periksa token Hugging Face dan kunci AWS tanpa biaya: hanya panggilan baca gratis. Tidak ada nama akun atau ID yang dicetak.

- HF: whoami (token sah? boleh menulis?)
- AWS: sts get-caller-identity dan bedrock list-foundation-models (keduanya gratis). Tidak memanggil model apa pun:
  memanggil model Bedrock atau menyalakan EC2/SageMaker berbayar, jadi menunggu persetujuan pemilik."""
import json, os, subprocess, urllib.request

hf = os.environ.get("HF_TOKEN", "").strip()
if hf:
    try:
        req = urllib.request.Request("https://huggingface.co/api/whoami-v2", headers={"authorization": f"Bearer {hf}"})
        w = json.load(urllib.request.urlopen(req, timeout=30))
        akses = (w.get("auth", {}).get("accessToken", {}) or {}).get("role", "?")
        print(f"HF: token sah · peran token: {akses} · akun PRO: {bool(w.get('isPro'))}")
    except Exception as e:
        print("HF: token ditolak atau tidak terbaca:", type(e).__name__)
else:
    print("HF: HF_TOKEN kosong")


def aws(*a):
    r = subprocess.run(["aws", *a, "--output", "json"], capture_output=True, text=True, timeout=60)
    return r.returncode, r.stdout, r.stderr


if os.environ.get("AWS_ACCESS_KEY_ID"):
    k, o, e = aws("sts", "get-caller-identity")
    print("AWS: kunci sah" if k == 0 else f"AWS: kunci ditolak ({(e.strip().splitlines() or ['?'])[-1][:120]})")
    if k == 0:
        arn = json.loads(o).get("Arn", "")
        print("AWS: jenis identitas:", "root" if arn.endswith(":root") else arn.split(":")[-1].split("/")[0])
        for reg in ("us-east-1", "ap-southeast-1"):
            k, o, e = aws("bedrock", "list-foundation-models", "--region", reg)
            if k == 0:
                m = json.loads(o).get("modelSummaries", [])
                teks = [x["modelId"] for x in m if "TEXT" in x.get("outputModalities", [])]
                print(f"AWS Bedrock {reg}: bisa dibaca · {len(teks)} model teks terdaftar (contoh: {', '.join(teks[:4])})")
            else:
                print(f"AWS Bedrock {reg}: tidak bisa ({(e.strip().splitlines() or ['?'])[-1][:120]})")
else:
    print("AWS: AWS_ACCESS_KEY_ID kosong")
