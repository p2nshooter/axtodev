#!/usr/bin/env python3
"""Pencari berita bahari: RSS -> hanya topik kelautan/maritim -> buang yang sudah tayang (judul mirip / tautan sama) -> ambil isi sumber.
Naskah yang sudah ditulis pusat (ulyah.com, pusat/) diambil lebih dulu; berita yang sama tidak ditulis dua kali.
Tanpa Workers AI dan tanpa Kaggle: pemilihan topik memakai skor sederhana; model di Colab memeriksa ulang relevansinya."""
import datetime as dt, email.utils, html, json, os, re, urllib.request
from xml.etree import ElementTree as ET

N = int(os.environ.get("JUMLAH") or 3)
FEEDS = [("Antara", "https://www.antaranews.com/rss/terkini.xml"), ("Antara", "https://www.antaranews.com/rss/ekonomi.xml"),
         ("Antara", "https://www.antaranews.com/rss/nusantara.xml"), ("CNN Indonesia", "https://www.cnnindonesia.com/nasional/rss"),
         ("CNN Indonesia", "https://www.cnnindonesia.com/ekonomi/rss"), ("Tempo", "https://rss.tempo.co/nasional"),
         ("Tempo", "https://rss.tempo.co/bisnis"), ("BBC Indonesia", "https://feeds.bbci.co.uk/indonesia/rss.xml"),
         ("gCaptain", "https://gcaptain.com/feed/"), ("Splash247", "https://splash247.com/feed/"),
         ("The Maritime Executive", "https://maritime-executive.com/articles.rss"),
         ("Hellenic Shipping News", "https://www.hellenicshippingnews.com/feed/")]
CATS = ["Nasional", "Bahari", "Daerah", "Layanan Publik", "Politik", "Ekonomi", "Internasional"]
LAUT = re.compile(r"\b(laut\w*|kelautan|kapal|pelabuhan|nelayan|maritim|perikanan|bahari|pesisir|pelayaran|penyeberangan|dermaga|selat|samudra|samudera|gelombang|perairan|pulau|bakamla|kkp|tni al|asdp|pelni|pelindo|syahbandar|ikan|tambak|terumbu|mangrove|garam|tsunami|abk|ship\w*|port|ports|vessel\w*|maritime|seafarer\w*|tanker\w*|container\w*|freight|navy|naval|coast guard|fisher\w*|offshore|strait|cargo|ferry)\b", re.I)
TOLAK = re.compile(r"sponsored|webinar|podcast|bunuh diri|perkosa|pencabulan|cabul|asusila|mutilasi|pelecehan|suicide|\brape\b|zodiak|horoskop|promo|diskon", re.I)
STOP = set("yang dengan untuk dari pada akan dalam oleh juga tidak bisa para atau agar saat setelah hingga sebagai kata ujar jadi usai soal with from that this have will after over into says said".split())

def get(url, data=None, headers=None, t=20):
    h = {"user-agent": "Mozilla/5.0 (compatible; MediaBahariBot/1.0)", **(headers or {})}
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=t) as r:
        return r.read()

def bersih(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()
def kata(s): return {w for w in re.findall(r"[a-z]{4,}", s.lower()) if w not in STOP}
def mirip(a, b): return len(a & b) >= 3 and len(a & b) / len(a | b) >= 0.25

def item():
    batas = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=36)
    for nama, url in FEEDS:
        try: akar = ET.fromstring(get(url).strip())
        except Exception as e: print("feed gagal:", nama, type(e).__name__); continue
        for x in list(akar.iter("item"))[:40]:
            judul, link = bersih(x.findtext("title")), (x.findtext("link") or "").strip()
            try:
                if email.utils.parsedate_to_datetime(x.findtext("pubDate")) < batas: continue
            except Exception: pass
            if judul and link.startswith("https://") and not TOLAK.search(judul):
                yield {"n": nama, "u": link, "judul": judul, "desk": bersih(x.findtext("description"))[:600]}

