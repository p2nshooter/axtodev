#!/usr/bin/env python3
"""Perancang berita Media Bahari: memilih topik yang paling hangat dan viral di dunia untuk setiap menu, lalu menyiapkan bahannya.

Pemilik, 28–29 Des 2026: „Pastikan ada perancangnya, berita apa saja terkini yg lg hot dan viral setiap menu“ · „berita jgn hanya mengambil
dari Indonesia … ambil dr berita manapun, tp cantumnkan sumbernya“ · target 100 berita sehari. Semuanya otomatis dan gratis, di CPU GitHub Actions:

  1. sinyal     umpan RSS media Indonesia dan dunia, daftar terpopuler, Google Trends banyak negara, halaman Wikipedia yang paling banyak dibuka
  2. peristiwa  judul yang membahas hal sama digabung; makin banyak media, makin dicari, makin baru -> nilai hangat 0-100
  3. redaktur   model bahasa (jatah gratis Workers AI) menentukan menu, layak tidaknya, dan sudut tulisan; tanpa model dipakai kata kunci
  4. rencana    kekurangan hari ini per menu (target diatur di portal) -> topik utama + cadangan, disimpan ke mesin/rencana.json
  5. bahan      isi lengkap tiga sampai enam sumber per topik + latar dari Wikipedia -> briefs.json untuk penulis

Menu, target, dan nama situs dibaca dari pengaturan portal; tidak ada yang ditulis mati di sini selain nilai bawaan."""
import collections, concurrent.futures as cf, datetime as dt, email.utils, html, itertools, json, math, os, re, threading, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from xml.etree import ElementTree as ET

import awan, pena, portal

WIB = dt.timezone(dt.timedelta(hours=7))
KINI = dt.datetime.now(WIB)
AGEN = "Mozilla/5.0 (compatible; MediaBahariBot/1.0; +https://mediabahari.id)"
JAM = [(1, 0), (4, 0), (7, 0), (10, 0), (13, 0), (16, 0), (19, 0)]  # awal tiap giliran (WIB, ops/jam.mjs); setiap giliran menaikkan jatah harian, yang tertinggal ditambal giliran berikutnya; pukul 22 hanya menambal
MIN_BAHAN = 550  # kata dari media, belum termasuk latar Wikipedia; di bawah ini beritanya akan berisi pengisi
LEBIH = 1.1  # rencana sedikit di atas target, karena sebagian topik gugur saat ditulis
BAWAAN = ["Nasional", "Bahari", "Daerah", "Layanan Publik", "Suara Warga", "Politik", "Ekonomi", "Internasional", "Olahraga", "Teknologi", "Gaya Hidup"]
RUBRIK = {"Nasional": "peristiwa dan kebijakan nasional Indonesia yang menyangkut orang banyak (bukan peristiwa luar negeri)",
          "Bahari": "laut, kapal, pelabuhan, pelayaran, nelayan, perikanan, pesisir, dan keselamatan di laut, di seluruh dunia",
          "Daerah": "kabar satu kota, provinsi, negara bagian, atau daerah, di Indonesia maupun di negara lain",
          "Layanan Publik": "kesehatan masyarakat, transportasi umum, penerbangan, sekolah, administrasi, bantuan sosial, listrik, air, jalan, dan peringatan cuaca, di negara mana pun",
          "Suara Warga": "keluhan, harapan, usulan, kisah, prakarsa, dan gotong royong warga biasa, di negara mana pun",
          "Politik": "presiden, kabinet, parlemen, partai, pemilu, dan diplomasi, di negara mana pun",
          "Ekonomi": "harga, usaha, perdagangan, keuangan, pangan, energi, dan pekerjaan, di Indonesia dan dunia", "Internasional": "peristiwa dunia di luar Indonesia",
          "Olahraga": "pertandingan, atlet, klub, dan pembinaan olahraga di seluruh dunia", "Teknologi": "internet, gawai, aplikasi, kecerdasan buatan, antariksa, dan sains",
          "Gaya Hidup": "kesehatan sehari-hari, keluarga, budaya, musik, film, wisata, dan kuliner di seluruh dunia"}
# dari tiga berita berurutan, berapa yang diambil dari luar Indonesia (menu lain: 2)
DUNIA = {"Nasional": 0, "Daerah": 1, "Internasional": 3}

ANTARA = "https://www.antaranews.com/rss/{}.xml"
BIRO = "jabar jateng jatim jogja banten lampung sumut aceh kepri babel kalbar bali mataram kupang makassar manado sulteng ambon papua sumbar sumsel riau jambi bengkulu kalsel kaltim kalteng sultra gorontalo".split()
# (media, umpan, rubrik asalnya; "" = campuran, "Laut" = media maritim)
FEEDS = [*[("Antara", ANTARA.format(r), k) for r, k in (("terkini", ""), ("top-news", "Nasional"), ("humaniora", "Nasional"), ("politik", "Politik"), ("ekonomi", "Ekonomi"),
           ("ekonomi-bisnis", "Ekonomi"), ("olahraga", "Olahraga"), ("tekno", "Teknologi"), ("lifestyle", "Gaya Hidup"), ("hiburan", "Gaya Hidup"), ("otomotif", "Teknologi"),
           ("metro", "Daerah"), ("dunia", "Internasional"))],
         *[("Antara", f"https://{b}.antaranews.com/rss/terkini.xml", "Daerah") for b in BIRO],
         *[("CNN Indonesia", f"https://www.cnnindonesia.com/{r}/rss", k) for r, k in (("nasional", "Nasional"), ("internasional", "Internasional"),
           ("ekonomi", "Ekonomi"), ("olahraga", "Olahraga"), ("teknologi", "Teknologi"), ("gaya-hidup", "Gaya Hidup"))],
         *[("detikcom", f"https://{r}.detik.com/rss", k) for r, k in (("news", ""), ("finance", "Ekonomi"), ("sport", "Olahraga"), ("inet", "Teknologi"), ("health", "Gaya Hidup"), ("travel", "Gaya Hidup"))],
         *[("CNBC Indonesia", f"https://www.cnbcindonesia.com/{r}/rss", k) for r, k in (("news", ""), ("tech", "Teknologi"), ("market", "Ekonomi"))],
         *[("Republika", f"https://www.republika.co.id/rss/{r}", k) for r, k in (("nasional", "Nasional"), ("daerah", "Daerah"), ("ekonomi", "Ekonomi"))],
         ("Media Indonesia", "https://mediaindonesia.com/feed", ""), ("SINDOnews", "https://www.sindonews.com/feed", ""), ("Viva", "https://www.viva.co.id/get/all", ""),
         ("iNews", "https://www.inews.id/feed", ""), ("Okezone", "https://sindikasi.okezone.com/index.php/rss/0/RSS2.0", ""), ("VOI", "https://voi.id/rss", ""),
         ("Tempo", "https://rss.tempo.co/nasional", "Nasional"), ("Tempo", "https://rss.tempo.co/", ""), ("BBC Indonesia", "https://feeds.bbci.co.uk/indonesia/rss.xml", ""),
         ("Mongabay Indonesia", "https://mongabay.co.id/feed/", ""), ("Maritim News", "https://maritimnews.com/feed/", "Laut"),
         ("gCaptain", "https://gcaptain.com/feed/", "Laut"), ("Splash247", "https://splash247.com/feed/", "Laut"),
         ("The Maritime Executive", "https://maritime-executive.com/articles.rss", "Laut"), ("Hellenic Shipping News", "https://www.hellenicshippingnews.com/feed/", "Laut")]
