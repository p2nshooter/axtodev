"""Penulis bank soal yapida.sch.id memakai pintu penulis Media Bahari (pena.py).

Pemilik, 31 Des 2026: „Perintahin … AI apapun untuk membuat bank soal semua bidang, jgn sampe duplikate“ · „Cari yg bisa di mediabahari,
hubungkan lewat mediabahari“. Hanya model Gemma yang dipakai, supaya jatah harian Gemini Flash tetap untuk berita.

  python3 soal.py <kebutuhan.json> <folder bank> <menit>

Setiap soal ditulis dari bahan buku kelas yang sama, dijawab ulang tanpa melihat kuncinya, lalu kunci dan pembahasannya diperiksa sekali lagi.
Hanya yang jawabannya cocok, tidak kembar, dan memenuhi aturan paket yang disimpan. Hasilnya <folder>/<jenjang>-<kelas>-<mapel>-<semester>.json; putaran berikutnya melanjutkan.
"""
import concurrent.futures as cf, hashlib, json, os, random, re, sys, threading, time, unicodedata
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "mesin-berita"))
import pena

KEB, DIR, MENIT = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3])
SEJAJAR = int(os.environ.get("SEJAJAR") or 6)
HANYA = re.compile(os.environ.get("HANYA") or ".")
T0 = time.time(); SELESAI = T0 + MENIT * 60; pena.BATAS[0] = SELESAI - 60
GEMMA = ("gemma-4-31b-it", "gemma-4-26b-a4b-it"); pena.KELAS["soal"] = GEMMA; pena.KELAS["tinjau"] = GEMMA[::-1];   # yang meninjau sebisanya bukan model yang menulis
pena.BANTU = ()
DIR.mkdir(parents=True, exist_ok=True)
gembok, hitung = threading.Lock(), {"minta": 0, "ditulis": 0, "disimpan": 0}
tolak = {}

ARAB = re.compile(r"[\u0600-\u06FF]")
RUJUK = re.compile(r"\b(gambar|tabel|grafik|diagram|peta|bacaan|teks|paragraf|cerita|puisi)\b[^.?!]{0,40}\b(berikut|di samping|di atas|di bawah|tersebut|ini)\b|\b(bahan|materi) (di atas|tersebut)\b", re.I)
RAGU = re.compile(r"\b(ralat|mari kita|gunakan soal|jika (opsi|pilihan)|(opsi|pilihan|jawaban) ([a-d]|yang ada)|tidak ada (di|dalam) (opsi|pilihan)|bahan (di atas|tersebut|yang diberikan))\b|\b(note|catatan|koreksi)\s*:|\?", re.I)
ANGKA = re.compile(r"\d+(?:[.,]\d+)*")
JEBAK = re.compile(r"\b(semua (jawaban )?(benar|salah)|(a|b|c|d) dan (a|b|c|d)( benar)?|tidak ada (jawaban )?yang benar)\b", re.I)


def normal(s):
    s = "".join(c for c in unicodedata.normalize("NFKD", str(s).lower()) if not unicodedata.combining(c))
    return re.sub(r"[^\w]+|_", " ", s).strip()
def kata(s): return frozenset(w for w in normal(s).split() if len(w) > 2)
def mirip(a, b): return 0 if min(len(a), len(b)) < 4 else len(a & b) / len(a | b)


class Penjaga:
    """Soal kembar untuk satu mapel dan kelas, kedua semester bersama."""
    def __init__(self): self.t, self.k, self.g = set(), [], threading.Lock()
    def catat(self, t, j=""):
        with self.g: self.t.add(normal(t)); self.k.append((kata(t), normal(j)))
    def kembar(self, t, j=""):   # kalimatnya sama, hampir sama, atau separuh sama dengan jawaban yang sama
        n, k, j = normal(t), kata(t), normal(j)
        with self.g: return n in self.t or any(mirip(k, x) >= (.5 if j and j == y else .8) for x, y in self.k)


def jawabnya(x): return x["o"][x["k"]] if x["j"] == "pg" else x["k"][0] if x["j"] == "isian" else x["k"] if x["j"] == "jodoh" else ""
def angka(s): return [y.replace(".", "").replace(",", ".").rstrip("0").rstrip(".") if "," in y else y.replace(".", "") for y in ANGKA.findall(s)]


