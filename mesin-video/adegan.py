"""Menggambar setiap adegan bingkai demi bingkai: gambar berita bergerak tiga dimensi, bola dunia, ombak, papan cuaca, penutup."""
import base64, functools, json, math, os, pathlib, subprocess
import cv2, numpy as np
from rupa import ASET, Lapis

FPS = int(os.environ.get("BINGKAI") or 30); cv2.setNumThreads(1)
halus = lambda x: (lambda x: x * x * (3 - 2 * x))(min(1.0, max(0.0, x)))
keluar = lambda x: 1 - (1 - min(1.0, max(0.0, x))) ** 3.2
BGR = lambda h: tuple(int(h[i:i + 2], 16) for i in (5, 3, 1))
BIRU, LAUT, EMAS = BGR("#0b2a5b"), BGR("#1f8fd1"), BGR("#f3c75f")


@functools.cache
def _dalam():
    import onnxruntime as ort
    o = ort.SessionOptions(); o.intra_op_num_threads = 4; return ort.InferenceSession(os.environ["MODEL_KEDALAMAN"], o)


def kedalaman(im):
    """Peta jarak 0 (jauh) sampai 1 (dekat) dari satu gambar (Depth Anything V2 Small, Apache-2.0)."""
    x = cv2.resize(im, (910, 518), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype("float32") / 255
    x = ((x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])).transpose(2, 0, 1)[None]
    s = _dalam(); d = s.run(None, {s.get_inputs()[0].name: x})[0][0]; a, b = np.percentile(d, (2, 98)); return np.clip((d - a) / (b - a + 1e-6), 0, 1).astype("float32")


class Gerak:
    """Kamera pelan melewati gambar; bagian yang dekat bergeser lebih jauh daripada latar, jadi gambar terasa hidup."""
    def __init__(self, berkas, l, t, gaya=0, ruang=1.14):
        im = cv2.imread(str(berkas)); d = berkas.with_suffix(".npy") if isinstance(berkas, pathlib.Path) else pathlib.Path(berkas).with_suffix(".npy")
        if d.exists(): d = np.load(d)
        else: d = kedalaman(im)
        h, w = im.shape[:2]; s = max(l / w, t / h) * ruang; im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_LANCZOS4)
        self.im = cv2.addWeighted(im, 1.22, cv2.GaussianBlur(im, (0, 0), 1.6), -0.22, 0); self.H, self.W = self.im.shape[:2]; self.l, self.t = l, t
        d = cv2.GaussianBlur(cv2.resize(d, (self.W, self.H)), (0, 0), max(3, l / 420)); self.d = d
        self.gx, self.gy = np.meshgrid(np.arange(l, dtype="float32") - l / 2, np.arange(t, dtype="float32") - t / 2)
        self.lebih = (self.W - l) / 2, (self.H - t) / 2; self.gaya = gaya % 4; self.amp = l * 0.017
        # kedalaman dibaca di kisi layar pada posisi tengah; pergeserannya kecil sehingga kisi itu cukup tepat
        x0, y0 = int(self.lebih[0]), int(self.lebih[1]); self.dl = self.d[y0:y0 + t, x0:x0 + l] - 0.45

    def bingkai(self, p):
        """p = 0 sampai 1 sepanjang gambar tampil."""
        e = p * 0.86 + 0.14 * halus(p); u = e * 2 - 1; g = self.gaya; sx, sy = self.lebih
        geser = (u if g in (0, 2) else -u); z = 1.0 + (0.10 * e if g in (0, 1) else 0.10 * (1 - e))
        px = self.W / 2 + geser * max(0, sx - self.amp * 0.7) * (0.9 if self.W > self.l * 1.35 else 0.55); py = self.H / 2 + math.sin(p * math.pi * 0.9 + g) * sy * 0.28
        mx = self.gx / z + px + self.dl * (self.amp * geser); my = self.gy / z + py + self.dl * (self.amp * 0.28 * (e - 0.5))
        return cv2.remap(self.im, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)


