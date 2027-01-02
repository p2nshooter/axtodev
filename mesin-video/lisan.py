"""Teks tulis menjadi teks lisan bahasa Indonesia untuk pembaca berita: angka, uang, satuan, jam, singkatan."""
import re

SATU = "nol satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas".split()
HURUF = dict(zip("abcdefghijklmnopqrstuvwxyz", "a be ce de e ef ge ha i je ka el em en o pe ki er es te u fe we eks ye zet".split()))
BULAN = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split()
# singkatan yang dibaca sebagai kata utuh atau kepanjangannya; sisanya dieja huruf demi huruf
KATA = {"AS": "Amerika Serikat", "RI": "Republik Indonesia", "BI": "Bank Indonesia", "BUMN": "be u em en", "ASEAN": "Asean", "NATO": "Nato", "UNESCO": "Unesco", "UNICEF": "Unisef", "FIFA": "Fifa", "UEFA": "Uefa", "OPEC": "Opek",
        "BASARNAS": "Basarnas", "BRIN": "Brin", "BULOG": "Bulog", "PELNI": "Pelni", "PERTAMINA": "Pertamina", "POLRI": "Polri", "POLDA": "Polda", "KEMENHUB": "Kemenhub", "KEMENKES": "Kemenkes", "GARUDA": "Garuda", "COVID": "Covid", "COVID-19": "Covid sembilan belas",
        "NASA": "Nasa", "APEC": "Apek", "BRICS": "Briks", "OPM": "o pe em", "TIMNAS": "Timnas", "WIB": "Waktu Indonesia Barat", "WITA": "Waktu Indonesia Tengah", "WIT": "Waktu Indonesia Timur", "UU": "undang-undang", "RUU": "rancangan undang-undang", "PP": "peraturan pemerintah",
        "KH": "kiai haji", "SAR": "sar", "SIM": "sim", "KRL": "ka er el", "MRT": "em er te", "LRT": "el er te", "UMKM": "u em ka em", "AI": "a i", "GEMPA": "gempa", "KTT": "ka te te", "PT": "pe te", "BAMTC": "be a em te ce", "BWF": "be we ef", "HUT": "ha u te", "DIY": "de i ye", "NTT": "en te te", "NTB": "en te be", "WNA": "we en a", "WNI": "we en i", "KM": "ka em"}
SATUAN = {"km/jam": "kilometer per jam", "km/h": "kilometer per jam", "m/s": "meter per detik", "km²": "kilometer persegi", "m²": "meter persegi", "km2": "kilometer persegi", "m2": "meter persegi", "m³": "meter kubik", "km": "kilometer", "cm": "sentimeter", "mm": "milimeter", "m": "meter", "kg": "kilogram", "gr": "gram",
          "ha": "hektare", "°C": "derajat Celsius", "°": "derajat", "%": "persen", "MW": "megawatt", "GW": "gigawatt", "kWh": "kilowatt jam", "GB": "gigabita", "TB": "terabita", "Mbps": "megabit per detik", "GT": "gros ton", "TEU": "te e u"}
MATA_UANG = [(r"US\$|USD\s?|\$", "dolar Amerika Serikat"), (r"Rp\.?\s?|IDR\s?", "rupiah"), (r"S\$|SGD\s?", "dolar Singapura"), (r"A\$|AUD\s?", "dolar Australia"), (r"€|EUR\s?", "euro"), (r"£|GBP\s?", "pound sterling"), (r"¥|JPY\s?", "yen"), (r"RM\s?", "ringgit")]
BESAR = r"(?:\s?(?:ribu|juta|miliar|triliun|kuadriliun))?"
ANGKA = r"\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?"


