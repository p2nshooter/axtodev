"""Juru video Media Bahari: memilih berita yang sedang hangat, menulis naskah, membacakannya, merakit video, mengunggahnya ke YouTube
@mediabahari, lalu mencatatnya di mediabahari.id. Berjalan sendiri di GitHub Actions, terpisah dari mesin berita.

  python3 video.py kabar          edisi panjang (16:9): tujuh berita, cuaca pelabuhan
  python3 video.py pendek 2       dua video tegak (9:16) dari berita terhangat yang belum punya video
  python3 video.py sampul         pasang gambar sampul di video lama yang belum memakainya (juga disusulkan di akhir setiap giliran)
  python3 video.py ajakan         video pendek ajakan subscribe (YouTube saja, tidak masuk daftar video situs)
  python3 video.py bersih <id>    versi tanpa tanda air dari video yang sudah tayang, untuk pembeli karyanya
UNGGAH=0 merakit tanpa mengunggah."""
import concurrent.futures as cf, datetime as dt, json, os, pathlib, re, subprocess, sys, time, traceback, urllib.error, urllib.parse, urllib.request
SINI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(SINI), str(SINI.parent / "mesin-berita")]
import film, naskah, portal, sampul, unggah
from naskah import BULAN, HARI, WIB, tanggal

ASAL = "https://mediabahari.id"; KERJA = pathlib.Path(os.environ.get("KERJA") or "kerja-video").resolve(); KIRIM = os.environ.get("UNGGAH", "1") != "0"
DUNIA = {"Internasional", "Teknologi", "Olahraga", "Ekonomi", "Politik"}
LANGGAN = f"https://www.youtube.com/channel/{unggah.KANAL}?sub_confirmation=1"
TAGAR_KANAL = {"Bahari": ("#Maritim", "#Kelautan"), "Nasional": ("#BeritaNasional",), "Internasional": ("#BeritaDunia", "#BeritaInternasional"), "Ekonomi": ("#Ekonomi", "#BeritaEkonomi"), "Olahraga": ("#Olahraga", "#BeritaOlahraga"), "Teknologi": ("#Teknologi", "#BeritaTeknologi"),
               "Politik": ("#Politik", "#BeritaPolitik"), "Daerah": ("#BeritaDaerah",), "Gaya Hidup": ("#GayaHidup",), "Layanan Publik": ("#LayananPublik",), "Suara Warga": ("#SuaraWarga",)}
