"""Gambar sampul (thumbnail) video @mediabahari: satu pola untuk semua, serasi dengan tampilan mediabahari.id.

  lebar  1920×1080 untuk edisi panjang      tegak  1080×1920 untuk Shorts
Gambar beritanya dibiarkan jelas di atas, judul pendek yang besar di bawah, lencana kanal dan garis berwarna menurut topiknya, tanda Media Bahari
di sudut. Pojok kanan bawah sampul lebar dikosongkan karena YouTube menaruh lama video di sana; isi sampul tegak berada di tengah, bagian yang
tetap terlihat ketika YouTube memotongnya."""
import functools, io, pathlib, re
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
from fontTools.ttLib import TTFont

HURUF = pathlib.Path(__file__).resolve().parent.parent / "portal-berita" / "aset" / "huruf"
MALAM, BIRU, EMAS = (6, 17, 38), (11, 42, 91), (236, 200, 115)
WARNA = {"Bahari": "#1f8fd1", "Nasional": "#c2453d", "Internasional": "#6a55c8", "Ekonomi": "#1f8a5b", "Olahraga": "#d2751f", "Teknologi": "#2a6fd6", "Politik": "#a63d6d", "Daerah": "#2a8580", "Gaya Hidup": "#b8568f", "Layanan Publik": "#4a7a2c", "Suara Warga": "#8a6b1f"}
BENTUK = {"lebar": (1920, 1080), "tegak": (1080, 1920)}


@functools.cache
def _bita(nama):
    f = TTFont(HURUF / f"{nama}.woff2"); f.flavor = None; b = io.BytesIO(); f.save(b); return b.getvalue()


@functools.lru_cache(256)
def huruf(nama, u, tebal=None):
    h = ImageFont.truetype(io.BytesIO(_bita(nama)), u)
    if tebal:
        s = [a["default"] for a in h.get_variation_axes()]; i = next((i for i, a in enumerate(h.get_variation_axes()) if b"eight" in (a["name"] if isinstance(a["name"], bytes) else a["name"].encode())), 0); s[i] = tebal; h.set_variation_by_axes(s)
    return h


def pendek(t, maks=80):
    """Judul sampul: huruf pertama besar, tanpa titik di ujung; hanya yang sangat panjang dipotong, di batas yang wajar."""
    t = re.sub(r"\s+", " ", str(t)).strip().rstrip(".!;:,")
    if len(t) > maks:
        for p in (r":\s|\?\s|\s[-–—]\s|,\s",):
            b = [x for x in re.split(p, t) if 22 <= len(x) <= maks]
            if b: t = b[0]; break
        else: t = t[:maks + 1].rsplit(" ", 1)[0]
        while (k := re.sub(r"(?i)\s(?:dan|di|ke|dari|yang|untuk|pada|dengan|serta|atau|demi|usai|saat|dalam|akan|jadi|sebagai|terhadap|oleh|bagi|agar|hingga|sampai|karena|setelah|jelang|menjadi|senilai|capai|paksa|picu|siapkan)$", "", t)) != t: t = k
    return t[:1].upper() + t[1:]


def _baris(kata, h, lebar, sela):
    l, k, p = [], [], 0
    for w in kata:
        u = h.getlength(w)
        if k and p + sela + u > lebar: l.append(k); k, p = [w], u
        else: p += (sela if k else 0) + u; k.append(w)
    return l + [k]


def _seimbang(kata, h, lebar, sela):
    """Baris sebanyak bungkus biasa, tetapi panjangnya dibuat mirip supaya tidak ada satu kata yang tertinggal sendiri."""
    n = len(_baris(kata, h, lebar, sela)); a, b = int(max(h.getlength(w) for w in kata)), int(lebar)
    while b - a > 4:
        m = (a + b) // 2
        if len(_baris(kata, h, m, sela)) <= n: b = m
        else: a = m
    return _baris(kata, h, b, sela)


def _judul(d, teks, x, bawah, lebar, u, maks, tengah=False):
    """Judul rata bawah; hurufnya mengecil sampai muat dalam `maks` baris. Angka diberi warna emas. Hasilnya tepi atas judul."""
    kata = teks.split()
    while True:
        h = huruf("sans", u, 800); sela = u * 0.235; b = _seimbang(kata, h, lebar, sela)
        if (len(b) <= maks and max(h.getlength(w) for w in kata) <= lebar) or u <= 54: break
        u -= 4
    ujung = lambda b, h, s: (sum(h.getlength(w) for w in b[-1]) + s * (len(b[-1]) - 1)) / max(sum(h.getlength(w) for w in k) + s * (len(k) - 1) for k in b)
    if len(b) > 1 and ujung(b, h, sela) < 0.36:   # satu kata tersisa di baris terakhir: sedikit lebih kecil supaya barisnya berkurang
        for v in range(u - 4, int(u * 0.78), -4):
            hv = huruf("sans", v, 800); bv = _seimbang(kata, hv, lebar, v * 0.235)
            if len(bv) < len(b): u, h, sela, b = v, hv, v * 0.235, bv; break
    tinggi = int(u * 1.12); y = bawah - tinggi * len(b); atas = y
    for k in b:
        p = x + ((lebar - sum(h.getlength(w) for w in k) - sela * (len(k) - 1)) / 2 if tengah else 0)
        for w in k:
            d.text((p, y), w, font=h, fill=EMAS if re.search(r"\d", w) else (255, 255, 255)); p += h.getlength(w) + sela
        y += tinggi
    return atas


