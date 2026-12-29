"""Juru tulis Media Bahari: satu berita panjang yang jujur dan enak dibaca, dari bahan yang dikumpulkan perancang.

Dipakai di dua tempat: di GitHub Actions dengan Workers AI (awan.py) dan di GPU Colab dengan Ollama (pabrik.py).
`tanya(sistem, isi, n, bentuk_json=False, suhu=0.5)` adalah model bahasanya; hasilnya teks.

  rencana   layak atau tidak, judul, ringkasan, susunan bagian, topik, dua adegan gambar
  isi       dua babak tulisan; kalimat dengan angka atau kutipan yang tidak ada di sumber, salinan, dan pengulangan dibuang
  periksa   kalimat yang klaimnya tidak didukung sumber dibuang
  inggris   edisi Inggris untuk pembaca dunia beserta judul, ringkasan, dan nama topiknya, paragraf demi paragraf sama (bahasa.py)

Satu berita memakai lima sampai tujuh permintaan ke model, supaya jatah gratis sehari cukup untuk lebih dari 100 berita."""
import datetime as dt, json, re

import bahasa

MIN_KATA, TIPIS = 1000, 1300   # bahan di bawah TIPIS kata: beritanya boleh lebih pendek, supaya tidak diisi kalimat kosong
KATA_ID = set("yang dan di dari untuk dengan pada ini itu akan tidak dalam oleh juga telah sebagai adalah".split())
MEDIA = ["Antara", "CNN", "Tempo", "BBC", "gCaptain", "Splash247", "Maritime Executive", "Hellenic Shipping", "Kompas", "Detik", "Reuters", "IDN Times", "Bloomberg", "Associated Press", "AFP", "Lloyd's List", "TradeWinds",
         "Kumparan", "Liputan6", "Republika", "Okezone", "Tribun", "SINDOnews", "Media Indonesia", "JPNN", "Guardian", "New York Times", "Washington Post", "Al Jazeera", "Euronews", "France 24", "Financial Times", "Xinhua", "CNBC", "ESPN", "TechCrunch", "The Verge", "Sky News", "Fox News", "NHK", "Kyodo", "Yonhap"]


def norm(t): return " ".join(re.findall(r"\w+", (t or "").lower()))
def satu(t): return re.sub(r"\s+", " ", re.sub(r"[*_`#]+", "", str(t or ""))).strip()