TAGAR_UMUM = ("#BeritaHariIni", "#BeritaTerkini", "#BeritaTerbaru", "#Berita")
B = {  # kalimat baku uraian video per bahasa: nama acara, bulan, pengantar edisi, pengantar video pendek, baca lengkap, catatan AI, tagar, ajakan Facebook, ajakan subscribe
    "en": ("Kabar Bahari News", "January February March April May June July August September October November December".split(), "{n} stories of the day from Indonesia and around the world, with the port weather from BMKG. Narrated in Indonesian.", "News from Media Bahari, narrated in Indonesian.", "Read the full stories", "Voice and illustrations are made with AI from stories already published on mediabahari.id.", "#News #Indonesia #WorldNews", "Follow us on Facebook", "Subscribe to Media Bahari"),
    "zh": ("海讯 Kabar Bahari", list(range(1, 13)), "来自印尼和世界各地的{n}条当日要闻，附印尼气象局（BMKG）港口天气。印尼语播报。", "Media Bahari 新闻，印尼语播报。", "阅读全文", "配音和插图由人工智能根据 mediabahari.id 已发布的新闻制作。", "#新闻 #印尼 #国际新闻", "在 Facebook 上关注我们", "订阅 Media Bahari"),
    "es": ("Kabar Bahari Noticias", "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(), "{n} noticias del día de Indonesia y del mundo, con el tiempo en los puertos según BMKG. Narrado en indonesio.", "Noticias de Media Bahari, narradas en indonesio.", "Lea las noticias completas", "La voz y las ilustraciones se han creado con IA a partir de noticias ya publicadas en mediabahari.id.", "#Noticias #Indonesia #Mundo", "Síganos en Facebook", "Suscríbete a Media Bahari"),
    "ar": ("أخبار Kabar Bahari", "يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر".split(), "{n} من أهم أخبار اليوم من إندونيسيا والعالم، مع طقس الموانئ من هيئة BMKG. التعليق باللغة الإندونيسية.", "أخبار من Media Bahari، والتعليق باللغة الإندونيسية.", "اقرأ الأخبار كاملة", "الصوت والرسوم من إنتاج الذكاء الاصطناعي استنادا إلى أخبار منشورة في mediabahari.id.", "#أخبار #إندونيسيا #العالم", "تابعونا على فيسبوك", "اشترك في Media Bahari"),
    "hi": ("Kabar Bahari समाचार", "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split(), "इंडोनेशिया और दुनिया की दिन की {n} प्रमुख खबरें, साथ में BMKG से बंदरगाहों का मौसम। वाचन इंडोनेशियाई भाषा में।", "Media Bahari की खबर, वाचन इंडोनेशियाई भाषा में।", "पूरी खबरें पढ़ें", "आवाज़ और चित्र mediabahari.id पर प्रकाशित खबरों से AI द्वारा बनाए गए हैं।", "#समाचार #इंडोनेशिया #विश्व", "Facebook पर हमें फ़ॉलो करें", "Media Bahari को सब्सक्राइब करें"),
}
YT = {"en": "en", "zh": "zh-CN", "es": "es", "ar": "ar", "hi": "hi"}
tgl_bahasa = lambda d, bs: {"en": f"{d.day} {B['en'][1][d.month - 1]} {d.year}", "zh": f"{d.year}年{d.month}月{d.day}日", "es": f"{d.day} de {B['es'][1][d.month - 1]} de {d.year}", "ar": f"{d.day} {B['ar'][1][d.month - 1]} {d.year}", "hi": f"{d.day} {B['hi'][1][d.month - 1]} {d.year}"}[bs]
tagar = lambda t: "#" + "".join(w[:1].upper() + w[1:] for w in re.findall(r"[^\W_]+", t))
waktu = lambda s: f"{int(s) // 60:02d}:{int(s) % 60:02d}"


def ambil(url, coba=3):
    for i in range(coba):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"user-agent": "mesin-video-mediabahari"}), timeout=60) as r: return r.read()
        except OSError:
            if i == coba - 1: return None
            time.sleep(3)


