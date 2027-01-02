"""Naskah video dari berita yang sudah tayang di mediabahari.id: memilih berita, menulis narasi lisan, dan menyusun adegan.

Narasi ditulis model gratis lewat pintu penulis (pena.py), atau Workers AI bila pintunya tertutup, lalu diperiksa: angka dan nama harus ada di beritanya. Bila model tidak
tersedia atau hasilnya tidak lolos, narasi diambil langsung dari kalimat beritanya, jadi mesin tidak pernah berhenti."""
import datetime as dt, json, re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "mesin-berita"))
import awan, pena
from suara import LELAKI, PEREMPUAN

WIB = dt.timezone(dt.timedelta(hours=7)); HARI = "Senin Selasa Rabu Kamis Jumat Sabtu Minggu".split(); BULAN = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split()
tanggal = lambda d: f"{d.day} {BULAN[d.month - 1]} {d.year}"
SINGKAT = re.compile(r"\b(?:Rp|No|dr|Dr|Prof|Ir|St|Jl|Tn|Ny|H|Hj|M|Kab|Kec|dll|dsb|hlm)\.$")


def kalimat(s):
    """Pecah paragraf menjadi kalimat; titik di singkatan, angka, dan kutipan tidak memutus."""
    l, k = [], ""
    for p in re.split(r"(?<=[.!?])[\"”']?\s+(?=[\"“']?[A-Z0-9])", re.sub(r"\s+", " ", s).strip()):
        k = (k + " " + p).strip()
        if SINGKAT.search(k) or re.search(r"\b[A-Z]\.$", k): continue
        l.append(k); k = ""
    return l + ([k] if k else [])


def pilah(a):
    """Isi berita → (paragraf pembuka, poin penting)."""
    b = a.get("body") or ""; m = re.search(r"(?s)## Poin Penting\s*\n(.*?)(?=\n## |\Z)", b); poin = [re.sub(r"[*_]", "", x).strip() for x in re.findall(r"(?m)^\s*[-*•]\s+(.+)$", m[1])] if m else []
    par = [re.sub(r"[*_]", "", p).strip() for p in re.split(r"\n\s*\n|\n", b) if p.strip() and not p.lstrip().startswith(("#", "-", "*", "•", ">", "|"))]; return par, poin


besar = lambda s: s[:1].upper() + s[1:]
KATA = lambda s: set(re.findall(r"[a-z0-9]{4,}", s.lower()))
mirip = lambda a, b: len(KATA(a) & KATA(b)) / max(1, min(len(KATA(a)), len(KATA(b))))


def ringkas_poin(p, maks=98):
    """Butir fakta utuh; yang terlalu panjang hanya dipotong bila bagian depannya sudah berdiri sendiri."""
    p = re.sub(r"\s*\([^)]*\)", "", p).strip().rstrip(".")
    if len(p) <= maks: return p
    k = re.split(r"(?<=.{44}),|(?<=.{44}) (?:yang|sehingga|karena|setelah|sebagai) ", p)[0]
    return k if len(k) <= maks and not re.match(r"(?i)(dalam|terkait|menurut|berdasarkan|dengan|melalui|meski|untuk|selain|saat|ketika|pada|di|sejak|agar)\b", k) else None


def ambil(a, kata):
    """Narasi tanpa model: ringkasan berita lalu kalimat pembuka yang membawa hal baru, kalimat pendek didahulukan."""
    par, poin = pilah(a); l, n = [], 0
    for k in [*kalimat(a["e"]), *[x for p in par[:3] for x in kalimat(p)], *[x if x.endswith(".") else x + "." for x in poin]]:
        w = len(k.split())
        if w < 6 or w > 34 or any(mirip(k, x) > 0.55 for x in l) or re.search(r"(?i)\b(artikel|tulisan) ini\b|baca juga", k): continue
        if n + w > kata * 1.15 and n > kata * 0.5: break
        l.append(k); n += w
        if n >= kata * 0.8: break
    f = [x for x in (ringkas_poin(p) for p in poin) if x][:3]
    return {"kalimat": l, "kait": None, "fakta": f}


