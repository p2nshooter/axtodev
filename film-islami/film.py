"""Mesin film seri "Nur Al-Qur'an": satu episode = satu halaman mushaf Madinah.

Bahan (semuanya dari galeri NFT Muslim axto.io, repo publik p2nshooter/axto, dibaca saat jalan, tidak disalin ke sini):
  worker/public/quran/h/<hal>.json   teks mushaf KFGQPC Uthmanic Hafs per baris (CC BY 4.0)
  worker/public/quran/meta.json      nama surah, jumlah ayat, Makkiyah/Madaniyah
  worker/public/quran30/tr/<kode>/<juz>.json   terjemah
  worker/public/quran30/latar/<juz>.webp       latar kanvas hidup per juz
  worker/public/fonts/amiri-quran-arabic.woff2 huruf Amiri Quran (OFL)
Suara ayat: rekaman qari asli per ayat (everyayah.com). Suara narator: edge-tts. Perakitan: ffmpeg. Tanpa musik.

  python3 film-islami/film.py --axto <checkout axto> --episode 2 --keluar <folder>
"""
import argparse
import asyncio
import json
import math
import os
import random
import shutil
import subprocess
import sys
import time
import urllib.request

from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import naskah  # noqa: E402

W, H, FPS = 1920, 1080, 25
EMAS = (214, 178, 94)
EMAS_TERANG = (246, 222, 150)
GADING = (246, 238, 214)
PANEL = (9, 13, 26, 212)
AR_DIGIT = '٠١٢٣٤٥٦٧٨٩'


def ar_num(n):
    return ''.join(AR_DIGIT[int(c)] for c in str(n))


def sh(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError(f"{' '.join(map(str, cmd[:6]))} …\n{r.stderr[-2500:]}")
    return r.stdout


def durasi(f):
    return float(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).strip())


# ---------------------------------------------------------------- data
class Bahan:
    def __init__(self, axto):
        self.pub = os.path.join(axto, 'worker', 'public')
        self.meta = json.load(open(os.path.join(self.pub, 'quran', 'meta.json'), encoding='utf-8'))
        self.surah = {s['n']: s for s in self.meta['surah']}
        self._tr = {}

    def halaman(self, p):
        return json.load(open(os.path.join(self.pub, 'quran', 'h', f'{p}.json'), encoding='utf-8'))

    def ayat_halaman(self, hal):
        """Ayat yang selesai di halaman ini, berurutan: ['2:1', '2:2', …]."""
        urut, selesai = [], set()
        for b in hal['baris']:
            for kata in b.get('k', []):
                if kata[1] not in urut:
                    urut.append(kata[1])
                if kata[2]:
                    selesai.add(kata[1])
        return [k for k in urut if k in selesai]

    def potongan(self, ayat):
        out = []
        for k in ayat:
            s, a = map(int, k.split(':'))
            if out and out[-1][0]['n'] == s:
                out[-1][2] = a
            else:
                out.append([self.surah[s], a, a])
        return [tuple(x) for x in out]

    def terjemah(self, kode, kunci, juz):
        if (kode, juz) not in self._tr:
            self._tr[(kode, juz)] = json.load(open(os.path.join(self.pub, 'quran30', 'tr', kode, f'{juz}.json'), encoding='utf-8'))
        t = self._tr[(kode, juz)].get(kunci)
        if t is None:  # ayat di batas juz
            for j in (juz - 1, juz + 1):
                if 1 <= j <= 30:
                    t = self.terjemah(kode, kunci, j) if (kode, j) in self._tr else json.load(open(os.path.join(self.pub, 'quran30', 'tr', kode, f'{j}.json'), encoding='utf-8')).get(kunci)
                    if t:
                        break
        if not t:
            raise KeyError(f'terjemah {kode} {kunci} tidak ada')
        return t.strip()

    def teks_ayat(self, kunci, hal):
        return ' '.join(k[0] for b in hal['baris'] for k in b.get('k', []) if k[1] == kunci)


# ---------------------------------------------------------------- huruf
def cari_font(daftar):
    for p in daftar:
        if p and os.path.exists(p):
            return p
    raise FileNotFoundError(f'huruf tidak ditemukan: {daftar}')


class Huruf:
    def __init__(self, pub, kerja):
        ttf = os.path.join(kerja, 'amiri-quran.ttf')
        if not os.path.exists(ttf):
            from fontTools.ttLib import TTFont
            f = TTFont(os.path.join(pub, 'fonts', 'amiri-quran-arabic.woff2'))
            f.flavor = None
            f.save(ttf)
        self.quran = ttf
        self.latin = cari_font([os.environ.get('FONT_LATIN'), '/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf',
                                '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'])
        self.latin_tebal = cari_font([os.environ.get('FONT_LATIN_BOLD'), '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf',
                                      '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'])
        self.urdu = cari_font([os.environ.get('FONT_URDU'), '/usr/share/fonts/truetype/noto/NotoNastaliqUrdu-Regular.ttf',
                               '/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf', ttf])
        self._c = {}

    def f(self, jenis, ukuran):
        k = (jenis, ukuran)
        if k not in self._c:
            self._c[k] = ImageFont.truetype(getattr(self, jenis), ukuran, layout_engine=ImageFont.Layout.RAQM)
        return self._c[k]