class _Diam(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None


def alamat(slug, bs):
    """Alamat berita dalam bahasanya sendiri: situs mengalihkan bentuk Indonesianya ke alamat yang sudah diterjemahkan."""
    u = f"{portal.SITUS if 'localhost' in portal.SITUS else ASAL}/{bs}/berita/{slug}"
    try: urllib.request.build_opener(_Diam).open(urllib.request.Request(u, headers={"user-agent": "mesin-video-mediabahari"}), timeout=30); return u
    except urllib.error.HTTPError as e: l = e.headers.get("location") if e.code in (301, 308) else None; return urllib.parse.unquote(urllib.parse.urljoin(u, l)).replace(portal.SITUS, ASAL) if l else None
    except OSError: return None


def gambar(a, map_g):
    """Gambar induk tanpa tanda air bila tersimpan, kalau tidak gambar yang tayang."""
    nama = list(dict.fromkeys(re.findall(r"/media/([\w.-]+\.webp)", (a.get("i") or "") + " " + (a.get("body") or "")))); jadi = []
    for n in nama[:3]:
        n = re.sub(r"-k\.webp$", ".webp", n); p = map_g / n
        if not p.exists():
            d = portal.berkas(f"asli/{n}") or ambil(f"{portal.SITUS}/media/{n}")
            if not d or len(d) < 4000: continue
            p.write_bytes(d)
        jadi.append(str(p))
    return jadi


def lengkapi(a, map_g):
    x = {**a, **(portal.baca(f"a/{a['slug']}.json") or {})}; x["gambar"] = gambar(x, map_g); x["refs"] = x.get("refs") or []; return x


def pilih(semua, sudah, n, dunia, umur):
    """Terhangat dulu; paling banyak dua per menu; edisi dunia didahulukan beritanya dari luar negeri."""
    kini = time.time(); calon = []
    for a in semua:
        if a.get("s") != "published" or a.get("tarik") or not a.get("i") or a["slug"] in sudah: continue
        jam = (kini - dt.datetime.fromisoformat(a["d"].replace("Z", "+00:00")).timestamp()) / 3600
        if not 0 <= jam <= umur: continue
        calon.append((float(a.get("pn") or 45) + max(0, 18 - jam) + 4 * (len(a.get("bh") or []) >= 4) + (9 if dunia and a["c"] in DUNIA else 0), a))
    calon.sort(key=lambda x: -x[0]); l, per = [], {}
    for _, a in calon:
        if per.get(a["c"], 0) < 2 and not any(naskah.mirip(a["t"], b["t"]) > 0.6 for b in l): l.append(a); per[a["c"]] = per.get(a["c"], 0) + 1
        if len(l) == n: break
    return l


def halaman(berita):
    """Halaman Facebook yang diajak diikuti: Halaman topik beritanya (aturannya sama dengan autopost, portal-berita/src/topik-fb.js), lalu Media Bahari."""
    l = []
    try: l = [(x["nama"], x["url"]) for x in json.loads(subprocess.run(["node", str(SINI / "halaman.mjs")], input=json.dumps([{k: a.get(k) for k in ("t", "e", "c", "tg")} for a in berita], ensure_ascii=False), capture_output=True, text=True, check=True, timeout=60).stdout) if x]
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as e: print("halaman topik tidak terbaca:", type(e).__name__, flush=True)
    return list(dict.fromkeys(l))[:6] + [("Media Bahari", (portal.cfg() or {}).get("fb") or "https://www.facebook.com/media.bahari")]


def tagar_berita(berita, n):
    l = [t for a in berita for t in (a.get("tg") or [])[:4]]; return list(dict.fromkeys(x for x in (tagar(t) for t in l) if 3 < len(x) <= 28))[:n]


def tagar_uraian(awal, berita, maks=15):
    """Merek, topik beritanya, kanalnya, lalu tagar berita umum. Dibatasi supaya tetap relevan (di atas 60, YouTube mengabaikan semuanya)."""
    l = [*awal, *tagar_berita(berita, 9), *(x for a in berita for x in TAGAR_KANAL.get(a["c"], ())), *TAGAR_UMUM]
    unik = {}
    for x in l: unik.setdefault(x.lower(), x)
    return list(unik.values())[:maks]


def keterangan(jenis, berita, kini, lama, mulai, kait):
    """Judul, uraian, tag, dan terjemahannya untuk YouTube, serta kartu video di situs."""
    utama = berita[0]; bhs = {bs: (portal.baca(f"idx/bhs/{bs}.json") or {}).get("a", {}) for bs in ("zh", "es", "ar", "hi")}; T = {}
    for bs in B:
        t = [(a.get("t_en") if bs == "en" else (bhs[bs].get(a["slug"]) or [None])[0]) for a in berita]
        if all(t): T[bs] = t
    with cf.ThreadPoolExecutor(8) as ex: U = {bs: list(ex.map(lambda a, bs=bs: alamat(a["slug"], bs), berita)) for bs in T}
    fb = [f"{n}: {u}" for n, u in halaman(berita)]; kait = kait and naskah.besar(kait); url = [f"{ASAL}/berita/{a['slug']}" for a in berita]; smb = ", ".join(dict.fromkeys(str(r.get("n") or "") for a in berita for r in a["refs"] if isinstance(r, dict) and r.get("n"))); tg = tagar_berita(berita, 9 if jenis == "kabar" else 6); d = tanggal(kini)
    if jenis == "kabar":
        nama = "Kabar Dunia" if kini.hour >= 14 else "Kabar Bahari"; judul = f"{naskah.judul_pendek(kait or utama['t'], 100 - len(nama) - len(d) - 4)} | {nama} {d}"; bab = [f"{waktu(0)} Cuplikan"] + [f"{waktu(s)} {naskah.judul_pendek(a['t'], 86)}" for a, s in zip(berita, mulai)]
        uraian = "\n".join([f"{naskah.salam(kini.hour)}. {nama} edisi {HARI[kini.weekday()]}, {d}: {len(berita)} berita terhangat dari Indonesia dan dunia dalam {round(lama / 60)} menit.", "", f"🔔 Subscribe Media Bahari: {LANGGAN}", "", *bab, *([f"{waktu(mulai[len(berita)])} Cuaca pelabuhan"] if len(mulai) > len(berita) + 1 else []), "", "Baca berita lengkapnya:", *[f"{i + 1}. {a['t']}\n{u}" for i, (a, u) in enumerate(zip(berita, url))], "", "Ikuti kami di Facebook:", *fb, "", f"In English: {B['en'][2].format(n=len(berita))} {B['en'][4]}: {ASAL}/en", "", *([f"Sumber: {smb}"] if smb else []), "Suara dan ilustrasi dibuat dengan AI dari berita yang sudah tayang di mediabahari.id.", "", " ".join(tagar_uraian(["#MediaBahari", tagar(nama)], berita))])
        L = {bs: {"judul": f"{t[0][:100 - len(B[bs][0]) - len(tgl_bahasa(kini, bs)) - 4]} | {B[bs][0]} {tgl_bahasa(kini, bs)}", "uraian": "\n".join([B[bs][2].format(n=len(berita)), "", f"🔔 {B[bs][8]}: {LANGGAN}", "", B[bs][4] + ":", *[f"{i + 1}. {x}\n{u or url[i]}" for i, (x, u) in enumerate(zip(t, U[bs]))], "", B[bs][7] + ":", *fb, "", B[bs][5], "", f"#MediaBahari {B[bs][6]}"])} for bs, t in T.items()}
    else:
        ekor = " #Shorts"; judul = naskah.judul_pendek(kait or utama["t"], 100 - len(ekor)); judul += next((f" {x}" for x in tg if len(judul) + len(x) + 1 + len(ekor) <= 100), "") + ekor
        inggris = [f"In English: {T['en'][0]}. {utama.get('e_en') or ''}".strip(), f"Read the full story: {U['en'][0] or url[0]}", ""] if "en" in T else []
        uraian = "\n".join([utama["e"], "", f"Baca lengkap: {url[0]}", f"🔔 Subscribe Media Bahari: {LANGGAN}", "", "Ikuti kami di Facebook:", *fb, "", *inggris, *([f"Sumber: {smb}"] if smb else []), "Suara dan ilustrasi dibuat dengan AI dari berita yang sudah tayang di mediabahari.id.", "", " ".join([*tagar_uraian(["#MediaBahari"], berita, 14), "#Shorts"])])
        e = {bs: (utama.get("e_en") if bs == "en" else (bhs[bs].get(utama["slug"]) or [None, ""])[1]) or "" for bs in T}
        L = {bs: {"judul": f"{t[0][:91]} #Shorts", "uraian": "\n".join([e[bs], "", f"{B[bs][4]}: {U[bs][0] or url[0]}", f"🔔 {B[bs][8]}: {LANGGAN}", "", B[bs][7] + ":", *fb, "", B[bs][3], B[bs][5], "", f"#MediaBahari {B[bs][6]} #Shorts"])} for bs, t in T.items()}
    tag, p = [], 0
    for x in ["Media Bahari", "mediabahari", "berita hari ini", "berita terbaru", "berita Indonesia", "berita terkini", *(["kabar bahari", "berita dunia"] if jenis == "kabar" else ["shorts berita"]), *dict.fromkeys(t for a in berita for t in (a.get("tg") or [])[:6]), *dict.fromkeys(a["c"] for a in berita)]:
        x = re.sub(r'[<>",]', "", x)[:60]
        if x and x.lower() not in [y.lower() for y in tag] and p + len(x) + 3 < 490: tag.append(x); p += len(x) + 3
    kartu = {"t": re.sub(r"\s#\w+", "", judul).strip(), "e": naskah.judul_pendek(utama["e"], 230) if jenis == "pendek" else f"{len(berita)} berita terhangat {d}: " + "; ".join(naskah.judul_pendek(a["t"], 70) for a in berita[:4]) + "."}
    for bs in L: kartu[f"t_{bs}"] = re.sub(r"\s#\w+", "", L[bs]["judul"]).strip(); kartu[f"e_{bs}"] = (L[bs]["uraian"].split("\n")[0])[:260]
    return {"judul": judul, "uraian": uraian, "tag": tag, "bahasa": {YT[bs]: v for bs, v in L.items()}}, kartu


def catat(riwayat, **k): portal.taruh("mesin/video.json", {"at": int(time.time() * 1000), "riwayat": riwayat[:60], **k})


def untuk_sosial(mp4, k, batas=90e6):
    """Berkas yang muat lewat pintu situs (100 MB); yang lebih besar dikecilkan ke 720p."""
    if mp4.stat().st_size < batas: return mp4
    kecil = k / "sosial.mp4"
    if not kecil.exists(): subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp4), "-vf", "scale=-2:720", "-c:v", "libx264", "-preset", "veryfast", "-b:v", "1700k", "-maxrate", "2200k", "-bufsize", "4400k", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(kecil)], check=False)
    return kecil if kecil.exists() and 0 < kecil.stat().st_size < batas else None


