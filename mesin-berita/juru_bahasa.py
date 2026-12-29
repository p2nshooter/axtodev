#!/usr/bin/env python3
"""Juru bahasa: melengkapi berita yang sudah tayang sampai ada dalam enam bahasa (pemilik, 28 Des 2026: terjemahannya wajib lengkap).

  python3 juru_bahasa.py cari    -> jumlah berita yang masih kurang bahasa, ditulis ke GITHUB_OUTPUT dan tugas.json
  python3 juru_bahasa.py kerja   -> terjemahkan di GPU Colab, simpan setiap hasil ke situs begitu jadi"""
import json, os, sys

import gpu, portal

LAIN = ["zh", "es", "ar", "hi"]
if sys.argv[1] == "cari":
    l = [(n[:-5], json.loads(m)) for n, m in portal.indeks("a/")]
    l = sorted(((s, m, [b for b in LAIN if b not in (m.get("bh") or [])]) for s, m in l if m.get("s") == "published" and m.get("t_en")), key=lambda x: x[1]["d"], reverse=True)
    kurang = [x for x in l if x[2]][:int(os.environ.get("JUMLAH") or 60)]; tugas = []
    for s, m, ke in kurang:
        a = portal.baca(f"a/{s}.json")
        if a and a.get("body_en"): tugas.append({"id": s, "dari": "en", "dari_tn": "id", "ke": ke, "t": a["t_en"], "e": a["e_en"], "tn": a.get("tg") or [], "body": a["body_en"], "nama": bool(a.get("tg")) and len(a.get("tn_en") or []) != len(a["tg"])})
    json.dump(tugas, open("tugas.json", "w"), ensure_ascii=False)
    print(f"berita tayang {len(l)}, kurang bahasa {sum(bool(x[2]) for x in l)}, dikerjakan sekarang {len(tugas)}")
    with open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a") as f: f.write(f"jumlah={len(tugas)}\n")
    sys.exit()

tugas = json.load(open("tugas.json")); menit = float(os.environ.get("MENIT") or 100)
perlu, jadi, nama, tersimpan = {a["id"]: set(a["ke"]) for a in tugas}, {a["id"]: set() for a in tugas}, {}, [0]


def catat(s):
    r = portal.api("lengkapi", slug=s, bh=sorted(jadi[s]), **({"tn_en": nama[s]} if s in nama else {}))
    if not (r or {}).get("ok"): print("belum tercatat:", s[:50], (r or {}).get("error"))


def terima(p):
    s, bs, _ = os.path.basename(p).rsplit(".", 2); h = json.load(open(p))
    if bs == "nama": nama[s] = h["tn"]; return
    r = portal.api("bahasa", bs=bs, slug=s, **{**h, "tn": h["tn"] or None})
    if not (r or {}).get("ok"): print("ditolak situs:", bs, s[:50], (r or {}).get("error")); return
    jadi[s].add(bs); tersimpan[0] += 1
    if jadi[s] == perlu[s]: catat(s)


gpu.mulai({"terjemah": tugas, "menit": menit - 6, "paralel": int(os.environ.get("PARALEL") or 10)}); gpu.nyalakan()
tuntas = gpu.pantau(terima, menit)
for s in jadi:
    if jadi[s] and jadi[s] != perlu[s] or s in nama and not jadi[s]: catat(s)
print(f"terjemahan tersimpan {tersimpan[0]} dari {sum(map(len, perlu.values()))}; berita lengkap {sum(jadi[s] == perlu[s] for s in jadi)} dari {len(jadi)}; pabrik {'tuntas' if tuntas else 'berhenti sebelum tuntas'}")
sys.exit(0 if tersimpan[0] else 1)