def _tirai(l, t, mulai, pekat=0.97, penuh=None):
    """Tirai biru malam yang menebal ke bawah, supaya judul terbaca dan gambarnya tetap jelas."""
    k = Image.new("L", (1, t))
    for y in range(t): z = max(0.0, min(1.0, (y / t - mulai) / ((penuh or mulai + (1 - mulai) / 1.42) - mulai))); k.putpixel((0, y), int(255 * pekat * z ** 1.35))
    return Image.new("RGB", (l, t), MALAM), k.resize((l, t))


@functools.lru_cache(4)
def _ikon(u): return Image.open(HURUF.parent / "tetap" / "ikon-512.png").convert("RGBA").resize((u, u), Image.LANCZOS)


def _merek(f, d, x, y, u, tengah=None):
    """Lambang dan nama Media Bahari dengan huruf mereknya, alamat situs di bawahnya."""
    h, k, i = huruf("merek", u), huruf("sans", int(u * 0.50), 600), int(u * 1.86); w = h.getlength("MEDIA BAHARI"); sela = int(u * 0.36)
    if tengah: x = int(tengah - (i + sela + w) / 2)
    f.alpha_composite(_ikon(i), (int(x), int(y))); x += i + sela; y += u * 0.12
    d.text((x, y), "MEDIA BAHARI", font=h, fill=(255, 255, 255)); d.text((x + 2, y + u * 1.10), "mediabahari.id", font=k, fill=(226, 235, 247))


def _lencana(d, teks, x, y, u, warna, tengah=False):
    h = huruf("sans", u, 800); teks = teks.upper(); jarak = u * 0.07; w = sum(h.getlength(c) + jarak for c in teks) - jarak; px, py = int(u * 0.72), int(u * 0.42)
    if tengah: x -= (w + 2 * px) / 2
    d.rounded_rectangle((x, y, x + w + 2 * px, y + u + 2 * py), radius=int(u * 0.32), fill=warna); p = x + px
    for c in teks: d.text((p, y + py + u * 0.5), c, font=h, fill=(255, 255, 255), anchor="lm"); p += h.getlength(c) + jarak
    return y + u + 2 * py


def buat(gambar, judul, kanal, ke, bentuk="lebar", edisi=""):
    """Gambar satu sampul dan simpan sebagai JPEG di bawah 2 MB."""
    l, t = BENTUK[bentuk]; warna = WARNA.get(kanal, WARNA["Bahari"]); g = Image.open(gambar).convert("RGB"); ta = t if bentuk == "lebar" else int(t * 0.66)   # gambar aslinya melebar: di sampul tegak dua pertiga tinggi saja, supaya pokoknya tidak terlalu terpotong
    r = max(l / g.width, ta / g.height); g = g.resize((round(g.width * r), round(g.height * r)), Image.LANCZOS); x0, y0 = (g.width - l) // 2, (g.height - ta) // 2; f = Image.new("RGB", (l, t), MALAM); f.paste(g.crop((x0, y0, x0 + l, y0 + ta)), (0, 0))
    f = ImageEnhance.Color(ImageEnhance.Contrast(f).enhance(1.05)).enhance(1.10); malam, k = _tirai(l, t, 0.34) if bentuk == "lebar" else _tirai(l, t, 0.36, 1.0, 0.655); f.paste(malam, (0, 0), k)
    tulis = Image.new("RGBA", (l, t), (0, 0, 0, 0)); d = ImageDraw.Draw(tulis)   # semua tulisan di lapisan sendiri, supaya bayangannya lembut
    if bentuk == "lebar":
        atas = Image.new("L", (1, t), 0)
        for y in range(230): atas.putpixel((0, y), int(150 * (1 - y / 230) ** 1.4))
        f.paste(malam, (0, 0), atas.resize((l, t))); y = _judul(d, judul, 84, t - 78, 1500, 146, 3); d.rectangle((88, y - 26, 88 + 132, y - 18), fill=EMAS); _lencana(d, kanal, 84, y - 122, 40, warna); _merek(tulis, d, 84, 56, 58)
        if edisi: h = huruf("sans", 40, 700); d.text((l - 84 - h.getlength(edisi), 72), edisi, font=h, fill=(255, 255, 255))
    else: y = _judul(d, judul, 70, 1346, l - 140, 122, 5, True); d.rectangle((l / 2 - 66, y - 26, l / 2 + 66, y - 18), fill=EMAS); _lencana(d, kanal, l / 2, y - 128, 42, warna, True); _merek(tulis, d, 0, 1424, 62, l / 2)
    a = tulis.getchannel("A"); f.paste(malam, (0, 0), a.filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(200, int(v * 1.5)))); f.paste(malam, (0, 0), a.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.7))); f.paste(tulis, (0, 0), a)
    ImageDraw.Draw(f).rectangle((0, t - (18 if bentuk == "lebar" else 22), l, t), fill=warna)
    for q in (92, 86, 78, 70):
        f.save(ke, "JPEG", quality=q, optimize=True, progressive=False)
        if pathlib.Path(ke).stat().st_size < 1_900_000: break
    return pathlib.Path(ke)


if __name__ == "__main__":
    import sys
    a = sys.argv; print(buat(a[1], pendek(a[2]), a[3], a[4], a[5] if len(a) > 5 else "lebar", a[6] if len(a) > 6 else ""))