def tanya(s, isi):
    """Satu jawaban model gratis: pintu penulis dulu, lalu jatah Workers AI."""
    try: return pena.tanya(s, isi, 900, True, 0.4, coba=8)
    except Exception as e: print("pintu penulis:", type(e).__name__, str(e)[:60], flush=True)
    if awan.sisa() < 120: raise awan.Habis("jatah gratis hari ini habis")
    return awan.tanya([{"role": "system", "content": s}, {"role": "user", "content": isi}], 700, True, 0.4)


def tulis_ai(a, kata, catatan=""):
    par, poin = pilah(a); bahan = "\n".join([a["t"], a["e"], *par[:5], *poin])[:4200]
    s = ("Anda penulis naskah berita televisi berbahasa Indonesia. Dari berita yang diberikan, buat JSON: {\"narasi\": [kalimat, …], \"kait\": \"…\", \"fakta\": [\"…\", \"…\", \"…\"]}.\n"
         f"narasi: total {kata - 8}-{kata + 8} kata, tiap kalimat paling banyak 17 kata, enak didengar, kalimat pertama langsung inti beritanya (siapa, apa, di mana), sebut sumber keterangannya sekali bila ada di berita.\n"
         "kait: paling banyak 8 kata, inti beritanya dalam bentuk yang membuat orang ingin tahu, tanpa melebih-lebihkan dan tanpa tanda seru.\n"
         "fakta: tiga butir, masing-masing paling banyak 9 kata, bukan pengulangan kait.\n"
         "Aturan: hanya fakta yang tertulis di berita; angka persis sama dan ditulis dengan angka; tanpa pendapat, tanpa ajakan, tanpa salam, tanpa kutipan langsung.")
    j = json.loads(re.search(r"(?s)\{.*\}", tanya(s, bahan + (f"\n\nNaskah sebelumnya ditolak: {catatan}. Perbaiki." if catatan else "")))[0]); n = [str(x).strip() for x in j["narasi"] if str(x).strip()]
    n = [y for x in n for y in kalimat(x)]; semua = a["t"] + " " + a["e"] + " " + a["body"]; angka = set(re.findall(r"\d+(?:[.,]\d+)*", semua)); kecil = semua.lower()
    for k in [*n, j["kait"], *j["fakta"]]:
        if x := [x for x in re.findall(r"\d+(?:[.,]\d+)*", k) if x not in angka]: raise ValueError(f"angka {x[0]} tidak ada di berita")
        if x := [w for w in re.findall(r"(?<=[a-z,] )[A-Z][a-zA-Z]{3,}", k) if w.lower() not in kecil]: raise ValueError(f"nama {x[0]} tidak ada di berita")
    if not kata * 0.6 <= sum(len(x.split()) for x in n) <= kata * 1.45: raise ValueError("panjang narasi")
    return {"kalimat": [x if x[-1] in ".?!" else x + "." for x in n], "kait": besar(str(j["kait"]).strip().rstrip(".!")), "fakta": [x for x in (ringkas_poin(str(f)) for f in j["fakta"]) if x][:3]}


def narasi(a, kata):
    try:
        sebab = ""
        for _ in range(3):
            try: return {**tulis_ai(a, kata, sebab), "oleh": "model"}
            except (ValueError, KeyError, TypeError) as e: sebab = str(e)[:80]; print("naskah diulang:", sebab, flush=True)
    except awan.Habis: pass
    except Exception as e: print("model naskah tidak menjawab:", type(e).__name__, flush=True)
    return {**ambil(a, kata), "oleh": "kutipan berita"}