def lebar(font, teks, rtl=False):
    return font.getlength(teks, direction='rtl' if rtl else 'ltr', language='ar' if rtl else None) if rtl else font.getlength(teks)


def tulis(d, xy, teks, font, isi, rtl=False, anchor='la', **kw):
    if rtl:
        d.text(xy, teks, font=font, fill=isi, direction='rtl', language='ar', anchor=anchor, **kw)
    else:
        d.text(xy, teks, font=font, fill=isi, anchor=anchor, **kw)


def bungkus(font, teks, maks, rtl=False):
    baris, cur = [], ''
    for kata in teks.split():
        coba = f'{cur} {kata}'.strip()
        if lebar(font, coba, rtl) <= maks or not cur:
            cur = coba
        else:
            baris.append(cur)
            cur = kata
    if cur:
        baris.append(cur)
    return baris


# ---------------------------------------------------------------- hiasan
def bintang(cx, cy, r, n=8, dalam=0.42, putar=0.0):
    pts = []
    for i in range(n * 2):
        a = putar + math.pi * i / n
        rr = r if i % 2 == 0 else r * dalam
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


def panel(img, box, rad=26):
    x0, y0, x1, y1 = box
    lap = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lap)
    d.rounded_rectangle(box, rad, fill=PANEL)
    d.rounded_rectangle(box, rad, outline=EMAS + (255,), width=3)
    d.rounded_rectangle((x0 + 10, y0 + 10, x1 - 10, y1 - 10), max(4, rad - 8), outline=EMAS + (150,), width=1)
    for cx, cy in ((x0 + 10, y0 + 10), (x1 - 10, y0 + 10), (x0 + 10, y1 - 10), (x1 - 10, y1 - 10)):
        d.polygon(bintang(cx, cy, 15), fill=EMAS + (255,))
        d.polygon(bintang(cx, cy, 6), fill=PANEL[:3] + (255,))
    img.alpha_composite(lap)


def garis_hias(d, cx, y, w):
    d.line((cx - w / 2, y, cx - 22, y), fill=EMAS + (220,), width=2)
    d.line((cx + 22, y, cx + w / 2, y), fill=EMAS + (220,), width=2)
    d.polygon(bintang(cx, y, 13), fill=EMAS + (255,))


def lapisan():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))