# media dunia: (media, umpan, menu asalnya)
BBC, GUARDIAN = "https://feeds.bbci.co.uk/{}/rss.xml", "https://www.theguardian.com/{}/rss"
FEEDS_DUNIA = [*[("BBC", BBC.format(r), k) for r, k in (("news/world", ""), ("news/world/asia", ""), ("news/world/africa", ""), ("news/world/latin_america", ""), ("news/world/middle_east", ""), ("news/world/europe", ""), ("news/business", "Ekonomi"),
                 ("news/technology", "Teknologi"), ("news/science_and_environment", "Teknologi"), ("news/health", "Layanan Publik"), ("news/entertainment_and_arts", "Gaya Hidup"), ("sport", "Olahraga"), ("sport/football", "Olahraga"))],
               *[("The Guardian", GUARDIAN.format(r), k) for r, k in (("world", ""), ("business", "Ekonomi"), ("technology", "Teknologi"), ("sport", "Olahraga"), ("environment", ""), ("science", "Teknologi"), ("society", "Layanan Publik"),
                 ("global-development", "Suara Warga"), ("travel", "Gaya Hidup"), ("food", "Gaya Hidup"), ("music", "Gaya Hidup"), ("film", "Gaya Hidup"), ("australia-news", ""))],
               ("DW", "https://rss.dw.com/rdf/rss-en-all", ""), ("France 24", "https://www.france24.com/en/rss", ""), ("UN News", "https://news.un.org/feed/subscribe/en/news/all/rss.xml", ""),
               ("NPR", "https://feeds.npr.org/1004/rss.xml", ""), ("NPR", "https://feeds.npr.org/1128/rss.xml", "Layanan Publik"), ("CNA", "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml", ""),
               ("CNA", "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511", ""), ("CNA", "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6936", "Ekonomi"),
               ("The Straits Times", "https://www.straitstimes.com/news/world/rss.xml", ""), ("The Straits Times", "https://www.straitstimes.com/news/asia/rss.xml", ""), ("Yonhap", "https://en.yna.co.kr/RSS/news.xml", ""),
               ("The Hindu", "https://www.thehindu.com/news/international/feeder/default.rss", ""), ("The Hindu", "https://www.thehindu.com/news/national/feeder/default.rss", ""), ("The Hindu", "https://www.thehindu.com/business/feeder/default.rss", "Ekonomi"),
               ("SCMP", "https://www.scmp.com/rss/91/feed", ""), ("SCMP", "https://www.scmp.com/rss/4/feed", ""), ("Euronews", "https://www.euronews.com/rss", ""), ("El País", "https://feeds.elpais.com/mrss-s/pages/ep/site/english.elpais.com/portada", ""),
               ("MercoPress", "https://en.mercopress.com/rss/", ""), ("Buenos Aires Times", "https://www.batimes.com.ar/feed", ""), ("Gulf News", "https://gulfnews.com/stories.rss", ""), ("allAfrica", "https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf", ""),
               ("Africanews", "https://www.africanews.com/feed/rss", ""), ("ABC News Australia", "https://www.abc.net.au/news/feed/51120/rss.xml", ""), ("The Japan Times", "https://www.japantimes.co.jp/feed/", ""), ("CGTN", "https://www.cgtn.com/subscribe/rss/section/world.xml", ""),
               ("ESPN", "https://www.espn.com/espn/rss/news", "Olahraga"), ("Autosport", "https://www.autosport.com/rss/f1/news/", "Olahraga"), ("Motorsport.com", "https://www.motorsport.com/rss/motogp/news/", "Olahraga"),
               ("TechCrunch", "https://techcrunch.com/feed/", "Teknologi"), ("The Verge", "https://www.theverge.com/rss/index.xml", "Teknologi"), ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/index", "Teknologi"), ("Engadget", "https://www.engadget.com/rss.xml", "Teknologi"),
               ("Phys.org", "https://phys.org/rss-feed/", "Teknologi"), ("ScienceDaily", "https://www.sciencedaily.com/rss/top.xml", "Teknologi"), ("NASA", "https://www.nasa.gov/feed/", "Teknologi"), ("Mongabay", "https://news.mongabay.com/feed/", ""),
               ("The Conversation", "https://theconversation.com/global/home-page.atom", ""), ("Global Voices", "https://globalvoices.org/feed/", "Suara Warga"), ("Variety", "https://variety.com/feed/", "Gaya Hidup")]
POPULER = [("detikcom", "https://www.detik.com/terpopuler"), ("Kompas.com", "https://indeks.kompas.com/terpopuler"), ("Antara", "https://www.antaranews.com/terpopuler"),
           ("SINDOnews", "https://www.sindonews.com/populer"), ("Suara.com", "https://www.suara.com/terpopuler")]

LAUT = re.compile(r"\b(laut\w*|kelautan|kapal|pelabuhan|nelayan|maritim|perikanan|bahari|pesisir|pelayaran|penyeberangan|dermaga|selat|samudra|samudera|gelombang tinggi|perairan|bakamla|kkp|tni al|asdp|pelni|pelindo|syahbandar|tambak|terumbu|mangrove|rumput laut|lobster|tuna|udang|paus|hiu|ship\w*|vessel|port|maritime|seafarer|fishing|tanker|navy|offshore|ferry)\b", re.I)
PUBLIK = re.compile(r"\b(layanan|pelayanan|bpjs|puskesmas|rsud|rumah sakit|samsat|e-?ktp|adminduk|disdukcapil|tiket|kereta|krl|mrt|lrt|transjakarta|bus|damri|penyeberangan|ferizy|asdp|pelni|mudik|arus balik|jalan tol|bansos|bantuan sosial|pdam|pln|posko|pengaduan|imunisasi|makan bergizi|antrean|subsidi|pajak kendaraan|paspor|imigrasi|cuaca|bmkg|hujan lebat|peringatan dini|penerbangan|penumpang|gratis)\b", re.I)
WARGA = re.compile(r"\b(warga|petani|nelayan|pedagang|buruh|pengungsi|penyintas|relawan|pemuda|mahasiswa|pelajar|guru|sopir|ojol|ibu-ibu|desa|kampung|masyarakat)\b", re.I)
SUARA = re.compile(r"\b(keluh\w*|mengeluh\w*|harap\w*|berharap|minta|meminta|usul\w*|aspirasi|protes|menolak|tolak|gotong royong|swadaya|kerja bakti|bantu|membantu|rela|kisah|cerita|antusias|khawatir|resah|gelar|rayakan|bersih-bersih|bangkit|curhat|donasi|galang)\b", re.I)
POLITIK = re.compile(r"\b(dpr|dprd|mpr|dpd|presiden|wapres|menteri|mendagri|menko|kabinet|partai|parpol|pemilu|pilkada|pilpres|kpu|bawaslu|ruu|undang-undang|perppu|koalisi|fraksi|legislat\w+|istana|mahkamah konstitusi|golkar|pdip|pdi-p|gerindra|pks|pkb|demokrat|nasdem|psi|ppp|prabowo|gibran)\b", re.I)
OLAHRAGA = re.compile(r"\b(fc|liga\w*|gol|skor|pelatih|timnas|persi[a-z]{1,4}|persebaya|arema|psm|psim|psis|psbs|bali united|motogp|moto[23]|formula 1|f1|bulu ?tangkis|badminton|tenis|voli|basket|nba|atlet|piala|klasemen|laga|striker|pembalap|sepak ?bola|futsal|sea games|asian games|olimpiade|ufc|petinju|chelsea|arsenal|liverpool|manchester|barcelona|madrid|juventus|imbang)\b|\b\d-\d\b", re.I)
KOTA = ("aceh medan batam pekanbaru padang jambi palembang bengkulu lampung bangka belitung natuna riau tangerang banten cilegon bogor depok bekasi bandung cirebon karawang sukabumi garut "
        "tasikmalaya indramayu subang cianjur semarang surakarta solo pekalongan demak jepara cilacap banyumas brebes yogyakarta sleman bantul gunungkidul surabaya malang sidoarjo gresik "
        "lamongan tuban madura sumenep banyuwangi jember kediri madiun blitar lumajang probolinggo bali denpasar badung gianyar buleleng lombok mataram sumbawa flores kupang manggarai sikka "
        "pontianak singkawang sambas ketapang palangka banjarmasin samarinda balikpapan tarakan nunukan makassar maros gowa parepare palopo toraja kendari buton wakatobi palu donggala poso morowali "
        "gorontalo manado bitung minahasa sangihe talaud ternate tidore halmahera ambon maluku jayapura merauke timika nabire wamena biak sorong manokwari fakfak kaimana papua sulawesi "
        "kalimantan sumatera ntt ntb jabar jateng jatim diy sulsel sulteng sulut sultra kalbar kalteng kalsel kaltim kaltara sumut sumbar sumsel kepri babel").split()