def judul_pendek(t, maks=80):
    """Judul berita yang panjang dipersingkat di batas yang wajar."""
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) <= maks: return t
    for p in (r":\s|\?\s|\s[-–—]\s", r",\s"):
        b = [x for x in re.split(p, t) if x]
        for x in (b[0], b[-1]):
            if 30 <= len(x) <= maks: return x[0].upper() + x[1:]
    k = t[:maks + 1].rsplit(" ", 1)[0]; return re.sub(r"\s(?:dan|di|ke|dari|yang|untuk|pada|dengan|serta|atau|demi|usai|saat|dalam|akan|jadi|dekat|sebagai|terhadap|oleh|bagi|agar|usai|dan \w+)$", "", k)


def sumber_singkat(a, n=3):
    l = list(dict.fromkeys(str(r.get("n") or r.get("name") or "") if isinstance(r, dict) else str(r) for r in a.get("refs") or [])); l = [x for x in l if x][:n]; return ", ".join(l) or None


def salam(jam): return "Selamat pagi" if jam < 11 else "Selamat siang" if jam < 15 else "Selamat sore" if jam < 18 else "Selamat malam"


def naskah_kabar(pilih, kini, cuaca=None, nama="Kabar Bahari"):
    """Edisi panjang: cuplikan, lambang, berita satu per satu, cuaca pelabuhan, penutup."""
    tgl = f"{HARI[kini.weekday()]}, {tanggal(kini)}"; N = [(a, narasi(a, 62)) for a in pilih]; kait = [(a, (n["kait"] if n["kait"] and len(n["kait"]) <= 64 else None) or judul_pendek(a["t"])) for a, n in N[:3]]
    adegan = [{"j": "pembuka", "awal": 0.25, "akhir": 0.35, "kait": [{"t": k, "c": a["c"], "i": a["gambar"][0]} for a, k in kait], "kalimat": [*({"t": k + ".", "v": PEREMPUAN if i % 2 == 0 else LELAKI, "jeda": 0.34} for i, (_, k) in enumerate(kait)), {"t": f"{salam(kini.hour)}. Inilah {nama}, {tgl}.", "v": PEREMPUAN}]},
              {"j": "lambang", "lama": 3.4, "edisi": f"{tgl} · {salam(kini.hour).replace('Selamat ', 'Edisi ')}"}]
    for i, (a, n) in enumerate(N): adegan.append({"j": "berita", "no": i + 1, "dari": len(N), "slug": a["slug"], "t": a["t"], "c": a["c"], "i": a["gambar"], "fakta": n["fakta"], "sumber": sumber_singkat(a), "oleh": n["oleh"], "awal": 0.6, "akhir": 0.75, "kalimat": [{"t": k, "v": PEREMPUAN if i % 2 == 0 else LELAKI} for k in n["kalimat"]]})
    if cuaca: adegan.append(cuaca)
    adegan.append({"j": "tutup", "ajak": True, "awal": 0.4, "akhir": 1.6, "kalimat": [{"t": f"Demikian {nama} hari ini. Berita lengkap dan sumbernya ada di mediabahari titik i d.", "v": PEREMPUAN}, {"t": "Jangan lupa subscribe Media Bahari, supaya tidak ketinggalan kabar berikutnya.", "v": PEREMPUAN, "ajak": True}, {"t": "Terima kasih sudah menonton, sampai jumpa.", "v": LELAKI}]})
    return {"jenis": "kabar", "adegan": adegan}


def naskah_pendek(a):
    n = narasi(a, 92); k = n["kait"] or judul_pendek(a["t"]); isi = n["kalimat"]
    if mirip(k, isi[0]) > 0.85: isi = isi if len(isi) < 4 else isi[1:]
    return {"jenis": "pendek", "adegan": [{"j": "berita", "no": 1, "dari": 1, "slug": a["slug"], "t": a["t"], "kait": k, "c": a["c"], "i": a["gambar"], "fakta": [], "sumber": sumber_singkat(a, 2), "oleh": n["oleh"], "awal": 0.15, "akhir": 0.35, "kalimat": [{"t": k + ".", "v": PEREMPUAN, "cepat": 1.08, "tanpa_teks": True, "jeda": 0.3}, *({"t": x, "v": PEREMPUAN, "cepat": 1.12, "jeda": 0.2} for x in isi)]},
                                             {"j": "tutup", "ajak": True, "awal": 0.25, "akhir": 0.9, "kalimat": [{"t": "Baca lengkapnya di mediabahari titik i d.", "v": PEREMPUAN, "cepat": 1.08}, {"t": "Jangan lupa subscribe Media Bahari, ya!", "v": PEREMPUAN, "cepat": 1.08, "ajak": True}]}]}


