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
        if kurung(hasil) > kurung(asli) + (1 if bs == "zh" else 0): return "tambahan kurung"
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
            "Keep every fact, name, date, and number (write numbers in Western digits); add nothing, explain nothing in brackets, omit nothing. Use the established local names of countries, institutions, people, and places; translate Indonesian institutions by their meaning. "
            "Keep exactly the same number of paragraphs in the same order, separated by blank lines, and keep the marks '## ', '### ' and '- ' at the start of lines. Output only the translation.")


def _baris(t): return sum(1 for x in t.split("\n") if x.lstrip().startswith("- "))


def _alih(tanya, kel, dari, ke, coba=2):
    """[(tanda, teks)] → [teks] dengan susunan yang sama, atau None. Paragraf yang tidak lolos pemeriksaan diterjemahkan ulang sendiri."""
    asli = "\n\n".join(a + t for a, t in kel); p = []
    for i in range(coba):
        h = tanya(perintah(dari, ke), asli, 300 + int(len(asli) * {"hi": 1.1, "ar": 0.75, "zh": 0.6}.get(ke, 0.6)), False, 0.2 + 0.25 * i); p = [x.strip() for x in re.split(r"\n\s*\n", h.replace("\r", "").strip().strip("`")) if x.strip()]
        if len(p) == len(kel) and all((re.match(r"#{2,3} ", x) or [""])[0] == (a if a[:1] == "#" else "") for x, (a, _) in zip(p, kel)): break
    else:
        if len(kel) == 1: return None
        t = len(kel) // 2; a, b = _alih(tanya, kel[:t], dari, ke, 1), _alih(tanya, kel[t:], dari, ke, 1); return a + b if a and b else None
    out = []
    for (a, t), x in zip(kel, p):
        for i in range(3):
            x = re.sub(r"^(?:#{2,3}|>)\s+", "", x) if a and a != "- " else x[2:] if a == "- " and x.startswith("- ") else x
            x = re.sub(r"\s*\n(?!\s*- )\s*", " ", x).strip(); sebab = wajar(t, x, ke, len(t) < 60) or ("butir" if _baris(t) != _baris(x) else "")
            if not sebab: break
            if i < 2: x = tanya(perintah(dari, ke), a + t, 300 + int(len(t) * 1.2), False, 0.3 + 0.2 * i).strip()
        else: return None
        out.append(x)
    return out


def terjemah_berita(tanya, a, ke, maks=9000):
    """Satu berita {t, e, tn, body, kepala} ke satu bahasa: {t, e, tn, body}, atau None. Judul dari juru tulis dipakai bila ada."""
    dari = a.get("dari") or "en"; kep = (a.get("kepala") or {}).get(ke); bagian = []
    for k in potong(a["body"], maks):
        if k[0][0] is None: bagian.append(f"![{KET[ke]}]({k[0][1]})"); continue
        h = _alih(tanya, k, dari, ke)
        if not h: return None
        bagian += [tanda + x for (tanda, _), x in zip(k, h)]
    if not kep:
        h = _alih(tanya, [("", a["t"]), ("", a["e"])], dari, ke)
        if not h: return None
        tn = [re.sub(r"\s+", " ", x).strip(" .。।") for x in (_alih(tanya, [("", x) for x in a["tn"]], a.get("dari_tn") or dari, ke) or [])] if a.get("tn") else []; kep = {"t": h[0], "e": h[1], "tn": tn}
    t = re.sub(r"\s+", " ", kep["t"]).strip(" .。।")
    return {"t": t[:160], "e": re.sub(r"\s+", " ", kep["e"])[:260], "tn": kep["tn"], "body": "\n\n".join(bagian)} if len(t) >= 4 else None
