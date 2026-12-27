#!/usr/bin/env python3
"""susun.py <nama>: naskah/<nama>.json -> out/berita.json + /tmp/lukis.py + /tmp/foto.txt"""
import json, os, re, sys

nama = sys.argv[1]
if not re.fullmatch(r"[\w-]+", nama):
    sys.exit("nama naskah tidak sah")
a = json.load(open(f"naskah/{nama}.json", encoding="utf-8"))
a["foto"] = [f"{nama}-{j}.webp" for j in range(1, len(a["gambar"]) + 1)]
os.makedirs("out", exist_ok=True)
json.dump([a], open("out/berita.json", "w", encoding="utf-8"), ensure_ascii=False)
kode = open("lukis_colab.py").read().replace("__TUGAS__", json.dumps(list(zip(a["foto"], a["gambar"]))))
open("/tmp/lukis.py", "w").write(kode)
open("/tmp/foto.txt", "w").write(" ".join(a["foto"]))
print("kata ID/EN:", len(a["body"].split()), len(a["body_en"].split()))