SATUAN = dict(zip("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(), range(1, 20)))
PULUH = dict(zip("twenty thirty forty fifty sixty seventy eighty ninety".split(), range(20, 100, 10)))
SATU_ID = dict(zip("satu dua tiga empat lima enam tujuh delapan sembilan".split(), range(1, 10)))


def angka(t):
    """Semua angka dua digit ke atas, tanpa titik dan koma: 1,200 dan 1.200 dianggap sama."""
    return {re.sub(r"\D", "", x) for x in re.findall(r"\d[\d.,:]*\d", t or "")}


def angka_boleh(sumber):
    """Angka yang boleh muncul di tulisan: yang ada di sumber, bentuk ribuan/jutaannya, angka yang di sumber ditulis dengan huruf, dan tahun ini."""
    b = angka(sumber); t = sumber.lower()
    for s in list(b):
        for nol, k in ((3, 1e3), (6, 1e6), (9, 1e9)):
            if len(s) > nol and s.endswith("0" * (nol - 2)): b.add(re.sub(r"\D", "", f"{int(s) / k:g}"))
    b |= {str(n) for w, n in SATUAN.items() if n > 9 and re.search(rf"\b{w}\b", t)} | {str(p + (SATUAN[m[2]] if m[2] else 0)) for w, p in PULUH.items() for m in re.finditer(rf"\b({w})(?:[- ](one|two|three|four|five|six|seven|eight|nine)\b)?", t)}
    b |= {str(SATU_ID[m[1]] * 10 + (SATU_ID[m[2]] if m[2] else 0)) for m in re.finditer(r"\b(" + "|".join(SATU_ID) + r") puluh(?: (" + "|".join(SATU_ID) + r"))?\b", t)} | {str(10 + SATU_ID[m[1]]) for m in re.finditer(r"\b(" + "|".join(SATU_ID) + r") belas\b", t)}
    if re.search(r"\bsepuluh\b", t): b.add("10")
    if re.search(r"\bsebelas\b", t): b.add("11")
    if re.search(r"\bdozen|selusin", t): b.add("12")
    if re.search(r"\bhundred|seratus", t): b.add("100")
    if re.search(r"\bthousand|seribu", t): b.add("1000")
    return b | {str(dt.date.today().year + d) for d in (-1, 0, 1)}


def bahan(b, maks):
    """Sumber digabung sampai `maks` kata; setiap sumber mendapat bagian yang adil."""
    n, sisa, out = len(b["refs"]), maks, []
    for i, r in enumerate(sorted(b["refs"], key=lambda r: len(r["teks"].split()))):
        w = r["teks"].split(); ambil = min(len(w), max(80, sisa // (n - i))); sisa -= ambil; out.append(f"[{r['n']}] {r['judul']}\n" + " ".join(w[:ambil]))
    return "\n\n".join(out[::-1])


class Saringan:
    """Kalimat yang lolos: angkanya ada di sumber, kutipannya persis ada di sumber, bukan salinan 14 kata berurutan, bukan pengulangan."""
    def __init__(s, sumber, refs):
        s.sumber = norm(sumber); w = s.sumber.split(); s.gram = {" ".join(w[i:i + 14]) for i in range(len(w) - 13)}
        s.boleh = angka_boleh(sumber); s.kalimat, s.kutip, s.buang = [], set(), 0
        s.asing = [m for m in MEDIA if not any(m.lower() in (r["n"] + " " + r["teks"]).lower() for r in refs)]

    def lolos(s, k, ingat=True):
        if angka(k) - s.boleh or any(re.search(rf"\b{re.escape(m)}\b", k) for m in s.asing): return False
        if re.search(r"\bSUMBER\b|\bARTIKEL\b|sumber (?:yang )?(?:diberikan|tersedia|di atas)|artikel ini|tulisan ini|sebagai (?:model|AI)\b|\bRENCANA\b", k): return False
        kutip = [norm(q) for q in re.findall(r'[“"„]([^“”"„]{15,})[”"“]', k)]
        if any(q not in s.sumber or q in s.kutip for q in kutip): return False
        w = norm(re.sub(r'[“"„][^“”"„]*[”"“]', "", k)).split()
        if any(" ".join(w[i:i + 14]) in s.gram for i in range(len(w) - 13)): return False
        ks = set(w)
        if len(ks) >= 5 and any(len(ks & x) / len(ks | x) >= 0.6 for x in s.kalimat): return False
        if ingat: s.kalimat.append(ks); s.kutip.update(kutip)
        return True

    def paragraf(s, p):
        ok = []
        for k in kalimat(p):
            if s.lolos(k): ok.append(k)
            else: s.buang += 1
        return " ".join(ok)


def kalimat(p): return [k.strip() for k in re.split(r'(?<=[.!?”"])\s+(?=[A-Z“"„0-9(])', p) if k.strip()]


def urai(teks, sar, judul):
    """Jawaban model menjadi [(tanda, isi)]: subjudul „## “, pertanyaan „### “, dan paragraf yang sudah disaring."""
    out, sudah = [], {norm(judul)}
    for x in re.split(r"\n\s*\n|\n(?=#)|(?<=\?)\n", re.sub(r"(?im)^\s*\(?fakta:.*$", "", teks.replace("\r", ""))):
        x = x.strip(); m = re.match(r"(#{1,4})\s*(.+)", x)
        if m:
            j = satu(m[2].split("\n")[0]).strip(" :."); sisa = "\n".join(x.split("\n")[1:]).strip()
            if j and norm(j) not in sudah and not angka(j) - sar.boleh: sudah.add(norm(j)); out.append(("### " if len(m[1]) > 2 else "## ", j))
            if not sisa: continue
            x = sisa
        x = satu(re.sub(r"(?m)^\s*(?:[-*•]|\d+[.)])\s+", "", x))
        if len(x) < 40 or norm(x) in sudah: continue
        p = sar.paragraf(x)
        if len(p) >= 40: out.append(("", p))
    # subjudul tanpa isi dibuang
    return [b for i, b in enumerate(out) if not b[0] or (i + 1 < len(out) and (not out[i + 1][0] or (b[0] == "## " and out[i + 1][0] == "### ")))]


def kata(bagian): return sum(len(t.split()) for _, t in bagian)
def rapi(bagian): return "\n\n".join(a + t for a, t in bagian)


def baca_json(t):
    t = re.sub(r"^```(?:json)?|```$", "", (t or "").strip()).strip(); i, j = t.find("{"), t.rfind("}")
    return json.loads(t[i:j + 1])


ATURAN = ("Fakta, angka, nama, jabatan, tanggal, dan tempat HANYA dari SUMBER; dilarang mengarang. Gabungkan beberapa SUMBER dan tulis dengan susunan serta kalimat sendiri; dilarang menyalin atau menerjemahkan kalimat demi kalimat. "
          "Jangan memakai tanda kutip: ubah ucapan orang menjadi kalimat tidak langsung. Tulis angka persis seperti di SUMBER. Sebut nama medianya bila memakai keterangan yang hanya ada di satu media (misalnya: menurut BBC). "
          "Pembacanya orang Indonesia dan orang dari banyak negara: jelaskan singkatan, lembaga, dan tempat yang belum tentu dikenal.")


def tipis(b): return sum(len(r["teks"].split()) for r in b["refs"]) < TIPIS


def bagian_rencana(r):
    """[(subjudul, [fakta])] dari rencana; bentuk lama (subjudul saja) tetap dikenali."""
    out = []
    for x in (r.get("bagian") or [])[:6]:
        j = satu(x.get("j") if isinstance(x, dict) else x).strip(" :."); f = [satu(y)[:160] for y in (x.get("f") or []) if satu(y)][:7] if isinstance(x, dict) and isinstance(x.get("f"), list) else []
        if j: out.append((j, f))
    return out


def sistem(b):
    kat = b["kategori"]; ur = (b.get("uraian") or {}).get(kat) or kat
    return (f"Anda jurnalis senior Media Bahari, portal berita dunia dalam enam bahasa. Rubrik: {kat} ({ur}). Tulis bahasa Indonesia baku, jernih, netral, dan enak dibaca. " + ATURAN
            + (" Berimbang: jangan memihak partai, negara, atau tokoh mana pun." if kat in ("Politik", "Internasional", "Nasional") else "")
            + (" Jangan memberi saran pengobatan; sarankan bertanya kepada tenaga kesehatan." if kat == "Gaya Hidup" else ""))


def rencana(b, tanya, sumber, topik_ada=()):
    sudut = f"\nSudut yang disarankan redaktur: {b['sudut']}" if b.get("sudut") else ""
    nb = "4 sampai 5" if tipis(b) else "5 sampai 6"
    menu = "" if b.get("pasti") else '\n"menu": menu yang paling tepat, tulis persis salah satu nama ini: ' + "; ".join(f"{k} ({v})" for k, v in (b.get("uraian") or {}).items())
    return baca_json(tanya(sistem(b), f"""SUMBER:
{sumber}
{sudut}
Buat rencana berita sebagai JSON dengan kunci:
"layak": true atau false. Berita dari negara mana pun layak; jangan menolak hanya karena peristiwanya di luar Indonesia atau kurang cocok dengan rubriknya (false hanya bila isinya iklan, gosip, konten dewasa, judi, SARA, tuduhan pidana terhadap orang bernama, daftar pendek, siaran langsung, atau bahannya terlalu tipis untuk berita panjang)
"alasan": bila tidak layak, sebabnya dalam satu kalimat{menu}
"judul": judul berita, 45 sampai 90 huruf, jelas dan memikat tanpa melebih-lebihkan, bukan salinan judul SUMBER
"ringkasan": 120 sampai 200 huruf, inti berita dalam satu atau dua kalimat
"poin": array 4 sampai 5 kalimat, poin terpenting, masing-masing paling banyak 25 kata
"bagian": array {nb} objek {{"j": subjudul 3 sampai 8 kata, "f": array fakta dari SUMBER yang dibahas di bagian itu, singkat}}, urut: perkembangan utama, rincian, sebab, dampak, tanggapan, latar belakang. Satu fakta hanya boleh ada di satu bagian; lewati bagian yang tidak punya fakta sendiri
"tanya": array 3 pertanyaan pembaca yang jawabannya ada di SUMBER
"topik": array 4 nama topik umum untuk pengelompokan (tempat, lembaga, peristiwa, atau bidang; 1 sampai 3 kata){'; pakai nama yang sudah ada bila cocok: ' + ', '.join(topik_ada) if topik_ada else ''}
"gambar": array 2 string bahasa Inggris, paling banyak 40 kata, dua adegan berbeda untuk ilustrasi berita ini, masing-masing menyebut negara atau kotanya serta ciri bangunan, alam, dan pakaian setempat: tempat, benda, orang tanpa nama, suasana, cahaya; tanpa tokoh nyata, tanpa tulisan, tanpa logo, tanpa darah atau kekerasan""", 2600, True, 0.4))


def babak(b, tanya, sumber, r, ke, sejauh_ini):
    bg = bagian_rencana(r); tengah = (len(bg) + 1) // 2; panjang = "2 sampai 3 paragraf dan 130 sampai 190 kata" if tipis(b) else "3 paragraf dan 180 sampai 240 kata"
    susun = lambda l: "\n".join(f"## {j}" + (f"\n(fakta: {'; '.join(f)})" if f else "") for j, f in l)
    if ke == 1:
        minta = f"Tulis babak pertama. Mulai langsung dengan dua paragraf pembuka tanpa subjudul (apa, siapa, di mana, kapan, mengapa, bagaimana). Lalu tulis bagian-bagian ini, masing-masing {panjang}, didahului baris subjudulnya:\n" + susun(bg[:tengah])
    else:
        minta = (f"BABAK PERTAMA YANG SUDAH TAYANG:\n{sejauh_ini}\n\nLanjutkan dengan babak kedua tanpa mengulang fakta, kalimat, atau subjudul yang sudah ada. Tulis bagian-bagian ini, masing-masing {panjang}, didahului baris subjudulnya:\n"
                 + susun(bg[tengah:]) + "\n\nTutup dengan bagian ini; setiap jawaban satu paragraf 45 sampai 70 kata:\n## Tanya Jawab\n" + "\n".join("### " + satu(x) for x in (r.get("tanya") or [])[:3]))
    return tanya(sistem(b), f"SUMBER:\n{sumber}\n\nJUDUL: {satu(r['judul'])}\n\n{minta}\n\nPakai paragraf biasa, tanpa daftar dan tanpa huruf tebal; catatan fakta di dalam kurung jangan disalin. Setiap paragraf harus memuat hal baru dari SUMBER: siapa berkata apa, kejadian, waktu, tempat, jumlah, sebab, atau urutannya. "
                 "Bila fakta sebuah bagian sudah habis, akhiri bagian itu. Jangan mengulang fakta yang sudah disebut di bagian lain, dan jangan menulis kalimat umum yang bisa dipasang di berita apa pun. Penjelasan singkat tentang lembaga, tempat, atau istilah yang belum tentu dikenal pembaca boleh, tanpa angka baru dan tanpa menuduh siapa pun.", 3400, False, 0.5)


def periksa(tanya, sumber, bagian):
    """Nomor kalimat yang klaimnya tidak ada di sumber. Penjelasan umum boleh. Hasil: (bagian yang bersih, jumlah yang dibuang, jumlah kalimat)."""
    ks = [(i, k) for i, (a, t) in enumerate(bagian) if not a for k in kalimat(t)]
    salah = None
    for _ in range(2):   # jawaban yang tidak terbaca ditanyakan sekali lagi; tanpa pemeriksaan, beritanya tidak ditulis
        try: salah = {int(x) for x in baca_json(tanya("Anda pemeriksa fakta yang teliti. Jawab hanya JSON.", f"SUMBER:\n{sumber}\n\nKALIMAT BERITA:\n" + "\n".join(f"{n}. {k}" for n, (_, k) in enumerate(ks)) + "\n\nSebutkan nomor kalimat yang menyatakan fakta khusus "
                      '(tentang orang, lembaga, kejadian, jumlah, waktu, atau sebab) yang TIDAK didukung atau bertentangan dengan SUMBER. Penjelasan umum yang benar dan tidak menyangkut kejadian ini jangan disebut. Jawab {"salah":[nomor, …]}; bila semuanya didukung, jawab {"salah":[]}.', 500, True, 0.1)).get("salah") or [] if str(x).isdigit()}; break
        except (ValueError, KeyError, TypeError, AttributeError): pass
    if salah is None: return bagian, len(ks), len(ks)
    isi = {}
    for n, (i, k) in enumerate(ks):
        if n not in salah: isi.setdefault(i, []).append(k)
    out = [(a, t if a else " ".join(isi.get(i, []))) for i, (a, t) in enumerate(bagian)]; out = [b for b in out if b[0] or len(b[1]) >= 40]
    return [b for i, b in enumerate(out) if not b[0] or (i + 1 < len(out) and (not out[i + 1][0] or (b[0] == "## " and out[i + 1][0] == "### ")))], len(salah), len(ks)


def inggris(tanya, t, e, topik, bagian, ringan=None):
    """Edisi Inggris paragraf demi paragraf: ({t, e, tn}, bagian), atau None bila berkali-kali tidak lolos pemeriksaan."""
    h = bahasa._alih(tanya, [("", t), ("", e), *(("", x) for x in topik), *bagian], "id", "en", ringan=ringan, topik=range(2, 2 + len(topik)))
    if not h: return None
    n = 2 + len(topik); return {"t": satu(h[0]).strip(" ."), "e": satu(h[1]), "tn": [satu(x).strip(" .") for x in h[2:n]]}, [(a, x) for (a, _), x in zip(bagian, h[n:])]


def tulis(b, tanya, maks=2600, topik_ada=(), lapor=print, ringan=None, cepat=None):
    """Satu berita lengkap dari satu brief, atau (None, alasan). `cepat` dan `ringan` (bila ada) adalah model untuk edisi Inggris dan perbaikannya."""
    sumber = bahan(b, maks); seluruh = "\n\n".join(f"[{r['n']}] {r['judul']}\n{r['teks']}" for r in b["refs"])
    try: r = rencana(b, tanya, sumber, topik_ada)
    except (ValueError, KeyError, TypeError): r = rencana(b, tanya, sumber, topik_ada)
    if not r.get("layak", True): return None, "tidak layak: " + satu(r.get("alasan"))[:110]
    if not b.get("pasti") and r.get("menu") in (b.get("uraian") or {}): b = {**b, "kategori": r["menu"]}
    sar = Saringan(seluruh, b["refs"]); t, e = satu(r.get("judul")).strip(" ."), satu(r.get("ringkasan"))
    if not 25 <= len(t) <= 130 or len(e) < 60 or len(bagian_rencana(r)) < 3: return None, "rencananya tidak lengkap"
    if angka(t + " " + e) - sar.boleh: return None, "angka di judul tidak ada di sumber"
    if norm(t) in {norm(x["judul"]) for x in b["refs"]}: return None, "judulnya sama dengan judul sumber"
    topik = list(dict.fromkeys(satu(x).strip(" .")[:40] for x in r.get("topik") or [] if 2 < len(satu(x)) <= 40))[:4]
    if len(topik) < 2: return None, "topiknya kurang"
    poin = [p for p in (satu(x) for x in r.get("poin") or []) if 20 < len(p) < 260 and sar.lolos(p, False)][:5]
    mentah = [babak(b, tanya, sumber, r, 1, "")]; satu_ = urai(mentah[0], sar, t); mentah.append(babak(b, tanya, sumber, r, 2, rapi(satu_))); dua = urai(mentah[1], sar, t)
    # paragraf pembuka wajib ada sebelum subjudul pertama
    while satu_ and satu_[0][0]: satu_.pop(0)
    bagian = satu_ + dua
    minimal = 800 if tipis(b) else MIN_KATA
    if kata(bagian) < minimal * 1.06:
        tambah = tanya(sistem(b), f"SUMBER:\n{sumber}\n\nJUDUL: {t}\n\nBERITA SEJAUH INI:\n{rapi(bagian)}\n\nTulis dua bagian tambahan dari fakta di SUMBER yang belum dibahas, masing-masing 2 sampai 3 paragraf dan 150 sampai 220 kata, dengan subjudul „## “ yang sesuai isinya, tanpa mengulang apa pun dan tanpa kalimat umum yang bisa dipasang di berita apa pun. Pakai paragraf biasa tanpa daftar.", 1500, False, 0.6)
        i = next((i for i, (a, x) in enumerate(bagian) if x == "Tanya Jawab"), len(bagian)); bagian[i:i] = urai(tambah, sar, t); mentah.append(tambah)
    bagian, salah, semua = periksa(tanya, sumber, bagian); n = kata(bagian)
    if salah > max(4, semua * 0.3): return None, f"terlalu banyak klaim tanpa dukungan sumber ({salah} dari {semua})"
    if n < minimal: return None, f"terlalu pendek ({n} kata dari {'+'.join(str(len(x.split())) for x in mentah)} yang ditulis, {sar.buang + salah} kalimat dibuang)"
    w = re.findall(r"[a-z]+", " ".join(x for a, x in bagian if not a).lower())
    if sum(x in KATA_ID for x in w) / max(1, len(w)) < 0.12: return None, "bukan bahasa Indonesia"
    if len(poin) >= 3:
        i = next((i for i, (a, _) in enumerate(bagian) if a), len(bagian)); bagian[i:i] = [("## ", "Poin Penting"), ("", "\n".join("- " + p for p in poin))]
    en = inggris(cepat or tanya, t, e, topik, bagian, ringan)
    if not en: return None, "edisi Inggrisnya gagal"
    kep, en = en
    lapor(f"ditulis: {b['kategori']} | {t[:70]} · {n} kata, Inggris {kata(en)} kata, {sar.buang + salah} kalimat dibuang")
    return {"id": b["id"], "c": b["kategori"], "t": t, "e": e, "tg": topik, "body": rapi(bagian), "body_en": rapi(en), "kepala": {"en": kep}, "gambar": [satu(g)[:260] for g in r.get("gambar") or []][:2], "pn": b.get("s") or 0, "ck": 1, "refs": [{"n": x["n"], "u": x["u"]} for x in b["refs"]], "kata": n}, ""