def kartu_situs(id, jpg):
    """Sampul edisi panjang juga menjadi gambar videonya di situs; hasilnya nama berkasnya, atau None."""
    s = KERJA / "sampul.webp"; sampul.Image.open(jpg).resize((960, 540), sampul.Image.LANCZOS).save(s, "WEBP", quality=84); nama = f"video-{id}-b.webp"
    return None if (portal.taruh(f"m/{nama}", s.read_bytes()) or {"error": 1}).get("error") else nama


def susulkan(maks=20):
    """Pasang sampul di video yang belum memakainya. Berhenti di penolakan pertama selama kanalnya belum diverifikasi, lalu dicoba lagi di giliran berikutnya."""
    d = portal.baca("video/daftar.json") or {"a": []}; map_g = KERJA / "gambar"; map_g.mkdir(parents=True, exist_ok=True); ubah, boleh = {}, True
    for v in [v for v in d["a"] if not v.get("sp")][:maks]:
        kartu = not v.get("p") and not str(v.get("i")).endswith("-b.webp")
        if not (boleh or kartu): continue
        n = portal.baca(f"asli/video/{v['id']}.json"); a = next((a for a in (n or {}).get("adegan", []) if a.get("j") == "berita" and a.get("i")), None)
        if not a: continue
        p = map_g / a["i"][0]; b = None if p.exists() else portal.berkas(f"asli/{a['i'][0]}") or ambil(f"{portal.SITUS}/media/{a['i'][0]}")
        if b: p.write_bytes(b)
        if not p.exists(): continue
        t = dt.datetime.fromisoformat(v["d"].replace("Z", "+00:00")).astimezone(WIB); jpg = sampul.buat(p, sampul.pendek(v["t"].split(" | ")[0]), a["c"], KERJA / f"susul-{v['id']}.jpg", *(("tegak",) if v.get("p") else ("lebar", f"{t.day} {BULAN[t.month - 1][:3]}")))
        if kartu and (nama := kartu_situs(v["id"], jpg)): ubah.setdefault(v["id"], {})["i"] = f"/media/{nama}"
        h = unggah.sampul(v["id"], jpg) if boleh else None; boleh = h is not None
        if h: ubah.setdefault(v["id"], {})["sp"] = 1
    if ubah: d = portal.baca("video/daftar.json") or d; [v.update(ubah.get(v["id"], {})) for v in d["a"]]; print("sampul video lama:", sum("sp" in x for x in ubah.values()), "terpasang,", portal.taruh("video/daftar.json", d), flush=True)


