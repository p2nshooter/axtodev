"""Rupa video: lapisan tulisan (HTML → PNG tembus pandang lewat gambar.mjs) dengan huruf dan warna yang sama dengan situs."""
import base64, html, json, os, pathlib, subprocess
import cv2, numpy as np

SINI = pathlib.Path(__file__).resolve().parent; ASET = SINI.parent / "portal-berita" / "aset"
BIRU, LAUT, EMAS = "#0b2a5b", "#1f8fd1", "#f3c75f"
esc = html.escape
utuh = lambda x: " ".join(f'<span style="white-space:nowrap">{esc(w)}</span>' if "-" in w else esc(w) for w in x.split())  # kata berhubung tidak terpotong baris
huruf = lambda n: base64.b64encode((ASET / "huruf" / f"{n}.woff2").read_bytes()).decode()
LOGO = (ASET / "tetap" / "ikon.svg").read_text().split("</defs>")[1].split("/>", 1)[1].rsplit("</svg>", 1)[0]
logo = lambda u, gaya="": f'<svg viewBox="0 90 512 330" width="{u}" height="{u * 330 // 512}" style="{gaya}">{LOGO}</svg>'

GAYA = f"""@font-face{{font-family:Jakarta;src:url(data:font/woff2;base64,{huruf('sans')});font-weight:200 800}}@font-face{{font-family:Naskah;src:url(data:font/woff2;base64,{huruf('naskah')});font-weight:200 900}}@font-face{{font-family:Merek;src:url(data:font/woff2;base64,{huruf('merek')})}}
#k{{font-family:Jakarta,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}}#k div,#k span,#k p{{position:relative}}
.a{{position:absolute!important}}.chip{{display:inline-block;background:linear-gradient(135deg,{LAUT},#1673b0);font-weight:800;letter-spacing:.09em;text-transform:uppercase;border-radius:8px;box-shadow:0 6px 24px rgba(4,16,38,.35)}}
.bug{{display:flex;align-items:center;gap:14px;filter:drop-shadow(0 3px 10px rgba(4,16,38,.55))}}.bug b{{font-family:Merek,serif;font-weight:700;letter-spacing:.05em;line-height:1.05}}.bug i{{font-style:normal;display:block;font-weight:600;opacity:.92}}
.judul{{background:linear-gradient(96deg,rgba(8,28,64,.95),rgba(11,42,91,.88) 62%,rgba(18,70,130,.72));border-left:12px solid {EMAS};box-shadow:0 18px 60px rgba(3,12,30,.45);font-weight:800;letter-spacing:-.012em;text-wrap:balance}}
.kap{{display:inline-block;background:rgba(6,20,46,.80);border-radius:14px;font-weight:700;text-align:center;text-wrap:balance;box-shadow:0 8px 30px rgba(3,12,30,.35)}}
.kartu{{background:rgba(255,255,255,.96);color:{BIRU};border-radius:22px;box-shadow:0 24px 70px rgba(3,12,30,.42);overflow:hidden}}.kartu h4{{background:{BIRU};color:#fff;font-weight:800;letter-spacing:.08em;text-transform:uppercase}}
.kartu li{{list-style:none;display:flex;gap:16px;font-weight:700;line-height:1.28;border-top:2px solid #e4ebf4}}.kartu li:first-child{{border-top:0}}.kartu li:before{{content:'';flex:none;width:12px;height:12px;border-radius:50%;background:{LAUT};margin-top:.42em}}
.bayang{{text-shadow:0 2px 10px rgba(3,12,30,.8),0 0 2px rgba(3,12,30,.9)}}.kar{{font-weight:800;text-align:center;letter-spacing:-.01em;text-wrap:balance;paint-order:stroke fill;-webkit-text-stroke:14px rgba(5,18,42,.92)}}.kar em{{font-style:normal;color:{EMAS}}}"""


def bug(u=30): return f'<div class="bug">{logo(int(u * 2.5))}<div><b style="font-size:{u}px">MEDIA BAHARI</b><i style="font-size:{int(u * .66)}px">mediabahari.id</i></div></div>'


def _ruas(ada, jarak):
    """Rentang yang berisi, dipisah bila jedanya lebih dari `jarak`."""
    i = np.flatnonzero(ada)
    if not len(i): return []
    p = np.flatnonzero(np.diff(i) > jarak); return list(zip(i[np.r_[0, p + 1]], i[np.r_[p, len(i) - 1]] + 1))


class Lapis:
    """Satu lapisan tulisan, dipecah menjadi petak-petak yang berisi saja supaya penempelannya cepat."""
    def __init__(self, berkas):
        im = cv2.imread(str(berkas), cv2.IMREAD_UNCHANGED); self.p = []
        for y0, y1 in _ruas(im[:, :, 3].any(1), 10):
            for x0, x1 in _ruas(im[y0:y1, :, 3].any(0), 40): b = im[y0:y1, x0:x1].astype("float32"); a = b[:, :, 3:] / 255; self.p.append((int(y0), int(x0), b[:, :, :3] * a, a))
        self.x = min([p[1] for p in self.p], default=0); self.w = max([p[1] + p[3].shape[1] for p in self.p], default=0) - self.x

    def ke(self, f, dx=0, dy=0, k=1.0, kiri=None):
        """Tempelkan ke bingkai f; k = kepekatan, kiri = hanya tampil sampai bagian lebar ini (0-1) untuk efek terbuka."""
        if k <= 0.003: return
        for y, x, c, a in self.p:
            h, w = a.shape[:2]; x0, y0 = x + int(round(dx)), y + int(round(dy))
            if kiri is not None: w = min(w, int(self.x + self.w * min(1, max(0, kiri))) - x)
            a0, b0 = max(0, -x0), max(0, -y0); a1, b1 = min(w, f.shape[1] - x0), min(h, f.shape[0] - y0)
            if a1 <= a0 or b1 <= b0: continue
            r = f[y0 + b0:y0 + b1, x0 + a0:x0 + a1]; aa, cc = a[b0:b1, a0:a1], c[b0:b1, a0:a1]; r[:] = (r * (1 - aa) + cc if k >= 0.999 else r * (1 - aa * k) + cc * k).astype("uint8")


class Meja:
    """Mengumpulkan semua lapisan satu video, menggambarnya sekaligus dengan Chrome, lalu membagikannya."""
    def __init__(self, map_kerja, l, t): self.d, self.l, self.t, self.tugas = pathlib.Path(map_kerja), l, t, {}; self.d.mkdir(parents=True, exist_ok=True)

    def pesan(self, nama, isi): self.tugas[nama] = {"ke": str(self.d / f"{nama}.png"), "html": isi, "l": self.l, "t": self.t}; return nama

    def gambar(self):
        (self.d / "tugas.json").write_text(json.dumps({"gaya": GAYA, "lapis": list(self.tugas.values())}, ensure_ascii=False))
        subprocess.run(["node", str(SINI / "gambar.mjs"), str(self.d / "tugas.json")], check=True)
