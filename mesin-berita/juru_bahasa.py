#!/usr/bin/env python3
"""Juru bahasa: melengkapi berita yang sudah tayang sampai ada dalam enam bahasa (pemilik, 28 Des 2026: terjemahannya wajib lengkap),
dan mencocokkan setiap terjemahan dengan edisi Inggrisnya: yang ternyata milik berita lain diterjemahkan ulang.

  python3 juru_bahasa.py cari    -> berita yang masih kurang bahasa, ditulis ke tugas.json; GITHUB_OUTPUT: jumlah, gpu
  python3 juru_bahasa.py kerja   -> terjemahkan dengan model lewat pintu penulis (pena.py); bila pintunya tertutup, di GPU Colab.
                                    Setiap hasil disimpan ke situs begitu jadi."""
import concurrent.futures as cf, json, os, sys, time

import bahasa, gpu, pena, portal

LAIN = ["zh", "es", "ar", "hi"]
if sys.argv[1] == "cari":
    l = [(n[:-5], json.loads(m)) for n, m in portal.indeks("a/")]
    l = sorted(((s, m, [b for b in LAIN if b not in (m.get("bh") or [])]) for s, m in l if m.get("s") == "published"), key=lambda x: x[1]["d"], reverse=True)
    ulang = {x for x in os.environ.get("ULANG", "").split(",") if x}  # bahasa yang dikerjakan ulang untuk semua berita, misalnya sesudah modelnya diganti
    sebelum = os.environ.get("SEBELUM") or "9"   # …atau hanya untuk berita yang tayang sebelum waktu ini (ISO, UTC): terjemahan dari model lama
    catatan = portal.baca("mesin/bahasa.json") or {}; cocok, dulu, tukar = (catatan.get("a") or {}) if catatan.get("v") == 2 else {}, catatan.get("tukar") or {}, {}   # {slug: bahasa}: yang terbukti cocok, yang pernah tertukar, dan yang tertukar sekarang
    for x in os.environ.get("CATAT", "").split(): s, _, b = x.partition(":"); dulu[s] = sorted({*dulu.get(s, []), *(y for y in b.split(",") if y in LAIN)})

    nilai = []
    def cocokkan(x):
        """Terjemahan yang belum pernah dicocokkan dibandingkan dengan edisi Inggrisnya."""
        s, m, ke = x; perlu = [b for b in LAIN if b not in ke and b not in cocok.get(s, [])]
        if not perlu or not (a := portal.baca(f"a/{s}.json")) or not a.get("body_en"): return
        for b in perlu:
            h = portal.baca(f"b/{b}/{s}.json") or {}; n, j = bahasa.sepadan(a["body_en"], h.get("body") or ""), bahasa.seisi(h, b); nilai.append((round(j, 2), round(n, 2), b, s[:60]))
            if n >= 0.55 and j >= 0.3: cocok.setdefault(s, []).append(b)   # isinya milik berita ini, dan judulnya milik isinya
            else: tukar.setdefault(s, []).append(b); print(f"tidak sepadan (isi {n:.2f}, judul {j:.2f}): {b} · {s[:80]}", flush=True)
    with cf.ThreadPoolExecutor(4) as ex: list(ex.map(cocokkan, l[:int(os.environ.get("PERIKSA") or 120)]))
    ada = {s for s, _, _ in l[:400]}
    for s in list(dulu):   # yang pernah tertukar dan sekarang sudah cocok: catatan koreksinya tampil di bawah berita dan di halaman Koreksi
        if s in ada and set(dulu[s]) <= set(cocok.get(s, [])) and (portal.api("koreksi", slug=s, j="bahasa", b=dulu[s]) or {}).get("ok"): print("koreksi dicatat:", " ".join(dulu[s]), "·", s[:80], flush=True); del dulu[s]
    for s, b in tukar.items(): dulu[s] = sorted({*dulu.get(s, []), *b})
    portal.taruh("mesin/bahasa.json", {"at": int(time.time() * 1000), "a": {s: b for s, b in cocok.items() if s in ada}, "tukar": {s: b for s, b in dulu.items() if s in ada}, "v": 2})
    if nilai: print("judul paling jauh dari isinya:", *sorted(nilai)[:14], sep="\n  ")
    print(f"dicocokkan dengan edisi Inggris: {sum(map(len, cocok.values()))} terjemahan cocok, {sum(map(len, tukar.values()))} tidak")
    if os.environ.get("HANYA_PERIKSA"):   # sekalian ukuran gambar di penyimpanan, untuk menghitung kapan batas gratisnya tercapai
        for p in ("m/", "asli/"): u = [x for _, x in portal.indeks(p) if isinstance(x, int)]; print(f"{p} {len(u)} berkas terukur, {sum(u) / 1e6:.0f} MB")
        sys.exit()
    kurang = [(s, m, ke + [b for b in LAIN if b not in ke and (b in ulang and m["d"] < sebelum or b in tukar.get(s, []))]) for s, m, ke in l]; kurang = [x for x in kurang if x[2]][:int(os.environ.get("JUMLAH") or 60)]; tugas = []
    for s, m, ke in kurang:
        a = portal.baca(f"a/{s}.json")
        if a and a.get("body_en"): tugas.append({"id": s, "dari": "en", "dari_tn": "id", "ke": ke, "t": a["t_en"], "e": a["e_en"], "tn": a["tn_en"] if a.get("tn_en") and len(a["tn_en"]) == len(a.get("tg") or []) else a.get("tg") or [], "body": a["body_en"], "nama": bool(a.get("tg")) and len(a.get("tn_en") or []) != len(a["tg"])})
        elif a and a.get("body"): tugas.append({"id": s, "dari": "id", "dari_tn": "id", "ke": ke, "t": a["t"], "e": a["e"], "tn": a.get("tg") or [], "body": a["body"], "nama": False})  # tulisan redaksi: edisi Inggrisnya dibuat dulu
    json.dump(tugas, open("tugas.json", "w"), ensure_ascii=False); siap = bool(tugas) and pena.siap()
    print(f"berita tayang {len(l)}, kurang bahasa {sum(any(b not in (m.get('bh') or []) for b in LAIN) for _, m, _ in l)}, dikerjakan sekarang {len(tugas)} {'lewat pintu penulis' if siap else 'di GPU'}")
    with open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a") as f: f.write(f"jumlah={len(tugas)}\ngpu={'ya' if tugas and not siap else 'tidak'}\n")
    sys.exit()