def terbitkan(n, berita, jenis, kini, daftar, riwayat, no=0):
    """Rakit, unggah, catat. Mengembalikan True bila tayang."""
    k = KERJA / f"{jenis}{no}"; mp4 = KERJA / f"{jenis}{no}.mp4"; lama, mulai = film.rakit(n, mp4, k); awal = [m for m, a in zip(mulai, n["adegan"]) if a["j"] in ("berita", "cuaca", "tutup")]
    kait = n["adegan"][0].get("kait"); kait = kait[0]["t"] if isinstance(kait, list) else kait; m, kartu = keterangan(jenis, berita, kini, lama, awal, kait); (KERJA / f"{jenis}{no}.json").write_text(json.dumps({"meta": m, "kartu": kartu, "naskah": film.resep(n)}, ensure_ascii=False, indent=1))
    print(f"judul: {m['judul']}\nbahasa: {', '.join(m['bahasa']) or '-'} · naskah: {', '.join(sorted({a.get('oleh', '') for a in n['adegan'] if a.get('oleh')}))}", flush=True)
    jpg = sampul.buat(berita[0]["gambar"][0], sampul.pendek(kait or berita[0]["t"]), berita[0]["c"], KERJA / f"{jenis}{no}.jpg", *(("lebar", f"{kini.day} {BULAN[kini.month - 1][:3]}") if jenis == "kabar" else ("tegak",)))
    if not KIRIM: print("UNGGAH=0: tidak diunggah"); return False
    id = unggah.unggah(mp4, m); print(f"terunggah: https://youtu.be/{id}", flush=True); gbr = (jenis == "kabar" and kartu_situs(id, jpg)) or pathlib.Path(berita[0]["gambar"][0]).name
    r = unggah.keadaan(id); print(f"YouTube: {r['privasi']}, {r['unggahan']} {r['alasan'] or ''}· bahasa: {', '.join(r['bahasa']) or '-'}", flush=True); terpasang = unggah.sampul(id, jpg)
    portal.taruh(f"asli/video/{id}.json", {**film.resep(n), "slug": [a["slug"] for a in berita]}); portal.taruh(f"asli/video/{id}.ogg", (k / "suara.ogg").read_bytes())
    if r["privasi"] == "public" and r["unggahan"] not in ("failed", "rejected"):
        siar = untuk_sosial(mp4, k) and not (portal.taruh(f"film/{id}.mp4", untuk_sosial(mp4, k).read_bytes()) or {}).get("error")   # salinan bertanda air untuk autopost (portal-berita/src/sosial.js)
        x = {"id": id, "d": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "s": round(lama), "i": f"/media/{gbr}", "b": [a["slug"] for a in berita], **({"p": 1, "satu": berita[0]["slug"]} if jenis == "pendek" else {}), **({"f": 1} if siar else {}), **({"sp": 1} if terpasang else {}), **kartu}
        baru = portal.baca("video/daftar.json") or {"a": []}; baru["a"] = [x, *[v for v in baru["a"] if v["id"] != id]][:400]; print("situs:", portal.taruh("video/daftar.json", baru)); daftar["a"] = baru["a"]
    riwayat.insert(0, {"at": int(time.time() * 1000), "id": id, "t": kartu["t"], "jenis": jenis, "s": round(lama), "st": r["privasi"] or "?", "n": len(berita)}); return r["privasi"] == "public"


