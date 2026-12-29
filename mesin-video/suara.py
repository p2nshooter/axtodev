"""Pembaca berita: teks menjadi suara (Supertonic 3, model terbuka OpenRAIL-M, berjalan di CPU)."""
import hashlib, os
import numpy as np
from scipy.signal import resample_poly
from lisan import lisan

SR, _t, _g = 48000, None, {}
PEREMPUAN, LELAKI = "F3", "M3"


def _mesin():
    global _t
    if _t is None:
        from supertonic import TTS
        _t = TTS(auto_download=True)
    return _t


def ucap(teks, suara=PEREMPUAN, cepat=1.06, langkah=10):
    """Satu kalimat → (gelombang 48 kHz, detik). Hening di kedua ujung dipotong supaya jeda diatur perakit."""
    simpan = os.environ.get("SIMPAN_SUARA") and os.path.join(os.environ["SIMPAN_SUARA"], hashlib.sha1(f"{teks}|{suara}|{cepat}|{langkah}".encode()).hexdigest()[:16] + ".npy")
    if simpan and os.path.exists(simpan): x = np.load(simpan); return x, len(x) / SR
    t = _mesin(); g = _g.setdefault(suara, None) or _g.__setitem__(suara, t.get_voice_style(suara)) or _g[suara]
    x, _ = t.synthesize(lisan(teks), voice_style=g, lang="id", total_steps=langkah, speed=cepat); x = np.asarray(x).reshape(-1).astype("float64")
    a = np.abs(x); k = int(0.01 * t.sample_rate); e = np.convolve(a, np.ones(k) / k, "same"); i = np.flatnonzero(e > 0.012 * e.max() + 1e-5)
    x = x[max(0, i[0] - 2 * k):min(len(x), i[-1] + 5 * k)] if len(i) else x
    x = resample_poly(x, SR // 300, t.sample_rate // 300); r = np.sqrt((x ** 2).mean()) + 1e-9; x = np.tanh(x * (0.11 / r) * 1.0)
    n = int(0.008 * SR); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    if simpan: np.save(simpan, x)
    return x, len(x) / SR


def potong(teks, maks):
    """Teks tampil dipecah menjadi potongan pendek di batas kata; tanda baca ikut kata sebelumnya."""
    l, k = [], ""
    for w in teks.split():
        if k and len(k) + 1 + len(w) > maks: l.append(k); k = w
        else: k = (k + " " + w).strip()
        if k and k[-1] in ",;:" and len(k) > maks * 0.55: l.append(k); k = ""
    if k:
        if l and len(k) < maks * 0.3 and len(l[-1]) + len(k) + 1 <= maks * 1.25: l[-1] += " " + k
        else: l.append(k)
    return l


def jadwal_teks(teks, detik, maks):
    """Waktu tampil setiap potongan, sebanding dengan panjang ucapannya (bukan panjang tulisannya)."""
    p = potong(teks, maks); b = [len(lisan(x)) + 2.5 * sum(c in ",;:" for c in x) + 1 for x in p]; j = sum(b); t, h = 0.0, []
    for x, y in zip(p, b): h.append((t, t + detik * y / j, x)); t += detik * y / j
    return h