DAERAH = re.compile(r"\b(pemkab|pemkot|pemprov|pemda|bupati|wali ?kota|gubernur|wagub|kabupaten|kecamatan|bpbd|" + "|".join(KOTA) + r")\b", re.I)
EKONOMI = re.compile(r"\b(harga|rupiah|ekonomi|bisnis|umkm|investasi|investor|saham|ihsg|bank|pajak|ekspor|impor|industri|perdagangan|pasar|inflasi|apbn|subsidi|anggaran|emas|minyak|bbm|pertamina|usaha|produk|produksi|upah|ump|triliun|miliar|dagang|kredit|pnbp|devisa|tarif|bumn|panen|beras|pangan|wisatawan)\b", re.I)
HIBURAN = re.compile(r"\b(konser|film|drama|lagu|album|musik|musisi|aktor|aktris|penyanyi|k-?pop|bts|blackpink|festival|kuliner|resep|wisata|fesyen|fashion|liburan)\b", re.I)
# tidak ditulis: konten dewasa, judi, gosip, tuduhan pidana terhadap orang bernama, iklan, jadwal siaran, dan judul yang bukan berita
TOLAK = re.compile(r"sponsored|webinar|podcast|bunuh diri|perkosa|pencabulan|cabul|asusila|mutilasi|pelecehan|suicide|\brape\b|zodiak|horoskop|shio|ramalan|\bpromo|diskon|voucher|kode redeem|streaming|link nonton|nonton gratis|jadwal (?:tv|siaran|sholat|salat|imsak)|waktu (?:sholat|salat)|niat (?:puasa|sholat|salat)|prediksi (?:skor|susunan)|togel|toto|\bjudi|slot|pinjol ilegal|narkoba|sabu|pembunuh|dibunuh|membunuh|tersangka|terdakwa|korupsi|\bott\b|penipu|selingkuh|\bcerai|perceraian|\bseks|telanjang|bugil|syur|foto:|video:|infografis|quiz|kuis|tts\b|jenazah|mayat|sidang|pidana|ditangkap|tangkap|penjara|vonis|dakwa|aniaya|tawuran|begal|curanmor|maling|pencuri|rampok|hoaks|skandal|selebrit|mantan (?:istri|suami|pacar)|kejagung|kejaksaan|kaja?ti\b|kejati|\bkpk\b|makar|teroris|daftar harga|harga hp|spesifikasi|cek fakta|terpopuler|top 5|\bquote|kata-kata|ucapan (?:natal|tahun baru)", re.I)
LAUT_EN = re.compile(r"\b(sea|seas|ocean|oceans|ship|ships|shipping|vessel|vessels|port|ports|maritime|marine|navy|naval|fishing|fishermen|fishers|ferry|tanker|coast|coastal|coastguard|coast guard|cargo|sailors?|seafarers?|submarine|boat|boats|whales?|coral|reef|island|offshore|canal|strait|lifeboat|cruise)\b", re.I)
PUBLIK_EN = re.compile(r"\b(health|hospitals?|nhs|vaccin\w*|outbreak|measles|cholera|flu|rail|railway|trains?|metro|airports?|airlines?|flights?|schools?|education|teachers?|housing|welfare|benefits|pensions?|water supply|power cuts?|blackouts?|electricity|weather|storms?|typhoon|cyclone|hurricane|heatwave|floods?|flooding|snow|earthquake|evacuat\w*|passports?|visas?|roads?|public transport)\b", re.I)
WARGA_EN = re.compile(r"\b(residents?|villagers?|farmers?|fishermen|workers|volunteers?|students?|families|community|communities|locals|protest\w*|activists?|refugees?|survivors?|mothers?|youth|indigenous|neighbou?rs?|campaigners?|petition)\b", re.I)
POLITIK_EN = re.compile(r"\b(president|prime minister|parliament|elections?|vote|voters|minister|government|opposition|senate|congress|party|coalition|sanctions|treaty|summit|diplomat\w*|referendum|cabinet|chancellor|lawmakers?|ceasefire|talks|white house|kremlin)\b", re.I)
EKONOMI_EN = re.compile(r"\b(econom\w+|inflation|markets?|shares|stocks|oil|trade|tariffs?|banks?|prices?|jobs|gdp|exports?|imports?|investment|investors|currency|budget|debt|sales|retail|factory|manufactur\w+|interest rates?|bitcoin|gold)\b", re.I)
OLAHRAGA_EN = re.compile(r"\b(football|premier league|cricket|tennis|nba|nfl|formula 1|f1|motogp|olympics?|world cup|champions league|coach|striker|goalkeeper|rugby|golf|boxing|ufc|marathon|championships?|grand prix|test match|midfielder|transfer window)\b", re.I)
DAERAH_EN = re.compile(r"\b(city|town|village|mayor|council|province|provincial|county|region|regional|state|district|governor|island)\b", re.I)
TOLAK_EN = re.compile(r"\b(murder\w*|rap(?:e|ed|ist)|sexual\w*|sex|porn\w*|p(?:a)?edophil\w*|child abuse|suicide|stabb\w+|serial killer|nude|onlyfans|betting|odds|horoscope|crossword|wordle|quiz|puzzles?|live updates?|podcast|newsletter|coupons?|promo codes?|best deals|deals? of the day|black friday|discounts?|in pictures|obituary|allegedly|alleged|charged with|arrested|jailed|sentenced|convicted|(?<!clinical )(?<!medical )(?<!human )trial|court hears|gossip|divorce|dating|affair|kill(?:s|ed)? (?:himself|herself)|how to watch|best \w+ (?:to buy|of 20\d\d)|recipes?|letters|opinion|editorial|cartoon|sponsored|advertorial|casino|gambling|drug (?:lord|dealer)|massacre|behead\w*|tortur\w*)\b|^(?:watch|video|live|photos?|listen)\b\s*[:|]|\breview(?:s|ed)?\s*(?:[:–—-]|$)", re.I)
STOP = set("yang dengan untuk dari pada akan dalam oleh juga tidak bisa para atau agar saat setelah hingga sebagai kata ujar jadi usai soal with from that this have will after over into says said lebih bukan masih sudah telah kini baru hari ini ada about their them they what when where which while would could should there these those being been were more than most some such only also other just like back down under again first last year years week days time people news world could than your year".split())
UMUM = set("menurut kepala indonesia jawa timur barat tengah utara selatan pulau perairan kapal laut pemerintah kementerian minggu senin selasa rabu kamis jumat sabtu desember januari tahun baru namun sementara selain dalam saat pihak menurutnya mereka kami kita akan sejumlah sebelumnya kemudian adapun bahkan meski karena untuk dengan pada atau yang ini itu presiden menteri kabupaten kota provinsi jakarta antara the and for with from that this".split())
BULAN_ID = dict(zip("jan feb mar apr mei jun jul agu sep okt nov des".split(), "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()))


def get(url, t=15, bhs="id,en;q=0.8"):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"user-agent": AGEN, "accept-language": bhs, "accept": "*/*"}), timeout=t) as r:
        return r.read(3_000_000)


