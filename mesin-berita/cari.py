#!/usr/bin/env python3
"""Pencari berita Media Bahari per menu: RSS -> dipilah ke menu situs -> buang yang sudah tayang (judul mirip / tautan sama) -> isi sumber.

Pemilik, 28 Des 2026: „masih banyak menu2 topik yg masih kosong, setiap hari minimal 2 berita di setiap menu“. Menu dibaca dari situsnya
sendiri. Tiap giliran menghitung berita yang sudah tayang hari ini (WIB) di setiap menu dan hanya mencari kekurangannya:
giliran pagi 1 per menu, siang/malam sampai 2 per menu (env PER_MENU menggantinya). Menu yang paling kosong didahulukan.
Naskah yang sudah ditulis pusat (ulyah.com, pusat/) diambil lebih dulu; berita yang sama tidak ditulis dua kali.
Tanpa Workers AI dan tanpa Kaggle: pemilahan memakai kata kunci dan rubrik asal; model penulis memeriksa ulang kelayakannya."""
import collections, concurrent.futures as cf, datetime as dt, email.utils, html, json, os, re, urllib.request
from xml.etree import ElementTree as ET

SITUS = os.environ.get("SITUS") or "https://media-bahari.pages.dev"
PUSAT = os.environ.get("PUSAT_NASKAH", "https://raw.githubusercontent.com/p2nshooter/ulyah.com/main/pusat/naskah/bahari")
WIB = dt.timezone(dt.timedelta(hours=7))
KINI = dt.datetime.now(WIB)
TARGET = int(os.environ.get("PER_MENU") or (2 if not PUSAT or KINI.hour >= 12 else 1))
JUMLAH = int(os.environ.get("JUMLAH") or 0)  # batas berita per giliran; 0 = secukupnya
BAWAAN = ["Nasional", "Bahari", "Daerah", "Layanan Publik", "Suara Warga", "Politik", "Ekonomi", "Internasional", "Olahraga", "Teknologi", "Gaya Hidup"]

ANTARA = "https://www.antaranews.com/rss/{}.xml"
BIRO = "jabar jateng jatim jogja banten lampung sumut aceh kepri babel kalbar bali mataram kupang makassar manado sulteng ambon papua".split()
# (media, umpan, rubrik asalnya; "" = campuran, "Laut" = media maritim berbahasa Inggris)
FEEDS = [("Antara", ANTARA.format("terkini"), ""), ("Antara", ANTARA.format("top-news"), "Nasional"), ("Antara", ANTARA.format("humaniora"), "Nasional"),
         ("Antara", ANTARA.format("politik"), "Politik"), ("Antara", ANTARA.format("ekonomi"), "Ekonomi"), ("Antara", ANTARA.format("ekonomi-bisnis"), "Ekonomi"),
         ("Antara", ANTARA.format("olahraga"), "Olahraga"), ("Antara", ANTARA.format("tekno"), "Teknologi"), ("Antara", ANTARA.format("lifestyle"), "Gaya Hidup"),
         ("Antara", ANTARA.format("metro"), "Daerah"), ("Antara", ANTARA.format("dunia"), "Internasional"),
         *[("Antara", f"https://{b}.antaranews.com/rss/terkini.xml", "Daerah") for b in BIRO],
         *[("CNN Indonesia", f"https://www.cnnindonesia.com/{r}/rss", k) for r, k in (("nasional", "Nasional"), ("internasional", "Internasional"),
           ("ekonomi", "Ekonomi"), ("olahraga", "Olahraga"), ("teknologi", "Teknologi"), ("gaya-hidup", "Gaya Hidup"))],
         *[("Republika", f"https://www.republika.co.id/rss/{r}", k) for r, k in (("nasional", "Nasional"), ("daerah", "Daerah"), ("ekonomi", "Ekonomi"))],
         ("Media Indonesia", "https://mediaindonesia.com/feed", ""), ("SINDOnews", "https://www.sindonews.com/feed", ""),
         ("Tempo", "https://rss.tempo.co/nasional", "Nasional"), ("BBC Indonesia", "https://feeds.bbci.co.uk/indonesia/rss.xml", ""),
         ("gCaptain", "https://gcaptain.com/feed/", "Laut"), ("Splash247", "https://splash247.com/feed/", "Laut"),
         ("The Maritime Executive", "https://maritime-executive.com/articles.rss", "Laut"),
         ("Hellenic Shipping News", "https://www.hellenicshippingnews.com/feed/", "Laut")]
