#!/usr/bin/env python3
"""Bicara ke portal lewat /api/mesin: hapus | sudah | terbit <folder>. Token = HMAC dari kata sandi admin."""
import base64, hashlib, hmac, json, os, sys, urllib.request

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
elif perintah == "sudah":
    json.dump(api({"act": "list"}), open("sudah.json", "w"))
elif perintah == "terbit":
    d = sys.argv[2]
    for a in json.load(open(f"{d}/berita.json")):
        foto = [f for f in a.pop("foto", []) if os.path.exists(f"{d}/{f}")]
        a.pop("gambar", None); a.pop("id", None)
        if foto: a["i"] = "/media/" + foto[0]
        if len(foto) > 1:
            for k, cap in (("body", "Ilustrasi AI bergaya animasi"), ("body_en", "AI illustration, anime style")):
                p = a[k].split("\n\n"); p.insert(len(p) // 2, f"![{cap}](/media/{foto[1]})"); a[k] = "\n\n".join(p)
        kata = (len(a["body"].split()), len(a["body_en"].split()))
        # Kurang dari 1500 kata atau tanpa gambar: ditahan untuk ditinjau redaksi.
        a["s"] = "published" if min(kata) >= 1500 and foto else "review"
        r = api({"act": "publish", "article": a, "images": {f: base64.b64encode(open(f"{d}/{f}", "rb").read()).decode() for f in foto}})
        print(a["s"], "kata ID/EN", kata, r.get("slug"))