_robot, _gembok = {}, threading.Lock()
def boleh(url):
    """robots.txt dipatuhi: halaman yang dilarang untuk robot kami tidak diambil."""
    p = urllib.parse.urlparse(url); h = f"{p.scheme}://{p.netloc}"
    with _gembok: r = _robot.get(h)
    if r is None:
        r = urllib.robotparser.RobotFileParser()
        try: r.parse(get(h + "/robots.txt", 8).decode("utf8", "replace").splitlines())
        except urllib.error.HTTPError as e: r.allow_all = e.code < 500; r.disallow_all = e.code >= 500
        except Exception: r.disallow_all = True
        with _gembok: _robot[h] = r
    r.modified(); return r.can_fetch("MediaBahariBot", url)


def bersih(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(s or "")))).strip()
def kata(s): return {w for w in re.findall(r"[a-z]{4,}", str(s or "").lower()) if w not in STOP}
def mirip(a, b): return len(a & b) >= 3 and len(a & b) / len(a | b) >= 0.25
def nama_diri(t): return {w.lower() for w in re.findall(r"\b[A-Z][A-Za-z]{2,}\b", t or "")} - UMUM
def sama(x, y): return len(x & y) >= 4 and len(x & y) / max(1, min(len(x), len(y))) >= 0.4
def ditolak(j, dunia): return bool((TOLAK_EN if dunia else TOLAK).search(j))


# ── 1. sinyal ──
def umur(s):
    """Umur berita dalam jam; tanpa tanggal dianggap 12 jam. Umpan berbahasa Indonesia menulis „28 Des 2026“."""
    s = re.sub(r"\b([A-Z][a-z]{2})[a-z]*(?= \d{4})", lambda m: BULAN_ID.get(m.group(1).lower(), m.group(1)), s or "")
    try:
        t = dt.datetime.fromisoformat(s.replace("Z", "+00:00")) if re.match(r"\d{4}-", s) else email.utils.parsedate_to_datetime(s if re.match(r"\w{3},", s) else "Mon, " + s)
        return max(0, (KINI - (t if t.tzinfo else t.replace(tzinfo=WIB))).total_seconds() / 3600)
    except Exception: return 12


def umpan(f):
    """RSS 2.0, RSS 1.0, dan Atom."""
    nama, url, rubrik, dunia = f
    try: akar = ET.fromstring(re.sub(rb"&(?!#?\w+;)", b"&amp;", get(url).strip()))
    except Exception as e: return [f"umpan gagal: {nama} {rubrik} {type(e).__name__}"]
    hasil, lokal = [], lambda e: e.tag.rsplit("}", 1)[-1] if isinstance(e.tag, str) else ""
    for x in itertools.islice((x for x in akar.iter() if lokal(x) in ("item", "entry")), 80):
        isi_ = {}
        for e in x: isi_.setdefault(lokal(e), e.get("href") if lokal(e) == "link" and e.get("href") else "".join(e.itertext()))
        judul, link = bersih(isi_.get("title")), (isi_.get("link") or "").strip(); jam = umur((isi_.get("pubDate") or isi_.get("date") or isi_.get("published") or isi_.get("updated") or "").strip())
        if jam <= (72 if rubrik in ("Laut", "Suara Warga") else 36) and judul and re.match(r"https?://", link) and not re.search(r"/(?:video|videos|live|podcasts?|programmes|av)/", link) and not ditolak(judul, dunia):
            hasil.append({"n": nama, "u": link, "judul": judul, "desk": bersih(isi_.get("description") or isi_.get("summary"))[:600], "r": rubrik, "umur": jam, "w": dunia})
    return hasil


def populer(p):
    """Judul di halaman terpopuler sebuah media: tanda berita itu sedang ramai dibaca."""
    nama, url = p
    try: t = get(url).decode("utf-8", "replace")
    except Exception as e: return [f"terpopuler gagal: {nama} {type(e).__name__}"]
    hasil = {}
    for u, isi_ in re.findall(r'(?is)<a\b[^>]*href="(https?://[^"]{30,})"[^>]*>(.*?)</a>', t):
        judul = bersih(isi_)
        if 30 <= len(judul) <= 150 and judul.count(" ") >= 4 and re.search(r"\d{5,}|/read/|/berita/", u) and not TOLAK.search(judul): hasil.setdefault(u.split("?")[0], judul)
    return [{"n": nama, "u": u, "judul": j, "desk": "", "r": "", "umur": 8, "pop": 1, "w": False} for u, j in list(hasil.items())[:30]]


NEGARA_TREN = {"ID": "Indonesia", "US": "Amerika Serikat", "GB": "Inggris", "IN": "India", "SG": "Singapura", "AU": "Australia", "ZA": "Afrika Selatan"}
def tren(geo):
    """Google Trends satu negara hari ini: [{k: kata yang dicari, n: jumlah pencarian, b: berita terkaitnya, g: negara}]."""
    try: t = get(f"https://trends.google.com/trending/rss?geo={geo}").decode("utf-8", "replace")
    except Exception as e: print("tren:", geo, type(e).__name__); return []
    ambil = lambda tag, s: [html.unescape(x).strip() for x in re.findall(rf"<{tag}>(.*?)</{tag}>", s, re.S)]
    hasil = []
    for it in re.findall(r"<item>(.*?)</item>", t, re.S):
        k, n = (ambil("title", it) or [""])[0], (ambil("ht:approx_traffic", it) or ["0"])[0]
        if len(k) >= 3 and re.search(r"[a-z]", k, re.I) and not ditolak(k, geo != "ID") and not re.search(r"sholat|salat|subuh|maghrib|imsak|weather|cuaca hari|lottery|horoscope", k, re.I):
            hasil.append({"k": k, "n": int(re.sub(r"\D", "", n) or 0), "g": geo, "b": list(zip(ambil("ht:news_item_title", it), ambil("ht:news_item_url", it), ambil("ht:news_item_source", it)))})
    return hasil