def ajakan():
    """Satu video pendek ajakan subscribe. Hanya ke YouTube: tidak dicatat di daftar video situs, jadi tidak ikut autopost."""
    import cv2
    from adegan import bola, laut
    n = naskah.naskah_ajakan(); k = KERJA / "ajakan"; mp4 = KERJA / "ajakan.mp4"; film.rakit(n, mp4, k)
    latar = laut(1920, 1080, 4.0, 0.22); bola(latar, 960, 470, 330, -1.2); cv2.imwrite(str(KERJA / "ajakan-latar.jpg"), latar)
    jpg = sampul.buat(KERJA / "ajakan-latar.jpg", "Subscribe Media Bahari, ada kabar baru tiap hari", "Bahari", KERJA / "ajakan.jpg", "tegak")
    fb = (portal.cfg() or {}).get("fb") or "https://www.facebook.com/media.bahari"
    uraian = "\n".join(["Kabar laut, Indonesia, dan dunia setiap hari dari Media Bahari: video pendek, kabar pagi dan malam, serta cuaca pelabuhan dari BMKG.", "", f"🔔 Subscribe: {LANGGAN}", f"Baca beritanya: {ASAL}", f"Facebook: {fb}", "",
                        "Suara dan ilustrasi dibuat dengan AI.", "", " ".join(["#MediaBahari", "#KabarBahari", "#Maritim", *TAGAR_UMUM, "#BeritaIndonesia", "#BeritaDunia", "#CuacaPelabuhan", "#Shorts"])])
    m = {"judul": "Subscribe Media Bahari: kabar laut, Indonesia & dunia tiap hari #Shorts", "uraian": uraian, "tag": ["Media Bahari", "mediabahari", "subscribe Media Bahari", "berita hari ini", "berita terkini", "berita Indonesia", "berita dunia", "kabar bahari", "maritim", "cuaca pelabuhan"]}
    (KERJA / "ajakan.json").write_text(json.dumps({"meta": m, "naskah": film.resep(n)}, ensure_ascii=False, indent=1))
    if not KIRIM: print("UNGGAH=0: tidak diunggah"); return 0
    unggah.periksa_kanal(); id = unggah.unggah(mp4, m); print(f"terunggah: https://youtu.be/{id}", flush=True)
    r = unggah.keadaan(id); print(f"YouTube: {r['privasi']}, {r['unggahan']} {r['alasan'] or ''}", flush=True); unggah.sampul(id, jpg); return 0 if r["privasi"] == "public" else 1


