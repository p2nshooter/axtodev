#!/usr/bin/env python3
"""Tim berita Media Bahari, satu giliran penuh (pemilik, 28–29 Des 2026: lebih dari 100 berita panjang sehari dari seluruh dunia, dicetak
sudah lengkap enam bahasa, sumbernya dicantumkan, semuanya otomatis dan gratis).

  Perancang     perancang.py, sebelum berkas ini: topik hangat per menu -> briefs.json, rencana.json
  Juru tulis    sebagian di sini dengan Workers AI (jatah gratis), sisanya di GPU Colab dengan model terbuka -> juru_tulis.py
  Pelukis       GPU Colab: dua ilustrasi per berita
  Juru bahasa   GPU Colab: Mandarin, Spanyol, Arab, Hindi
  Penerbit      di sini: setiap berita tayang begitu keenam bahasa dan gambarnya lengkap; yang belum sempat lengkap dilanjutkan giliran berikutnya

Kemajuan setiap anggota ditulis ke mesin/tim.json dan tampil di portal (menu Tim berita)."""
import concurrent.futures as cf, datetime as dt, json, os, re, sys, threading, time

import awan, gpu, juru_tulis, portal

MENIT = float(os.environ.get("MENIT") or 100); T0 = time.time(); LAIN = ["zh", "es", "ar", "hi"]
KET = {"id": "Ilustrasi AI bergaya animasi", "en": "AI illustration, anime style", "zh": "AI 插图，动画风格", "es": "Ilustración de IA, estilo anime", "ar": "رسم توضيحي بالذكاء الاصطناعي بأسلوب الأنمي", "hi": "एआई चित्रण, एनीमे शैली"}
rencana, briefs = json.load(open("rencana.json")), json.load(open("briefs.json")); menurut = {b["id"]: b for b in briefs}
naskah, gambar, bahasa, tolak, tayang, gagal, gembok = {}, {}, {}, {}, {}, {}, threading.RLock()
tim = {"at": int(time.time() * 1000), "mulai": int(time.time() * 1000), "giliran": rencana["giliran"], "jalan": True, "target": sum(not b["cadangan"] for b in briefs), "anggota": {
    "perancang": {"st": "selesai", "jadi": sum(not b["cadangan"] for b in briefs), "ket": f"{rencana['sinyal']['judul']:,} judul dari {rencana['sinyal']['media']} media, {rencana['sinyal']['peristiwa']:,} peristiwa baru".replace(",", ".").replace(". ", ", ")},
    "tulis_awan": {"st": "menunggu", "jadi": 0, "ket": ""}, "tulis_gpu": {"st": "menunggu", "jadi": 0, "ket": ""}, "pelukis": {"st": "menunggu", "jadi": 0, "ket": ""},
    "bahasa": {"st": "menunggu", "jadi": 0, "ket": ""}, "penerbit": {"st": "menunggu", "jadi": 0, "ket": ""}}}
_akhir = [0.0]


def lapor(paksa=False, **ubah):
    """Kemajuan ke portal, paling sering sekali semenit (R2: satu tulisan per detik per berkas)."""
    with gembok:
        for k, v in ubah.items(): tim["anggota"][k].update(v)
        tim["at"] = int(time.time() * 1000); tim["tayang"], tim["ditolak"] = len(tayang), len(tolak)
        tim["berita"] = [{"t": naskah[i]["t"], "c": naskah[i]["c"], "slug": s} for i, s in list(tayang.items())[-40:]]
        if not paksa and time.time() - _akhir[0] < 60: return
        _akhir[0] = time.time(); isi = json.dumps(tim, ensure_ascii=False).encode()
    portal.taruh("mesin/tim.json", isi)