def periksa(x, bahan_arab):
    t = str(x.get("t") or "").strip(); j, k = x.get("j"), x.get("k")
    if not (2 if j == "jodoh" else 8) <= len(t) <= 420: return "panjang"
    if RAGU.search(str(x.get("b") or "")): return "pembahasan ragu"
    if RUJUK.search(t): return "rujukan"
    if re.search(r"[<>{}\\]|\*\*|\ufffd", t): return "tanda"
    semua = " ".join([t, *(x.get("o") or []), *(k if isinstance(k, list) else [k] if isinstance(k, str) else []), str(x.get("b") or "")])
    for a in re.findall(r"[\u0600-\u06FF][\u0600-\u06FF\s]*", semua):   # tulisan Arab hanya boleh yang ada di bahan, huruf dan harakatnya
        if normal(a) and re.sub(r"\s+", " ", a).strip() not in bahan_arab: return "arab"
    if j == "pg":
        o = x.get("o")
        if not isinstance(o, list) or len(o) != 4 or any(not isinstance(y, str) or not y.strip() or len(y) > 160 for y in o): return "pilihan"
        if len({normal(y) or y.strip() for y in o}) != 4: return "pilihan kembar"
        if not isinstance(k, int) or not 0 <= k <= 3: return "kunci"
        if any(JEBAK.search(y) for y in o): return "jebakan"
        if len(str(x.get("b") or "")) < 10: return "pembahasan"
        hasil = re.findall(r"=\s*(?:Rp\s*)?(-?\d+(?:[.,]\d+)*)", x["b"])   # hitungan: hasil terakhir di pembahasan harus sama dengan kuncinya
        if hasil and angka(o[k]) and angka(hasil[-1])[0] not in angka(o[k]): return "hitungan"
    elif j == "isian":
        if len(re.findall(r"\.{3,}|…", t)) != 1: return "titik"
        if not isinstance(k, list) or not k or any(not isinstance(y, str) or not y.strip() for y in k) or len(k[0].split()) > 4: return "isian"
        if any(len(normal(y)) > 2 and f" {normal(y)} " in f" {normal(t)} " for y in k): return "bocor"
    elif j == "jodoh":
        if not isinstance(k, str) or not k.strip() or len(k.split()) > 5 or len(t) > 130 or "=" in t + k: return "pasangan"
    elif j == "uraian":
        if not isinstance(k, str) or len(k) < 20: return "uraian"
    else: return "jenis"
    return None


def baris_json(s):
    out = []
    for b in re.sub(r"```\w*", "", s).splitlines():
        b = b.strip().rstrip(",")
        if b.startswith("{"):
            try: out.append(json.loads(b))
            except ValueError: pass
    if not out:
        for m in re.finditer(r"\{[^{}]*\}", s):
            try: out.append(json.loads(m.group(0)))
            except ValueError: pass
    return [x for x in out if isinstance(x, dict)]