@functools.cache
def _titik_bola():
    d = json.loads((ASET / "bola.json").read_text()); b = base64.b64decode(d["darat"]); R = math.pi / 180; tt, em, i = [], [], 0
    for la in range(-57, 82, 3):
        k = max(1, round(120 * math.cos(la * R)))
        for j in range(k):
            if b[i >> 3] & (128 >> (i & 7)): tt.append((math.sin(la * R), math.cos(la * R), (-180 + (j + 0.5) * 360 / k) * R))
            i += 1
    for s in d["indo"].split(",") if isinstance(d["indo"], str) else d["indo"]:
        n = int(s, 36); la = (n // 2000 - 200) / 10 * R; em.append((math.sin(la), math.cos(la), (n % 2000) / 10 * R))
    return np.float32(tt), np.float32(em)


@functools.cache
def _badan_bola(r):
    """Bagian bola yang tidak berputar: cahaya tepi, badan, kilau. Digambar sekali saja."""
    m = r + 90; u = 2 * m; c = (m, m); jarak = np.hypot(*np.meshgrid(np.arange(u) - m, np.arange(u) - m)).astype("float32")
    badan = np.zeros((u, u, 3), "uint8"); cv2.circle(badan, c, r + 40, (104, 52, 12), -1); cv2.circle(badan, (int(m - r * .28), int(m - r * .34)), int(r * .55), (150, 92, 30), -1); badan = cv2.resize(cv2.GaussianBlur(cv2.resize(badan, (u // 4, u // 4), interpolation=cv2.INTER_AREA), (0, 0), r * 0.045), (u, u))
    bulat = np.zeros((u, u), "uint8"); cv2.circle(bulat, c, r, 255, -1, cv2.LINE_AA); b = (bulat / 255.0).astype("float32")[..., None]
    cahaya = np.exp(-np.maximum(0, jarak - r) / 24.0)[..., None] * np.clip((m - jarak) / 30, 0, 1)[..., None] * np.float32((150, 88, 22)); return np.clip(badan * (1.06 - 0.42 * np.clip(jarak / r, 0, 1)[..., None] ** 4), 0, 255).astype("uint8"), b, cahaya * (1 - b), m


def bola(f, cx, cy, r, putar, k=1.0):
    """Bola dunia bertitik seperti di kepala situs; Indonesia berwarna emas."""
    kaca, a, cahaya, m = _badan_bola(r); kaca = kaca.copy(); mir = 0.10
    for tt, w, u in ((_titik_bola()[0], (240, 205, 150), max(2, r / 105)), (_titik_bola()[1], EMAS, max(2, r / 80))):
        lo = tt[:, 2] + putar; x = tt[:, 1] * np.sin(lo); z = tt[:, 1] * np.cos(lo); y = tt[:, 0]; y, z = y * math.cos(mir) - z * math.sin(mir), y * math.sin(mir) + z * math.cos(mir); d = z > 0.02
        for a1, b1, q in zip((m + x[d] * r) * 8, (m - y[d] * r) * 8, z[d]): cv2.circle(kaca, (int(a1), int(b1)), int(u * 8 * (0.55 + 0.6 * q)), tuple(int(v * (0.45 + 0.55 * q)) for v in w), -1, cv2.LINE_AA, 3)
    cv2.circle(kaca, (m, m), r, (230, 170, 90), 2, cv2.LINE_AA); y0, x0 = max(0, cy - m), max(0, cx - m); s = f[y0:cy + m, x0:cx + m]; kaca, a, cahaya = (z[y0 - cy + m:, x0 - cx + m:][:s.shape[0], :s.shape[1]] for z in (kaca, a, cahaya)); a = a * k
    s[:] = np.minimum(255, s * (1 - a) + kaca * a + cahaya * k).astype("uint8")


@functools.cache
def _langit(l, t):
    y = np.linspace(0, 1, t, dtype="float32")[:, None]; x = np.linspace(-1, 1, l, dtype="float32")[None]; g = np.clip(1 - np.sqrt(x ** 2 * 0.6 + (y * 1.25 - 0.1) ** 2), 0, 1)[..., None]
    a, b = np.float32((61, 26, 6)), np.float32((168, 100, 28)); return a + (b - a) * g ** 1.25


def laut(l, t, w, tinggi=0.30):
    """Latar biru dengan berkas cahaya dan ombak berlapis yang bergerak. Langit dihitung kecil lalu dibesarkan supaya cepat."""
    u, v = l // 8, t // 8; f = _langit(u, v).copy()
    for i in range(3):
        s = math.sin(w * 0.35 + i * 2.1) * 0.5 + 0.5; cx = u * (0.2 + 0.3 * i + 0.05 * math.sin(w * 0.2 + i)); k = np.zeros((v, u), "float32"); cv2.fillPoly(k, [np.int32(np.float32([[cx - 4, -3], [cx + 8, -3], [cx + u * .28, v], [cx - u * .06, v]]) * 16)], 1.0, cv2.LINE_AA, 4); f += cv2.GaussianBlur(k, (0, 0), 5)[..., None] * np.float32((46, 34, 18)) * (0.25 + 0.4 * s)
    return ombak(np.clip(cv2.resize(f, (l, t), interpolation=cv2.INTER_CUBIC) + _butir(l, t), 0, 255).astype("uint8"), w, tinggi)


def ombak(f, w, tinggi):
    """Empat lapis ombak di bagian bawah layar."""
    t, l = f.shape[:2]; x = np.arange(0, l + 24, 24); r = l / 1920; atas = int(t * (1 - tinggi) - t * 0.03); b = f[atas:]
    for i, (warna, k) in enumerate((((150, 88, 24), .5), ((126, 66, 16), .62), ((98, 48, 11), .8), ((70, 32, 7), 1.0))):
        y = t * (1 - tinggi) - atas + i * t * tinggi / 5.2 + np.sin(x / l * (7 - i) * r * math.pi + w * (0.55 + 0.17 * i) + i * 1.7) * min(l, t) * 0.017 + np.sin(x / l * (13 + i * 2) * r - w * (0.4 + 0.1 * i)) * min(l, t) * 0.006
        p = np.int32(np.vstack([np.stack([x, y], 1), [[l + 24, t + 4], [0, t + 4]]]) * 8); q = b.copy(); cv2.fillPoly(q, [p], warna, cv2.LINE_AA, 3); cv2.addWeighted(q, k, b, 1 - k, 0, b); cv2.polylines(b, [p[:-2].reshape(-1, 1, 2)], False, tuple(min(255, v + 46) for v in warna), 2, cv2.LINE_AA, 3)
    return f


@functools.cache
def _butir(l, t): return np.random.default_rng(3).uniform(-1.6, 1.6, (t, l, 1)).astype("float32")  # butiran halus supaya gradasi tidak bergaris


def sapu(f, p, buka):
    """Bidang miring menutup (akhir adegan) atau membuka (awal adegan) layar dari kiri ke kanan."""
    t, l = f.shape[:2]; m = t * 0.34; x = -m - 40 + (l + 2 * m + 80) * halus(p); pg = lambda a, b: np.int32([[a + m, 0], [b + m, 0], [b, t], [a, t]])
    if buka: cv2.fillPoly(f, [pg(x, l + 3 * m)], BIRU, cv2.LINE_AA); cv2.fillPoly(f, [pg(x - 46, x)], LAUT, cv2.LINE_AA); cv2.fillPoly(f, [pg(x - 62, x - 46)], EMAS, cv2.LINE_AA)
    else: cv2.fillPoly(f, [pg(-3 * m, x - m)], BIRU, cv2.LINE_AA); cv2.fillPoly(f, [pg(x - m, x - m + 46)], LAUT, cv2.LINE_AA); cv2.fillPoly(f, [pg(x - m + 46, x - m + 62)], EMAS, cv2.LINE_AA)
    return f


@functools.cache
def _peta(l, t, tegak):
    """Penggelap atas dan bawah supaya tulisan selalu terbaca."""
    y = np.linspace(0, 1, t, dtype="float32")[:, None]
    g = 1 - 0.55 * np.clip(1 - y / 0.17, 0, 1) ** 1.3 - (0.80 * np.clip((y - 0.60) / 0.40, 0, 1) ** 1.15 if not tegak else 0)
    return (np.repeat(np.clip(g, 0, 1), l, 1)[..., None].repeat(3, 2) * 255).astype("uint8")


def gelapkan(f): return cv2.multiply(f, _peta(f.shape[1], f.shape[0], f.shape[0] > f.shape[1]), scale=1 / 255)


def tulis(jalan, l, t, bingkai):
    """Bingkai (BGR) → mp4 tanpa suara. Setelan sama untuk semua adegan supaya bisa disambung tanpa dikodekan ulang."""
    p = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{l}x{t}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-threads", "2",
                          "-g", str(FPS * 2), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-video_track_timescale", "15360", str(jalan)], stdin=subprocess.PIPE)
    n = 0
    for f in bingkai: p.stdin.write(f.tobytes()); n += 1
    p.stdin.close()
    if p.wait(): raise RuntimeError(f"ffmpeg gagal: {jalan}")
    return n
