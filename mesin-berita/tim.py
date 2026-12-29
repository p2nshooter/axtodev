#!/usr/bin/env python3
"""Tim berita Media Bahari, satu giliran penuh (pemilik, 28–29 Des 2026: lebih dari 100 berita panjang sehari dari seluruh dunia, dicetak
sudah lengkap enam bahasa, sumbernya dicantumkan, semuanya otomatis dan gratis).

  Perancang     perancang.py, sebelum berkas ini: topik hangat per menu -> briefs.json, rencana.json
  Juru tulis    Gemma 4 lewat pintu penulis (pena.py) -> juru_tulis.py
  Juru bahasa   model yang sama: Mandarin, Spanyol, Arab, Hindi -> bahasa.py
  Pelukis       jatah gratis Workers AI, lalu prosesor runner sendiri yang tidak punya batas harian (lukis.py, lukis_cpu.py); GPU Colab
                hanya bila keduanya tidak bisa
  Penerbit      setiap berita tayang begitu keenam bahasa dan gambarnya lengkap; yang belum lengkap dilanjutkan giliran berikutnya

Cadangan: bila pintu penulis tertutup, GPU Colab mengerjakan semuanya (pabrik.py); bila GPU juga tertutup, Workers AI menulis sebanyak
jatah gratisnya. Kemajuan setiap anggota ditulis ke mesin/tim.json dan tampil di portal (menu Tim berita)."""
import concurrent.futures as cf, json, os, re, subprocess, sys, threading, time

import awan, bahasa as juru, gpu, juru_tulis, lukis, pena, perancang, portal

MENIT = float(os.environ.get("MENIT") or 100); T0 = time.time(); LAIN, KET = ["zh", "es", "ar", "hi"], juru.KET
rencana, briefs = json.load(open("rencana.json")), json.load(open("briefs.json")); menurut = {b["id"]: b for b in briefs}
naskah, gambar, bahasa, tolak, tayang, gagal, antre_terbit, gembok = {}, {}, {}, {}, {}, {}, {}, threading.RLock()
penerbit = cf.ThreadPoolExecutor(1)
tim = {"at": int(time.time() * 1000), "mulai": int(time.time() * 1000), "giliran": rencana["giliran"], "jalan": True, "target": sum(not b["cadangan"] for b in briefs), "anggota": {
    "perancang": {"st": "selesai", "jadi": sum(not b["cadangan"] for b in briefs), "ket": f"{rencana['sinyal']['judul']:,} judul dari {rencana['sinyal']['media']} media, {rencana['sinyal']['peristiwa']:,} peristiwa baru".replace(",", ".").replace(". ", ", ")},
    "tulis": {"st": "menunggu", "jadi": 0, "ket": ""}, "pelukis": {"st": "menunggu", "jadi": 0, "ket": ""}, "bahasa": {"st": "menunggu", "jadi": 0, "ket": ""}, "penerbit": {"st": "menunggu", "jadi": 0, "ket": ""}}}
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