LAUT = re.compile(r"\b(laut\w*|kelautan|kapal|pelabuhan|nelayan|maritim|perikanan|bahari|pesisir|pelayaran|penyeberangan|dermaga|selat|samudra|samudera|gelombang tinggi|perairan|bakamla|kkp|tni al|asdp|pelni|pelindo|syahbandar|ikan|tambak|terumbu|mangrove|garam|rumput laut|lobster|tuna|udang|ship\w*|vessel|port|maritime|seafarer|fishing|tanker|navy|offshore)\b", re.I)
PUBLIK = re.compile(r"\b(layanan|pelayanan|bpjs|puskesmas|rsud|samsat|e-?ktp|adminduk|disdukcapil|tiket|kereta|krl|mrt|lrt|transjakarta|damri|penyeberangan|ferizy|asdp|pelni|mudik|arus balik|jalan tol|bansos|bantuan sosial|pdam|pln|posko|pengaduan|imunisasi|makan bergizi|antrean|subsidi|pajak kendaraan|paspor|imigrasi|cuaca|bmkg|hujan lebat|peringatan dini|penerbangan tambahan|penumpang)\b", re.I)
WARGA = re.compile(r"\b(warga|petani|nelayan|pedagang|buruh|pengungsi|penyintas|relawan|pemuda|mahasiswa|pelajar|ibu-ibu|desa|kampung)\b", re.I)
SUARA = re.compile(r"\b(keluh\w*|mengeluh\w*|harap\w*|berharap|minta|meminta|usul\w*|aspirasi|protes|menolak|tolak|gotong royong|swadaya|kerja bakti|bantu|membantu|rela|kisah|cerita|antusias|khawatir|resah|gelar|rayakan|bersih-bersih|bangkit)\b", re.I)
POLITIK = re.compile(r"\b(dpr|dprd|mpr|dpd|presiden|wapres|menteri|mendagri|menko|kabinet|partai|parpol|pemilu|pilkada|pilpres|kpu|bawaslu|ruu|undang-undang|perppu|koalisi|fraksi|legislat\w+|istana|mahkamah konstitusi|golkar|pdip|pdi-p|gerindra|pks|pkb|demokrat|nasdem|psi|ppp|prabowo|gibran)\b", re.I)
OLAHRAGA = re.compile(r"\b(fc|liga\w*|gol|skor|pelatih|timnas|persi[a-z]{1,4}|persebaya|arema|psm|psim|psis|psbs|bali united|motogp|moto[23]|formula 1|f1|bulu ?tangkis|badminton|tenis|voli|basket|nba|atlet|piala|klasemen|laga|striker|pembalap|sepak ?bola|futsal|sea games|asian games|olimpiade|ufc|petinju|chelsea|arsenal|liverpool|manchester|barcelona|madrid|juventus|imbang)\b|\b\d-\d\b", re.I)
KOTA = ("aceh medan batam pekanbaru padang jambi palembang bengkulu lampung bangka belitung natuna riau tangerang banten cilegon bogor depok bekasi bandung cirebon karawang sukabumi garut "
        "tasikmalaya indramayu subang cianjur semarang surakarta pekalongan demak jepara cilacap banyumas brebes yogyakarta sleman bantul gunungkidul surabaya malang sidoarjo gresik "
        "lamongan tuban madura sumenep banyuwangi jember kediri madiun blitar lumajang probolinggo bali denpasar badung gianyar buleleng lombok mataram sumbawa flores kupang manggarai sikka "
        "pontianak singkawang sambas ketapang palangka banjarmasin samarinda balikpapan tarakan nunukan makassar maros gowa parepare palopo toraja kendari buton wakatobi palu donggala poso morowali "
        "gorontalo manado bitung minahasa sangihe talaud ternate tidore halmahera ambon maluku jayapura merauke timika nabire wamena biak sorong manokwari fakfak kaimana papua sulawesi "
        "kalimantan sumatera ntt ntb jabar jateng jatim diy sulsel sulteng sulut sultra kalbar kalteng kalsel kaltim kaltara sumut sumbar sumsel kepri babel").split()
