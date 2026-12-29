"""Bahasa: pemeriksa terjemahan yang dipakai kedua jalur (GPU Colab: pabrik.py, dan model lewat pintu penulis: tim.py, juru_bahasa.py),
serta penerjemah satu berita penuh dengan model yang mengikuti perintah.

Setiap terjemahan diperiksa per paragraf: aksaranya benar, angkanya lengkap, panjangnya wajar, susunannya sama."""
import re, unicodedata

BHS = {"id": ("Indonesian", "id"), "en": ("English", "en"), "zh": ("Chinese", "zh-Hans"), "es": ("Spanish", "es"), "ar": ("Arabic", "ar"), "hi": ("Hindi", "hi")}
AKSARA = {"zh": r"[\u4e00-\u9fff]", "ar": r"[\u0600-\u06ff]", "hi": r"[\u0900-\u097f]"}
# kata tugas: tanda bahwa teks beraksara Latin memang dalam bahasa tujuannya
KATA = {"es": "de la que el en los las por con para una del se su al como más fue han entre sobre", "en": "the of and to in for that with was were is by from on as at has have",
        "id": "yang dan di dari untuk dengan pada ini itu akan tidak dalam oleh juga telah"}
# panjang wajar (huruf) dibanding teks Inggris atau Indonesianya
RASIO = {"zh": (0.2, 0.75), "es": (0.75, 1.7), "ar": (0.55, 1.4), "hi": (0.65, 1.7), "en": (0.6, 1.6), "id": (0.6, 1.6)}


def wajar(asli, hasil, bs, singkat=False):
    """Kosong bila hasilnya baik, atau alasan penolakannya."""
    if not hasil: return "kosong"
    if re.search(r"(?i)\b(here is the translation|translation:|as an ai|i cannot)\b|```", hasil): return "catatan model"
    huruf = re.findall(r"[^\W\d_]", hasil)
    if bs in AKSARA:
        # singkatan dan nama merek boleh tetap Latin; satu nama yang seluruhnya singkatan juga
        n = len(re.findall(AKSARA[bs], hasil)); perlu = 0.55 if bs == "zh" else 0.7
        if huruf and n / len(huruf) < perlu and not (singkat and re.fullmatch(r"[A-Z0-9 .&/-]{2,}", asli)): return f"aksara {n}/{len(huruf)}"
    elif not singkat and len(hasil) > 160:
        w = re.findall(r"[^\W\d_]+", hasil.lower()); ada = sum(x in KATA[bs].split() for x in w) / max(1, len(w))
        lain = max(sum(x in KATA[k].split() for x in w) / max(1, len(w)) for k in KATA if k != bs)
        if ada < 0.12 or lain > ada: return f"bahasa {ada:.2f}/{lain:.2f}"
    if len(asli) > 60:
        a, b = RASIO[bs]; r = len(hasil) / len(asli)
        if not a <= r <= b: return f"panjang {r:.2f}"
    if re.search(r"(.{12,}?)\1{3,}", hasil): return "berulang"
    if not singkat:
        # angka tiga digit ke atas wajib ikut; keterangan dalam kurung tidak boleh ditambah sendiri oleh model
        hilang = angka(asli) - angka(hasil); kurung = lambda t: len(re.findall(r"[(（]", t))
        if len(hilang) > (1 if bs in ("zh", "ar", "hi") else 0) + len(angka(asli)) // 5: return f"angka hilang {len(hilang)}"
        if bs != "en" and kurung(hasil) > kurung(asli) + (1 if bs == "zh" else 0): return "tambahan kurung"   # edisi Inggris menulis singkatan lembaga dalam kurung
    return ""


def angka(t):
    """Angka tiga digit ke atas dalam digit Latin, tanpa pemisah ribuan; ribuan dan jutaan yang ditulis dengan kata tidak dihitung."""
    t = "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in t); return {x for x in (re.sub(r"\D", "", x) for x in re.findall(r"\d[\d.,٬٫]*\d", t)) if len(x) >= 3 and not x.endswith("000")}


KET = {"id": "Ilustrasi AI bergaya animasi", "en": "AI illustration, anime style", "zh": "AI 插图，动画风格", "es": "Ilustración de IA, estilo anime", "ar": "رسم توضيحي بالذكاء الاصطناعي بأسلوب الأنمي", "hi": "एआई चित्रण, एनीमे शैली"}