def isi(it):
    try: h = get(it["u"]).decode("utf-8", "replace")
    except Exception: return it["desk"]
    h = re.sub(r"(?is)<(script|style|nav|footer|aside|header)\b.*?</\1>", " ", h)
    ps = [bersih(p) for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", h)]
    ps = [p for p in ps if len(p) > 60 and not re.search(r"baca juga|copyright|hak cipta|pewarta:|advertisement|subscribe|newsletter|cookie", p, re.I)]
    t = " ".join(dict.fromkeys(ps)).split()
    return " ".join(t[:800]) if len(t) > 60 else it["desk"]

sudah = json.load(open("sudah.json")) if os.path.exists("sudah.json") else []

def dari_pusat():
    """Naskah jadi dari pusat yang belum tayang (paling banyak 12 per giliran)."""
    dasar = os.environ.get("PUSAT_NASKAH", "https://raw.githubusercontent.com/p2nshooter/ulyah.com/main/pusat/naskah/bahari")
    if not dasar: return []  # pusat sendiri yang sedang mencari bahan
    url, judul, hasil = {x.get("u") for x in sudah}, [kata(x.get("t", "")) for x in sudah], []
    try:
        for i in json.loads(get(f"{dasar}/antrean.json")).get("naskah", []):
            if len(hasil) == 12 or not re.fullmatch(r"[\w-]+", i): continue
            a = json.loads(get(f"{dasar}/{i}.json"))
            k = kata(a["t"])
            if a["refs"][0]["u"] in url or any(mirip(k, j) for j in judul): continue
            hasil.append(a); url.add(a["refs"][0]["u"]); judul.append(k)
    except Exception as e: print("pusat:", type(e).__name__, getattr(e, "code", ""))
    return hasil

siap = dari_pusat()
sudah += [{"t": a["t"], "e": a["e"], "u": r["u"]} for a in siap for r in a["refs"]]
print("naskah siap dari pusat:", len(siap))
lama_u, lama_k = {x.get("u") for x in sudah}, [kata(x.get("t", "")) for x in sudah]
klaster, semua = [], []
for it in item():
    semua.append(it)
    k = kata(it["judul"])
    for c in klaster:
        if mirip(k, c["k"]): c["it"].append(it); break
    else: klaster.append({"k": k, "it": [it]})
klaster = [c for c in klaster if not any(i["u"] in lama_u for i in c["it"]) and not any(mirip(c["k"], k) for k in lama_k)]
klaster = [c for c in klaster if any(LAUT.search(i["judul"] + " " + i["desk"][:200]) for i in c["it"])]
skor = lambda c: 3 * len({i["n"] for i in c["it"]}) + len(c["it"]) + 4 * bool(LAUT.search(c["it"][0]["judul"])) + 3 * any(i["n"] in {"Antara", "CNN Indonesia", "Tempo", "BBC Indonesia"} for i in c["it"])
klaster = sorted(klaster, key=skor, reverse=True)[:40]
ID = {"Antara", "CNN Indonesia", "Tempo", "BBC Indonesia"}
def kategori(c):
    j = " ".join(i["judul"] for i in c["it"])
    if re.search(r"penyeberangan|mudik|tiket|layanan|pelni|asdp|antrean", j, re.I): return "Layanan Publik"
    if not any(i["n"] in ID for i in c["it"]): return "Internasional"
    return "Bahari"
pilih = [(c, kategori(c)) for c in klaster[:N + 8]]
print("klaster bahari:", len(klaster), "· dipilih:", len(pilih))
UMUM = set("menurut kepala indonesia jawa timur barat tengah utara selatan pulau perairan kapal laut pemerintah kementerian minggu senin "
           "selasa rabu kamis jumat sabtu desember januari tahun baru namun sementara selain dalam saat pihak menurutnya mereka kami kita akan sejumlah sebelumnya kemudian adapun bahkan meski karena untuk dengan pada atau yang ini itu the and for with from that this said says but also after its their they she his her while however according".split())
def nama_diri(t): return {w.lower() for w in re.findall(r"\b[A-Z][A-Za-z]{2,}\b", t or "")} - UMUM
def sama(x, y): return len(x & y) >= 4 and len(x & y) / max(1, min(len(x), len(y))) >= 0.4
nama_lama = [nama_diri(x.get("e", "")) for x in sudah]
briefs = []
for c, kat in pilih:
    if any(len(c["k"] & kata(" ".join(r["judul"] for r in b["refs"]))) >= 3 for b in briefs): continue
    n0 = nama_diri(" ".join(i["desk"] for i in c["it"]))
    if any(sama(n0, j) for j in nama_lama):
        print("sudah pernah tayang (peristiwa sama):", c["it"][0]["judul"][:70]); continue
    refs, nama = [], set()
    for it in c["it"] + [x for x in semua if len(kata(x["judul"]) & c["k"]) >= 3 and len(kata(x["judul"]) & c["k"]) / len(kata(x["judul"]) | c["k"]) >= 0.18]:
        if it["n"] in nama or len(refs) == 4: continue
        teks = isi(it)
        if len(teks.split()) >= 40:
            refs.append({"n": it["n"], "u": it["u"], "judul": it["judul"], "teks": teks}); nama.add(it["n"])
    if sum(len(r["teks"].split()) for r in refs) < 300: continue
    n1 = nama_diri(" ".join(" ".join(r["teks"].split()[:250]) for r in refs))
    kembar = next((b for b in briefs if sama(n1, b["nama"])), None)
    if kembar:  # peristiwa yang sama dari media lain: jadi sumber tambahan, bukan berita kedua
        for r in refs:
            if r["n"] not in {x["n"] for x in kembar["refs"]} and len(kembar["refs"]) < 4: kembar["refs"].append(r)
        print("digabung (peristiwa sama):", refs[0]["judul"][:70]); continue
    if any(sama(n1, j) for j in nama_lama):
        print("sudah pernah tayang (peristiwa sama):", refs[0]["judul"][:70]); continue
    briefs.append({"kategori": kat if kat in CATS else "Nasional", "refs": refs, "nama": n1})
    if len(briefs) == N + 3: break
for b in briefs: b.pop("nama", None)
json.dump([{"siap": a} for a in siap] + briefs, open("briefs.json", "w"), ensure_ascii=False)
print(len(briefs), "topik:", [(b["kategori"], b["refs"][0]["judul"][:60], sum(len(r["teks"].split()) for r in b["refs"])) for b in briefs])
if not briefs and not siap: raise SystemExit("tidak ada topik")