# ---------------------------------------------------------------- halaman mushaf
class Mushaf:
    """Menggambar satu halaman mushaf 15 baris dalam bingkai emas, dengan ayat yang sedang dibaca disorot."""

    def __init__(self, hf, bahan, hal, box):
        self.hf, self.bahan, self.hal, self.box = hf, bahan, hal, box
        x0, y0, x1, y1 = box
        self.lw = (x1 - x0) - 110
        baris = hal['baris']
        self.nbaris = len(baris)
        khusus = hal['p'] <= 2
        self.lh = ((y1 - y0) - 90) / (8.5 if khusus else max(15, self.nbaris))
        uk = int(self.lh * (0.62 if khusus else 0.6))
        while True:
            self.font = hf.f('quran', uk)
            maks = max((self._alami([k for k in b['k']]) for b in baris if b['t'] == 'b'), default=0)
            if maks <= self.lw or uk < 18:
                break
            uk -= 1
        self.uk = uk
        # lebar blok teks: semua baris penuh rata kanan-kiri ke lebar yang sama, seperti mushaf cetak
        self.blok = self.lw if khusus else min(self.lw, maks * 1.03)
        if not khusus:  # bingkai menyempit mengikuti blok teks: halaman tegak seperti mushaf
            lebar_box = self.blok + 130
            tengah = (x0 + x1) / 2
            self.box = (tengah - lebar_box / 2, y0, tengah + lebar_box / 2, y1)

    def _tanda(self, n):
        return '\u06DD' + ar_num(n)

    def _alami(self, kata):
        f = self.font
        return sum(lebar(f, k[0], True) for k in kata) + sum(lebar(f, self._tanda(k[2]), True) + 10 for k in kata if k[2]) + 12 * (len(kata) - 1)

    def gambar(self, sorot=None, basmalah_sorot=False):
        img = lapisan()
        panel(img, self.box)
        x0, y0, x1, y1 = self.box
        cx = (x0 + x1) / 2
        d = ImageDraw.Draw(img)
        sinar = lapisan()
        ds = ImageDraw.Draw(sinar)
        tinggi = self.lh * self.nbaris
        y = y0 + 45 + max(0, ((y1 - y0 - 90) - tinggi) / 2)
        f = self.font
        for b in self.hal['baris']:
            yb = y + self.lh * 0.72
            if b['t'] == 'surat':
                s = self.bahan.surah[b['n']]
                bw = min(self.lw, 640)
                d.rounded_rectangle((cx - bw / 2, y + 6, cx + bw / 2, y + self.lh - 6), 14, outline=EMAS + (255,), width=2, fill=(40, 30, 10, 140))
                tulis(d, (cx, y + self.lh / 2), 'سُورَةُ ' + s['ar'], self.hf.f('quran', int(self.uk * 0.95)), EMAS_TERANG, rtl=True, anchor='mm')
            elif b['t'] == 'basmalah':
                if basmalah_sorot:
                    w = lebar(f, self.bahan.meta['basmalah'], True)
                    ds.rounded_rectangle((cx - w / 2 - 14, y + 4, cx + w / 2 + 14, y + self.lh - 2), 12, fill=EMAS + (95,))
                tulis(d, (cx, y + self.lh / 2), self.bahan.meta['basmalah'], f, EMAS_TERANG if basmalah_sorot else GADING, rtl=True, anchor='mm')
            else:
                kata = b['k']
                ws = [lebar(f, k[0], True) for k in kata]
                tw = [lebar(f, self._tanda(k[2]), True) if k[2] else 0 for k in kata]
                isi = sum(ws) + sum(t + 10 for t in tw if t)
                alami = isi + 12 * (len(kata) - 1)
                if len(kata) > 1 and alami >= (0.8 if self.hal['p'] <= 2 else 0.6) * self.blok:
                    jarak = (self.blok - isi) / (len(kata) - 1)
                    kanan = cx + self.blok / 2
                else:
                    jarak = 12
                    kanan = cx + alami / 2
                for k, w, t in zip(kata, ws, tw):
                    aktif = sorot is not None and k[1] == sorot
                    kiri = kanan - w
                    if aktif:
                        ds.rounded_rectangle((kiri - 8, y + 4, kanan + 8 if True else kanan, y + self.lh - 2), 12, fill=EMAS + (95,))
                    tulis(d, (kiri, yb), k[0], f, EMAS_TERANG if aktif else GADING, rtl=True, anchor='ls')
                    kanan = kiri
                    if t:
                        kanan -= 10
                        kiri = kanan - t
                        tulis(d, (kiri, yb), self._tanda(k[2]), f, EMAS, rtl=True, anchor='ls')
                        kanan = kiri
                    kanan -= jarak
            y += self.lh
        out = lapisan()
        out.alpha_composite(sinar.filter(ImageFilter.GaussianBlur(5)))
        out.alpha_composite(img)
        return out


def sisi_info(img, hf, judul_ar, judul_lt, baris):
    d = ImageDraw.Draw(img)
    x0, x1 = 45, 575
    panel(img, (x0, 150, x1, 930))
    d = ImageDraw.Draw(img)
    cx = (x0 + x1) / 2
    tulis(d, (cx, 300), judul_ar, hf.f('quran', 84), EMAS_TERANG, rtl=True, anchor='mm')
    tulis(d, (cx, 410), judul_lt, hf.f('latin_tebal', 46), GADING, anchor='mm')
    garis_hias(d, cx, 470, 380)
    y = 530
    for teks, uk, warna in baris:
        for ln in bungkus(hf.f('latin', uk), teks, 460):
            tulis(d, (cx, y), ln, hf.f('latin', uk), warna, anchor='mm')
            y += uk * 1.45
        y += 10


# ---------------------------------------------------------------- kartu
def kartu_judul(hf, ep, hal, potongan, bahan):
    img = lapisan()
    panel(img, (260, 110, 1660, 970), 34)
    d = ImageDraw.Draw(img)
    tulis(d, (960, 265), naskah.SERI['ar'], hf.f('quran', 120), EMAS_TERANG, rtl=True, anchor='mm')
    tulis(d, (960, 395), naskah.SERI['lt'], hf.f('latin_tebal', 64), GADING, anchor='mm')
    tulis(d, (960, 455), naskah.SERI['sub_id'], hf.f('latin', 30), EMAS, anchor='mm')
    garis_hias(d, 960, 515, 700)
    tulis(d, (960, 590), f'Episode {ep}', hf.f('latin_tebal', 52), EMAS_TERANG, anchor='mm')
    y = 680
    for s, a, b in potongan:
        tulis(d, (960, y), f"سُورَةُ {s['ar']}", hf.f('quran', 64), GADING, rtl=True, anchor='mm')
        y += 80
        rentang = f'Ayat {a}' if a == b else f'Ayat {a}–{b}'
        tulis(d, (960, y), f"{s['lt']} · {s['id']} · {rentang}", hf.f('latin', 36), GADING, anchor='mm')
        y += 62
    tulis(d, (960, 925), f"Halaman {hal['p']} · Juz {hal['juz']} · Mushaf Madinah", hf.f('latin', 28), EMAS, anchor='mm')
    return img