def jalan(perintah):
    kini = dt.datetime.now(WIB); jenis = perintah[0]; KERJA.mkdir(parents=True, exist_ok=True); map_g = KERJA / "gambar"; map_g.mkdir(exist_ok=True)
    if jenis == "bersih": return bersih(perintah[1])
    if jenis == "ajakan": return ajakan()
    if jenis == "sampul": unggah.periksa_kanal(); susulkan(); return 0
    d = portal.baca("idx/depan.json") or {"a": []}; daftar = portal.baca("video/daftar.json") or {"a": []}; riwayat = (portal.baca("mesin/video.json") or {}).get("riwayat", []); jadi = 0
    if KIRIM: unggah.periksa_kanal()
    if jenis == "kabar":
        batas = time.time() - 30 * 3600; sudah = {s for v in daftar["a"] if not v.get("p") and dt.datetime.fromisoformat(v["d"].replace("Z", "+00:00")).timestamp() > batas for s in v["b"]}; dunia = kini.hour >= 14; L = []
        for umur in (20, 34, 60):
            L = [x for x in (lengkapi(a, map_g) for a in pilih(d["a"], sudah, 8, dunia, umur)) if x["gambar"] and x.get("body")][:7]
            if len(L) >= 5: break
        if len(L) < 4: print(f"baru {len(L)} berita baru yang siap, edisi ini dilewati"); return 0
        n = naskah.naskah_kabar(L, kini, naskah.adegan_cuaca(portal.baca("info/laut.json"), kini), "Kabar Dunia" if dunia else "Kabar Bahari"); n["adegan"][1]["nama"] = "KABAR DUNIA" if dunia else "KABAR BAHARI"; jadi += terbitkan(n, L, jenis, kini, daftar, riwayat)
    else:
        sudah = {v.get("satu") for v in daftar["a"]}; mau = int(perintah[1]) if len(perintah) > 1 else 1
        for i, a in enumerate(pilih(d["a"], sudah, mau + 2, False, 40)):
            if jadi >= mau or (not KIRIM and i >= mau): break
            x = lengkapi(a, map_g)
            if not x["gambar"] or not x.get("body"): continue
            try: jadi += terbitkan(naskah.naskah_pendek(x), [x], jenis, kini, daftar, riwayat, i)
            except unggah.Gagal: raise
            except Exception: traceback.print_exc()
    if KIRIM:
        catat(riwayat)
        try: susulkan()
        except Exception: traceback.print_exc()   # sampul lama tidak pernah menggagalkan giliran
    print(f"selesai: {jadi} video tayang"); return 0 if jadi or not KIRIM else 1


def bersih(id):
    """Rakit ulang karya yang sudah dibeli, tanpa tanda air, dari naskah dan rekaman suaranya sendiri."""
    n = portal.baca(f"asli/video/{id}.json"); ogg = portal.berkas(f"asli/video/{id}.ogg")
    if not n or not ogg: print("resep video tidak ditemukan"); return 1
    (KERJA / "suara.ogg").write_bytes(ogg); map_g = KERJA / "gambar"

    def isi(nama):
        p = map_g / nama
        if not p.exists(): p.write_bytes(portal.berkas(f"asli/{nama}") or ambil(f"{portal.SITUS}/media/{nama}"))
        return str(p)
    for a in n["adegan"]:
        if a.get("i"): a["i"] = [isi(x) for x in a["i"]]
        if isinstance(a.get("kait"), list): a["kait"] = [{**k, "i": isi(k["i"])} for k in a["kait"]]
    film.rakit(n, KERJA / "bersih.mp4", KERJA / "bersih", True, KERJA / "suara.ogg"); print("tersimpan:", portal.taruh(f"asli/video/{id}.mp4", (KERJA / "bersih.mp4").read_bytes())); return 0


if __name__ == "__main__":
    try: sys.exit(jalan(sys.argv[1:] or ["pendek"]))
    except unggah.Gagal as e: print(f"::error::{e}"); sys.exit(1)