def potong(body, maks=1500):
    """Paragraf berurutan digabung sampai `maks` huruf; tanda subjudul, daftar, dan kutipan dilepas dulu lalu dipasang lagi. Gambar berdiri sendiri: [(None, alamat)]."""
    kel, kini, n = [], [], 0
    for x in [x.strip() for x in re.split(r"\n\s*\n", body) if x.strip()]:
        g = re.fullmatch(r"!\[[^\]]*\]\((/media/[\w.-]+)\)", x)
        if g: kel += [kini] * bool(kini) + [[(None, g[1])]]; kini, n = [], 0; continue
        m = re.match(r"(### |## |> |- )?(.*)", x, re.S)
        if kini and n + len(x) > maks: kel.append(kini); kini, n = [], 0
        kini.append((m[1] or "", m[2].replace("\n", " ") if (m[1] or "")[:1] == "#" else m[2])); n += len(x)
    return kel + ([kini] if kini else [])


# ── satu berita penuh dengan model yang mengikuti perintah ──
GAYA = {"id": "Indonesian", "en": "international news English", "zh": "Simplified Chinese as written by Xinhua or BBC Chinese", "es": "neutral international Spanish as written by EFE or BBC Mundo",
        "ar": "Modern Standard Arabic as written by Al Jazeera or BBC Arabic", "hi": "standard Hindi as written by BBC Hindi, in Devanagari"}


def perintah(dari, ke):
    return (f"You are a senior news translator at Media Bahari, a world news site. Translate the {BHS[dari][0]} news text into {GAYA[ke]}. It must read as if a native journalist wrote it, not word for word. "
            "Keep every fact, name, date, and number (write numbers in Western digits); add nothing, omit nothing. Use the established local names of countries, institutions, people, and places; translate Indonesian institutions by their meaning. "
            + ("In Indonesian fuel news the word solar means diesel fuel, not solar energy. " if dari == "id" else "")
            + ("Readers may know nothing about Indonesia: use official English names of institutions with the acronym in brackets at first mention, and leave no Indonesian word untranslated except proper names. " if (dari, ke) == ("id", "en") else "Do not add explanations in brackets. ") +
            "Every block of the text starts with a number in double square brackets, like [[7]]. Answer with exactly the same blocks: the same number first, then the translation of that block and of no other block. Keep the marks '## ', '### ' and '- ' at the start of lines. "
            "A block of one to four words is a headline, a topic name, or a subheading: translate it just as briefly. Output only the numbered blocks.")


def _baris(t): return sum(1 for x in t.split("\n") if x.lstrip().startswith("- "))


def urai_nomor(t):
    """Jawaban „[[1]] … [[2]] …“ menjadi {1: teks, 2: teks}; nomor yang muncul dua kali dianggap rusak dan dilewati."""
    out, rusak = {}, set()
    for m in re.finditer(r"\[\[\s*(\d+)\s*\]\]\s*(.*?)(?=\s*\[\[\s*\d+\s*\]\]|\Z)", (t or "").replace("\r", ""), re.S):
        n = int(m[1])
        if n in out: rusak.add(n)
        out[n] = m[2].strip()
    return {n: x for n, x in out.items() if n not in rusak and x}


def _rapikan(x, tanda):
    """Tanda subjudul, kutipan, dan butir pertama dilepas; baris yang terpotong disambung lagi."""
    x = re.sub(r"^(?:#{1,4}|>)\s*", "", x) if tanda[:1] in ("#", ">") else x[2:] if tanda == "- " and x.startswith("- ") else x if tanda == "- " else re.sub(r"^#{1,4}\s+", "", x)
    return re.sub(r"\s*\n(?!\s*- )\s*", " ", x).strip()


sebab_gagal = {}   # "ke sebab" -> berapa kali, untuk catatan kerja


def _alih(tanya, kel, dari, ke, coba=4, ringan=None, topik=()):
    """[(tanda, teks)] -> [teks] dengan susunan yang sama, atau None. Semua paragraf diterjemahkan dalam satu permintaan bernomor;
    yang tidak lolos pemeriksaan atau belum dijawab dikumpulkan ke satu permintaan berikutnya, jadi jatah model tidak habis untuk perbaikan kecil.
    `topik`: letak nama topik; nama merek atau klub yang tetap ditulis dengan huruf Latin diterima di percobaan terakhir."""
    hasil = [None] * len(kel)
    for i in range(coba):
        perlu = [n for n, x in enumerate(hasil) if x is None]
        if not perlu: break
        asli = "\n\n".join(f"[[{n + 1}]] {kel[n][0]}{kel[n][1]}" for n in perlu)
        h = urai_nomor((ringan if ringan and len(asli) < 2500 else tanya)(perintah(dari, ke), asli, 400 + int(len(asli) * {"hi": 1.1, "ar": 0.8, "zh": 0.65}.get(ke, 0.65)), False, 0.2 + 0.15 * i))
        for n in perlu:
            a, t = kel[n]; x = _rapikan(h.get(n + 1, ""), a); sebab = wajar(t, x, ke, len(t) < 60) or ("butir" if _baris(t) != _baris(x) else "")
            if not sebab or (n in topik and i == coba - 1 and 1 < len(x) < 60): hasil[n] = x
            else: k = f"{ke} {sebab.split()[0]}{' ' + sebab.split()[1] if sebab.startswith(('angka', 'tambahan')) else ''}"; sebab_gagal[k] = sebab_gagal.get(k, 0) + 1
    return hasil if all(hasil) else None


