"""Musik latar dan bunyi pembuka, dibuat sendiri dengan numpy (tidak memakai rekaman siapa pun)."""
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
nada = lambda m: 440.0 * 2 ** ((m - 69) / 12)
_acak = np.random.default_rng(7)


def saring(x, f, jenis="low", orde=2): return sosfilt(butter(orde, f, jenis, fs=SR, output="sos"), x)
def gaung(x, detik=1.6, campur=0.22):
    n = int(SR * detik); g = _acak.standard_normal(n) * np.exp(-np.arange(n) / (SR * detik / 6)); g = saring(g, 5200); g /= np.sqrt((g ** 2).sum())
    return x + campur * fftconvolve(x, g)[:len(x)]


def bantal(f, n, serang=0.9, lepas=1.2):
    """Akor lembut: tiga gigi gergaji yang sedikit berbeda nada, disaring."""
    t = np.arange(n) / SR; x = sum(((t * f * (1 + d)) % 1) * 2 - 1 for d in (-0.0035, 0.0, 0.0042)) / 3
    a = np.minimum(1, t / serang) * np.minimum(1, np.maximum(0, (n / SR - t)) / lepas); return saring(x, 900) * a


def petik(f, n):
    t = np.arange(n) / SR; return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6)) * np.exp(-t * 5.5) * np.minimum(1, t / 0.004)


def dentum(n):
    t = np.arange(n) / SR; return np.sin(2 * np.pi * (46 * t + 16 * (1 - np.exp(-t * 28)) / 28 * 3)) * np.exp(-t * 9) * np.minimum(1, t / 0.002)


def tik(n): t = np.arange(n) / SR; return saring(_acak.standard_normal(n), 7000, "high") * np.exp(-t * 70)


def tempel(x, y, i, k=1.0):
    j = min(len(x), i + len(y))
    if 0 <= i < j: x[i:j] += k * y[:j - i]


AKOR = [(50, 57, 60, 65), (46, 53, 58, 62), (41, 53, 57, 60), (48, 55, 60, 64)]  # Dm, Bb, F, C


def latar(detik, tempo=100):
    """Musik kabar: tenang, berdenyut, tidak mengganggu suara."""
    n = int(SR * detik); x = np.zeros(n); k = SR * 60 / tempo; birama = int(4 * k)
    for b in range(n // birama + 1):
        a, o = AKOR[b % 4], b * birama
        for m in a[1:]: tempel(x, bantal(nada(m), birama + int(1.2 * SR)), o, 0.16)
        for i in range(8): tempel(x, saring(petik(nada(a[0] - 12 + (12 if i % 4 == 3 else 0)), int(0.42 * k)), 420), o + int(i * k / 2), 0.34)
        if b % 8 >= 2:
            for i in range(16): tempel(x, petik(nada(a[1 + (i * 3) % 3] + 12), int(0.6 * k)), o + int(i * k / 4), 0.055 + 0.03 * (i % 4 == 0))
        if b % 8 >= 1:
            for i in (0, 2): tempel(x, dentum(int(0.3 * SR)), o + int(i * k), 0.42)
            for i in range(8): tempel(x, tik(int(0.06 * SR)), o + int((i + 0.5) * k / 2), 0.05)
    x = gaung(x); t = np.arange(n) / SR; x *= np.minimum(1, t / 0.8) * np.minimum(1, (detik - t) / 2.2)
    return x / (np.abs(x).max() + 1e-9) * 0.7


def pembuka(detik=3.2):
    """Bunyi lambang: sapuan naik, hentakan, akor terbuka."""
    n = int(SR * detik); x = np.zeros(n); h = int(0.55 * SR); t = np.arange(h) / SR
    u = _acak.standard_normal(h); u = sum(saring(u, [f, f * 1.8], "band") * np.exp(-((t - c) / 0.13) ** 2) for f, c in ((500, 0.15), (1100, 0.3), (2400, 0.45))); tempel(x, u, 0, 0.8)
    tempel(x, dentum(int(0.9 * SR)), h, 1.1)
    for m, k in ((38, .5), (50, .34), (57, .3), (62, .3), (65, .22), (69, .2)): tempel(x, bantal(nada(m), n - h, 0.02, 1.4), h, k)
    for i, m in enumerate((74, 77, 81, 86)): tempel(x, petik(nada(m), int(1.2 * SR)), h + int(i * 0.11 * SR), 0.22)
    return (y := gaung(x, 2.0, 0.35)) / np.abs(y).max() * 0.8


def sapuan(detik=0.55):
    n = int(SR * detik); t = np.arange(n) / SR; u = _acak.standard_normal(n); y = sum(saring(u, [f, f * 1.7], "band") * np.exp(-((t - c) / 0.09) ** 2) for f, c in ((700, 0.14), (1500, 0.25), (3000, 0.36))); return y / np.abs(y).max() * 0.35


def denting():
    n = int(0.9 * SR); x = petik(nada(81), n); tempel(x, petik(nada(86), n - int(0.09 * SR)), int(0.09 * SR), 0.9); return gaung(x, 1.0, 0.25) * 0.22