tugas = json.load(open("tugas.json")); menit = float(os.environ.get("MENIT") or 100); T0 = time.time()
perlu, jadi, nama, tersimpan = {a["id"]: set(a["ke"]) for a in tugas}, {a["id"]: set() for a in tugas}, {}, [0]


cepat = lambda s, isi, n=1500, js=False, suhu=0.4: pena.tanya(s, isi, n, js, suhu, pena.RINGAN if os.environ.get("ULANG") else pena.CEPAT)   # pekerjaan ulang tidak memakai jatah untuk berita baru
ringan = lambda s, isi, n=1500, js=False, suhu=0.4: pena.tanya(s, isi, n, js, suhu, pena.RINGAN)

def catat(s):
    r = portal.api("lengkapi", slug=s, bh=sorted(jadi[s]), **({"tn_en": nama[s]} if s in nama else {}))
    if not (r or {}).get("ok"): print("belum tercatat:", s[:50], (r or {}).get("error"))


def simpan(s, bs, h):
    r = portal.api("bahasa", bs=bs, slug=s, **{**h, "tn": h["tn"] or None})
    if not (r or {}).get("ok"): print("ditolak situs:", bs, s[:50], (r or {}).get("error"), flush=True); return
    jadi[s].add(bs); tersimpan[0] += 1
    if jadi[s] == perlu[s]: catat(s)


def terima(p):
    s, bs, _ = os.path.basename(p).rsplit(".", 2); h = json.load(open(p))
    if bs == "nama": nama[s] = h["tn"]
    else: simpan(s, bs, h)


def inggris(a):
    """Edisi Inggris untuk tulisan redaksi; bahasa lainnya lalu diterjemahkan dari edisi ini."""
    try: h = bahasa.terjemah_berita(cepat, a, "en", ringan=ringan)
    except Exception as e: h = None; print("galat:", type(e).__name__, str(e)[:100], flush=True)
    if h and (portal.api("lengkapi", slug=a["id"], t_en=h["t"], e_en=h["e"], body_en=h["body"], **({"tn_en": h["tn"]} if len(h["tn"]) == len(a["tn"]) else {})) or {}).get("ok"): a.update(dari="en", t=h["t"], e=h["e"], body=h["body"]); print("  en ·", h["t"][:70], flush=True)


def satu(a, ke):
    if time.time() - T0 > menit * 60: return
    try: h = bahasa.terjemah_berita(cepat, a, ke, ringan=ringan)
    except pena.Habis: return
    except Exception as e: h = None; print("galat:", type(e).__name__, str(e)[:100], flush=True)
    if h: simpan(a["id"], ke, h); print(f"  {ke} · {a['t'][:70]}", flush=True)
    else: print("belum jadi:", ke, "·", a["t"][:60], flush=True)


if os.environ.get("GPU") == "ya": gpu.mulai({"terjemah": tugas, "menit": menit - 6, "paralel": int(os.environ.get("PARALEL") or 10)}); gpu.nyalakan(); gpu.pantau(terima, menit)
else:
    with cf.ThreadPoolExecutor(4) as ex: list(ex.map(inggris, [a for a in tugas if a["dari"] == "id"]))
    for a in tugas:  # nama topik dalam bahasa Inggris untuk berita lama yang belum punya
        if a["nama"]:
            try: n = [x.strip() for x in bahasa._alih(cepat, [("", x) for x in a["tn"]], "id", "en") or []]
            except Exception: n = []
            if len(n) == len(a["tn"]): nama[a["id"]] = n
    with cf.ThreadPoolExecutor(int(os.environ.get("BAHASA") or 6)) as ex: list(ex.map(lambda x: satu(*x), [(a, ke) for a in tugas for ke in a["ke"]]))
    print(pena.catatan()); print("terjemahan ditolak pemeriksa:", dict(sorted(bahasa.sebab_gagal.items(), key=lambda x: -x[1])))
for s in jadi:
    if jadi[s] and jadi[s] != perlu[s] or s in nama and not jadi[s]: catat(s)
print(f"terjemahan tersimpan {tersimpan[0]} dari {sum(map(len, perlu.values()))}; berita lengkap {sum(jadi[s] == perlu[s] for s in jadi)} dari {len(jadi)}")
sys.exit(0 if tersimpan[0] else 1)