DAERAH = re.compile(r"\b(pemkab|pemkot|pemprov|pemda|bupati|wali ?kota|gubernur|wagub|kabupaten|kecamatan|bpbd|" + "|".join(KOTA) + r")\b", re.I)
EKONOMI = re.compile(r"\b(harga|rupiah|ekonomi|bisnis|umkm|investasi|investor|saham|ihsg|bank|pajak|ekspor|impor|industri|perdagangan|pasar|inflasi|apbn|subsidi|anggaran|emas|minyak|bbm|pertamina|usaha|produk|produksi|upah|ump|triliun|miliar|dagang|kredit|pnbp|devisa|tarif|bumn|panen|beras|pangan|wisatawan)\b", re.I)
HIBURAN = re.compile(r"\b(konser|film|drama|lagu|album|musik|musisi|aktor|aktris|penyanyi|k-?pop|bts|blackpink|festival|kuliner|resep|wisata|fesyen|fashion)\b", re.I)
TOLAK = re.compile(r"sponsored|webinar|podcast|bunuh diri|perkosa|pencabulan|cabul|asusila|mutilasi|pelecehan|suicide|\brape\b|zodiak|horoskop|shio|\bpromo|diskon|kode redeem|streaming|link nonton|jadwal (?:tv|siaran|sholat|salat|imsak)|prediksi skor|togel|\bjudi|narkoba|sabu|pembunuh|dibunuh|membunuh|tersangka|terdakwa|korupsi|\bott\b|penipu|selingkuh|\bcerai|perceraian|\bseks|telanjang|foto:|video:|infografis|quiz|kuis|jenazah|mayat|sidang|pidana|ditangkap|tangkap|penjara|vonis|dakwa|aniaya|tawuran|begal|curanmor|maling|pencuri|rampok|hoaks|skandal|artis|selebrit|mantan (?:istri|suami|pacar)|kejagung|kejaksaan|kaja?ti\b|kejati|\bkpk\b|kasus silva", re.I)
KHUSUS = {"Bahari", "Layanan Publik", "Suara Warga", "Politik"}  # ditentukan isi berita, bukan rubrik asalnya
STOP = set("yang dengan untuk dari pada akan dalam oleh juga tidak bisa para atau agar saat setelah hingga sebagai kata ujar jadi usai soal with from that this have will after over into says said".split())
UMUM = set("menurut kepala indonesia jawa timur barat tengah utara selatan pulau perairan kapal laut pemerintah kementerian minggu senin selasa rabu kamis jumat sabtu desember januari tahun baru namun sementara selain dalam saat pihak menurutnya mereka kami kita akan sejumlah sebelumnya kemudian adapun bahkan meski karena untuk dengan pada atau yang ini itu presiden menteri kabupaten kota provinsi jakarta antara the and for with from that this".split())


def get(url, t=20):
    h = {"user-agent": "Mozilla/5.0 (compatible; MediaBahariBot/1.0)"}
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=t) as r:
        return r.read()


def bersih(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(s or "")))).strip()
def kata(s): return {w for w in re.findall(r"[a-z]{4,}", s.lower()) if w not in STOP}
def mirip(a, b): return len(a & b) >= 3 and len(a & b) / len(a | b) >= 0.25
def nama_diri(t): return {w.lower() for w in re.findall(r"\b[A-Z][A-Za-z]{2,}\b", t or "")} - UMUM
def sama(x, y): return len(x & y) >= 4 and len(x & y) / max(1, min(len(x), len(y))) >= 0.4


