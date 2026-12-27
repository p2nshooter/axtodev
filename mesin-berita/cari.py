#!/usr/bin/env python3
"""Pencari berita: RSS -> buang yang sudah tayang -> Workers AI (jatah gratis, sekali panggil) memilih topik -> ambil isi sumber."""
import datetime as dt, email.utils, html, json, os, re, urllib.request
from xml.etree import ElementTree as ET

N = int(os.environ.get("JUMLAH") or 3)
FEEDS = [("Antara", "https://www.antaranews.com/rss/terkini.xml"), ("Antara", "https://www.antaranews.com/rss/ekonomi.xml"),
         ("Antara", "https://www.antaranews.com/rss/politik.xml"), ("CNN Indonesia", "https://www.cnnindonesia.com/nasional/rss"),
         ("Tempo", "https://rss.tempo.co/nasional"), ("BBC Indonesia", "https://feeds.bbci.co.uk/indonesia/rss.xml"),
         ("gCaptain", "https://gcaptain.com/feed/"), ("Splash247", "https://splash247.com/feed/")]
CATS = ["Nasional", "Bahari", "Daerah", "Layanan Publik", "Politik", "Ekonomi", "Internasional"]
LAUT = re.compile(r"\b(laut|kapal|pelabuhan|nelayan|maritim|perikanan|bahari|pesisir|pelayaran|ship\w*|port|vessel|maritime)\b", re.I)
TOLAK = re.compile(r"bunuh diri|perkosa|pencabulan|cabul|asusila|mutilasi|pelecehan|suicide|\brape\b|zodiak|horoskop|promo|diskon", re.I)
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

def ai(daftar):
    acc, em, kunci = (os.environ[k] for k in ("CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_EMAIL", "CLOUDFLARE_API_KEY"))
    prompt = (f"Anda redaktur portal berita maritim dan layanan publik Media Bahari. Pilih {N + 3} topik paling penting dan saling berbeda. "
              "Utamakan kelautan/maritim, layanan publik, ekonomi, nasional, daerah. Hindari gosip, tuduhan kriminal terhadap orang bernama, SARA, kekerasan. "
              f'Jawab HANYA JSON: [{{"no":1,"kategori":"Bahari"}}] dengan kategori salah satu dari {CATS}.\n\n{daftar}')
    body = json.dumps({"messages": [{"role": "user", "content": prompt}], "max_tokens": 400, "temperature": 0.2}).encode()
    r = json.loads(get(f"https://api.cloudflare.com/client/v4/accounts/{acc}/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast", body,
                       {"X-Auth-Email": em, "X-Auth-Key": kunci, "content-type": "application/json"}, 90))["result"]["response"]
    return json.loads(re.search(r"\[.*\]", r if isinstance(r, str) else json.dumps(r), re.S).group(0))

sudah = json.load(open("sudah.json")) if os.path.exists("sudah.json") else []
lama_u, lama_k = {x.get("u") for x in sudah}, [kata(x.get("t", "")) for x in sudah]
klaster, semua = [], []
for it in item():
    semua.append(it)
    k = kata(it["judul"])
    for c in klaster:
        if mirip(k, c["k"]): c["it"].append(it); break
    else: klaster.append({"k": k, "it": [it]})
klaster = [c for c in klaster if not any(i["u"] in lama_u for i in c["it"]) and not any(mirip(c["k"], k) for k in lama_k)]
skor = lambda c: 3 * len({i["n"] for i in c["it"]}) + len(c["it"]) + 4 * bool(LAUT.search(c["it"][0]["judul"]))
klaster = sorted(klaster, key=skor, reverse=True)[:40]
try:
    jawab = ai("\n".join(f"{n}. {c['it'][0]['judul']} ({len(c['it'])} sumber)" for n, c in enumerate(klaster, 1)))
    pilih = [(klaster[int(p["no"]) - 1], p.get("kategori")) for p in jawab if 0 < int(p["no"]) <= len(klaster)]
    print("topik dipilih Workers AI:", len(pilih))
except Exception as e:
    print("Workers AI tidak dipakai:", type(e).__name__); pilih = []
pilih = pilih or [(c, "Bahari" if LAUT.search(c["it"][0]["judul"]) else "Nasional") for c in klaster[:N + 6]]
briefs = []
for c, kat in pilih:
    if any(len(c["k"] & kata(" ".join(r["judul"] for r in b["refs"]))) >= 3 for b in briefs): continue
    refs, nama = [], set()
    for it in c["it"] + [x for x in semua if len(kata(x["judul"]) & c["k"]) >= 3 and len(kata(x["judul"]) & c["k"]) / len(kata(x["judul"]) | c["k"]) >= 0.18]:
        if it["n"] in nama or len(refs) == 4: continue
        teks = isi(it)
        if len(teks.split()) >= 40:
            refs.append({"n": it["n"], "u": it["u"], "judul": it["judul"], "teks": teks}); nama.add(it["n"])
    if sum(len(r["teks"].split()) for r in refs) >= 300:
        briefs.append({"kategori": kat if kat in CATS else "Nasional", "refs": refs})
    if len(briefs) == N + 1: break
json.dump(briefs, open("briefs.json", "w"), ensure_ascii=False)
print(len(briefs), "topik:", [(b["kategori"], b["refs"][0]["judul"][:60], sum(len(r["teks"].split()) for r in b["refs"])) for b in briefs])
if not briefs: raise SystemExit("tidak ada topik")
