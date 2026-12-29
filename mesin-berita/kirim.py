#!/usr/bin/env python3
"""Bicara ke portal lewat /api/mesin: hapus | sudah | terbit <folder>. Token = HMAC dari kata sandi admin."""
import base64, hashlib, hmac, json, os, re, sys, urllib.request

SITUS = os.environ.get("SITUS") or "https://media-bahari.pages.dev"
TOKEN = base64.b64encode(hmac.new(os.environ["PW"].encode(), b"mesin", hashlib.sha256).digest()).decode()

def api(body):
    req = urllib.request.Request(SITUS + "/api/mesin", json.dumps(body).encode(),
                                 {"authorization": "Bearer " + TOKEN, "content-type": "application/json", "user-agent": "mesin-berita"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)

perintah = sys.argv[1]
if perintah == "hapus":
    total = 0
    for _ in range(40):
        n = api({"act": "purge"})["dihapus"]; total += n
        if not n: break
    print("berita lama dihapus:", total, "objek (cadangan di R2 backup/)")
elif perintah == "tarik":
    for slug in sys.argv[2:]:
        slug, _, ke = slug.partition("=")   # salinan=berita yang dipertahankan: alamat salinannya dialihkan ke sana
        print("ditarik ke draf:", slug, api({"act": "tarik", "slug": slug, **({"ke": ke} if ke else {})}))
elif perintah == "sudah":
    json.dump([x for x in api({"act": "list"}) if not x.get("tarik")], open("sudah.json", "w"))
elif perintah == "terbit":
    d = sys.argv[2]
    # Tolak judul ganda sebelum terbit: judul yang mirip (>= 3 kata kunci sama dan Jaccard >= 0,5) atau sumber utama yang sama.
    # Peristiwa yang sama dengan judul lain juga ditolak: nama diri (kapal, tempat, lembaga) di judul+ringkasan banyak yang sama.
    STOP = set("yang dengan untuk dari pada akan dalam oleh juga tidak bisa para atau agar saat setelah hingga sebagai jadi usai soal".split())
    kata = lambda t: {w for w in re.findall(r"[a-z]{4,}", t.lower()) if w not in STOP}
    UMUM = set("menurut kepala indonesia jawa timur barat tengah utara selatan pulau perairan kapal laut pemerintah kementerian minggu senin "
               "selasa rabu kamis jumat sabtu desember januari tahun baru namun sementara selain dalam saat pihak menurutnya mereka kami kita akan sejumlah sebelumnya kemudian adapun bahkan meski karena untuk dengan pada atau yang ini itu the and for with from that this said says but also after its their they she his her while however according".split())
    nama = lambda t: {w.lower() for w in re.findall(r"\b[A-Z][A-Za-z]{2,}\b", t or "")} - UMUM
    sama = lambda x, y: len(x & y) >= 4 and len(x & y) / max(1, min(len(x), len(y))) >= 0.4
    ada = [x for x in api({"act": "list"}) if not x.get("tarik")]  # berita yang ditarik mesin boleh ditulis ulang
    judul_ada, url_ada = [kata(x.get("t", "")) for x in ada], {x.get("u") for x in ada}
    nama_ada = [nama(x.get("e", "")) for x in ada]  # ringkasan berupa kalimat; judul Title Case tidak dipakai
    hasil = []
    for a in json.load(open(f"{d}/berita.json")):
        k, n = kata(a["t"]), nama(a["e"])
        if (a["refs"] and a["refs"][0]["u"] in url_ada or any(len(k & j) >= 3 and len(k & j) / len(k | j) >= 0.5 for j in judul_ada)
                or any(sama(n, j) for j in nama_ada)):
            print("ditolak, peristiwa/judul/sumber sudah ada:", a["t"][:80]); continue
        judul_ada.append(k); nama_ada.append(n); url_ada.add(a["refs"][0]["u"] if a["refs"] else "")
        foto = [f for f in a.pop("foto", []) if os.path.exists(f"{d}/{f}")]
        a.pop("gambar", None); a.pop("id", None)
        if foto: a["i"] = "/media/" + foto[0]
        if len(foto) > 1:
            for k, cap in (("body", "Ilustrasi AI bergaya animasi"), ("body_en", "AI illustration, anime style")):
                p = a[k].split("\n\n"); p.insert(len(p) // 2, f"![{cap}](/media/{foto[1]})"); a[k] = "\n\n".join(p)
        jml = (len(a["body"].split()), len(a["body_en"].split()))
        # Kurang dari 1500 kata atau tanpa gambar: ditahan untuk ditinjau redaksi.
        a["s"] = "published" if min(jml) >= 1500 and foto else "review"
        r = api({"act": "publish", "article": a, "images": {f: base64.b64encode(open(f"{d}/{f}", "rb").read()).decode() for f in foto}})
        print(a["s"], "kata ID/EN", jml, r.get("slug"))
        hasil.append({"t": a["t"], "c": a["c"], "s": a["s"], "slug": r.get("slug"), "kata": jml, "refs": a["refs"], "i": a.get("i", ""),
                      "e": a["e"], "body": a["body"]})
    json.dump(hasil, open(f"{d}/terbit.json", "w"), ensure_ascii=False)