def menu_situs():
    """Menu berita yang sedang tampil di situs (admin bisa mengubahnya)."""
    try:
        nav = re.search(r"(?s)<nav>.*?</nav>", get(SITUS + "/").decode("utf-8", "replace")).group(0)
        m = [bersih(t) for u, t in re.findall(r'<a href="(/[a-z0-9-]+)"[^>]*>([^<]+)</a>', nav) if u != "/galeri"]
        return m or BAWAAN
    except Exception as e:
        print("menu situs tidak terbaca:", type(e).__name__)
        return BAWAAN


def umpan(f):
    nama, url, rubrik = f
    try: akar = ET.fromstring(get(url).strip())
    except Exception as e: return [f"feed gagal: {nama} {rubrik} {type(e).__name__}"]
    hasil = []
    for x in list(akar.iter("item"))[:60]:
        judul, link = bersih(x.findtext("title")), (x.findtext("link") or "").strip()
        try: umur = (KINI - email.utils.parsedate_to_datetime(x.findtext("pubDate"))).total_seconds() / 3600
        except Exception: umur = 24
        if umur <= 48 and judul and re.match(r"https?://", link) and not TOLAK.search(judul):
            hasil.append({"n": nama, "u": link, "judul": judul, "desk": bersih(x.findtext("description"))[:600], "r": rubrik, "umur": umur})
    return hasil


def cocok(it):
    """Menu yang pantas untuk satu berita, dengan bobot (makin besar makin pas)."""
    j, d = it["judul"], it["desk"][:250]
    if it["r"] == "Laut":
        return {"Internasional": 2, "Bahari": 1}
    if it["r"] == "Olahraga" or (it["r"] not in {"Gaya Hidup", "Teknologi"} and OLAHRAGA.search(j)):
        return {"Olahraga": 2}
    if it["r"] in {"Gaya Hidup", "Teknologi", "Internasional"}:
        if PUBLIK.search(j) and re.search(r"cuaca|bmkg|hujan|gempa|peringatan dini", j, re.I): return {"Layanan Publik": 3}
        return {it["r"]: 2, **({"Bahari": 3} if LAUT.search(j) else {})}
    # Biro daerah juga memuat berita pusat: rubrik Daerah hanya untuk judul yang memang menyebut daerah atau pemerintah daerah.
    m = {it["r"]: 2} if it["r"] and it["r"] != "Daerah" else {}
    if HIBURAN.search(j) and not re.search(r"tewas|insiden|kecelakaan|luka|korban", j, re.I): m = {"Gaya Hidup": 1}
    elif it["r"] == "Ekonomi" and not EKONOMI.search(j): m = {"Nasional": 1}
    if it["r"] in {"Daerah", ""} and DAERAH.search(j): m["Daerah"] = 3
    if LAUT.search(j): m["Bahari"] = 4
    elif LAUT.search(d): m["Bahari"] = 1
    if PUBLIK.search(j): m["Layanan Publik"] = 3
    if WARGA.search(j) and SUARA.search(j): m["Suara Warga"] = 4
    elif WARGA.search(j) or (WARGA.search(d) and SUARA.search(j)): m["Suara Warga"] = 1
    if POLITIK.search(j): m["Politik"] = 3
    if not it["r"] and not m: m["Nasional"] = 1
    return m