SISTEM = """Anda guru madrasah senior yang menyusun bank soal Yayasan Al-Huda Yapida (Kurikulum Merdeka madrasah dan Kurikulum Berbasis Cinta). Bahasa Indonesia baku, santun, jelas, dan sesuai usia siswa. Anda hanya menulis soal yang jawabannya pasti benar. Keluaran hanya baris-baris JSON, satu soal satu baris, tanpa kata pengantar."""
ATURAN = """Aturan setiap soal:
- Isi soal mengikuti tema BAHAN. Boleh memakai pengetahuan dasar yang pasti dan umum diajarkan di kelas ini, asal masih satu tema.
- Berdiri sendiri: jangan menyebut "bacaan di atas", gambar, tabel, buku, atau bahan. Jangan memakai kata "kecuali".
- Jangan menulis ayat Al-Qur'an, hadis, atau doa dalam huruf Arab. Sebut nama surah dan nomor ayat hanya bila ada di BAHAN. Kata Arab hanya boleh disalin persis dari BAHAN.
- Fikih mengikuti mazhab Syafi'i yang diajarkan di madrasah. Tidak membahas perbedaan pendapat, politik praktis, atau hal yang merendahkan siapa pun.
- Setiap soal menguji hal yang berbeda. Jangan mengulang soal pada daftar SUDAH ADA dengan kata lain.
- lv: 1 mudah, 2 sedang, 3 sukar (penalaran atau penerapan). Kira-kira 3 mudah, 5 sedang, 2 sukar dari setiap 10.
Bentuk baris:
{"j":"pg","lv":2,"t":"Pokok soal ....","o":["pilihan","pilihan","pilihan","pilihan"],"k":0,"b":"Pembahasan satu kalimat."}
   k = nomor pilihan yang benar, 0 sampai 3, letaknya diacak. Keempat pilihan sejenis dan panjangnya mirip, hanya satu yang benar. Pada soal hitungan, hitung dulu hasilnya, baru tulis pilihannya.
   b = penjelasan singkat mengapa kuncinya benar, tanpa ragu, tanpa menyebut huruf pilihan, tanpa catatan untuk diri sendiri.
{"j":"isian","lv":1,"t":"Kalimat dengan satu bagian kosong ....","k":["jawaban","ejaan atau sebutan lain yang juga benar"],"b":"Pembahasan singkat."}
   Jawaban 1 sampai 3 kata, tidak muncul di kalimat soal, dan hanya ada satu kemungkinan jawaban.
{"j":"jodoh","lv":1,"t":"Pernyataan pendek","k":"pasangannya, paling banyak 4 kata"}
{"j":"uraian","lv":3,"t":"Pertanyaan uraian?","k":"Jawaban model 1 sampai 3 kalimat."}"""
UJI = """Anda pemeriksa soal madrasah yang teliti. Kerjakan setiap soal di bawah dan nilai mutunya. Kuncinya sengaja tidak diberikan.
Satu baris JSON untuk setiap nomor: {"n":1,"a":"jawaban","ok":true}
- Soal dengan pilihan: a = huruf A, B, C, atau D.
- Soal isian: a = jawaban paling tepat, 1 sampai 3 kata.
- Pasangan atau uraian yang jawabannya sudah ditulis: a = "ya" bila jawaban itu benar, "tidak" bila salah.
- ok = false bila soalnya keliru, jawabannya lebih dari satu, tidak ada jawaban yang benar, tidak jelas, atau tidak sesuai kelasnya."""


TINJAU = """Anda ketua tim penjamin mutu soal madrasah. Setiap soal di bawah sudah berisi kunci dan pembahasan. Cari yang SALAH.
Sebuah soal salah bila: kuncinya keliru, ada pilihan lain yang juga benar, pembahasannya bertentangan dengan kunci atau keliru, faktanya tidak benar, hitungannya salah, istilahnya tidak lazim, bahasanya membingungkan, tidak sesuai ajaran Islam Ahlussunnah wal Jamaah, atau tidak pantas untuk anak seusianya.
Kerjakan ulang setiap hitungan. Satu baris JSON untuk setiap nomor, tanpa kata lain: {"n":1,"benar":true}"""


def cocok(a, k):
    a = normal(a)
    return bool(a) and any(a == normal(y) or (len(normal(y)) >= 4 and (f" {normal(y)} " in f" {a} " or f" {a} " in f" {normal(y)} ")) for y in k)