def kartu_bahasa(hf, b, urutan):
    img = lapisan()
    panel(img, (360, 250, 1560, 830), 34)
    d = ImageDraw.Draw(img)
    tulis(d, (960, 360), f'{urutan} / 5', hf.f('latin', 34), EMAS, anchor='mm')
    if b['rtl']:
        tulis(d, (960, 480), b['nama'], hf.f('urdu', 110), EMAS_TERANG, rtl=True, anchor='mm')
    else:
        tulis(d, (960, 480), b['nama'], hf.f('latin_tebal', 96), EMAS_TERANG, anchor='mm')
    garis_hias(d, 960, 590, 600)
    tulis(d, (960, 660), 'Terjemah · Translation', hf.f('latin', 38), GADING, anchor='mm')
    if b['rtl']:
        tulis(d, (960, 735), b['sumber'], hf.f('urdu', 40), EMAS, rtl=True, anchor='mm')
    else:
        tulis(d, (960, 735), b['sumber'], hf.f('latin', 34), EMAS, anchor='mm')
    return img


def kartu_terjemah(hf, teks_ar, teks_tr, b, label):
    img = lapisan()
    panel(img, (110, 70, 1810, 1010), 30)
    d = ImageDraw.Draw(img)
    jenis = 'urdu' if b['rtl'] else 'latin'
    ruang = 830
    # cari ukuran terbesar yang muat: ayat Arab maksimal 5 baris, lalu terjemah di bawahnya
    for uk in range(76, 30, -2):
        fa = hf.f('quran', uk)
        la = bungkus(fa, teks_ar, 1540, rtl=True)
        lh = uk * 1.6
        uk2 = max(24, min(56, int(uk * 0.72)))
        ft = hf.f(jenis, uk2)
        lt = bungkus(ft, teks_tr, 1520, rtl=b['rtl'])
        lh2 = uk2 * (1.95 if b['rtl'] else 1.45)
        tinggi = len(la) * lh + 70 + len(lt) * lh2
        if len(la) <= 5 and tinggi <= ruang:
            break
    y = 95 + (ruang - tinggi) / 2 + lh * 0.78
    for ln in la:
        tulis(d, (960, y), ln, fa, EMAS_TERANG, rtl=True, anchor='ms')
        y += lh
    ygaris = y - lh * 0.78 + 26
    garis_hias(d, 960, ygaris, 900)
    y = ygaris + 44 + lh2 * 0.78
    for ln in lt:
        tulis(d, (960, y), ln, ft, GADING, rtl=b['rtl'], anchor='ms')
        y += lh2
    tulis(d, (960, 975), label, hf.f('latin', 26), EMAS, anchor='mm')
    return img


def kartu_penutup(hf, hal, berikut):
    img = lapisan()
    panel(img, (310, 170, 1610, 910), 34)
    d = ImageDraw.Draw(img)
    tulis(d, (960, 300), naskah.SERI['ar'], hf.f('quran', 100), EMAS_TERANG, rtl=True, anchor='mm')
    garis_hias(d, 960, 400, 640)
    if berikut:
        s, a, b = berikut
        tulis(d, (960, 480), 'Episode berikutnya · Next episode', hf.f('latin', 36), EMAS, anchor='mm')
        tulis(d, (960, 570), f"سُورَةُ {s['ar']}", hf.f('quran', 66), GADING, rtl=True, anchor='mm')
        rentang = f'Ayat {a}' if a == b else f'Ayat {a}–{b}'
        tulis(d, (960, 655), f"{s['lt']} · {rentang} · Halaman {hal['p'] + 1}", hf.f('latin_tebal', 40), GADING, anchor='mm')
    tulis(d, (960, 790), 'Kaligrafi hidup: galeri NFT Muslim · axto.io/muslim', hf.f('latin', 32), EMAS, anchor='mm')
    return img


