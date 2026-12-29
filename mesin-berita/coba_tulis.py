#!/usr/bin/env python3
"""Mencoba juru tulis dan juru bahasa tanpa menayangkan apa pun: `coba_tulis.py [berapa berita]`, sesudah perancang.py.

Mencetak setiap berita beserta sumbernya, terjemahannya, dan berapa permintaan ke model yang dipakai; dipakai untuk menilai mutu dan jatah
sebelum perubahan mesin dipasang di main (workflow tim-berita.yml, masukan `coba`)."""
import collections, concurrent.futures as cf, json, sys, time

import bahasa as juru, juru_tulis, pena, portal

LAIN = ["zh", "es", "ar", "hi"]; n = int((sys.argv[1:] or ["4"])[0]); briefs = [b for b in json.load(open("briefs.json")) if not b["cadangan"]][:n]
topik = [x["t"] for x in ((portal.baca("idx/topik.json") or {}).get("a") or [])[:60]]; kali = collections.Counter(); T0 = time.time()


def model(siapa, kelas):
    def f(s, isi, n=1500, js=False, suhu=0.4): kali[siapa] += 1; return pena.tanya(s, isi, n, js, suhu, kelas)
    return f


def satu(b):
    f, cepat, ringan = (model((b["id"], k), k) for k in (pena.KUAT, pena.CEPAT, pena.RINGAN)); t = time.time()
    try: h, sebab = juru_tulis.tulis(b, f, 2600, topik, lambda *a: print(*a, flush=True), ringan, cepat)
    except Exception as e: h, sebab = None, f"galat {type(e).__name__}: {str(e)[:120]}"
    if not h: return b, None, sebab, {}, time.time() - t
    en, out = h["kepala"]["en"], {}
    for x in LAIN:
        try: out[x] = juru.terjemah_berita(cepat, {"dari": "en", "t": en["t"], "e": en["e"], "tn": en["tn"], "body": h["body_en"], "kepala": h["kepala"]}, x, ringan=ringan)
        except Exception as e: out[x] = None; print("juru bahasa:", x, type(e).__name__, str(e)[:100], flush=True)
    return b, h, "", out, time.time() - t


with cf.ThreadPoolExecutor(min(n, 4)) as ex: hasil = list(ex.map(satu, briefs))
for b, h, sebab, out, lama in hasil:
    k = {x: v for (i, x), v in kali.items() if i == b["id"]}
    print(f"\n{'=' * 100}\n{b['kategori']} | {b['judul'][:100]}\npermintaan: {k} = {sum(k.values())}, {lama:.0f} detik, sumber: {', '.join(r['n'] + ' ' + str(len(r['teks'].split())) for r in b['refs'])}")
    if not h: print("DITOLAK:", sebab); continue
    print("terjemahan:", {x: (f"{len(y['body'])} huruf, sepadan {juru.sepadan(h['body_en'], y['body']):.2f}" if y else None) for x, y in out.items()})
    print(f"\n# {h['t']}\n{h['e']}\n[{', '.join(h['tg'])}] {h['kata']} kata\n\n{h['body']}\n\n--- EN: {h['kepala']['en']}\n{h['body_en'][:900]}")
    for x, y in out.items():
        if y: print(f"--- {x}: {y['t']} | {y['e']} | {y['tn']}\n{y['body'][:260]}")
    for r in b["refs"]: print(f"--- SUMBER {r['n']} {r['u']}\n{r['teks'][:1800]}")
print(f"\n{sum(1 for x in hasil if x[1])} dari {len(hasil)} jadi, {sum(kali.values())} permintaan, {time.time() - T0:.0f} detik\n{pena.catatan()}\nterjemahan ditolak pemeriksa: {dict(juru.sebab_gagal)}")