# ── penerbit ──
def sisip(body, bs, nama):
    """Gambar kedua dipasang sebelum subjudul tengah; tempatnya sama di keenam bahasa karena susunan paragrafnya sama."""
    p = re.split(r"\n\s*\n", body); j = [i for i, x in enumerate(p) if x.startswith("## ")]
    if j: p.insert(j[len(j) // 2], f"![{KET[bs]}](/media/{nama}.webp)")
    return "\n\n".join(p)


def simpan_gambar(i, foto):
    """Gambar bertanda air ke situs, lukisan aslinya ke berkas tertutup. False bila gambar utamanya tidak tersimpan."""
    if naskah[i].get("terunggah"): return True
    for n in foto:
        lukis.rapikan(n)
        for akhir, k in ((".webp", f"m/{n}.webp"), ("-k.webp", f"m/{n}-k.webp"), ("-og.jpg", f"m/{n}-og.jpg"), (".asli.webp", f"asli/{n}.webp")):
            if not (portal.taruh(k, open(f"out/{n}{akhir}", "rb").read()) or {}).get("ok") and akhir in (".webp", ".asli.webp"): return False
    naskah[i]["terunggah"] = True; return True


def terbitkan(i):
    try:
        h, foto, B = naskah[i], gambar[i], bahasa[i]; ini = perancang.ringkas(h)
        if any(perancang.serupa(ini, x) for x in sudah_ada): gagal[i] = "peristiwanya sudah tayang"; print("tidak terbit:", h["t"][:60], "· peristiwanya sudah tayang", flush=True); return
        if not simpan_gambar(i, foto): gagal[i] = "gambar tidak tersimpan"; print("tidak terbit:", h["t"][:60], "· gambar tidak tersimpan", flush=True); return
        dua = foto[1] if len(foto) > 1 else None; pas = lambda bs, body: sisip(body, bs, dua) if dua else body; en = h["kepala"].get("en") or {}
        isi = {"en": {"t": en.get("t") or h["t"], "e": en.get("e") or h["e"], "tn": en.get("tn") or h["tg"], "body": pas("en", h["body_en"])}, **{b: {**B[b], "body": pas(b, B[b]["body"])} for b in LAIN}}
        for b, x in isi.items(): x["tn"] = [(kamus.get(t) or {}).get(b) or n for t, n in zip(h["tg"], x["tn"])]  # nama topik yang sudah dipakai situs tidak berubah
        r = portal.api("terbit", article={"t": h["t"], "e": h["e"], "c": h["c"], "body": pas("id", h["body"]), "i": f"/media/{foto[0]}.webp", "tg": h["tg"], "refs": h["refs"], "pn": h["pn"], "ck": h.get("ck") or 0}, bahasa=isi) or {}
        if r.get("slug"): tayang[i] = r["slug"]; sudah_ada.append(ini); print(f"TAYANG {len(tayang)}: {h['c']} | {h['t'][:80]}", flush=True)
        else: gagal[i] = str(r.get("error") or "ditolak") + " " + " ".join(r.get("kurang") or []); print("tidak terbit:", h["t"][:60], "·", gagal[i], flush=True)
        lapor(penerbit={"st": "kerja", "jadi": len(tayang)})
    except Exception as e: gagal[i] = type(e).__name__; print("penerbit:", type(e).__name__, gpu.sensor(str(e))[:120], flush=True)


def cek(i):
    with gembok:
        if i not in antre_terbit and i in naskah and gambar.get(i) and all(b in bahasa.get(i, {}) for b in LAIN): antre_terbit[i] = penerbit.submit(terbitkan, i)


def dapat_gambar(i, foto):
    try: simpan_gambar(i, foto)   # langsung tersimpan: bila giliran ini terhenti, lukisannya tidak hilang
    except Exception as e: print("gambar belum tersimpan:", type(e).__name__, flush=True)
    with gembok: gambar[i] = foto
    lapor(pelukis={"st": "kerja", "jadi": sum(map(len, gambar.values()))}); cek(i)


def dapat_bahasa(i, b, h):
    with gembok: bahasa.setdefault(i, {})[b] = h
    lapor(bahasa={"st": "kerja", "jadi": sum(map(len, bahasa.values())), "ket": f"dari {len(naskah) * 4}"}); cek(i)


def dapat_naskah(h):
    with gembok: naskah[h["id"]] = h
    lapor(tulis={"st": "kerja", "jadi": tim["anggota"]["tulis"]["jadi"] + 1})


def simpan_sisa():
    """Berita yang sudah ditulis tetapi belum tayang, untuk giliran berikutnya; yang paling lengkap di depan."""
    with gembok: l = [(i, dict(h), list(gambar.get(i) or []), dict(bahasa.get(i, {}))) for i, h in naskah.items() if i not in tayang and i not in gagal]
    belum = [{"naskah": {k: v for k, v in h.items() if k != "terunggah"}, "foto": foto if h.get("terunggah") else [], "bahasa": b} for _, h, foto, b in l]
    belum.sort(key=lambda x: -(bool(x["foto"]) * 2 + len(x["bahasa"]))); portal.taruh("mesin/sisa.json", {"at": int(time.time() * 1000), "a": belum[:40]}); return belum


penyimpan = threading.Event()
def jaga_sisa():
    """Setiap sepuluh menit selama bekerja: bila giliran ini terhenti di tengah jalan, tidak ada yang ditulis ulang atau tayang dua kali."""
    while not penyimpan.wait(600):
        try: simpan_sisa()
        except Exception as e: print("sisa belum tersimpan:", type(e).__name__, flush=True)


# ── di runner: menulis, menerjemahkan, dan melukis tanpa GPU ──
def di_runner(f, Habis, utama, cadangan, penulis, penerjemah, alih=None, ringan=None):
    """Tiga kelompok bekerja bersamaan; setiap naskah langsung dilukis dan diterjemahkan begitu jadi."""
    batas_tulis, batas = T0 + MENIT * 60 * 0.62, T0 + MENIT * 60 * 0.9; lukis.BATAS[0] = batas; pena.BATAS[0] = T0 + MENIT * 60 * 0.95; antre, cad, habis = list(utama), list(cadangan), threading.Event()
    P, L, B = cf.ThreadPoolExecutor(penulis), cf.ThreadPoolExecutor(2), cf.ThreadPoolExecutor(penerjemah); belum_hari_ini = lambda: max(0, rencana["target"] - sum(m["ada"] for m in rencana["menu"].values()) - len(gambar))

    def melukis(i):
        # dua gambar per berita selama jatahnya cukup untuk semua berita hari ini, atau selama prosesor tidak sedang ditunggu berita lain
        try: foto = lukis.berita(naskah[i], lambda: lukis.sisa() > belum_hari_ini() + 1 or (lukis.cpu_hidup() and L._work_queue.qsize() < 2 and time.time() < batas_tulis))
        except Exception as e: foto = []; print("pelukis:", type(e).__name__, str(e)[:100], flush=True)
        if foto: dapat_gambar(i, foto)

    def mengalihkan(i, b, kali=1):
        if habis.is_set() or time.time() > batas: return
        h = naskah[i]; en = h["kepala"].get("en") or {}
        try: x = juru.terjemah_berita(alih or f, {"dari": "en", "t": en.get("t") or h["t"], "e": en.get("e") or h["e"], "tn": en.get("tn") or h["tg"], "body": h["body_en"], "kepala": h["kepala"]}, b, ringan=ringan)
        except Habis: habis.set(); return
        except Exception as e: x = None; print("juru bahasa:", type(e).__name__, str(e)[:100], flush=True)
        if x and naskah[i] is h: dapat_bahasa(i, b, x)
        elif kali < 2: mengalihkan(i, b, kali + 1)
        else: print("belum diterjemahkan:", b, "·", h["t"][:60], flush=True)

    def menulis():
        while not habis.is_set() and time.time() < batas_tulis:
            with gembok:
                if not antre: return
                b = antre.pop(0)
            try: h, sebab = juru_tulis.tulis(b, f, 2600, topik, lambda *a: print(*a, flush=True), ringan, alih)
            except Habis: habis.set(); return
            except Exception as e:
                h, sebab = None, f"galat {type(e).__name__}: {str(e)[:100]}"
                if isinstance(e, RuntimeError) and not b.get("ulang"):   # server model sedang ramai, bukan beritanya yang salah: ditulis lagi nanti
                    with gembok: antre.append({**b, "ulang": 1})
                    continue
            if h:
                dapat_naskah(h); L.submit(melukis, h["id"])
                for x in LAIN: B.submit(mengalihkan, h["id"], x)
                continue
            with gembok:
                tolak[b["id"]] = sebab; g = next((c for c in cad if c["kategori"] == b["kategori"]), cad[0] if cad else None)
                if g: cad.remove(g); antre.append(g)
    for i in list(naskah):  # berita giliran lalu yang belum lengkap didahulukan
        if not gambar.get(i): L.submit(melukis, i)
        for x in LAIN:
            if x not in bahasa.get(i, {}): B.submit(mengalihkan, i, x)
    lapor(True, tulis={"st": "kerja" if utama else "selesai"})
    for j in [P.submit(menulis) for _ in range(penulis)]: j.result()
    lapor(True, tulis={"st": "selesai"}); L.shutdown(); lapor(True, pelukis={"st": "selesai", "ket": ""}); B.shutdown(); lapor(True, bahasa={"st": "selesai"})
    print(pena.catatan(), "|", awan.catatan(), "|", lukis.catatan(), flush=True); print("terjemahan ditolak pemeriksa:", dict(sorted(juru.sebab_gagal.items(), key=lambda x: -x[1])), flush=True)


# ── di GPU Colab ──
def buka_gpu():
    """Runtime GPU gratis dari Google Colab; False bila jatahnya hari ini sudah habis."""
    if not os.environ.get("RT"): return False
    sini = os.path.dirname(os.path.abspath(__file__))
    for a in (["colab_masuk.py"], ["colab_runtime.py", "buka"]):
        if subprocess.run([sys.executable, *a], cwd=sini).returncode: print("GPU Colab belum terbuka; giliran ini dikerjakan tanpa GPU", flush=True); return False
    return True


def terima(p):
    """Hasil dari pabrik di GPU: naskah, gambar, dan terjemahan, satu berkas satu hasil."""
    f = os.path.basename(p)
    if not f.endswith(".json"): return
    i, jenis, _ = f.rsplit(".", 2); h = json.load(open(p))
    if jenis == "naskah": dapat_naskah(h); cek(i)
    elif jenis == "tolak": tolak[i] = h["sebab"]
    elif jenis == "gambar": dapat_gambar(i, h["foto"])
    elif jenis in LAIN: dapat_bahasa(i, jenis, h)


def di_gpu(tugas, menit):
    try: gpu.mulai({**tugas, "menit": menit - 3, "paralel": int(os.environ.get("PARALEL") or 10)}); gpu.nyalakan(); print("pabrik", "tuntas" if gpu.pantau(terima, menit) else "berhenti sebelum tuntas", flush=True)
    except SystemExit as e: print("GPU:", gpu.sensor(str(e))[:200], flush=True)
    finally: subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "colab_runtime.py"), "tutup"])