def wiki_ramai(bhs):
    """Nama orang, tempat, atau karya yang halamannya paling banyak dibuka di Wikipedia kemarin."""
    for mundur in (1, 2):
        d = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=mundur)).strftime("%Y/%m/%d")
        try: a = json.loads(get(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/top/{bhs}.wikipedia/all-access/{d}"))["items"][0]["articles"]
        except Exception: continue
        hasil = {}
        for x in a[:400]:
            j = re.sub(r"\s*\(.*?\)", "", x["article"].replace("_", " ")).strip()
            if " " in j and ":" not in j and not ditolak(j, bhs == "en") and not re.search(r"xnxx|porn|hamster|video|daftar|pools|main page|deaths in|list of|\bfilm\b", j, re.I): hasil[j] = x["views"]
        return hasil
    return {}


# ── 2. peristiwa ──
def cocok(it):
    """Menu yang pantas untuk satu berita menurut kata kunci, dengan bobot (makin besar makin pas)."""
    j, d = it["judul"], it["desk"][:250]
    if it["r"] == "Laut": return {"Bahari": 3, "Internasional": 1}
    if it["w"]:
        if it["r"] == "Olahraga" or OLAHRAGA_EN.search(j): return {"Olahraga": 3}
        m = {it["r"]: 3} if it["r"] else {"Internasional": 2}
        for pola, k, b in ((LAUT_EN, "Bahari", 4), (PUBLIK_EN, "Layanan Publik", 3), (WARGA_EN, "Suara Warga", 3), (POLITIK_EN, "Politik", 3), (EKONOMI_EN, "Ekonomi", 3), (DAERAH_EN, "Daerah", 2)):
            if pola.search(j): m[k] = max(m.get(k, 0), b)
        return m
    if it["r"] == "Olahraga" or (it["r"] not in {"Gaya Hidup", "Teknologi"} and OLAHRAGA.search(j)): return {"Olahraga": 3}
    if it["r"] in {"Gaya Hidup", "Teknologi", "Internasional"}:
        if PUBLIK.search(j) and re.search(r"cuaca|bmkg|hujan|gempa|peringatan dini", j, re.I): return {"Layanan Publik": 3}
        return {it["r"]: 3, **({"Bahari": 3} if LAUT.search(j) else {})}
    # Biro daerah juga memuat berita pusat: menu Daerah hanya untuk judul yang memang menyebut daerah atau pemerintah daerah.
    m = {it["r"]: 2} if it["r"] and it["r"] != "Daerah" else {}
    if HIBURAN.search(j) and not re.search(r"tewas|insiden|kecelakaan|luka|korban", j, re.I): m = {"Gaya Hidup": 2}
    elif it["r"] == "Ekonomi" and not EKONOMI.search(j): m = {"Nasional": 1}
    if it["r"] in {"Daerah", ""} and DAERAH.search(j): m["Daerah"] = 3
    if LAUT.search(j): m["Bahari"] = 4
    elif LAUT.search(d): m["Bahari"] = 1
    if PUBLIK.search(j): m["Layanan Publik"] = 3
    if WARGA.search(j) and SUARA.search(j): m["Suara Warga"] = 4
    elif WARGA.search(j) or (WARGA.search(d) and SUARA.search(j)): m["Suara Warga"] = 1
    if POLITIK.search(j): m["Politik"] = 3
    if not it["r"] and EKONOMI.search(j): m["Ekonomi"] = 2
    if not it["r"] and not m: m["Nasional"] = 1
    return m


def kelompokkan(semua, ramai, wiki):
    """Gabungkan judul yang membahas peristiwa sama, lalu beri nilai hangat 0-100 beserta alasannya."""
    klaster, letak = [], collections.defaultdict(set)
    for it in semua:
        k = kata(it["judul"])
        if len(k) < 3: continue
        n = next((i for i, _ in collections.Counter(i for w in k for i in letak[w]).most_common(6) if mirip(k, klaster[i]["k"])), None)
        if n is None: n = len(klaster); klaster.append({"k": k, "it": []})
        klaster[n]["it"].append(it)
        for w in k: letak[w].add(n)
    kata_tren = [(t, t["k"].lower(), kata(t["k"])) for t in ramai]; nama_wiki = sorted(wiki, key=lambda x: -wiki[x])
    for c in klaster:
        teks = " ".join(i["judul"] + " " + i["desk"][:200] for i in c["it"][:8]); kecil, kt = teks.lower(), kata(teks)
        media, pop, muda = {i["n"] for i in c["it"]}, len({i["n"] for i in c["it"] if i.get("pop")}), min(i["umur"] for i in c["it"])
        cari = max((t for t, k, ks in kata_tren if re.search(rf"\b{re.escape(k)}\b", kecil) or (len(ks) >= 2 and ks <= kt) or any(i.get("tren") == t["k"] for i in c["it"])), key=lambda t: t["n"], default=None)
        nama = next((n for n in nama_wiki if n in teks), None)
        nilai = 12 * min(len(media), 5) + 3 * min(len(c["it"]), 5) + 8 * min(pop, 2) + (min(20, 5 * math.log10(max(10, cari["n"]))) if cari else 0) + (7 if nama else 0) + max(0, 10 - muda / 2.4)
        c.update(m=collections.Counter(), media=len(media), w=sum(bool(i["w"]) for i in c["it"]) * 2 > len(c["it"]), s=round(min(100, nilai)), cari=cari and cari["n"], kunci=cari and cari["k"], umur=muda,
                 alasan=[f"{len(media)} media memberitakan"] * (len(media) > 1) + ([f"dicari {cari['n']:,} kali di Google {NEGARA_TREN[cari['g']]}: {cari['k']}".replace(",", ".")] if cari else []) + ["terpopuler di " + ", ".join(sorted({i["n"] for i in c["it"] if i.get("pop")}))] * bool(pop) + [f"{nama} ramai dibuka di Wikipedia"] * bool(nama))
        for i in c["it"]:
            for m, b in cocok(i).items(): c["m"][m] = max(c["m"][m], b)
        c["utama"] = max(c["it"], key=lambda i: (not i.get("pop") and not i.get("tren"), len(i["desk"]), -i["umur"]))
    return klaster


# ── 3. redaktur ──
def tanya_json(sistem, isi_, n):
    try: t = pena.tanya(sistem, isi_, n + 200, True, 0.2, pena.CEPAT, 8)
    except Exception as e: print("pintu penulis:", type(e).__name__, str(e)[:80]); t = awan.tanya([{"role": "system", "content": sistem}, {"role": "user", "content": isi_}], n, True, 0.2)
    return urai_json(t)


def urai_json(t):
    """JSON dari model bahasa. Bila satu baris daftarnya cacat atau ujungnya terpotong, baris lainnya tetap dipakai."""
    i = t.find("{"); s = t[max(0, i):]
    try: return json.loads(s[:s.rfind("}") + 1])
    except ValueError: pass
    d = [[int(a), int(b), float(c), e.replace('\\"', '"')] for a, b, c, e in re.findall(r'\[\s*(\d+)\s*,\s*(-?\d+)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*"((?:[^"\\]|\\.)*))?', s)]
    if d: return {"d": d}
    raise ValueError("jawaban model bukan JSON")


def redaktur(calon, menu, uraian):
    """Model bahasa menentukan menu, nilai kepentingan 0-10, dan sudut tulisan tiap topik. Tanpa model: kata kunci yang menentukan."""
    def satu(bagian):
        daftar = "\n".join(f"{i}. {c['utama']['judul'][:150]} [{', '.join(sorted({x['n'] for x in c['it']})[:3])}]" for i, c in enumerate(bagian))
        try:
            d = tanya_json("Anda pemimpin redaksi portal berita dunia yang dibaca dalam enam bahasa (Indonesia, Inggris, Mandarin, Spanyol, Arab, Hindi). Jawab hanya JSON.",
                           "MENU SITUS:\n" + "\n".join(f"{i}. {m}: {uraian.get(m) or RUBRIK.get(m, m)}" for i, m in enumerate(menu)) + f"\n\nCALON TOPIK:\n{daftar}\n\n"
                           "Untuk setiap topik tentukan: nomor menu yang paling tepat (-1 bila tidak layak: gosip, iklan, tuduhan pidana terhadap orang bernama, konten dewasa, judi, SARA, ulasan produk, opini, siaran langsung, atau bukan berita), "
                           "nilai 0-10 seberapa penting dan ramai bagi pembaca dunia hari ini, dan sudut tulisan yang berguna bagi pembaca (bahasa Indonesia, paling banyak 10 kata). "
                           'Balas {"d":[[nomor topik, nomor menu, nilai, "sudut"], …]} untuk semua topik.', 60 + 42 * len(bagian))["d"]
            return {id(bagian[x[0]]): (menu[x[1]] if 0 <= x[1] < len(menu) else "", float(x[2]), str(x[3] if len(x) > 3 else "")[:140]) for x in d if isinstance(x, list) and len(x) >= 3 and isinstance(x[0], int) and isinstance(x[1], int) and 0 <= x[0] < len(bagian)}
        except Exception as e: print("redaktur:", type(e).__name__, str(e)[:90]); return {}
    hasil = {}
    with cf.ThreadPoolExecutor(5) as ex:
        for h in ex.map(satu, [calon[i:i + 25] for i in range(0, len(calon), 25)]): hasil.update(h)
        kurang = [c for c in calon if id(c) not in hasil]   # yang terlewat ditanyakan sekali lagi
        if len(kurang) > 5:
            for h in ex.map(satu, [kurang[i:i + 25] for i in range(0, len(kurang), 25)]): hasil.update(h)
    print(f"redaktur menilai {len(hasil)} dari {len(calon)} topik")
    return hasil


def ganda(calon, sudah):
    """Topik yang peristiwanya sudah tayang, atau sama dengan calon lain walau bahasanya berbeda: {id(topik)} yang dilewati."""
    if not calon: return set()
    try:
        d = tanya_json("Anda redaktur yang teliti. Jawab hanya JSON.", "SUDAH TAYANG:\n" + "\n".join("- " + x[:110] for x in sudah[:260]) + "\n\nCALON:\n" + "\n".join(f"{i}. {c['utama']['judul'][:130]}" for i, c in enumerate(calon))
                       + '\n\nSebutkan nomor CALON yang memberitakan peristiwa yang sama persis dengan yang SUDAH TAYANG, dan nomor CALON yang peristiwanya sama dengan CALON bernomor lebih kecil. Topik yang hanya berdekatan jangan disebut. Jawab {"sama":[nomor, …]}.', 400)
        n = {int(x) for x in d.get("sama") or [] if str(x).isdigit() and int(x) < len(calon)}
        return {id(calon[i]) for i in n} if len(n) < len(calon) * 0.6 else set()
    except Exception as e: print("pemeriksa ganda:", type(e).__name__, str(e)[:90]); return set()


def serupa(a, b):
    """Dua berita yang sudah ditulis, {t, e, t_en, u: [alamat sumber]}: peristiwanya sama?"""
    if set(a["u"]) & set(b["u"]) - {None, ""} and (mirip(kata(a["t_en"] + " " + a["t"]), kata(b["t_en"] + " " + b["t"])) or len(nama_diri(a["e"]) & nama_diri(b["e"])) >= 2): return True
    return mirip(kata(a["t_en"]), kata(b["t_en"])) and sama(nama_diri(a["t"] + " " + a["e"]), nama_diri(b["t"] + " " + b["e"]))


def ringkas(h):
    """Bentuk ringkas satu naskah untuk serupa()."""
    teks = lambda x: x if isinstance(x, str) else ""   # judul yang bukan teks (angka dari model) pernah menggagalkan seluruh giliran
    return {"t": teks(h.get("t")), "e": teks(h.get("e")), "t_en": teks(h.get("t_en")) or teks(((h.get("kepala") or {}).get("en") or {}).get("t")), "u": [r.get("u") for r in h.get("refs") or [] if "wikipedia.org" not in str(r.get("u"))] or [h.get("u")]}


def kembar_antrean(antrean, sudah):
    """Berita yang menunggu dari giliran lalu, tetapi peristiwanya sudah tayang atau sama dengan yang menunggu lebih dulu: {id naskahnya}."""
    h = [x["naskah"] for x in antrean]; tayang = [ringkas(x) for x in sudah[:260]]; buang = set()
    for i, x in enumerate(h):
        if any(serupa(ringkas(x), y) for y in tayang) or any(serupa(ringkas(x), ringkas(y)) for y in h[:i] if y["id"] not in buang): buang.add(x["id"])
    sisa = [{"utama": {"judul": ringkas(x)["t_en"] or x["t"]}, "id": x["id"]} for x in h if x["id"] not in buang]
    if len(sisa) > 1: mati = ganda(sisa, [x["t_en"] or x["t"] for x in tayang]); buang |= {c["id"] for c in sisa if id(c) in mati}
    for x in h:
        if x["id"] in buang: print("menunggu tetapi sudah ada yang sama, tidak ditayangkan:", x["t"][:90])
    return buang


# ── 5. bahan ──
SAMPAH = re.compile(r"baca juga|copyright|hak cipta|pewarta:|editor:|advertisement|subscribe|newsletter|cookie|dilarang keras|scroll to|lanjut membaca|simak video|ikuti kami|whatsapp channel|gabung (?:ke|di)|download (?:aplikasi|the app)|klik di sini|all rights reserved|sign up (?:to|for)|read more|related (?:stories|articles)|follow us|click here|this article (?:was|is) (?:originally )?published|terms of (?:service|use)|privacy policy|javascript|your browser|get in touch|contact us|support (?:the guardian|our journalism)|we may earn", re.I)
def isi(it):
    """Isi berita sumber sebagai teks polos, paling banyak 900 kata."""
    if not boleh(it["u"]): return it["desk"]
    try: h = get(it["u"], 12, "en" if it.get("w") else "id").decode("utf-8", "replace")
    except Exception: return it["desk"]
    h = re.sub(r"(?is)<(script|style|nav|footer|aside|header|figure|form|noscript|button)\b.*?</\1>", " ", h)
    ps = [bersih(p) for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", h)]
    t = " ".join(dict.fromkeys(p for p in ps if len(p) > 60 and not SAMPAH.search(p))).split()
    return " ".join(t[:900]) if len(t) > 60 else it["desk"]


def wikipedia(nama, bhs):
    """Paragraf pembuka artikel Wikipedia sebagai latar belakang; None bila tidak ada."""
    q = urllib.parse.urlencode({"action": "query", "prop": "extracts|info|pageprops", "explaintext": 1, "exintro": 1, "redirects": 1, "inprop": "url", "titles": nama, "format": "json"})
    try: h = next(iter(json.loads(get(f"https://{bhs}.wikipedia.org/w/api.php?{q}", 10))["query"]["pages"].values()))
    except Exception: return None
    t = " ".join((h.get("extract") or "").split()[:220])
    return {"n": "Wikipedia", "u": h["fullurl"], "judul": h["title"], "teks": t} if len(t.split()) >= 40 and "disambiguation" not in (h.get("pageprops") or {}) else None


def latar(refs, bhs):
    """Dua nama lembaga, tempat, atau istilah yang paling sering disebut sumber, dijelaskan oleh Wikipedia."""
    teks = " ".join(r["teks"] for r in refs); hitung = collections.Counter()
    for m in re.finditer(r"\b(?:[A-Z][a-zA-Z]+|[A-Z]{3,})(?:\s+(?:[A-Z][a-zA-Z]+|[A-Z]{2,})){0,4}", teks):
        k = m.group(0)
        if (" " in k or re.fullmatch(r"[A-Z]{3,}", k)) and not re.match(r"(?:Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu|Desember|Januari|Menurut|Selain|Namun|Dalam|Pada|Kami|Ini|Itu|Antara|The|In|On|But|He|She|It|We|They|This|That|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|December|January|BBC|CNN|AFP|DW)\b", k): hitung[k] += 1
    hasil = []
    for k, n in hitung.most_common(7):
        if n < 2 or len(hasil) == 2: break
        w = wikipedia(k, bhs)
        if w and w["u"] not in {x["u"] for x in hasil}: hasil.append(w)
    return hasil


def hari_ini(x):
    try: return dt.datetime.fromisoformat(str(x["d"]).replace("Z", "+00:00")).astimezone(WIB).date() == KINI.date()
    except Exception: return False


def giliran_ke():
    """Giliran keberapa hari ini menurut jam WIB."""
    return sum((KINI.hour, KINI.minute) >= j for j in JAM)


def selang(l, m):
    """Urutan topik satu menu: berita dunia dan berita Indonesia berselang menurut porsinya, masing-masing dari yang paling hangat."""
    w, i, d = [c for c in l if c["w"]], [c for c in l if not c["w"]], DUNIA.get(m, 2); out, n = [], 0
    while w or i:
        out.append((w if (n % 3 < d and w) or not i else i).pop(0)); n += 1
    return out


def utama():
    cfg, sudah = portal.cfg(), [x for x in portal.api("list") if not x.get("tarik")]
    antrean = (portal.baca("mesin/sisa.json") or {}).get("a") or []; buang = kembar_antrean(antrean, sudah); menunggu = collections.Counter(x["naskah"]["c"] for x in antrean if x["naskah"]["id"] not in buang)
    for x in antrean:   # berita yang menunggu gambar atau bahasa sudah ditulis: peristiwanya tidak ditulis lagi
        h = x["naskah"]; en = (h.get("kepala") or {}).get("en") or {}
        for r in h.get("refs") or [{}]: sudah.insert(0, {"t": h["t"], "e": h["e"], "t_en": en.get("t") or "", "c": h["c"], "u": r.get("u"), "s": "menunggu", "d": ""})
    menu = list(cfg.get("cats") or BAWAAN); target = int(os.environ.get("PER_MENU") or 0) or math.ceil(int(cfg.get("target_hari") or 100) * LEBIH / len(menu))
    uraian = {m: ((cfg.get("kanal_info") or {}).get(m) or {}).get("d", "") if isinstance((cfg.get("kanal_info") or {}).get(m), dict) else "" for m in menu}
    ke = max(1, giliran_ke()); jatah = target if os.environ.get("PER_MENU") else math.ceil(target * ke / len(JAM))
    tayang = collections.Counter(x["c"] for x in sudah if x.get("s") == "published" and hari_ini(x))
    perlu = {m: max(0, jatah - tayang[m] - menunggu[m]) for m in menu}
    batas = int(os.environ.get("JUMLAH") or 0) or 28  # paling banyak per giliran, supaya selesai sebelum giliran berikutnya
    print(f"giliran {ke} · target harian {target} per menu, sampai giliran ini {jatah} · sudah tayang hari ini {sum(tayang.values())}, menunggu {sum(menunggu.values())}")

    with cf.ThreadPoolExecutor(32) as ex:
        jt, jw = [ex.submit(tren, g) for g in NEGARA_TREN], [ex.submit(wiki_ramai, b) for b in ("id", "en")]
        sumber = [x for h in ex.map(umpan, [(*f, f[2] == "Laut") for f in FEEDS] + [(*f, True) for f in FEEDS_DUNIA]) for x in h] + [x for h in ex.map(populer, POPULER) for x in h]
        ramai, wiki = [t for j in jt for t in j.result()], {**jw[1].result(), **jw[0].result()}
    gagal = [x for x in sumber if isinstance(x, str)]; print(f"umpan: {len(FEEDS) + len(FEEDS_DUNIA) + len(POPULER)} dibuka, {len(gagal)} gagal:", " · ".join(x.split(": ", 1)[-1] for x in gagal)[:600])
    semua = [x for x in sumber if isinstance(x, dict)] + [{"n": s, "u": u, "judul": j, "desk": "", "r": "", "umur": 6, "tren": t["k"], "w": t["g"] != "ID"} for t in ramai for j, u, s in t["b"] if not ditolak(j, t["g"] != "ID") and re.match(r"https?://", u)]
    semua = list({x["u"]: x for x in reversed(semua)}.values())[::-1]
    klaster = kelompokkan(semua, ramai, wiki)
    lama_u, lama_k, lama_n = {x.get("u") for x in sudah}, [kata(x.get(j)) for x in sudah for j in ("t", "t_en") if x.get(j)], [nama_diri(x.get("e")) for x in sudah]
    klaster = [c for c in klaster if not any(i["u"] in lama_u for i in c["it"]) and not any(mirip(c["k"], k) for k in lama_k)]
    print(f"sinyal: {len(semua)} judul ({sum(bool(x['w']) for x in semua)} dunia), {len(ramai)} kata tren, {len(wiki)} nama ramai -> {len(klaster)} peristiwa baru")

    # calon untuk redaktur: yang terhangat di setiap menu yang masih kurang, dari dunia dan dari Indonesia
    urut = lambda l: sorted(l, key=lambda c: -c["s"]); calon = {}
    for m in menu:
        for dunia in (True, False):
            for c in sorted((c for c in klaster if c["m"][m] and c["w"] == dunia), key=lambda c: -(c["s"] + 7 * c["m"][m]))[:(perlu[m] * 2 + 5 if perlu[m] else 0)]: calon[id(c)] = c
    if any(perlu.values()):
        for c in urut(klaster)[:30]: calon[id(c)] = c
    nilai = redaktur(urut(calon.values()), menu, uraian) if calon else {}
    kosa = {m: re.compile(r"\b(" + "|".join(map(re.escape, kata(m) or {m.lower()})) + r")\w*\b", re.I) for m in menu if m not in BAWAAN}  # menu baru buatan admin
    for c in calon.values():
        m, n, s = nilai.get(id(c), (None, 0, ""))
        if m is None: m = next((k for k, r in kosa.items() if r.search(c["utama"]["judul"])), None) or max((k for k in menu if c["m"][k]), key=lambda k: c["m"][k], default="")
        if m == "Nasional" and c["w"]: m = "Internasional" if "Internasional" in menu else m
        if m == "Internasional" and not c["w"] and not any(i["r"] == "Internasional" for i in c["it"]): m = "Nasional" if "Nasional" in menu else m
        c.update(menu=m if m in menu else "", total=c["s"] + 5 * n, sudut=s)
    per = {m: selang(sorted((c for c in calon.values() if c["menu"] == m), key=lambda c: -c["total"]), m)[:perlu[m] * 2 + 6 if perlu[m] else 8] for m in menu}
    kembar = ganda([c for m in menu if perlu[m] for c in per[m]], list(dict.fromkeys(x.get("t_en") or x.get("t") or "" for x in sudah))); per = {m: [c for c in l if id(c) not in kembar] for m, l in per.items()}
    if kembar: print(f"{len(kembar)} topik dilewati karena peristiwanya sama dengan yang lain")

    # isi sumber diambil sekaligus supaya cepat
    pakai = [i for m in menu for c in (per[m] if perlu[m] else []) for i in sorted(c["it"], key=lambda i: i["umur"])[:7]]
    with cf.ThreadPoolExecutor(28) as ex: teks = dict(zip([i["u"] for i in pakai], ex.map(isi, pakai)))
    briefs, rencana = [], {m: {"ada": tayang[m], "perlu": perlu[m], "topik": []} for m in menu}; cap = KINI.strftime("%y%m%d%H%M")

    def siapkan(c, m, cadangan):
        """Kumpulkan sumber dari media berbeda; topik yang bahannya tipis tidak dipakai supaya tulisannya tidak berisi pengisi."""
        if any(len(c["k"] & kata(" ".join(r["judul"] for r in b["refs"]))) >= 3 for b in briefs): return "sama dengan topik lain"
        refs, media = [], collections.Counter()
        kerabat = [x for x in semua if x["u"] not in {i["u"] for i in c["it"]} and len(kata(x["judul"]) & c["k"]) >= 3 and len(kata(x["judul"]) & c["k"]) / len(kata(x["judul"]) | c["k"]) >= 0.16][:6]
        for it in sorted(c["it"], key=lambda i: -len(teks.get(i["u"], "").split())) + kerabat:
            if len(refs) == 6 or media[it["n"]] >= 2: continue
            t = teks.get(it["u"]) or isi(it)
            if len(t.split()) >= 70 and not any(len(kata(t) & kata(r["teks"])) / max(1, len(kata(t) | kata(r["teks"]))) > 0.8 for r in refs): refs.append({"n": it["n"], "u": it["u"], "judul": it["judul"], "teks": t}); media[it["n"]] += 1
        jumlah = sum(len(r["teks"].split()) for r in refs)
        if jumlah < MIN_BAHAN: return "bahan terlalu sedikit"
        nama = nama_diri(" ".join(" ".join(r["teks"].split()[:250]) for r in refs))
        if any(sama(nama, b["nama"]) for b in briefs): return "peristiwanya sama dengan topik lain"
        if jumlah < 1500: refs += latar(refs, "en" if c["w"] else "id")
        briefs.append({"id": f"{cap}{len(briefs):02d}", "kategori": m, "uraian": {k: uraian.get(k) or RUBRIK.get(k, k) for k in menu}, "cadangan": cadangan, "sudut": c["sudut"], "kunci": c["kunci"], "s": c["s"], "refs": refs, "nama": nama, "judul": c["utama"]["judul"], "dunia": c["w"], "pasti": id(c) in nilai})
        return ""

    def catat(c, m, st, ket=""):
        rencana[m]["topik"].append({"j": c["utama"]["judul"][:140], "s": c["s"], "m": c["media"], "alasan": c["alasan"], "sudut": c["sudut"], "st": st, "ket": ket, "id": briefs[-1]["id"] if st in ("rencana", "cadangan") else "", "sumber": sorted({i["n"] for i in c["it"]})[:6], "w": c["w"]})

    # menu yang paling kurang didahulukan, satu topik per menu tiap putaran, lalu cadangan
    antre = {m: iter(per[m]) for m in menu}
    def ambil(m, cadangan):
        for c in antre[m]:
            sebab = siapkan(c, m, cadangan)
            if not sebab: catat(c, m, "cadangan" if cadangan else "rencana"); return True
            if len(rencana[m]["topik"]) < 12: catat(c, m, "lewat", sebab)
        return False
    urutan = sorted((m for m in menu if perlu[m]), key=lambda m: -perlu[m])
    for putaran in range(max(perlu.values(), default=0)):
        for m in urutan:
            if perlu[m] > putaran and sum(not b["cadangan"] for b in briefs) < batas and not ambil(m, False): print("kurang bahan:", m)
    pokok = sum(not b["cadangan"] for b in briefs)
    for _ in range(2):
        for m in urutan:
            if pokok and sum(b["cadangan"] for b in briefs) < max(3, pokok * 2 // 5): ambil(m, True)
    for m in menu:  # calon berikutnya ditampilkan di portal supaya redaksi melihat apa yang sedang ramai
        dipakai = {t["j"] for t in rencana[m]["topik"]}
        for c in per[m][:14]:
            if c["utama"]["judul"][:140] not in dipakai and len(rencana[m]["topik"]) < 12: catat(c, m, "calon")
    for b in briefs: b["nama"] = sorted(b["nama"])
    json.dump(briefs, open("briefs.json", "w"), ensure_ascii=False)
    peta = {"at": int(time.time() * 1000), "giliran": ke, "target": target * len(menu), "jatah": jatah, "menu": rencana, "tren": [{"k": t["k"], "n": t["n"], "g": NEGARA_TREN[t["g"]]} for t in sorted(ramai, key=lambda t: -t["n"])[:24]], "sinyal": {"judul": len(semua), "dunia": sum(bool(x["w"]) for x in semua), "peristiwa": len(klaster), "media": len({x["n"] for x in semua})}}
    peta["buang"] = sorted(buang); peta["redaktur"] = {"dinilai": len(nilai), "calon": len(calon)}; json.dump(peta, open("rencana.json", "w"), ensure_ascii=False)
    print(f"rencana: {pokok} berita + {len(briefs) - pokok} cadangan, {sum(b['dunia'] for b in briefs)} dari luar Indonesia ·", {m: perlu[m] for m in menu if perlu[m]})
    for b in briefs: print(f"  {'cadangan' if b['cadangan'] else 'utama   '} {b['s']:3d} {b['kategori']:15s} {b['judul'][:88]} · {len(b['refs'])} sumber, {sum(len(r['teks'].split()) for r in b['refs'])} kata")
    print(pena.catatan(), "|", awan.catatan()); return pokok


if __name__ == "__main__":
    n = utama() + len((portal.baca("mesin/sisa.json") or {}).get("a") or [])  # berita giliran lalu yang belum lengkap ikut diselesaikan
    if os.path.exists("rencana.json") and os.environ.get("TANDA_PINTU") and not os.environ.get("COBA"): portal.taruh("mesin/rencana.json", open("rencana.json", "rb").read())
    if os.environ.get("GITHUB_OUTPUT"): open(os.environ["GITHUB_OUTPUT"], "a").write(f"jumlah={n}\n")