def isi(it):
    try: h = get(it["u"], 10).decode("utf-8", "replace")
    except Exception: return it["desk"]
    h = re.sub(r"(?is)<(script|style|nav|footer|aside|header)\b.*?</\1>", " ", h)
    ps = [bersih(p) for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", h)]
    ps = [p for p in ps if len(p) > 60 and not re.search(r"baca juga|copyright|hak cipta|pewarta:|advertisement|subscribe|newsletter|cookie|dilarang keras", p, re.I)]
    t = " ".join(dict.fromkeys(ps)).split()
    return " ".join(t[:800]) if len(t) > 60 else it["desk"]


def hari_ini(x):
    try: return dt.datetime.fromisoformat(str(x["d"]).replace("Z", "+00:00")).astimezone(WIB).date() == KINI.date()
    except Exception: return False


def dari_pusat(sudah, perlu):
    """Naskah jadi dari pusat yang belum tayang, sebanyak yang dibutuhkan tiap menu."""
    if not PUSAT: return []  # pusat sendiri yang sedang mencari bahan
    url, judul, hasil, n = {x.get("u") for x in sudah}, [kata(x.get("t", "")) for x in sudah], [], collections.Counter()
    try:
        for i in json.loads(get(f"{PUSAT}/antrean.json")).get("naskah", []):
            if len(hasil) == 24 or not re.fullmatch(r"[\w-]+", i): continue
            a = json.loads(get(f"{PUSAT}/{i}.json"))
            k, m = kata(a["t"]), a.get("c")
            if n[m] >= perlu.get(m, 0) or a["refs"][0]["u"] in url or any(mirip(k, j) for j in judul): continue
            hasil.append(a); url.add(a["refs"][0]["u"]); judul.append(k); n[m] += 1
    except Exception as e: print("pusat:", type(e).__name__, getattr(e, "code", ""))
    return hasil


def utama():
    sudah = json.load(open("sudah.json")) if os.path.exists("sudah.json") else []
    menu = menu_situs()
    # Pusat menulis untuk stok (dihitung dari antreannya); mesin di Colab mengisi kekurangan hari ini di situs.
    ada = collections.Counter(x["c"] for x in sudah if x.get("c") and (x.get("antre") if not PUSAT else x.get("s", "published") == "published" and hari_ini(x)))
    total = collections.Counter(x["c"] for x in sudah if x.get("c"))
    perlu = {m: max(0, TARGET - ada[m]) for m in menu}
    print("target per menu:", TARGET, "· sudah:", {m: ada[m] for m in menu})
    if not any(perlu.values()):
        json.dump([], open("briefs.json", "w")); print("semua menu sudah cukup"); return 0
    siap = dari_pusat(sudah, perlu)
    print("naskah siap dari pusat:", len(siap), dict(collections.Counter(a["c"] for a in siap)))
    sudah += [{"t": a["t"], "e": a["e"], "u": r["u"]} for a in siap for r in a["refs"]]
    sisa = {m: perlu[m] - sum(a["c"] == m for a in siap) for m in menu}

    lama_u, lama_k, nama_lama = {x.get("u") for x in sudah}, [kata(x.get("t", "")) for x in sudah], [nama_diri(x.get("e", "")) for x in sudah]
    semua, klaster = [], []
    with cf.ThreadPoolExecutor(12) as ex:
        for h in ex.map(umpan, FEEDS):
            semua += [x for x in h if isinstance(x, dict)]
            for x in h:
                if isinstance(x, str): print(x)
    semua = list({x["u"]: x for x in reversed(semua)}.values())[::-1]
    for it in semua:
        k = kata(it["judul"])
        c = next((c for c in klaster if mirip(k, c["k"])), None)
        if c: c["it"].append(it)
        else: klaster.append({"k": k, "it": [it]})
    klaster = [c for c in klaster if not any(i["u"] in lama_u for i in c["it"]) and not any(mirip(c["k"], k) for k in lama_k)]
    for c in klaster:
        c["m"] = collections.Counter()
        for i in c["it"]:
            for m, b in cocok(i).items(): c["m"][m] = max(c["m"][m], b)
        c["skor"] = 3 * len({i["n"] for i in c["it"]}) + min(len(c["it"]), 4) - min(i["umur"] for i in c["it"]) / 12
    kosa = {m: re.compile(r"\b(" + "|".join(map(re.escape, kata(m) or {m.lower()})) + r")\w*\b", re.I) for m in menu if m not in BAWAAN}  # menu baru buatan admin
    def nilai(c, m):
        if m in kosa: return 3 + c["skor"] if any(kosa[m].search(i["judul"]) for i in c["it"]) else None
        return 4 * c["m"][m] + c["skor"] if c["m"][m] else None

    # Isi calon terbaik setiap menu diambil sekaligus, supaya pencarian selesai dalam hitungan detik.
    calon = {i["u"]: i for m in menu for c in sorted((c for c in klaster if nilai(c, m) is not None), key=lambda c: -nilai(c, m))[:12] for i in c["it"][:3]}
    with cf.ThreadPoolExecutor(24) as ex: teks_isi = dict(zip(calon, ex.map(isi, calon.values())))
    def ambil_isi(it):
        if it["u"] not in teks_isi: teks_isi[it["u"]] = isi(it)
        return teks_isi[it["u"]]

    dipakai, briefs = set(), []
    def ambil(m, cadangan):
        """Berita terbaik berikutnya untuk menu m yang sumbernya cukup panjang; peristiwa yang sama tidak diambil dua kali."""
        # Sumber yang pendek (di bawah 350 kata) hanya dipakai bila tidak ada yang lebih lengkap.
        def panjang(c):
            per = collections.Counter()
            for i in c["it"]: per[i["n"]] = max(per[i["n"]], len(teks_isi.get(i["u"], "").split()))
            return sum(per.values())
        urut = sorted((c for c in klaster if id(c) not in dipakai and nilai(c, m) is not None), key=lambda c: (panjang(c) < 350, -nilai(c, m)))
        if m not in KHUSUS:  # berita umum yang lebih pas di menu khusus ditinggal untuk menu itu selama menu itu masih kurang
            urut.sort(key=lambda c: any(c["m"][k] >= 3 and sisa.get(k, 0) > 0 for k in KHUSUS))
        for c in urut[:16]:
            dipakai.add(id(c))
            if any(len(c["k"] & kata(" ".join(r["judul"] for r in b["refs"]))) >= 3 for b in briefs): continue
            if any(sama(nama_diri(" ".join(i["desk"] for i in c["it"])), j) for j in nama_lama): continue
            refs, media = [], set()
            for it in c["it"] + [x for x in semua if len(kata(x["judul"]) & c["k"]) >= 3 and len(kata(x["judul"]) & c["k"]) / len(kata(x["judul"]) | c["k"]) >= 0.18]:
                if it["n"] in media or len(refs) == 4: continue
                teks = ambil_isi(it)
                if len(teks.split()) >= 40: refs.append({"n": it["n"], "u": it["u"], "judul": it["judul"], "teks": teks}); media.add(it["n"])
            if sum(len(r["teks"].split()) for r in refs) < 220: continue
            n1 = nama_diri(" ".join(" ".join(r["teks"].split()[:250]) for r in refs))
            if any(sama(n1, b["nama"]) for b in briefs) or any(sama(n1, j) for j in nama_lama): continue
            briefs.append({"kategori": m, "jatah": perlu[m], "cadangan": cadangan, "refs": refs, "nama": n1})
            return True
        return False

    # Menu yang paling sedikit isinya dulu, satu per menu tiap putaran; di akhir satu cadangan per menu bila modelnya menolak sebuah berita.
    urutan = sorted((m for m in menu if sisa[m] > 0), key=lambda m: (total[m], -sisa[m]))
    batas = JUMLAH or 99
    for putaran in range(max([sisa[m] for m in urutan], default=0)):
        for m in urutan:
            if sisa[m] > putaran and len(briefs) < batas and not ambil(m, False): print("kurang bahan:", m)
    for m in urutan:
        if len(briefs) < batas + 6 and (not JUMLAH or any(b["kategori"] == m for b in briefs)): ambil(m, True)
    for b in briefs: b.pop("nama")
    json.dump([{"siap": a} for a in siap] + briefs, open("briefs.json", "w"), ensure_ascii=False)
    print("topik:", len(briefs), "· utama per menu:", dict(collections.Counter(b["kategori"] for b in briefs if not b["cadangan"])))
    for b in briefs: print(("  cadangan " if b["cadangan"] else "  ") + b["kategori"], "|", b["refs"][0]["judul"][:80], "|", "+".join(r["n"] for r in b["refs"]), sum(len(r["teks"].split()) for r in b["refs"]), "kata")
    return len(siap) + sum(not b["cadangan"] for b in briefs)


if __name__ == "__main__":
    n = utama()
    if os.environ.get("GITHUB_OUTPUT"): open(os.environ["GITHUB_OUTPUT"], "a").write(f"jumlah={n}\n")