def bilang(n):
    n = int(n)
    if n < 12: return SATU[n]
    if n < 20: return SATU[n - 10] + " belas"
    if n < 100: return SATU[n // 10] + " puluh" + (" " + SATU[n % 10] if n % 10 else "")
    if n < 200: return "seratus" + (" " + bilang(n - 100) if n > 100 else "")
    if n < 1000: return SATU[n // 100] + " ratus" + (" " + bilang(n % 100) if n % 100 else "")
    if n < 2000: return "seribu" + (" " + bilang(n - 1000) if n > 1000 else "")
    for b, k in ((10**12, "triliun"), (10**9, "miliar"), (10**6, "juta"), (1000, "ribu")):
        if n >= b: return bilang(n // b) + " " + k + (" " + bilang(n % b) if n % b else "")


def angka(s):
    """'1.250,75' → 'seribu dua ratus lima puluh koma tujuh lima'."""
    b, _, d = s.partition(","); b = b.replace(".", "")
    if len(b) > 1 and b[0] == "0" or len(b) > 15: t = " ".join(SATU[int(c)] for c in b)
    else: t = bilang(b)
    return t + (" koma " + " ".join(SATU[int(c)] for c in d) if d else "")


def eja(k):
    if k in KATA: return KATA[k]
    v = sum(c in "AEIOU" for c in k)
    if len(k) >= 5 and v >= 2 and not re.search(r"[^AEIOU]{3}", k): return k.capitalize()  # terbaca sebagai kata
    return " ".join(HURUF.get(c.lower(), c) for c in k)


def lisan(s):
    s = " " + re.sub(r"\s+", " ", s.replace("–", "-").replace("—", ", ").replace("“", '"').replace("”", '"').replace("’", "'")).strip() + " "
    s = re.sub(r'["*_`\[\]]', "", s); s = re.sub(r"\s*\(([^()]{1,60})\)", lambda m: "" if re.fullmatch(r"[A-Z][A-Za-z-]{1,14}", m[1]) else ", " + m[1] + ",", s)
    s = re.sub(r"(\w)/(?=\d{2,4}\b)", r"\1 garis miring ", s) if re.search(r"\b(UU|PP|Nomor)\b", s) else s
    s = re.sub(r"(?i)\b(?:pukul|jam)\s(\d{1,2})[.:](\d{2})\b", lambda m: "pukul " + bilang(m[1]) + (" lewat " + bilang(m[2]) + " menit" if int(m[2]) else ""), s)
    s = re.sub(r"\b(\d{1,2})[.:](\d{2})(?=\s(?:WIB|WITA|WIT)\b)", lambda m: "pukul " + bilang(m[1]) + (" lewat " + bilang(m[2]) + " menit" if int(m[2]) else ""), s)
    s = re.sub(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b", lambda m: f"{m[1]} {BULAN[min(11, max(0, int(m[2]) - 1))]} {m[3]}", s)
    s = re.sub(r"\b(\d{1,2})/(\d{1,2})\b(?!\d)", lambda m: f"{m[1]} {BULAN[int(m[2]) - 1]}" if 1 <= int(m[2]) <= 12 and int(m[1]) <= 31 else f"{m[1]} per {m[2]}", s)
    for pola, nama in MATA_UANG: s = re.sub(rf"(?:{pola})({ANGKA})({BESAR})", lambda m, nama=nama: f"{angka(m[1])}{(' ' + m[2].strip()) if m[2].strip() else ''} {nama}", s)
    s = re.sub(r"(?i)\bke-(\d+)\b", lambda m: "pertama" if m[1] == "1" else "ke" + bilang(m[1]), s); s = re.sub(r"\b(\d+)-an\b", lambda m: bilang(m[1]) + "an", s)
    sat = "|".join(re.escape(k) for k in sorted(SATUAN, key=len, reverse=True))
    s = re.sub(rf"({ANGKA})\s?-\s?({ANGKA})(?=\s?(?:{sat})(?![A-Za-z])|\s[a-z])", lambda m: f"{m[1]} sampai {m[2]}" if float(m[1].replace(".", "").replace(",", ".")) < float(m[2].replace(".", "").replace(",", ".")) and not re.search(r"(?i)(menang|kalah|skor|imbang|unggul|tertinggal|set)\W+(\w+\W+)?$", m.string[:m.start()]) else m[0], s)
    s = re.sub(rf"({ANGKA})\s?({sat})(?![A-Za-z])", lambda m: f"{angka(m[1])} {SATUAN[m[2]]}", s)
    s = re.sub(r"\b(\d+)-(\d+)\b", lambda m: f"{bilang(m[1])} {bilang(m[2])}", s)
    s = re.sub(rf"(?<![\w]){ANGKA}(?![\w])", lambda m: angka(m[0]), s)
    s = re.sub(r"\b([A-Z]{1,5})-?(\d{1,4})\b", lambda m: f"{eja(m[1])} {bilang(m[2])}", s); s = re.sub(r"\d+", lambda m: " " + bilang(m[0]) + " ", s)
    s = re.sub(r"\b[A-Z]{2,}(?:-\d+)?\b", lambda m: eja(m[0]), s)
    for a, b in ((r"(?i)\bsubscribe\b", "sabskraib"), (r"\bdll\.?", "dan lain-lain"), (r"\bdkk\.?", "dan kawan-kawan"), (r"\btsb\b", "tersebut"), (r"\byg\b", "yang"), (r"\bNo\.", "nomor"), (r"\bdr\.", "dokter"), (r"\bDr\.", "doktor"), (r"\bProf\.", "profesor"), (r"\bIr\.", "insinyur"), (r"\bJl\.", "jalan"), (r"\bKm\b", "kilometer"), (r"&", " dan "), (r"\s/\s?|/", " atau "), (r"\+", " plus ")): s = re.sub(a, b, s)
    return re.sub(r"\s+([,.;:!?])", r"\1", re.sub(r",\s*,", ",", re.sub(r"\s+", " ", s))).strip()


if __name__ == "__main__":
    UJI = {"BMKG memperingatkan gelombang 2,5-4 meter pada 29 Desember 2026 pukul 10.30 WIB.": "be em ka ge memperingatkan gelombang dua koma lima sampai empat meter pada dua puluh sembilan Desember dua ribu dua puluh enam pukul sepuluh lewat tiga puluh menit Waktu Indonesia Barat.",
           "Nilai ekspor Rp2,5 triliun atau US$150 juta, naik 7,2%.": "Nilai ekspor dua koma lima triliun rupiah atau seratus lima puluh juta dolar Amerika Serikat, naik tujuh koma dua persen.",
           "Persib menang 3-1 atas PSM di pekan ke-14.": "Persib menang tiga satu atas pe es em di pekan keempat belas.", "Kecepatan angin 30 km/jam di 1.250 titik, suhu 31°C.": "Kecepatan angin tiga puluh kilometer per jam di seribu dua ratus lima puluh titik, suhu tiga puluh satu derajat Celsius.",
           "Badan Meteorologi, Klimatologi, dan Geofisika (BMKG) menyebut": "Badan Meteorologi, Klimatologi, dan Geofisika menyebut", "Kapal KM Dorolonda berkapasitas 2.130 penumpang": "Kapal ka em Dorolonda berkapasitas dua ribu seratus tiga puluh penumpang", "Kesepakatan ASEAN dan NATO di AS": "Kesepakatan Asean dan Nato di Amerika Serikat",
           "PSG kalah 1-3 dari Real Madrid": "pe es ge kalah satu tiga dari Real Madrid", "Harga emas $4.512 per troy ons": "Harga emas empat ribu lima ratus dua belas dolar Amerika Serikat per troy ons", "era 1990-an": "era seribu sembilan ratus sembilan puluhan", "Jangan lupa subscribe Media Bahari.": "Jangan lupa sabskraib Media Bahari.", "Kejuaraan digelar Selasa (29/12) malam": "Kejuaraan digelar Selasa, dua puluh sembilan Desember, malam"}
    salah = [(a, lisan(a), b) for a, b in UJI.items() if lisan(a) != b]
    for x in salah: print("\n".join(x), "\n")
    print(f"lisan: {len(UJI) - len(salah)} dari {len(UJI)} benar"); raise SystemExit(bool(salah))