# ---------------------------------------------------------------- animasi pembuka/penutup
def animasi(hf, latar, keluar, detik, mundur=False, teks=True):
    os.makedirs(keluar, exist_ok=True)
    n = int(detik * FPS)
    bg0 = latar.convert('RGB').resize((2200, 1238), Image.LANCZOS)
    gelap = Image.new('RGB', bg0.size, (4, 6, 14))
    bg0 = Image.blend(bg0, gelap, 0.55)
    judul = lapisan()
    d = ImageDraw.Draw(judul)
    if teks:
        tulis(d, (960, 470), naskah.SERI['ar'], hf.f('quran', 150), EMAS_TERANG, rtl=True, anchor='mm')
        tulis(d, (960, 640), naskah.SERI['lt'], hf.f('latin_tebal', 78), GADING, anchor='mm')
        tulis(d, (960, 715), naskah.SERI['sub_en'], hf.f('latin', 32), EMAS, anchor='mm')
    random.seed(7)
    debu = [(random.uniform(0, W), random.uniform(0, H), random.uniform(1, 3.2), random.uniform(8, 30)) for _ in range(90)]
    for i in range(n):
        t = i / max(1, n - 1)
        u = 1 - t if mundur else t
        z = 1.0 + 0.06 * t
        bw, bh = int(W * z * 1.02), int(H * z * 1.02)
        bg = bg0.resize((bw, bh), Image.BILINEAR)
        ox, oy = (bw - W) // 2, (bh - H) // 2
        fr = bg.crop((ox, oy, ox + W, oy + H)).convert('RGBA')
        g = lapisan()
        dg = ImageDraw.Draw(g)
        # roset girih: 3 cincin bintang yang tergambar sedikit demi sedikit
        prog = min(1.0, u / 0.7)
        for cincin, (r, nn) in enumerate(((430, 16), (300, 12), (170, 8))):
            pts = bintang(960, 540, r, nn, 0.72 if nn > 8 else 0.45, putar=t * 0.35 * (1 if cincin % 2 else -1))
            m = int(len(pts) * min(1.0, max(0.0, prog * 1.4 - cincin * 0.2)))
            if m >= 2:
                dg.line(pts[:m] + ([pts[0]] if m == len(pts) else []), fill=EMAS + (235,), width=3)
        if prog > 0.5:
            a = int(min(1, (prog - 0.5) * 2) * 255)
            dg.ellipse((960 - 470, 540 - 470, 960 + 470, 540 + 470), outline=EMAS + (a,), width=2)
        for (x, y, r, sp) in debu:
            yy = (y - sp * i / FPS * 3) % H
            dg.ellipse((x - r, yy - r, x + r, yy + r), fill=EMAS_TERANG + (int(120 + 100 * math.sin(i / 9 + x)),))
        if teks:  # roset meredup saat judul muncul supaya tulisan terbaca
            redup = 1 - 0.7 * max(0.0, min(1.0, (u - 0.45) / 0.35))
            if redup < 1:
                g.putalpha(g.getchannel('A').point(lambda v: int(v * redup)))
        glow = g.filter(ImageFilter.GaussianBlur(9))
        fr.alpha_composite(glow)
        fr.alpha_composite(g)
        if teks:
            ta = max(0.0, min(1.0, (u - 0.45) / 0.35))
            if ta > 0:
                j = judul.copy()
                j.putalpha(j.getchannel('A').point(lambda v: int(v * ta)))
                fr.alpha_composite(j)
        fr.convert('RGB').save(os.path.join(keluar, f'{i:05d}.jpg'), quality=92)
    return n / FPS


# ---------------------------------------------------------------- suara
def unduh(url, ke, coba=5):
    if os.path.exists(ke) and os.path.getsize(ke) > 1000:
        return ke
    for i in range(coba):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'nur-alquran-film/1.0'})
            with urllib.request.urlopen(req, timeout=60) as r, open(ke + '.part', 'wb') as f:
                shutil.copyfileobj(r, f)
            os.replace(ke + '.part', ke)
            return ke
        except Exception as e:  # noqa: BLE001
            print(f'unduh gagal ({i + 1}): {url}: {e}', flush=True)
            time.sleep(3 * (i + 1))
    raise RuntimeError(f'tidak bisa mengunduh {url}')


def tilawah(kunci, folder):
    s, a = map(int, kunci.split(':'))
    return unduh(f"https://everyayah.com/data/{naskah.QARI['kode']}/{s:03d}{a:03d}.mp3", os.path.join(folder, f'q{s:03d}{a:03d}.mp3'))


def tts(teks, suara, ke, rate='-6%'):
    if os.path.exists(ke) and os.path.getsize(ke) > 1000:
        return ke
    import edge_tts

    async def jalan():
        await edge_tts.Communicate(teks, suara, rate=rate).save(ke)
    for i in range(5):
        try:
            asyncio.run(jalan())
            if os.path.getsize(ke) > 1000:
                return ke
        except Exception as e:  # noqa: BLE001
            print(f'tts gagal ({i + 1}) {suara}: {e}', flush=True)
        time.sleep(4 * (i + 1))
    raise RuntimeError(f'tts tidak jalan untuk {suara}')


