"""Merakit satu video dari naskahnya: suara, waktu, lapisan tulisan, adegan (digambar bersamaan di semua inti), musik, lalu satu mp4 siap unggah."""
import concurrent.futures as cf, functools, json, math, os, pathlib, re, shutil, subprocess, time
import cv2, numpy as np
from adegan import FPS, Gerak, bola, gelapkan, halus, kedalaman, keluar, laut, ombak, sapu, tulis
from rupa import BIRU, EMAS, LAUT, Lapis, Meja, bug, esc, logo, utuh
from sampul import WARNA as KANAL_WARNA
import musik, suara

UKURAN = {"kabar": (1920, 1080), "pendek": (1080, 1920)}
SR = musik.SR
TANDA = f'<div class="a bayang" style="right:72px;bottom:24px;display:flex;align-items:center;gap:10px;opacity:.74">{logo(54)}<b style="font-size:24px;font-weight:700;letter-spacing:.01em">mediabahari.id</b></div>'
TANDA_TEGAK = f'<div class="a bayang" style="left:58px;top:1552px;display:flex;align-items:center;gap:12px;opacity:.8">{logo(64)}<b style="font-size:28px;font-weight:700;letter-spacing:.01em">mediabahari.id</b></div>'


# ── suara dan waktu ──────────────────────────────────────────────────────────────────────────────────────────────────
def susun_suara(n):
    """Setiap kalimat diucapkan; lama adegan mengikuti ucapannya."""
    for a in n["adegan"]:
        s = a.get("awal", 0.45); a["gel"] = []
        for k in a.get("kalimat", []):
            x, d = suara.ucap(k["t"], k.get("v", suara.PEREMPUAN), k.get("cepat", 1.06)); k["m"], k["d"] = s, d; a["gel"].append((s, x)); s += d + k.get("jeda", 0.26)
            if k.get("ajak"): a["denting"] = [k["m"]]
        a["lama"] = max(a.get("paling", 0), s + a.get("akhir", 0.5)) if a.get("kalimat") else a["lama"]; a["n"] = round(a["lama"] * FPS); a["lama"] = a["n"] / FPS
    return n