def sisip(body, bs, nama):
    """Gambar kedua dipasang sebelum subjudul tengah; tempatnya sama di keenam bahasa karena susunan paragrafnya sama."""
    p = re.split(r"\n\s*\n", body); j = [i for i, x in enumerate(p) if x.startswith("## ")]
    if j: p.insert(j[len(j) // 2], f"![{KET[bs]}](/media/{nama}.webp)")
    return "\n\n".join(p)


def terbitkan(i):
    h, foto, B = naskah[i], gambar[i], bahasa[i]
    if not h.get("terunggah"):
        for n in foto:
            for akhir, k in ((".webp", f"m/{n}.webp"), ("-k.webp", f"m/{n}-k.webp"), ("-og.jpg", f"m/{n}-og.jpg"), (".asli.webp", f"asli/{n}.webp")):
                p = f"out/{n}{akhir}"; r = portal.taruh(k, open(p, "rb").read()) if os.path.exists(p) else {"error": "berkas hilang"}
                if not (r or {}).get("ok") and k.startswith("m/") and not k.endswith(("-k.webp", "-og.jpg")): gagal[i] = "gambar tidak tersimpan"; return
        h["terunggah"] = True
    dua = foto[1] if len(foto) > 1 else None; pas = lambda bs, body: sisip(body, bs, dua) if dua else body
    en = h["kepala"].get("en") or {}
    isi = {"en": {"t": en.get("t") or h["t"], "e": en.get("e") or h["e"], "tn": en.get("tn") or h["tg"], "body": pas("en", h["body_en"])}, **{b: {**B[b], "body": pas(b, B[b]["body"])} for b in LAIN}}
    for b, x in isi.items(): x["tn"] = [(kamus.get(t) or {}).get(b) or n for t, n in zip(h["tg"], x["tn"])]  # nama topik yang sudah dipakai situs tidak berubah
    r = portal.api("terbit", article={"t": h["t"], "e": h["e"], "c": h["c"], "body": pas("id", h["body"]), "i": f"/media/{foto[0]}.webp", "tg": h["tg"], "refs": h["refs"], "pn": h["pn"]}, bahasa=isi) or {}
    if r.get("slug"): tayang[i] = r["slug"]; print(f"TAYANG {len(tayang)}: {h['c']} | {h['t'][:80]}", flush=True)
    else: gagal[i] = str(r.get("error") or "ditolak") + " " + " ".join(r.get("kurang") or []); print("tidak terbit:", h["t"][:60], "·", gagal[i], flush=True)
    lapor(penerbit={"st": "kerja", "jadi": len(tayang)})


def cek(i):
    with gembok:
        if i in naskah and i in gambar and i not in tayang and i not in gagal and all(b in bahasa.get(i, {}) for b in LAIN): terbitkan(i)


def terima(p):
    f = os.path.basename(p)
    if not f.endswith(".json"): return
    i, jenis, _ = f.rsplit(".", 2); h = json.load(open(p))
    with gembok:
        if jenis == "naskah": naskah[i] = h; lapor(tulis_gpu={"st": "kerja", "jadi": tim["anggota"]["tulis_gpu"]["jadi"] + 1})
        elif jenis == "tolak": tolak[i] = h["sebab"]
        elif jenis == "gambar": gambar[i] = h["foto"]; lapor(tulis_gpu={"st": "selesai"}, pelukis={"st": "kerja", "jadi": sum(map(len, gambar.values()))})
        elif jenis in LAIN: bahasa.setdefault(i, {})[jenis] = h; lapor(pelukis={"st": "selesai"}, bahasa={"st": "kerja", "jadi": sum(map(len, bahasa.values())), "ket": f"target {len(naskah) * 4}"})
    cek(i)


def tulis_di_awan(bagian):
    """Sebagian topik ditulis dengan jatah gratis Workers AI; yang tidak jadi dikembalikan ke GPU."""
    f = lambda sistem, isi, n, js=False, suhu=0.5: awan.tanya([{"role": "system", "content": sistem}, {"role": "user", "content": isi}], n, js, suhu); balik = []
    def satu(b):
        try: h, sebab = juru_tulis.tulis(b, f, 2000, topik, lambda *a: print("awan:", *a, flush=True))
        except awan.Habis: h, sebab = None, "habis"
        except Exception as e: h, sebab = None, f"galat {type(e).__name__}: {str(e)[:100]}"
        with gembok:
            if h: naskah[b["id"]] = h; lapor(tulis_awan={"st": "kerja", "jadi": tim["anggota"]["tulis_awan"]["jadi"] + 1})
            elif sebab == "habis" or sebab.startswith("galat"): balik.append(b); print("awan mengembalikan:", b["judul"][:60], "·", sebab, flush=True)
            else:
                tolak[b["id"]] = sebab; print("awan menolak:", b["judul"][:60], "·", sebab, flush=True)
                g = next((c for c in cad_awan if c["kategori"] == b["kategori"]), cad_awan[0] if cad_awan else None)
                if g: cad_awan.remove(g); balik.append({**g, "cadangan": False})
    with cf.ThreadPoolExecutor(4) as ex: list(ex.map(satu, bagian))
    with gembok: kirim = {"naskah": [naskah[b["id"]] for b in bagian if b["id"] in naskah], "briefs": balik}
    lapor(True, tulis_awan={"st": "selesai", "ket": awan.catatan().split(": ", 1)[1]}); print(awan.catatan(), f"· {len(kirim['naskah'])} naskah, {len(balik)} dikembalikan", flush=True)
    if not gpu.susulan(kirim): print("susulan gagal dikirim", flush=True)


# ── persiapan ──
daftar = (portal.baca("idx/topik.json") or {}).get("a") or []; topik, kamus = [x["t"] for x in daftar[:60]], {x["t"]: x.get("b") or {} for x in daftar}
sisa = (portal.baca("mesin/sisa.json") or {}).get("a") or []
for x in sisa: i = x["naskah"]["id"]; naskah[i], gambar[i], bahasa[i] = {**x["naskah"], "terunggah": True}, x["foto"], x["bahasa"]
if sisa: print(len(sisa), "berita giliran lalu dilanjutkan")
lanjut = [{"id": i, "dari": "en", "ke": [b for b in LAIN if b not in bahasa[i]], "t": h["t"], "e": h["e"], "tn": h["tg"], "body": h["body_en"], "kepala": h["kepala"]} for i, h in naskah.items()]

utama, cadangan = sorted((b for b in briefs if not b["cadangan"]), key=lambda b: -b["s"]), [b for b in briefs if b["cadangan"]]
n_awan = min(int(os.environ.get("AWAN") or 99), len(utama) * 2 // 3, max(0, int((awan.sisa() - 250 * max(0, 5 - rencana["giliran"])) // 470)))
di_awan, di_gpu = utama[:n_awan], utama[n_awan:]; cad_awan = cadangan[:max(0, len(cadangan) * n_awan // max(1, len(utama)))]; cad_gpu = [b for b in cadangan if b not in cad_awan]
print(f"dibagi: {len(di_awan)} topik ditulis di awan, {len(di_gpu)} di GPU, {len(cadangan)} cadangan, {len(lanjut)} lanjutan", flush=True)
gpu.mulai({"menit": MENIT - 4, "paralel": int(os.environ.get("PARALEL") or 10), "berita": {"briefs": di_gpu + cad_gpu, "topik": topik, "susulan": bool(di_awan), "penulis": int(os.environ.get("PENULIS") or 4), "menit_tulis": MENIT * 0.45}, "terjemah": lanjut}); gpu.nyalakan()
lapor(True, tulis_gpu={"st": "kerja" if di_gpu else "selesai"}, tulis_awan={"st": "kerja" if di_awan else "selesai"})
if di_awan: threading.Thread(target=tulis_di_awan, args=(di_awan,), daemon=True).start()
tuntas = gpu.pantau(terima, MENIT)
for i in list(naskah): cek(i)

# yang belum lengkap bahasanya disimpan supaya pekerjaannya tidak hilang
belum = []
for i, h in naskah.items():
    if i in tayang or i not in gambar or i in gagal: continue
    if not h.get("terunggah"):
        for n in gambar[i]:
            for akhir, k in ((".webp", f"m/{n}.webp"), ("-k.webp", f"m/{n}-k.webp"), ("-og.jpg", f"m/{n}-og.jpg"), (".asli.webp", f"asli/{n}.webp")):
                if os.path.exists(f"out/{n}{akhir}"): portal.taruh(k, open(f"out/{n}{akhir}", "rb").read())
    belum.append({"naskah": h, "foto": gambar[i], "bahasa": bahasa.get(i, {})})
portal.taruh("mesin/sisa.json", {"at": int(time.time() * 1000), "a": belum[:30]})
lama = portal.baca("mesin/tim.json") or {}; menit = round((time.time() - T0) / 60)
tim["jalan"] = False; tim["riwayat"] = [{"at": tim["mulai"], "tayang": len(tayang), "ditolak": len(tolak), "sisa": len(belum), "menit": menit}, *(lama.get("riwayat") or [])][:40]
lapor(True, **{k: {"st": "selesai"} for k in tim["anggota"]})
print(f"giliran selesai dalam {menit} menit: {len(tayang)} tayang, {len(tolak)} ditolak juru tulis, {len(gagal)} gagal terbit, {len(belum)} dilanjutkan nanti; pabrik {'tuntas' if tuntas else 'berhenti sebelum tuntas'}")
for i, s in tolak.items(): print("  ditolak:", (menurut.get(i) or {}).get("judul", i)[:70], "·", s)
if os.environ.get("GITHUB_OUTPUT"): open(os.environ["GITHUB_OUTPUT"], "a").write(f"tayang={len(tayang)}\n")
sys.exit(0 if tayang or not utama else 1)