def gabung_audio(potong, ke):
    """potong: [(berkas atau None untuk hening, detik_total)] → wav 44.1 kHz stereo dengan panjang tepat."""
    args, filt = [], []
    for i, (f, d) in enumerate(potong):
        if f:
            args += ['-i', f]
            filt.append(f'[{i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:{d:.3f}[a{i}]')
        else:
            args += ['-f', 'lavfi', '-t', f'{d:.3f}', '-i', 'anullsrc=r=44100:cl=stereo']
            filt.append(f'[{i}:a]aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:{d:.3f}[a{i}]')
    filt.append(''.join(f'[a{i}]' for i in range(len(potong))) + f'concat=n={len(potong)}:v=0:a=1[o]')
    sh(['ffmpeg', '-y', '-v', 'error', *args, '-filter_complex', ';'.join(filt), '-map', '[o]', '-ar', '44100', '-ac', '2', ke])
    return ke


# ---------------------------------------------------------------- perakitan
class Rakit:
    def __init__(self, kerja, latar_png, crf):
        self.kerja, self.latar, self.crf = kerja, latar_png, crf
        self.klip, self.t = [], 0.0

    def segmen(self, nama, gambar, audio, fade=0.5):
        """gambar: [(png RGBA, detik)] diletakkan di atas latar yang bergerak pelan; audio: wav dengan panjang sama."""
        total = sum(d for _, d in gambar)
        daftar = os.path.join(self.kerja, f'{nama}.txt')
        with open(daftar, 'w') as f:
            for p, d in gambar:
                f.write(f"file '{p}'\nduration {d:.3f}\n")
            f.write(f"file '{gambar[-1][0]}'\n")
        t0 = self.t
        bg = (f"[0:v]scale=2160:1215,crop=1920:1080:x='120+110*sin((t+{t0:.2f})/11)':y='68+60*cos((t+{t0:.2f})/14)',"
              "eq=brightness=-0.16:saturation=0.9[b]")
        fv = f'[b][1:v]overlay=0:0:shortest=1,format=yuv420p,fade=t=in:st=0:d={fade},fade=t=out:st={max(0, total - fade):.3f}:d={fade}[v]'
        ke = os.path.join(self.kerja, f'{nama}.mp4')
        sh(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-framerate', str(FPS), '-i', self.latar,
            '-f', 'concat', '-safe', '0', '-i', daftar, '-i', audio,
            '-filter_complex', f'{bg};{fv}', '-map', '[v]', '-map', '2:a', '-t', f'{total:.3f}', '-r', str(FPS),
            '-c:v', 'libx264', '-preset', 'medium', '-crf', str(self.crf), '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', ke])
        self.klip.append(ke)
        self.t += total
        return ke

    def animasi(self, nama, folder, detik):
        ke = os.path.join(self.kerja, f'{nama}.mp4')
        sh(['ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', os.path.join(folder, '%05d.jpg'),
            '-f', 'lavfi', '-t', f'{detik:.3f}', '-i', 'anullsrc=r=44100:cl=stereo',
            '-vf', 'fade=t=in:st=0:d=0.8,format=yuv420p', '-shortest', '-r', str(FPS),
            '-c:v', 'libx264', '-preset', 'medium', '-crf', str(self.crf), '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', ke])
        self.klip.append(ke)
        self.t += detik

    def selesai(self, ke):
        daftar = os.path.join(self.kerja, 'semua.txt')
        with open(daftar, 'w') as f:
            for k in self.klip:
                f.write(f"file '{k}'\n")
        sh(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', daftar, '-c', 'copy', '-movflags', '+faststart', ke])
        return ke


def simpan(img, ke):
    img.save(ke)
    return ke


def buat_episode(axto, ep, keluar, crf=20, tanpa_suara=False):
    bahan = Bahan(axto)
    kerja = os.path.join(keluar, f'kerja-{ep}')
    os.makedirs(kerja, exist_ok=True)
    hf = Huruf(bahan.pub, kerja)
    hal = bahan.halaman(ep)
    ayat = bahan.ayat_halaman(hal)
    pot = bahan.potongan(ayat)
    surah_baru = {b['n'] for b in hal['baris'] if b['t'] == 'surat'}
    sebelumnya = bahan.potongan(bahan.ayat_halaman(bahan.halaman(ep - 1)))[-1] if ep > 1 else None
    berikut = bahan.potongan(bahan.ayat_halaman(bahan.halaman(ep + 1)))[0] if ep < 604 else None
    juz = hal['juz']
    latar = Image.open(os.path.join(bahan.pub, 'quran30', 'latar', f'{juz}.webp'))
    latar_png = os.path.join(kerja, 'latar.png')
    latar.convert('RGB').save(latar_png)

    naskah_txt = {'pembuka': naskah.pembuka(ep, hal, pot, surah_baru, sebelumnya)}
    rk = Rakit(kerja, latar_png, crf)

    def suara(teks, kode, nama):
        b = next(x for x in naskah.BAHASA if x['kode'] == kode)
        if tanpa_suara:
            return None, max(2.0, len(teks.split()) * 0.42)
        f = tts(teks, b['suara'], os.path.join(kerja, f'{nama}.mp3'))
        return f, durasi(f)

    # 1. animasi pembuka
    t = animasi(hf, latar, os.path.join(kerja, 'buka'), 9.0)
    rk.animasi('01-buka', os.path.join(kerja, 'buka'), t)

    # 2. kartu judul + narasi pembuka
    f, d = suara(naskah_txt['pembuka'], 'id', 'n-pembuka')
    png = simpan(kartu_judul(hf, ep, hal, pot, bahan), os.path.join(kerja, 'judul.png'))
    rk.segmen('02-judul', [(png, d + 1.6)], gabung_audio([(None, 0.6), (f, d), (None, 1.0)], os.path.join(kerja, 'a-judul.wav')))

    # 3. tilawah satu halaman dengan sorotan ayat
    mus = Mushaf(hf, bahan, hal, (605, 28, 1892, 1052))
    gambar, audio = [], []
    pertama = ayat[0]
    s0, a0 = map(int, pertama.split(':'))
    if a0 == 1 and s0 not in (1, 9):
        fb = None if tanpa_suara else tilawah('1:1', kerja)
        db = 5.5 if tanpa_suara else durasi(fb)
        img = mus.gambar(basmalah_sorot=True)
        sisi_info(img, hf, 'سُورَةُ ' + bahan.surah[s0]['ar'], bahan.surah[s0]['lt'],
                  [('Basmalah', 40, EMAS_TERANG), (f"Qari: {naskah.QARI['nama']}", 28, GADING), (f"Halaman {hal['p']} · Juz {juz}", 28, EMAS)])
        gambar.append((simpan(img, os.path.join(kerja, 't-basmalah.png')), db))
        audio.append((fb, db))
    for k in ayat:
        s, a = map(int, k.split(':'))
        fq = None if tanpa_suara else tilawah(k, kerja)
        dq = max(3.0, len(bahan.teks_ayat(k, hal).split()) * 0.9) if tanpa_suara else durasi(fq)
        if s != s0 and a == 1 and s != 9:  # surah baru di tengah halaman: basmalah dulu
            fb = None if tanpa_suara else tilawah('1:1', kerja)
            db = 5.5 if tanpa_suara else durasi(fb)
            img = mus.gambar(basmalah_sorot=True)
            sisi_info(img, hf, 'سُورَةُ ' + bahan.surah[s]['ar'], bahan.surah[s]['lt'], [('Basmalah', 40, EMAS_TERANG)])
            gambar.append((simpan(img, os.path.join(kerja, f't-basmalah-{s}.png')), db))
            audio.append((fb, db))
        s0 = s
        img = mus.gambar(sorot=k)
        sm = bahan.surah[s]
        sisi_info(img, hf, 'سُورَةُ ' + sm['ar'], sm['lt'],
                  [(f'Ayat {a} dari {sm["ayat"]}', 40, EMAS_TERANG), (f"Qari: {naskah.QARI['nama']}", 28, GADING),
                   (f"Halaman {hal['p']} · Juz {juz}", 28, EMAS)])
        gambar.append((simpan(img, os.path.join(kerja, f't-{s}-{a}.png')), dq))
        audio.append((fq, dq))
    gambar[-1] = (gambar[-1][0], gambar[-1][1] + 1.2)
    audio.append((None, 1.2))
    rk.segmen('03-tilawah', gambar, gabung_audio(audio, os.path.join(kerja, 'a-tilawah.wav')), fade=0.7)

    # 4. terjemah lima bahasa, masing-masing diawali kalimat penghubung
    naskah_txt['terjemah'] = {}
    for i, b in enumerate(naskah.BAHASA, 1):
        jem = naskah.penghubung(b['kode'], pot, i)
        f, d = suara(jem, b['kode'], f"n-jembatan-{b['kode']}")
        png = simpan(kartu_bahasa(hf, b, i), os.path.join(kerja, f"bahasa-{b['kode']}.png"))
        rk.segmen(f"04-{i}-jembatan", [(png, d + 1.4)], gabung_audio([(None, 0.5), (f, d), (None, 0.9)], os.path.join(kerja, f"a-j-{b['kode']}.wav")))
        gambar, audio, isi = [], [], []
        for k in ayat:
            s, a = map(int, k.split(':'))
            tr = bahan.terjemah(b['kode'], k, juz)
            isi.append((k, tr))
            f, d = suara(tr, b['kode'], f"n-{b['kode']}-{s}-{a}")
            label = f"{bahan.surah[s]['lt']} {s}:{a} · {b['nama'] if not b['rtl'] else b['kode'].upper()} — {b['sumber'] if not b['rtl'] else 'Jalandhry'}"
            png = simpan(kartu_terjemah(hf, bahan.teks_ayat(k, hal), tr, b, label), os.path.join(kerja, f"tr-{b['kode']}-{s}-{a}.png"))
            gambar.append((png, d + 0.9))
            audio.append((f, d))
            audio.append((None, 0.9))
        naskah_txt['terjemah'][b['kode']] = {'penghubung': jem, 'ayat': isi}
        rk.segmen(f"05-{i}-terjemah", gambar, gabung_audio(audio, os.path.join(kerja, f"a-tr-{b['kode']}.wav")))

    # 5. penutup + animasi penutup
    naskah_txt['penutup'] = naskah.penutup(hal, pot, berikut)
    naskah_txt['penutup_en'] = naskah.penutup_en(hal, berikut)
    f1, d1 = suara(naskah_txt['penutup'], 'id', 'n-penutup')
    f2, d2 = suara(naskah_txt['penutup_en'], 'en', 'n-penutup-en')
    png = simpan(kartu_penutup(hf, hal, berikut), os.path.join(kerja, 'penutup.png'))
    rk.segmen('06-penutup', [(png, d1 + d2 + 2.4)], gabung_audio([(None, 0.5), (f1, d1), (None, 0.8), (f2, d2), (None, 1.1)], os.path.join(kerja, 'a-penutup.wav')))
    t = animasi(hf, latar, os.path.join(kerja, 'tutup'), 6.0, mundur=True)
    rk.animasi('07-tutup', os.path.join(kerja, 'tutup'), t)

    film = rk.selesai(os.path.join(keluar, f'nur-alquran-{ep:03d}.mp4'))
    # thumbnail
    th = kartu_judul(hf, ep, hal, pot, bahan)
    bg = latar.convert('RGB').resize((W, H))
    bg = Image.blend(bg, Image.new('RGB', (W, H), (4, 6, 14)), 0.45).convert('RGBA')
    bg.alpha_composite(th)
    bg.convert('RGB').resize((1280, 720), Image.LANCZOS).save(os.path.join(keluar, f'nur-alquran-{ep:03d}.jpg'), quality=90)
    meta = {'episode': ep, 'halaman': hal['p'], 'juz': juz, 'ayat': ayat, 'judul': naskah.judul(ep, hal, pot),
            'deskripsi': naskah.deskripsi(ep, hal, pot), 'tags': naskah.TAGS, 'durasi': round(durasi(film), 1), 'naskah': naskah_txt}
    json.dump(meta, open(os.path.join(keluar, f'nur-alquran-{ep:03d}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return film, meta


def tulis_naskah_md(meta, ke):
    n = meta['naskah']
    out = [f"# {meta['judul']}", '', f"Durasi: {meta['durasi']} detik · Halaman {meta['halaman']} · Juz {meta['juz']}", '',
           '## 1. Animasi pembuka (9 detik, tanpa suara)', 'Roset girih emas tergambar di atas latar kanvas hidup juz ini, lalu judul seri muncul.', '',
           '## 2. Narasi pembuka (Bahasa Indonesia)', n['pembuka'], '',
           f"## 3. Tilawah satu halaman — qari {naskah.QARI['nama']}", 'Halaman mushaf tampil utuh dalam bingkai emas; ayat yang sedang dibaca disorot. Ayat: ' + ', '.join(meta['ayat']), '',
           '## 4. Terjemah lima bahasa']
    for b in naskah.BAHASA:
        t = n['terjemah'][b['kode']]
        out += ['', f"### {b['nama']} — {b['sumber']}", f"Penghubung: {t['penghubung']}"]
        out += [f"- {k}: {v}" for k, v in t['ayat']]
    out += ['', '## 5. Narasi penutup', n['penutup'], '', n['penutup_en'], '', '## 6. Animasi penutup (6 detik, tanpa suara)', '']
    open(ke, 'w', encoding='utf-8').write('\n'.join(out))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--axto', required=True)
    ap.add_argument('--episode', type=int, nargs='+', required=True)
    ap.add_argument('--keluar', required=True)
    ap.add_argument('--crf', type=int, default=20)
    ap.add_argument('--tanpa-suara', action='store_true', help='uji gambar tanpa unduhan suara')
    a = ap.parse_args()
    os.makedirs(a.keluar, exist_ok=True)
    for e in a.episode:
        film, meta = buat_episode(a.axto, e, a.keluar, a.crf, a.tanpa_suara)
        tulis_naskah_md(meta, os.path.join(a.keluar, f'nur-alquran-{e:03d}-naskah.md'))
        print(f'episode {e}: {film} ({meta["durasi"]} detik)', flush=True)