# ── persiapan ──
sudah_ada = [perancang.ringkas(x) for x in portal.api("list") if x.get("s") == "published"][:400]
daftar = (portal.baca("idx/topik.json") or {}).get("a") or []; topik, kamus = [x["t"] for x in daftar[:60]], {x["t"]: x.get("b") or {} for x in daftar}
sisa = (portal.baca("mesin/sisa.json") or {}).get("a") or []
sisa = [x for x in sisa if x["naskah"]["id"] not in set(rencana.get("buang") or [])]
for x in sisa:
    i, h = x["naskah"]["id"], x["naskah"]; cocok = {b: y for b, y in x["bahasa"].items() if juru.sepadan(h["body_en"], y["body"]) >= 0.55 and juru.seisi(y, b) >= 0.3}   # hanya terjemahan yang memang milik berita ini
    if len(cocok) < len(x["bahasa"]): print("terjemahan yang bukan miliknya dibuang:", " ".join(sorted(set(x["bahasa"]) - set(cocok))), "·", h["t"][:60], flush=True)
    naskah[i], gambar[i], bahasa[i] = {**h, "terunggah": bool(x["foto"])}, x["foto"], cocok
for b in briefs:   # nomor berita tidak pernah boleh sama dengan berita yang menunggu
    while b["id"] in naskah: b["id"] += "b"
