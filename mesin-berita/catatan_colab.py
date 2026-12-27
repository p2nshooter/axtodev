#!/usr/bin/env python3
"""catatan_colab.py <folder> <berkas.ipynb>: catatan hasil satu run mesin berita sebagai notebook, untuk dibuka di Google Colab.

Isinya: ringkasan angka, setiap berita (judul, status, tautan situs, ilustrasi, sumber, isi), dan log runtime Colab yang sudah disaring."""
import datetime as dt, json, os, re, sys

d, keluar = sys.argv[1], sys.argv[2]
SITUS = os.environ.get("SITUS") or "https://media-bahari.pages.dev"
baca = lambda f, x: json.load(open(f"{d}/{f}")) if os.path.exists(f"{d}/{f}") else x
tulis, terbit = baca("berita.json", []), baca("terbit.json", [])
log = open(f"{d}/colab-log.txt", errors="replace").read() if os.path.exists(f"{d}/colab-log.txt") else "(log Colab tidak terunduh)"
model = (re.findall(r"model siap: (\S+)", log) or ["?"])[-1]
wib = dt.datetime.now(dt.timezone(dt.timedelta(hours=7))).strftime("%d-%m-%Y %H.%M WIB")
tayang = sum(a["s"] == "published" for a in terbit)

md = lambda s: {"cell_type": "markdown", "metadata": {}, "source": s}
sel = [md(f"# Media Bahari · hasil mesin berita\n\n**{wib}** · runtime Google Colab GPU T4 · model `{model}` + SDXL-Lightning\n\n"
          f"| | jumlah |\n|---|---|\n| ditulis di Colab | {len(tulis)} |\n| dikirim ke situs | {len(terbit)} |\n"
          f"| langsung tayang (≥1500 kata + ilustrasi) | {tayang} |\n| menunggu tinjauan redaksi | {len(terbit) - tayang} |\n"
          f"| ditolak karena judul/sumber sudah ada | {len(tulis) - len(terbit)} |\n\n"
          f"Situs: [{SITUS}]({SITUS}) · Semua fakta diambil dari sumber berita yang disebut di tiap artikel.")]
for a in terbit:
    url = f"{SITUS}/berita/{a['slug']}" if a.get("slug") else SITUS
    gambar = f"![ilustrasi]({SITUS}{a['i']})\n\n" if a.get("i") else ""
    sumber = ", ".join(f"[{r['n']}]({r['u']})" for r in a.get("refs", []))
    isi = re.sub(r"!\[[^\]]*\]\(/media/", f"![ilustrasi]({SITUS}/media/", a["body"])
    sel.append(md(f"---\n## {a['t']}\n\n**{'Tayang' if a['s'] == 'published' else 'Menunggu tinjauan'}** · kanal {a['c']} · "
                  f"{a['kata'][0]} kata ID / {a['kata'][1]} kata EN · [buka di situs]({url})\n\nSumber: {sumber}\n\n{gambar}> {a['e']}\n\n{isi}"))
sel.append(md("---\n## Log runtime Colab\nKeluaran proses di GPU Colab pada run ini (tautan dan token disamarkan)."))
sel.append({"cell_type": "code", "execution_count": 1, "metadata": {}, "source": "print(open('/content/hasil/log.txt').read())",
            "outputs": [{"output_type": "stream", "name": "stdout", "text": log}]})
nb = {"cells": sel, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}, "language_info": {"name": "python"},
                                 "colab": {"provenance": []}}, "nbformat": 4, "nbformat_minor": 5}
for i, c in enumerate(nb["cells"]):
    c["id"] = f"c{i}"
json.dump(nb, open(keluar, "w"), ensure_ascii=False, indent=1)
print("catatan:", keluar, "·", len(terbit), "berita")