def rata(x, n):
    """Rata-rata bergerak selebar n contoh; jumlah kumulatif, jadi tetap cepat untuk video panjang."""
    c = np.concatenate([[0], np.cumsum(np.pad(x.astype("float64"), (n // 2, n - n // 2)))]); return ((c[n:] - c[:-n]) / n)[:len(x)]


def campur(n, ke):
    total = sum(a["n"] for a in n["adegan"]) * SR // FPS; v, b = np.zeros(total), np.zeros(total); o = 0
    for i, a in enumerate(n["adegan"]):
        for s, x in a.pop("gel"): musik.tempel(v, x, o + int(s * SR))
        if a["j"] == "lambang": musik.tempel(b, musik.pembuka(a["lama"] + 0.6), o, 1.0)
        elif i and a["j"] in ("berita", "cuaca", "tutup"): musik.tempel(b, musik.sapuan(), max(0, o - int(0.30 * SR)))
        for s in a.get("denting", []): musik.tempel(b, musik.denting(), o + int(s * SR), 0.8)
        o += a["n"] * SR // FPS
    # musik mengecil sendiri selama ada suara pembaca
    e = rata(rata(np.abs(v), int(0.05 * SR)) > 0.004, int(0.30 * SR))
    m = musik.latar(total / SR)[:total]; m = np.pad(m, (0, total - len(m))) * (0.40 - 0.27 * np.clip(e * 1.3, 0, 1))
    if any(a["j"] == "lambang" for a in n["adegan"]):
        o = 0
        for a in n["adegan"]:
            if a["j"] == "lambang": p, q = o, o + a["n"] * SR // FPS; r = int(0.25 * SR); m[p:q] *= np.concatenate([np.linspace(1, 0.05, r), np.full(max(0, q - p - 2 * r), 0.05), np.linspace(0.05, 1, r)])[:q - p]
            o += a["n"] * SR // FPS
    d = int(0.011 * SR); kiri = v + b + m; kanan = v + b + np.concatenate([np.zeros(d), m[:-d]]); x = np.stack([kiri, kanan], 1).astype("float32")
    import soundfile as sf; sf.write(str(ke), x, SR, subtype="FLOAT")


def keras(berkas):
    """Kekerasan suara terpadu (LUFS)."""
    t = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(berkas), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", t)[-1])


# ── ajakan subscribe ─────────────────────────────────────────────────────────────────────────────────────────────────
def tombol(tegak):
    """Tombol SUBSCRIBE berlonceng di adegan penutup."""
    u, tempat = (60, "left:0;right:0;top:1272px;text-align:center") if tegak else (46, "left:120px;top:640px")
    lonceng = f'<svg viewBox="0 0 24 24" width="{u}" height="{u}" fill="#fff"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>'
    return f'<div class="a" style="{tempat}"><span style="display:inline-flex;align-items:center;gap:{u // 3}px;background:#e62117;border-radius:999px;padding:{u // 2}px {u}px;font-size:{u}px;font-weight:800;letter-spacing:.04em;box-shadow:0 14px 40px rgba(3,12,30,.45)">{lonceng}SUBSCRIBE</span><div class="bayang" style="font-size:{int(u * .62)}px;font-weight:700;margin-top:{u // 2}px">@mediabahari · gratis</div></div>'


def kartu_ajakan(atas, emas, bawah):
    baris = lambda x, warna: f'<div class="bayang" data-muat="110" style="font-size:86px;font-weight:800;line-height:1.14;letter-spacing:-.02em;color:{warna}">{esc(x)}</div>'
    return f'<div class="a" style="left:60px;right:60px;top:980px;text-align:center">{baris(atas, "#fff")}{baris(emas, EMAS)}<div class="bayang" style="font-size:40px;font-weight:600;margin-top:30px">{esc(bawah)}</div></div>'


# ── lapisan tulisan ──────────────────────────────────────────────────────────────────────────────────────────────────
def lapisan(n, meja):
    l, t = meja.l, meja.t; tegak = t > l
    for i, a in enumerate(n["adegan"]):
        P = lambda nama, isi, i=i: meja.pesan(f"{i}-{nama}", isi); j = a["j"]; chip = lambda k, u: f'<span class="chip" style="font-size:{u}px;padding:{int(u * .42)}px {int(u * .8)}px;background:{KANAL_WARNA.get(k, LAUT)}">{esc(k)}</span>'
        if j == "pembuka":
            for q, g in enumerate(a["kait"]): P(f"kait{q}", f'<div class="a" style="left:96px;top:0;bottom:120px;width:1500px;display:flex;flex-direction:column;justify-content:flex-end;gap:26px"><div>{chip(g["c"], 34)}</div><div class="bayang" data-muat="330" style="font-size:104px;line-height:1.06;font-weight:800;letter-spacing:-.022em;text-wrap:balance">{esc(g["t"])}</div></div>')
            P("tanda", TANDA)
        if j == "lambang":
            P("nama", f'<div class="a" style="left:0;right:0;top:{t * .60:.0f}px;text-align:center"><div style="font-family:Merek;font-size:124px;letter-spacing:.06em;line-height:1" class="bayang">{esc(a.get("nama", "KABAR BAHARI"))}</div></div>')
            P("tgl", f'<div class="a" style="left:0;right:0;top:{t * .745:.0f}px;text-align:center"><div style="display:inline-block;border-top:4px solid {EMAS};padding-top:22px;font-size:42px;font-weight:700;letter-spacing:.03em">{esc(a["edisi"])}</div></div>')
        if j == "berita" and not tegak:
            P("tetap", f'<div class="a" style="left:96px;top:56px;display:flex;align-items:center;gap:20px">{chip(a["c"], 28)}<span class="bayang" style="font-size:28px;font-weight:800">{a["no"]}<span style="opacity:.7;font-weight:600"> dari {a["dari"]}</span></span></div><div class="a bayang" style="left:96px;bottom:32px;font-size:21px;font-weight:600;opacity:.88">{"Sumber: " + esc(a["sumber"]) + " · " if a.get("sumber") else ""}Ilustrasi: AI</div>'); P("tanda", TANDA)
            P("judul", f'<div class="a judul" style="left:0;bottom:206px;width:1330px;padding:34px 56px 36px 84px"><div data-muat="236" style="font-size:66px;line-height:1.15">{esc(a["t"])}</div></div>')
            P("kecil", f'<div class="a bayang" style="left:96px;top:128px;width:900px;font-size:36px;line-height:1.24;font-weight:800;text-wrap:balance">{esc(a["t"])}</div>')
            for q in range(1, len(a["fakta"]) + 1): P(f"fakta{q}", f'<div class="a kartu" style="right:96px;top:250px;width:640px"><h4 style="font-size:26px;padding:20px 34px">Poin penting</h4><ul style="padding:10px 34px 16px">' + "".join(f'<li style="font-size:{29 if max(len(z) for z in a['fakta']) > 74 else 33}px;padding:18px 0;{"" if r < q else "visibility:hidden"}">{esc(x)}</li>' for r, x in enumerate(a["fakta"])) + "</ul></div>")
        if j == "berita" and tegak:
            P("tanda", TANDA_TEGAK); P("tetap", f'<div class="a" style="left:64px;top:1046px">{chip(a["c"], 34)}</div><div class="a bayang" style="left:388px;top:1568px;width:600px;font-size:24px;font-weight:600;opacity:.85">{"Sumber: " + esc(a["sumber"]) + " · " if a.get("sumber") else ""}Ilustrasi: AI</div>')
            P("judul", f'<div class="a" style="left:64px;top:1138px;width:880px"><div class="bayang" data-muat="380" style="font-size:90px;line-height:1.08;font-weight:800;letter-spacing:-.022em;text-wrap:balance">{esc(a.get("kait") or a["t"])}</div></div>')
            P("kecil", f'<div class="a bayang" style="left:64px;top:1408px;width:860px;font-size:36px;line-height:1.3;font-weight:700;opacity:.94;text-wrap:balance"><div style="width:84px;height:6px;background:{EMAS};border-radius:3px;margin-bottom:20px"></div>{esc(a["t"])}</div>')
        if j == "cuaca":
            baris = "".join(f'<div style="display:grid;grid-template-columns:1.55fr .5fr 1.2fr 1fr;align-items:center;gap:20px;padding:14px 40px;border-top:2px solid #e4ebf4;font-size:33px;font-weight:700"><span>{esc(x["n"])} <small style="font-weight:600;color:#5a6677;font-size:26px">{esc(x["k"])}</small></span><span style="font-size:42px;font-weight:800">{x["s"]}°</span><span style="font-weight:600">{esc(x["w"])}</span><span style="font-weight:600;color:#1673b0">{x["a"]} km/jam</span></div>' for x in a["pel"])
            P("papan", f'<div class="a" style="left:96px;top:60px">{bug(30)}</div><div class="a bayang" style="left:96px;top:142px;font-size:62px;font-weight:800;letter-spacing:-.02em">{esc(a["t"])}</div><div class="a" style="right:96px;top:158px;font-size:32px;font-weight:700">{esc(a["edisi"])}</div><div class="a kartu" style="left:96px;right:96px;top:244px"><div style="display:grid;grid-template-columns:1.55fr .5fr 1.2fr 1fr;gap:20px;padding:18px 40px;background:{BIRU};color:#fff;font-size:26px;font-weight:800;letter-spacing:.05em"><span>PELABUHAN</span><span>SUHU</span><span>CUACA</span><span>ANGIN</span></div>{baris}</div><div class="a bayang" style="left:96px;bottom:30px;font-size:22px;font-weight:600">Sumber: BMKG</div>')
        if j == "tutup":
            ajak = a.get("ajak"); ikut = "" if ajak else '<div style="font-size:36px;font-weight:600;margin-top:44px;opacity:.92">Ikuti untuk kabar berikutnya</div>'; langgan = "" if ajak else '<div style="font-size:36px;font-weight:600;margin-top:34px;line-height:1.45;opacity:.95">Berlangganan agar tidak ketinggalan kabar setiap hari.</div>'
            if ajak: P("tombol", tombol(tegak))
            if a.get("kartu"): P("isi", kartu_ajakan(*a["kartu"]))
            elif tegak: P("isi", f'<div class="a" style="left:80px;right:80px;top:1010px;text-align:center"><div style="font-size:74px;font-weight:800;line-height:1.12;letter-spacing:-.02em" class="bayang">Baca lengkapnya di</div><div style="font-size:92px;font-weight:800;color:{EMAS};margin-top:16px" class="bayang">mediabahari.id</div>{ikut}</div><div class="a" style="left:80px;right:80px;bottom:330px;text-align:center;font-size:26px;font-weight:600;opacity:.8">Suara dan ilustrasi dibuat dengan AI</div>')
            else: P("isi", f'<div class="a" style="left:120px;top:250px;width:1000px"><div>{bug(48)}</div><div style="font-size:74px;font-weight:800;line-height:1.12;letter-spacing:-.02em;margin-top:56px" class="bayang">Baca berita lengkapnya di <span style="color:{EMAS}">mediabahari.id</span></div>{langgan}</div><div class="a" style="left:120px;bottom:44px;font-size:24px;font-weight:600;opacity:.82">Suara dan ilustrasi dalam video ini dibuat dengan AI dari berita yang sudah tayang di mediabahari.id.</div>')
        a["kap"] = []
        for q, k in enumerate(a.get("kalimat", [])):
            if k.get("tanpa_teks") or a["j"] in ("tutup", "pembuka"): continue
            if tegak:
                for r, (s, e, x) in enumerate(suara.jadwal_teks(k["t"], k["d"], 27)):
                    w = x.split(); b = [len(suara.lisan(y)) + 1 for y in w]; h = s
                    for c, y in enumerate(b):
                        h2 = h + (e - s) * y / sum(b); a["kap"].append((k["m"] + h, k["m"] + h2, P(f"kar{q}-{r}-{c}", f'<div class="a kar" data-muat="320" style="left:56px;width:890px;top:1146px;font-size:80px;line-height:1.16">{" ".join(f"<em>{esc(z)}</em>" if u == c else esc(z) for u, z in enumerate(w))}</div>'))); h = h2
            else:
                for r, (s, e, x) in enumerate(suara.jadwal_teks(k["t"], k["d"], 74)): a["kap"].append((k["m"] + s, k["m"] + e, P(f"kap{q}-{r}", f'<div class="a" style="left:0;right:0;bottom:78px;text-align:center"><span class="kap" data-pas style="font-size:38px;line-height:1.32;padding:13px 30px 15px;max-width:1300px">{utuh(x)}</span></div>')))
    meja.gambar()


# ── adegan ───────────────────────────────────────────────────────────────────────────────────────────────────────────
def _kap(a, L, f, s):
    for m, e, nama in a["kap"]:
        if m <= s < e: L(nama).ke(f); return


def _garis(f, p, tegak=False):
    t, l = f.shape[:2]; y = 0 if tegak else t - 8; h = 10 if tegak else 8; f[y:y + h] = (f[y:y + h] * 0.45).astype("uint8"); f[y:y + h, :int(l * min(1, p))] = (95, 199, 243)


def g_pembuka(a, L, l, t):
    q = len(a["kait"]); mulai = [k["m"] for k in a["kalimat"][:q]] + [a["lama"]]; mulai[0] = 0; G = [Gerak(pathlib.Path(k["i"]), l, t, i) for i, k in enumerate(a["kait"])]
    for i in a["r"]:
        s = i / FPS; k = max(x for x in range(q) if mulai[x] <= s + 0.12 or x == 0); u = s - max(0, mulai[k] - 0.12); f = G[k].bingkai(min(1, u / max(1, mulai[k + 1] - mulai[k])))
        if k and u < 0.28: f = cv2.addWeighted(G[k - 1].bingkai(1), 1 - halus(u / 0.28), f, halus(u / 0.28), 0)
        f = gelapkan(f); p = keluar(u / 0.5); L(f"kait{k}").ke(f, dy=46 * (1 - p), k=p); yield f


def g_lambang(a, L, l, t):
    for i in a["r"]:
        s = i / FPS; f = laut(l, t, s + 2, 0.24); r = int(t * 0.235); bola(f, l // 2, int(t * 0.335), r, -1.95 + 2.9 * keluar(s / 2.4) - 2.9 + 0.12 * s, 1.0)
        p = keluar((s - 0.5) / 0.6); L("nama").ke(f, dy=36 * (1 - p), k=p); p = keluar((s - 0.95) / 0.6); L("tgl").ke(f, dy=26 * (1 - p), k=p)
        if s < 0.35: f = cv2.addWeighted(f, s / 0.35, np.full_like(f, 255), 1 - s / 0.35, 0)
        yield f


def _sudut(i): return [(i[0], 1.16), (i[1], 1.16)] if len(i) > 1 else [(i[0], 1.16), (i[0], 1.62)]


def g_berita(a, L, l, t):
    D = a["lama"]; G = [Gerak(pathlib.Path(x), l, t, a["no"] + i, r) for i, (x, r) in enumerate(_sudut(a["i"]))]; tengah = D * 0.52; T1 = min(7.0, max(4.2, D * 0.30)); F = a["fakta"]; mf = [T1 + 0.9 + x * max(1.6, (D - T1 - 4.4) / max(1, len(F))) for x in range(len(F))]
    for i in a["r"]:
        s = i / FPS
        if s < tengah - 0.35: f = G[0].bingkai(s / min(D, tengah + 0.35))
        elif s < tengah + 0.35: k = halus((s - tengah + 0.35) / 0.7); f = cv2.addWeighted(G[0].bingkai(s / min(D, tengah + 0.35)), 1 - k, G[1].bingkai((s - tengah + 0.35) / (D - tengah + 0.35)), k, 0)
        else: f = G[1].bingkai((s - tengah + 0.35) / (D - tengah + 0.35))
        f = gelapkan(f); L("tetap").ke(f); p = keluar((s - 0.35) / 0.65); q = halus((s - T1) / 0.45)
        if q < 1: L("judul").ke(f, dx=-90 * (1 - p) - 120 * q, k=min(1, p * 1.4) * (1 - q), kiri=p)
        if q > 0: L("kecil").ke(f, dy=-18 * (1 - q), k=q)
        z = sum(s >= m for m in mf)
        if z: u = keluar((s - mf[z - 1]) / 0.5); pudar = 1 - halus((s - (D - 1.1)) / 0.4); L(f"fakta{z - 1}").ke(f, k=pudar) if z > 1 and u < 1 else None; L(f"fakta{z}").ke(f, dx=(70 * (1 - u) if z == 1 else 0), k=u * pudar)
        _kap(a, L, f, s); _garis(f, a["kemajuan"][0] + (a["kemajuan"][1] - a["kemajuan"][0]) * s / D)
        if s < 0.32: f = sapu(f, s / 0.32, True)
        if s > D - 0.30: f = sapu(f, (s - D + 0.30) / 0.30, False)
        yield f


@functools.cache
def _tirai(l, t):
    """Tirai biru di bagian bawah layar tegak: (pengali, penambah) supaya cukup dua operasi cepat per bingkai."""
    y = np.linspace(0, 1, t, dtype="float32")[:, None, None]; k = np.clip((y - 0.45) / 0.21, 0, 1) ** 1.15 + 0.42 * np.clip(1 - y / 0.16, 0, 1); k = np.broadcast_to(k, (t, l, 3)); return ((1 - k) * 255).astype("uint8"), (k * np.float32((56, 24, 6))).astype("uint8")


def g_berita_tegak(a, L, l, t):
    D = a["lama"]; tg = int(t * 0.70); G = [Gerak(pathlib.Path(x), l, tg, i, r) for i, (x, r) in enumerate(_sudut(a["i"]))]; tengah = D * 0.5; T1 = a["kalimat"][0]["m"] + min(3.2, a["kalimat"][0]["d"]) if a.get("kait") else 0; kali, tambah = _tirai(l, t)
    for i in a["r"]:
        s = i / FPS
        if s < tengah - 0.3: g = G[0].bingkai(s / min(D, tengah + 0.3))
        elif s < tengah + 0.3: k = halus((s - tengah + 0.3) / 0.6); g = cv2.addWeighted(G[0].bingkai(s / min(D, tengah + 0.3)), 1 - k, G[1].bingkai((s - tengah + 0.3) / (D - tengah + 0.3)), k, 0)
        else: g = G[1].bingkai((s - tengah + 0.3) / (D - tengah + 0.3))
        f = np.empty((t, l, 3), "uint8"); f[:tg] = g; f[tg:] = g[-1:]; f = ombak(cv2.add(cv2.multiply(f, kali, scale=1 / 255), tambah), s, 0.150); L("tetap").ke(f)
        if s < T1 + 0.3: p = keluar((s + 0.12) / 0.4); L("judul").ke(f, dy=50 * (1 - p), k=p * (1 - halus((s - T1) / 0.3)))
        else: _kap(a, L, f, s); L("kecil").ke(f, k=halus((s - T1 - 0.3) / 0.35))
        _garis(f, s / D, True); yield f


def g_cuaca(a, L, l, t):
    D = a["lama"]
    for i in a["r"]:
        s = i / FPS; f = laut(l, t, s, 0.34); p = keluar((s - 0.3) / 0.6); L("papan").ke(f, dy=40 * (1 - p), k=p); _kap(a, L, f, s); _garis(f, a["kemajuan"][0] + (a["kemajuan"][1] - a["kemajuan"][0]) * s / D)
        if s < 0.32: f = sapu(f, s / 0.32, True)
        if s > D - 0.30: f = sapu(f, (s - D + 0.30) / 0.30, False)
        yield f


def g_tutup(a, L, l, t):
    D = a["lama"]; tegak = t > l; muncul = next((k["m"] for k in a.get("kalimat", []) if k.get("ajak")), 0.4)
    for i in a["r"]:
        s = i / FPS; f = laut(l, t, s + 5, 0.26)
        if tegak: bola(f, l // 2, int(t * 0.30), int(l * 0.31), -1.95 - 0.5 + 0.22 * s)
        else: bola(f, int(l * 0.79), int(t * 0.43), int(t * 0.27), -1.95 - 0.5 + 0.12 * s)
        p = keluar((s - 0.2) / 0.6); L("isi").ke(f, dy=30 * (1 - p), k=p)
        if a.get("ajak"): q = keluar((s - muncul) / 0.45); L("tombol").ke(f, dy=60 * (1 - q), k=q)
        if s < 0.32 and not tegak: f = sapu(f, s / 0.32, True)
        elif s < 0.25: f = cv2.addWeighted(f, s / 0.25, np.full_like(f, 20), 1 - s / 0.25, 0)
        if s > D - 0.5: f = (f * max(0.0, (D - s) / 0.5)).astype("uint8")
        yield f


def _satu(tugas):
    i, u, a, map_kerja, l, t, bersih = tugas; simpan = {}

    def L(nama):
        nama = nama if re.match(r"\d+-", nama) else f"{i}-{nama}"
        if nama not in simpan:
            if len(simpan) > 14: [simpan.pop(x) for x in [x for x in simpan if "-ka" in x][:8]]
            simpan[nama] = Lapis(pathlib.Path(map_kerja) / f"{nama}.png")
        return simpan[nama]
    def bertanda(bingkai):  # tanda air ditempel terakhir; versi pembeli tidak melewatinya
        for f in bingkai: L("tanda").ke(f); yield f
    g = {"pembuka": g_pembuka, "lambang": g_lambang, "berita": g_berita_tegak if t > l else g_berita, "cuaca": g_cuaca, "tutup": g_tutup}[a["j"]]; w = time.time(); n = tulis(pathlib.Path(map_kerja) / f"bagian{i:02d}-{u:03d}.mp4", l, t, g(a, L, l, t) if bersih or a["j"] not in ("pembuka", "berita") else bertanda(g(a, L, l, t))); return a["j"], n, time.time() - w


def rakit(n, ke, map_kerja, bersih=False, suara_jadi=None):
    """Naskah → satu mp4; hasilnya lama (detik) dan awal setiap adegan. `bersih` = tanpa tanda air, untuk pemilik karyanya; `suara_jadi` =
    rekaman suara yang sudah ada (naskahnya sudah memuat waktu), jadi versi bersih sama persis dengan yang tayang."""
    kerja = pathlib.Path(map_kerja); shutil.rmtree(kerja, ignore_errors=True); kerja.mkdir(parents=True); l, t = UKURAN[n["jenis"]]; w = time.time()
    if not suara_jadi: susun_suara(n)
    total = sum(a["n"] for a in n["adegan"]); o = 0
    for a in n["adegan"]: a["kemajuan"] = (o / total, (o + a["n"]) / total); a["mulai"] = o / FPS; o += a["n"]
    print(f"suara: {total / FPS:.0f} detik, siap dalam {time.time() - w:.0f} detik", flush=True); lapisan(n, Meja(kerja, l, t))
    for a in n["adegan"]:
        for i in [*a.get("i", []), *[k["i"] for k in a.get("kait", []) if isinstance(k, dict)]]:
            p = pathlib.Path(i).with_suffix(".npy")
            if not p.exists(): np.save(p, kedalaman(cv2.imread(str(i))))
    if suara_jadi: subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(suara_jadi), "-ar", str(SR), str(kerja / "suara.wav")], check=True)
    else: campur(n, kerja / "suara.wav")
    tugas = []
    for i, a in enumerate(n["adegan"]):  # adegan panjang dibagi supaya semua inti bekerja rata
        b = max(1, round(a["n"] / (FPS * 6))); tugas += [(i, u, {**a, "r": range(a["n"] * u // b, a["n"] * (u + 1) // b)}, str(kerja), l, t, bersih) for u in range(b)]
    with cf.ProcessPoolExecutor(int(os.environ.get("INTI") or os.cpu_count() or 2)) as ex:
        H = list(ex.map(_satu, tugas)); print("gambar: " + ", ".join(f"{j} {sum(n for k, n, _ in H if k == j) / sum(d for k, _, d in H if k == j):.0f}/dtk" for j in dict.fromkeys(k for k, _, _ in H)), flush=True)
    (kerja / "daftar.txt").write_text("".join(f"file 'bagian{x[0]:02d}-{x[1]:03d}.mp4'\n" for x in tugas)); k = -14.0 - keras(kerja / "suara.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(kerja / "daftar.txt"), "-i", str(kerja / "suara.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", f"volume={k:.2f}dB,alimiter=limit=0.86:level=false", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(ke)], check=True)
    if not suara_jadi: subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(kerja / "suara.wav"), "-c:a", "libopus", "-b:a", "160k", str(kerja / "suara.ogg")], check=True)
    print(f"video: {total / FPS:.0f} detik, dikerjakan {time.time() - w:.0f} detik, {keras(ke):.1f} LUFS, {os.path.getsize(ke) / 1e6:.0f} MB", flush=True); return total / FPS, [a["mulai"] for a in n["adegan"]]


def resep(n):
    """Naskah lengkap dengan waktunya, untuk merakit ulang versi tanpa tanda air bagi pembeli karyanya."""
    buang = {"gel", "r", "kap", "kemajuan", "mulai"}; nama = lambda x: pathlib.Path(x).name
    return {"v": 1, "jenis": n["jenis"], "adegan": [{**{k: v for k, v in a.items() if k not in buang}, **({"i": [nama(x) for x in a["i"]]} if a.get("i") else {}), **({"kait": [{**k, "i": nama(k["i"])} for k in a["kait"]]} if isinstance(a.get("kait"), list) else {})} for a in n["adegan"]]}