def naskah_ajakan():
    """Video pendek ajakan subscribe: empat kartu, tombolnya muncul di kartu terakhir."""
    def kartu(teks, isi, v=PEREMPUAN, ajak=False):
        return {"j": "tutup", "kartu": isi, "ajak": ajak, "awal": 0.2, "akhir": 1.4 if ajak else 0.25, "kalimat": [{"t": teks, "v": v, "cepat": 1.08, "ajak": ajak}]}
    return {"jenis": "pendek", "adegan": [
        kartu("Mau kabar laut, Indonesia, dan dunia setiap hari?", ["Mau kabar baru", "setiap hari?", "Laut · Indonesia · Dunia"]),
        kartu("Di Media Bahari ada video pendek, serta kabar pagi dan malam.", ["Video pendek", "kabar pagi & malam", "Ringkas dan jelas sumbernya"], LELAKI),
        kartu("Lengkap dengan cuaca pelabuhan dari BMKG.", ["Cuaca pelabuhan", "dari BMKG", "Sebelum berlayar"]),
        kartu("Yuk, subscribe Media Bahari, dan nyalakan loncengnya!", ["Yuk gabung", "Media Bahari", "Nyalakan lonceng notifikasinya"], ajak=True)]}


def adegan_cuaca(laut, kini):
    """Ramalan BMKG siang ini di enam pelabuhan yang tersebar; None bila datanya sudah lama."""
    if not laut or kini.timestamp() * 1000 - laut.get("at", 0) > 9 * 3600e3: return None
    jam = int(kini.replace(hour=13, minute=0, second=0, microsecond=0).timestamp() // 3600) + (24 if kini.hour >= 15 else 0); pel = []
    for x in laut.get("pel") or []:
        j = min(x["j"], key=lambda c: abs(c[0] - jam))
        if abs(j[0] - jam) <= 4: pel.append({"n": x["n"], "k": x["k"], "s": j[1], "w": j[3], "a": j[4]})
    urut = ["Belawan", "Batu Ampar", "Tanjung Priok", "Tanjung Perak", "Benoa", "Semayang", "Soekarno-Hatta", "Bitung", "Yos Sudarso", "Sorong"]; pel.sort(key=lambda x: urut.index(x["n"]) if x["n"] in urut else 99); pel = pel[:6]
    if len(pel) < 4: return None
    hari = "besok" if kini.hour >= 15 else "hari ini"; hujan = [x for x in pel if re.search(r"(?i)hujan|petir", x["w"])]; kencang = max(pel, key=lambda x: x["a"]); L = lambda x: f"{x['n']}, {x['k']}"
    k = [f"Sekarang cuaca pelabuhan {hari} menurut BMKG."]
    k.append(f"Hujan diperkirakan turun di {', '.join(L(x) for x in hujan[:3])}." if hujan else "Tidak ada pelabuhan utama yang diperkirakan hujan pada siang hari."); k.append(f"Angin paling kencang di {L(kencang)}, sekitar {kencang['a']} km/jam."); k.append("Untuk pelayaran, selalu periksa peringatan gelombang terbaru sebelum berangkat.")
    return {"j": "cuaca", "t": f"Cuaca pelabuhan {hari}", "edisi": tanggal(kini + dt.timedelta(days=kini.hour >= 15)), "pel": pel, "awal": 0.7, "akhir": 1.0, "kalimat": [{"t": x, "v": PEREMPUAN} for x in k]}