def tulis(d, bagian, minta, penjaga, sudah):
    """Satu permintaan: beberapa soal dari satu potongan bahan, lalu dijawab ulang. -> butir yang lolos."""
    bh = bagian["teks"][:7000]; arab = re.sub(r"\s+", " ", " ".join(b["teks"] for b in d["bahan"]))
    contoh = random.sample(sudah, min(35, len(sudah)))
    n = sum(minta.values()); urutan = ", ".join(f"{v} {k}" for k, v in minta.items() if v)
    isi = f"""Mata pelajaran: {d['mapel']} ({d['ket']})\nKelas: {d['kelas']} {d['namaJenjang']}, semester {d['semester']}\nBab: {bagian['judul']}\n\nBAHAN:\n{bh}\n\nSUDAH ADA (jangan diulang):\n""" + "\n".join("- " + s.replace("\n", " ")[:110] for s in contoh) + f"\n\n{ATURAN}\n\nTulis {n} soal: {urutan}."
    with gembok: hitung["minta"] += 1
    baru = []
    for x in baris_json(pena.tanya(SISTEM, isi, n=n * 210 + 500, suhu=.8, model="soal")):
        with gembok: hitung["ditulis"] += 1
        if isinstance(x.get("k"), str) and x.get("j") == "isian": x["k"] = [x["k"]]
        if isinstance(x.get("k"), str) and x.get("j") == "pg" and x["k"].strip().upper()[:1] in "ABCD": x["k"] = "ABCD".index(x["k"].strip().upper()[0])
        if isinstance(x.get("k"), list): x["k"] = list({normal(y): str(y).strip() for y in reversed(x["k"])}.values())[::-1]
        s = periksa(x, arab) or ("kembar" if penjaga.kembar(x["t"], jawabnya(x)) else None)
        if s:
            with gembok: tolak[s] = tolak.get(s, 0) + 1
            continue
        baru.append(x)
    if not baru: return []
    soal = []
    for i, x in enumerate(baru, 1):
        if x["j"] == "pg":   # urutan pilihan diacak sebelum diperiksa, supaya kunci tidak menumpuk di satu huruf
            u = random.sample(range(4), 4); x["o"] = [x["o"][y].strip() for y in u]; x["k"] = u.index(x["k"])
            soal.append(f"{i}. {x['t']}\n" + "\n".join(f"{'ABCD'[y]}. {o}" for y, o in enumerate(x["o"])))
        elif x["j"] == "isian": soal.append(f"{i}. (isian) {x['t']}")
        else: soal.append(f"{i}. ({'pasangan' if x['j'] == 'jodoh' else 'uraian'}) {x['t']} → {x['k']}")
    jawab = {int(y["n"]): y for y in baris_json(pena.tanya(UJI, f"{d['mapel']} kelas {d['kelas']} {d['namaJenjang']}\n\nBAHAN pendukung:\n{bh[:3500]}\n\nSOAL:\n" + "\n\n".join(soal), n=len(baru) * 45 + 200, suhu=.1, model="soal")) if str(y.get("n", "")).isdigit()}
    lolos = []
    for i, x in enumerate(baru, 1):
        y = jawab.get(i) or {}; a = str(y.get("a") or "").strip()
        benar = y.get("ok") is True and (a.upper()[:1] == "ABCD"[x["k"]] if x["j"] == "pg" else cocok(a, x["k"]) if x["j"] == "isian" else a.lower().startswith("ya"))
        if benar: lolos.append(x)
        else:
            with gembok: tolak["jawaban ulang beda"] = tolak.get("jawaban ulang beda", 0) + 1
    if not lolos: return []
    baris = [f"{i}. {x['t']}" + ("\n" + "\n".join(f"{'ABCD'[y]}. {o}" for y, o in enumerate(x["o"])) if x["j"] == "pg" else "") + f"\nKunci: {'ABCD'[x['k']] + '. ' if x['j'] == 'pg' else ''}{jawabnya(x) or x['k']}" + (f"\nPembahasan: {x['b']}" if x.get("b") else "") for i, x in enumerate(lolos, 1)]
    mutu = {int(y["n"]): y.get("benar") is True for y in baris_json(pena.tanya(TINJAU, f"{d['mapel']} ({d['ket']}) kelas {d['kelas']} {d['namaJenjang']}\n\n" + "\n\n".join(baris), n=len(lolos) * 25 + 200, suhu=.1, model="tinjau")) if str(y.get("n", "")).isdigit()}
    simpan = []
    for i, x in enumerate(lolos, 1):
        s = "tinjauan mutu" if not mutu.get(i) else "kembar" if penjaga.kembar(x["t"], jawabnya(x)) else None
        if s:
            with gembok: tolak[s] = tolak.get(s, 0) + 1
            continue
        penjaga.catat(x["t"], jawabnya(x))
        simpan.append({"id": hashlib.sha1(normal(x["t"]).encode()).hexdigest()[:10], "j": x["j"], "lv": x["lv"] if x.get("lv") in (1, 2, 3) else 2, "bab": bagian["judul"][:80], "t": x["t"].strip(), **({"o": x["o"]} if x["j"] == "pg" else {}), "k": x["k"], **({"b": str(x["b"]).strip()[:400]} if x.get("b") else {})})
    return simpan