utama, cadangan = sorted((b for b in briefs if not b["cadangan"]), key=lambda b: -b["s"]), [b for b in briefs if b["cadangan"]]
print(f"{len(utama)} topik, {len(cadangan)} cadangan, {len(sisa)} berita giliran lalu dilanjutkan · gambar yang masih bisa dilukis tanpa GPU hari ini: {lukis.sisa()}", flush=True); lapor(True)

threading.Thread(target=jaga_sisa, daemon=True).start()
if pena.siap(): di_runner(pena.tanya, pena.Habis, utama, cadangan, int(os.environ.get("PENULIS") or 5), int(os.environ.get("BAHASA") or 6), *(lambda s, isi, n=1500, js=False, suhu=0.4, k=k: pena.tanya(s, isi, n, js, suhu, k) for k in (pena.CEPAT, pena.RINGAN)))
elif buka_gpu():
    di_gpu({"berita": {"briefs": utama + cadangan, "topik": topik, "penulis": 4, "menit_tulis": MENIT * 0.45}, "terjemah": [{"id": i, "dari": "en", "ke": [b for b in LAIN if b not in bahasa[i]], "t": h["t"], "e": h["e"], "tn": h["tg"], "body": h["body_en"], "kepala": h["kepala"]} for i, h in naskah.items()]}, MENIT)
else:
    n = max(0, int(awan.sisa() // 1000)); print(f"cadangan terakhir: Workers AI menulis {min(n, len(utama))} berita", flush=True)
    di_runner(lambda s, isi, n=1500, js=False, suhu=0.4: awan.tanya([{"role": "system", "content": s}, {"role": "user", "content": isi}], n, js, suhu), awan.Habis, utama[:n], cadangan[:n // 3], 3, 3)

# gambar yang masih belum ada dilukis sekaligus di GPU: cukup beberapa menit
lukis.tutup()
polos = [h for i, h in naskah.items() if not gambar.get(i)]
if polos and time.time() - T0 < (MENIT - 25) * 60 and buka_gpu(): di_gpu({"lukis": polos}, min(45, MENIT - (time.time() - T0) / 60 - 5))
for i in list(naskah): cek(i)
for j in list(antre_terbit.values()): j.result()

# yang belum lengkap disimpan supaya pekerjaannya tidak hilang
penyimpan.set(); belum = simpan_sisa()
lama = portal.baca("mesin/tim.json") or {}; menit = round((time.time() - T0) / 60)
tim["jalan"] = False; tim["riwayat"] = [{"at": tim["mulai"], "tayang": len(tayang), "ditolak": len(tolak), "sisa": len(belum), "menit": menit}, *(lama.get("riwayat") or [])][:40]
lapor(True, **{k: {"st": "selesai"} for k in tim["anggota"]})
print(f"giliran selesai dalam {menit} menit: {len(tayang)} tayang, {len(tolak)} ditolak juru tulis, {len(gagal)} gagal terbit, {len(belum)} dilanjutkan nanti")
for i, s in tolak.items(): print("  ditolak:", (menurut.get(i) or {}).get("judul", i)[:70], "·", s)
if os.environ.get("GITHUB_OUTPUT"): open(os.environ["GITHUB_OUTPUT"], "a").write(f"tayang={len(tayang)}\n")
sys.exit(0 if tayang or not utama else 1)