def _bentuk(body):
    """[(jenis paragraf, panjangnya)]: subjudul, butir, gambar, atau paragraf biasa."""
    return [(re.match(r"#{2,3} |- |> |!\[|", x)[0], len(x)) for x in (y.strip() for y in re.split(r"\n\s*\n", body or "")) if x]


def sepadan(asli, hasil):
    """Seberapa pasti `hasil` memang terjemahan `asli`, 0 sampai 1: susunannya sama dan panjang paragrafnya naik turun bersama.
    Terjemahan berita lain yang tertukar bernilai rendah walau jumlah paragrafnya kebetulan sama."""
    a, b = _bentuk(asli), _bentuk(hasil)
    if len(a) != len(b) or [x[0] for x in a] != [x[0] for x in b]: return 0.0
    p = [(x[1], y[1]) for x, y in zip(a, b) if x[0] not in ("## ", "### ", "![")]
    if len(p) < 4: return 1.0
    n = len(p); ma, mb = sum(x for x, _ in p) / n, sum(y for _, y in p) / n; va, vb = sum((x - ma) ** 2 for x, _ in p), sum((y - mb) ** 2 for _, y in p)
    return max(0.0, sum((x - ma) * (y - mb) for x, y in p) / (va * vb) ** 0.5) if va and vb else 1.0


def _potongan(t, ke):
    """Pasangan aksara Han, atau empat huruf pertama setiap kata yang cukup panjang."""
    if ke == "zh": return {x[i:i + 2] for x in re.findall(r"[\u3400-\u9fff]+", t or "") for i in range(len(x) - 1)}
    t = unicodedata.normalize("NFKD", t or "").lower(); t = re.sub(r"[\u0300-\u036f\u064b-\u0652]", "", t)
    w = re.findall(r"[^\W\d_]+(?:[\u0900-\u097f]+)?" if ke != "hi" else r"[\u0900-\u097fA-Za-z]+", t)
    return {(x[2:] if ke == "ar" and x.startswith("ال") else x)[:4] for x in w if len(x) >= 4}


def seisi(h, ke):
    """Seberapa banyak kata judul dan ringkasan yang juga ada di isinya, 0 sampai 1. Judul milik berita lain bernilai rendah."""
    a, b = _potongan(f"{h.get('t')} {h.get('e')}", ke), _potongan(h.get("body"), ke); return len(a & b) / len(a) if len(a) >= 6 else 1.0


def terjemah_berita(tanya, a, ke, maks=14000, ringan=None):
    """Satu berita {t, e, tn, body, kepala} ke satu bahasa: {t, e, tn, body}, atau None. Judul, ringkasan, nama topik, dan isinya
    diterjemahkan sekaligus. `ringan` (bila ada) adalah model untuk perbaikan kecil."""
    dari = a.get("dari") or "en"; kep = (a.get("kepala") or {}).get(ke) if ke != "en" else None; kel, letak = [], []
    if not kep: kel = [("", re.sub(r"\s+", " ", x)) for x in (a["t"], a["e"], *(a.get("tn") or []))]
    n0 = len(kel)
    for k in potong(a["body"], 10 ** 9):
        for x in k: letak.append(f"![{KET[ke]}]({x[1]})" if x[0] is None else len(kel)); kel += [] if x[0] is None else [x]
    hasil, kini, n = [], [], 0   # berita yang sangat panjang dibagi, yang lain satu permintaan
    for x in [*kel, None]:
        if kini and (x is None or n + len(x[1]) > maks):
            h = _alih(tanya, kini, dari, ke, ringan=ringan, topik=() if hasil else range(2, n0))
            if not h: return None
            hasil += h; kini, n = [], 0
        if x: kini.append(x); n += len(x[1])
    if not kep: kep = {"t": hasil[0], "e": hasil[1], "tn": [re.sub(r"\s+", " ", x).strip(" .。।") for x in hasil[2:n0]]}
    t = re.sub(r"\s+", " ", kep["t"]).strip(" .。।")
    return {"t": t[:160], "e": re.sub(r"\s+", " ", kep["e"])[:260], "tn": kep["tn"], "body": "\n\n".join(x if isinstance(x, str) else kel[x][0] + hasil[x] for x in letak)} if len(t) >= 4 else None