def kerjakan(d, penjaga):
    f = DIR / f"{d['id']}.json"
    simpan = json.loads(f.read_text()) if f.exists() else {"jenjang": d["jenjang"], "kelas": d["kelas"], "slug": d["slug"], "semester": d["semester"], "butir": []}
    butir = simpan["butir"]; sudah = d["sudah"] + [x["t"] for x in butir]
    dipakai = {normal(t) for t in d["sudah"]}   # butir yang sudah masuk paket tidak dihitung lagi sebagai persediaan
    kurang = lambda: {k: max(0, v - sum(1 for x in butir if x["j"] == k and normal(x["t"]) not in dipakai)) for k, v in d["perlu"].items()}
    bahan = d["bahan"] or [{"judul": d["mapel"], "teks": d["ket"]}]; mandek = 0; i = random.randrange(len(bahan))
    langkah = max(1, len(bahan) // 24)
    while time.time() < SELESAI - 150 and mandek < 6:
        k = kurang(); total = sum(k.values())
        if not total: break
        bagi = min(1, 14 / total); minta = {j: min(v, max(1, round(v * bagi))) if v else 0 for j, v in k.items()}
        if minta["jodoh"]: minta["jodoh"] = min(max(minta["jodoh"], 3), k["jodoh"] + 2)
        try: x = tulis(d, bahan[i % len(bahan)], minta, penjaga, sudah)
        except pena.Habis: raise
        except Exception as e: print(d["id"], type(e).__name__, str(e)[:120], flush=True); mandek += 1; i += langkah; continue
        i += langkah; mandek = 0 if len(x) > 2 else mandek + 1
        if not x: continue
        butir += x; sudah += [y["t"] for y in x]
        with gembok:
            hitung["disimpan"] += len(x)
            t = f.with_suffix(".tmp"); t.write_text(json.dumps(simpan, ensure_ascii=False, separators=(",", ":")).replace('},{"id"', '},\n{"id"')); t.replace(f)
    k = kurang(); print(f"[{(time.time() - T0) / 60:5.1f}m] {d['id']}: {len(butir)} butir" + (f", kurang {sum(k.values())}" if sum(k.values()) else ", lengkap") + f" · total baru {hitung['disimpan']}", flush=True)


def main():
    daftar = [d for d in json.load(open(KEB))["daftar"] if sum(d["perlu"].values()) and HANYA.search(d["id"])]
    penjaga = {}
    for d in daftar:
        p = penjaga.setdefault((d["jenjang"], d["kelas"], d["slug"]), Penjaga())
        for t in d["sudah"]: p.catat(t)
        f = DIR / f"{d['id']}.json"
        d["n"] = 0
        if f.exists():
            dipakai = {normal(t) for t in d["sudah"]}
            for x in json.loads(f.read_text())["butir"]: p.catat(x["t"], jawabnya(x)); d["n"] += normal(x["t"]) not in dipakai
    total = sum(sum(d["perlu"].values()) for d in daftar); ada = sum(d["n"] for d in daftar)
    kini = time.gmtime(time.time() + 30 * 86400).tm_mon < 7   # semester yang segera berjalan lebih dulu, lalu yang paling kosong
    daftar.sort(key=lambda d: (d["semester"] != ("genap" if kini else "ganjil"), d["n"], d["kelas"] * 7919 % 13))
    print(f"perlu {total} butir di {len(daftar)} mapel-semester, sudah ada {ada}", flush=True)
    if not pena.siap(): return
    try:
        with cf.ThreadPoolExecutor(SEJAJAR) as ex:
            for r in cf.as_completed([ex.submit(kerjakan, d, penjaga[(d["jenjang"], d["kelas"], d["slug"])]) for d in daftar]):
                try: r.result()
                except pena.Habis as e: print("berhenti:", e, flush=True)
    finally:
        m = (time.time() - T0) / 60; print(pena.catatan(), flush=True); print("ditolak:", json.dumps(tolak, ensure_ascii=False), flush=True)
        r = f"Bank soal: {hitung['disimpan']} soal lolos dari {hitung['ditulis']} yang ditulis, {m:.0f} menit ({hitung['disimpan'] / max(m, .1) * 60:.0f} per jam). Terkumpul {ada + hitung['disimpan']} dari {total}."
        print(r, flush=True); (DIR / ".ringkas").write_text(json.dumps({"baru": hitung["disimpan"], "ditulis": hitung["ditulis"], "menit": round(m, 1), "ada": ada + hitung["disimpan"], "perlu": total}))
        if os.environ.get("GITHUB_STEP_SUMMARY"): open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(r + "\n")


main()
