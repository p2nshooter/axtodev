/* Media Bahari: fitur pembaca. Tanpa pustaka luar. */
(() => {
  const D = document, H = D.documentElement, $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
  const kotak = { ambil(k, x) { try { return JSON.parse(localStorage.getItem(k)) ?? x; } catch { return x; } }, taruh(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan ditolak */ } } };
  const en = H.lang === 'en', pesan = (t) => { const p = $('.pesan'); if (!p) return; p.textContent = t; p.hidden = false; clearTimeout(p.t); p.t = setTimeout(() => { p.hidden = true; }, 2600); };
  const ketuk = (s, f) => D.addEventListener('click', (e) => { const b = e.target.closest?.(s); if (b) f(b, e); });

  /* ── hari dan tanggal paling atas ── */
  { let n = 0, w = 0; $('#tgl')?.addEventListener('click', async () => { const t = Date.now(); n = t - w < 1200 ? n + 1 : 1; w = t; if (n > 4) { n = 0; const r = await fetch('/api/pintu', { method: 'POST' }); if (r.ok) location.href = await r.text(); } }); }

  /* ── menu, pencarian, mode malam, gerak ── */
  const laci = $('#menu'), tb = $('[data-menu]');
  const menu = (buka) => { if (!laci) return; laci.hidden = !buka; tb.setAttribute('aria-expanded', buka); D.body.style.overflow = buka ? 'hidden' : ''; buka ? $('[data-tutup]').focus() : tb.focus(); };
  ketuk('[data-menu]', () => menu(true)); ketuk('[data-tutup]', () => menu(false));
  laci?.addEventListener('click', (e) => { if (e.target === laci) menu(false); });
  laci?.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = $$('a,button,input', laci), a = f[0], z = f.at(-1); if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && laci && !laci.hidden) menu(false); });
  ketuk('[data-cari]', () => { const k = $('.kepala'); k.classList.toggle('mencari'); if (k.classList.contains('mencari')) $('.kepala .cari input').focus(); });
  ketuk('[data-malam]', () => { const m = H.classList.toggle('dark'); try { m ? localStorage.setItem('dark', '1') : localStorage.removeItem('dark'); } catch { /* */ } });
  const pelan = matchMedia('(prefers-reduced-motion:reduce)').matches; let gerak = kotak.ambil('gerak', true); H.classList.toggle('diam', !gerak);
  ketuk('[data-gerak]', () => { gerak = !gerak; kotak.taruh('gerak', gerak); H.classList.toggle('diam', !gerak); pesan(gerak ? 'Animasi dinyalakan' : 'Animasi dimatikan'); });

  /* ── waktu relatif dan jam tiga zona ── */
  const relatif = () => { for (const t of $$('time[data-r]')) { const m = Math.round((Date.now() - Date.parse(t.dateTime)) / 6e4); if (m < 0 || m >= 1440) continue; if (!t.title) t.title = t.textContent; t.textContent = m < 1 ? (en ? 'just now' : 'baru saja') : m < 60 ? (en ? `${m} min ago` : `${m} menit lalu`) : (en ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 60)} jam lalu`); } };
  relatif(); setInterval(relatif, 6e4);
  const jam = $('[data-jam]'); if (jam) { const Z = [['WIB', 7], ['WITA', 8], ['WIT', 9]]; const f = () => { jam.textContent = Z.map(([z, h]) => { const d = new Date(Date.now() + h * 36e5); return `${z} ${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`; }).join('  '); }; f(); setInterval(f, 1e4); }

  /* ── berita terkini bergantian ── */
  const putar = $('[data-putar]'); if (putar && putar.children.length > 1) { let i = 0, henti = false; const el = [...putar.children]; putar.addEventListener('pointerenter', () => { henti = true; }); putar.addEventListener('pointerleave', () => { henti = false; }); putar.addEventListener('focusin', () => { henti = true; }); putar.addEventListener('focusout', () => { henti = false; }); setInterval(() => { if (henti || D.hidden) return; el[i].hidden = true; i = (i + 1) % el.length; el[i].hidden = false; }, 5200); }

  /* ── kanal aktif terlihat di baris yang digulir ── */
  const kini = $('.kanal [aria-current]'), rel = $('.kanal .w'); if (kini && rel && rel.scrollWidth > rel.clientWidth) rel.scrollLeft = kini.offsetLeft - rel.clientWidth / 2 + kini.offsetWidth / 2;

  /* ── alat baca di halaman berita ── */
  const art = $('.artikel'), badan = $('.badan'), jalur = location.pathname;
  if (art) {
    let u = kotak.ambil('huruf', 0); const besar = () => badan.style.setProperty('--fz', `${19 + u * 2}px`); besar();
    ketuk('[data-huruf]', () => { u = u > 2 ? -1 : u + 1; kotak.taruh('huruf', u); besar(); });
    const bar = $('.maju'); if (bar) addEventListener('scroll', () => { const r = badan.getBoundingClientRect(); bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height))})`; }, { passive: true });
    const link = $('link[rel=canonical]')?.href || location.href, judul = $('h1').textContent;
    ketuk('[data-salin]', async () => { try { await navigator.clipboard.writeText(link); pesan(en ? 'Link copied' : 'Tautan disalin'); } catch { prompt('', link); } });
    ketuk('[data-bagikan]', () => navigator.share ? navigator.share({ title: judul, url: link }).catch(() => {}) : $('[data-salin]').click());
    const sb = $('[data-simpan]'), daftar = () => kotak.ambil('saved', []); const tandai = () => sb?.classList.toggle('on', daftar().some((x) => x.u === jalur)); tandai();
    ketuk('[data-simpan]', () => { const l = daftar(), ada = l.some((x) => x.u === jalur), s = l.filter((x) => x.u !== jalur); if (!ada) s.unshift({ u: jalur, t: judul, i: $('.utama-foto img')?.getAttribute('src') || '', d: Date.now() }); kotak.taruh('saved', s.slice(0, 60)); tandai(); pesan(ada ? (en ? 'Removed' : 'Dihapus dari simpanan') : (en ? 'Saved on this device' : 'Tersimpan di perangkat ini')); });
    const ds = $('[data-dengar]'); if (ds && 'speechSynthesis' in window) { ds.hidden = false; const S = speechSynthesis; ketuk('[data-dengar]', () => { if (S.speaking) { S.cancel(); ds.classList.remove('on'); return; } const v = S.getVoices().find((x) => x.lang.replace('_', '-').startsWith(en ? 'en' : 'id')); const p = [judul, ...$$('p,h2,blockquote,li', badan).filter((x) => !x.closest('.baca-juga')).map((x) => x.textContent)]; ds.classList.add('on'); p.forEach((t, i) => { const s = new SpeechSynthesisUtterance(t); s.lang = en ? 'en-US' : 'id-ID'; if (v) s.voice = v; if (i === p.length - 1) s.onend = () => ds.classList.remove('on'); S.speak(s); }); }); addEventListener('pagehide', () => S.cancel()); }
  }
  /* pembaca dihitung tanpa kuki: satu pesan kecil per berita per kunjungan, dicuplik sesuai keramaian */
  const h = D.body.dataset; if (h.hitung) { let dilihat; try { dilihat = sessionStorage.getItem('l' + h.hitung); sessionStorage.setItem('l' + h.hitung, 1); } catch { /* */ } if (!dilihat && Math.random() < +h.laju) setTimeout(() => navigator.sendBeacon('/lihat', `${h.hitung} ${h.laju}`), 4000); }

  /* ── berita tersimpan ── */
  const wadah = $('#tersimpan'); if (wadah) { const isi = () => { const l = kotak.ambil('saved', []); wadah.replaceChildren(...(l.length ? l.map((x) => { const a = D.createElement('article'); a.className = 'baris-b'; const t = D.createElement('a'); t.href = x.u; if (x.i) { const g = new Image(); g.src = x.i; g.alt = ''; g.loading = 'lazy'; g.className = 'kecil'; t.append(g); } const j = D.createElement('h3'); j.textContent = x.t; t.append(j); const b = D.createElement('button'); b.type = 'button'; b.className = 'tautan'; b.textContent = en ? 'Remove' : 'Hapus'; b.onclick = () => { kotak.taruh('saved', kotak.ambil('saved', []).filter((y) => y.u !== x.u)); isi(); }; a.append(t, b); return a; }) : [Object.assign(D.createElement('p'), { className: 'redup', textContent: en ? 'No saved stories yet.' : 'Belum ada berita tersimpan. Buka sebuah berita, lalu ketuk tanda simpan.' })])); }; isi(); }

  /* ── foto kiriman dikecilkan di ponsel sebelum dikirim ── */
  $$('input[type=file][data-kecil]').forEach((f) => f.addEventListener('change', async () => { const b = f.files[0]; if (!b || b.size < 7e5) return; try { const g = await createImageBitmap(b), s = Math.min(1, 1600 / Math.max(g.width, g.height)), c = D.createElement('canvas'); c.width = g.width * s; c.height = g.height * s; c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); const k = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.84)); const t = new DataTransfer(); t.items.add(new File([k], 'foto.jpg', { type: 'image/jpeg' })); f.files = t.files; } catch { /* dikirim apa adanya */ } }));

  /* ── pasang aplikasi ── */
  let undang; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); undang = e; $$('[data-pasang]').forEach((b) => { b.hidden = false; }); });
  ketuk('[data-pasang]', async (b) => { if (!undang) return; undang.prompt(); const r = await undang.userChoice; if (r.outcome === 'accepted') $$('[data-pasang]').forEach((x) => { x.hidden = true; }); undang = null; b.blur(); });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  /**
   * ── Bola dunia hidup ── (pemilik, 28 Des 2026: „di tambahin info2 yg berputar, dan globe nya jg muter2 pelan tp hidup dan indah“)
   * Titik benua, kepulauan Indonesia berwarna emas, jalur pelayaran, denyut pelabuhan, dan info yang mengitarinya. Melambat saat
   * Indonesia menghadap pembaca, bisa diputar dengan jari, berhenti saat tidak terlihat. Pengaturan „kurangi gerak“ membuatnya sangat pelan.
   */
  const el = $('[data-bola]'); if (el) {
    const c = $('canvas', el), x = c.getContext('2d'), chip = $$('.orbit > *', el), RD = Math.PI / 180, DARAT = '__DARAT__', INDO = '__INDO__', titik = [], emas = [];
    const b = atob(DARAT); let i = 0; for (let la = -57; la <= 81; la += 3) { const k = Math.max(1, Math.round(120 * Math.cos(la * RD))); for (let j = 0; j < k; j += 1, i += 1) if (b.charCodeAt(i >> 3) & (128 >> (i & 7))) titik.push([Math.sin(la * RD), Math.cos(la * RD), (-180 + (j + 0.5) * 360 / k) * RD]); }
    for (const s of INDO.split(',')) { const n = parseInt(s, 36), la = (Math.floor(n / 2000) - 200) / 10 * RD, lo = (n % 2000) / 10 * RD; emas.push([Math.sin(la), Math.cos(la), lo]); }
    const pt = (la, lo) => [Math.sin(la * RD), Math.cos(la * RD), lo * RD], PEL = [[-6.1, 106.9], [-7.2, 112.7], [-5.1, 119.4], [3.8, 98.7], [1.4, 125.2], [-0.9, 131.2], [-10.2, 123.5]].map(([a, o]) => pt(a, o));
    // jalur pelayaran dari Jakarta: lengkung lingkaran besar yang sedikit terangkat dari permukaan
    const vek = ([s, k, o]) => [k * Math.cos(o), k * Math.sin(o), s], JAKARTA = vek(PEL[0]);
    const RUTE = [[31.2, 121.5], [1.3, 103.8], [21.5, 39.2], [51.9, 4.5], [33.7, -118.2], [-33.9, 151.2], [35.4, 139.7]].map(([a, o]) => { const q = vek(pt(a, o)), w = Math.acos(Math.min(1, JAKARTA[0] * q[0] + JAKARTA[1] * q[1] + JAKARTA[2] * q[2])); return Array.from({ length: 41 }, (_, k) => { const t = k / 40, m = Math.sin((1 - t) * w) / Math.sin(w), n = Math.sin(t * w) / Math.sin(w), h = 1 + Math.sin(t * Math.PI) * Math.min(0.28, w * 0.16); return JAKARTA.map((v, z) => (v * m + q[z] * n) * h); }); });
    const M = Math.sin(9 * RD), K = Math.cos(9 * RD); let W, T, R, X, Y, muka = 118 * RD, dorong = 0, lalu = 0, tampak = true, seret = null, sudut = 0.6, detik = 0;
    const bintang = Array.from({ length: 46 }, (_, k) => [(k * 0.618034) % 1, (k * 0.7548777) % 1, 0.4 + (k % 5) * 0.22, k]);
    const ukur = () => { const r = el.getBoundingClientRect(), p = Math.min(2, devicePixelRatio || 1); W = r.width; T = r.height; c.width = W * p; c.height = T * p; x.setTransform(p, 0, 0, p, 0, 0); const kecil = el.dataset.bola === 'kecil'; R = kecil ? T * 0.47 : Math.min(T * 0.415, W * 0.25); X = W / 2; Y = T * (kecil ? 0.5 : 0.49); };
    const lihat = (s, k, o) => { const l = o - muka, q = k * Math.cos(l); return [X + R * k * Math.sin(l), Y - R * (s * K - q * M), s * M + q * K]; };
    const lihatV = (v) => { const co = Math.cos(muka), si = Math.sin(muka), q = v[0] * co + v[1] * si; return [X + R * (v[1] * co - v[0] * si), Y - R * (v[2] * K - q * M), v[2] * M + q * K]; };
    const lukis = () => {
      if (R < 8) return; // tidak tampak di layar ini
      x.clearRect(0, 0, W, T);
      for (const [a, o, z, k] of bintang) { x.globalAlpha = 0.16 + 0.34 * Math.abs(Math.sin(detik * 0.5 + k)); x.fillStyle = k % 7 ? '#fff' : '#ffd98a'; x.beginPath(); x.arc(a * W, o * T, z, 0, 7); x.fill(); }
      let g = x.createRadialGradient(X, Y, R * 0.86, X, Y, R * 1.32); g.addColorStop(0, 'rgba(120,205,255,.42)'); g.addColorStop(0.3, 'rgba(90,180,250,.16)'); g.addColorStop(1, 'rgba(90,180,250,0)'); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(X, Y, R * 1.32, 0, 7); x.fill();
      g = x.createRadialGradient(X - R * 0.38, Y - R * 0.42, R * 0.08, X, Y, R); g.addColorStop(0, '#2f86cf'); g.addColorStop(0.45, '#124a8d'); g.addColorStop(1, '#061a3d'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill();
      // garis bujur dan lintang: sisi depan terang, sisi belakang samar
      const dp = new Path2D(), bl = new Path2D(); const garis = (f, n) => { let a = f(0); for (let k = 1; k <= n; k += 1) { const q = f(k), P = a[2] + q[2] > 0 ? dp : bl; P.moveTo(a[0], a[1]); P.lineTo(q[0], q[1]); a = q; } };
      for (let o = 0; o < 360; o += 30) garis((k) => { const la = (-90 + k * 7.5) * RD; return lihat(Math.sin(la), Math.cos(la), o * RD); }, 24);
      for (const la of [-60, -30, 0, 30, 60]) garis((k) => lihat(Math.sin(la * RD), Math.cos(la * RD), k * 7.5 * RD), 48);
      x.lineWidth = 0.7; x.strokeStyle = 'rgba(190,226,255,.07)'; x.stroke(bl); x.strokeStyle = 'rgba(190,226,255,.24)'; x.stroke(dp);
      const u = Math.max(0.8, R / 78);
      x.fillStyle = '#d9efff'; for (const [s, k, o] of titik) { const p = lihat(s, k, o); if (p[2] <= 0.02) continue; x.globalAlpha = 0.25 + 0.65 * p[2]; const z = u * (0.55 + 0.5 * p[2]); x.fillRect(p[0] - z, p[1] - z, z * 2, z * 2); }
      x.fillStyle = '#ffd45e'; for (const [s, k, o] of emas) { const p = lihat(s, k, o); if (p[2] <= 0.02) continue; x.globalAlpha = 0.45 + 0.55 * p[2]; const z = u * 0.78; x.fillRect(p[0] - z, p[1] - z, z * 2, z * 2); }
      RUTE.forEach((r, n) => { const maju = (detik * 0.11 + n * 0.29) % 1.35; for (let k = 0; k < 40; k += 1) { const a = lihatV(r[k]), q = lihatV(r[k + 1]), jauh = maju - k / 40; if (a[2] < -0.05) continue; const kuat = jauh > 0 && jauh < 0.3 ? 1 - jauh / 0.3 : 0; x.globalAlpha = 0.13 + 0.8 * kuat; x.strokeStyle = kuat ? '#ffe9ac' : '#8fd0ff'; x.lineWidth = 0.7 + kuat * 1.1; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(q[0], q[1]); x.stroke(); } });
      PEL.forEach(([s, k, o], n) => { const p = lihat(s, k, o); if (p[2] <= 0.1) return; const f = (detik * 0.55 + n * 0.21) % 1; x.globalAlpha = (1 - f) * 0.85; x.strokeStyle = '#fff'; x.lineWidth = 1; x.beginPath(); x.arc(p[0], p[1], u + f * u * 6, 0, 7); x.stroke(); x.globalAlpha = 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], u * 1.05, 0, 7); x.fill(); });
      g = x.createLinearGradient(X - R, Y - R, X + R, Y + R); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); x.globalAlpha = 1; x.strokeStyle = g; x.lineWidth = 1.2; x.beginPath(); x.arc(X, Y, R - 0.6, 0, 7); x.stroke();
      if (chip.length) { const a = Math.min(W / 2 - 62, R * 2.35), t = R * 0.52; x.strokeStyle = 'rgba(255,217,138,.32)'; x.lineWidth = 1; x.beginPath(); x.ellipse(X, Y, a, t, 0, 0.02, Math.PI - 0.02); x.stroke(); x.strokeStyle = 'rgba(255,217,138,.12)'; x.beginPath(); x.ellipse(X, Y, a, t, 0, Math.PI, 2 * Math.PI); x.stroke();
        chip.forEach((e, n) => { const q = sudut + n * 2 * Math.PI / chip.length, z = Math.sin(q), d = (z + 1) / 2; e.style.transform = `translate(-50%,-50%) translate(${(X + a * Math.cos(q)).toFixed(1)}px,${(Y + t * z).toFixed(1)}px) scale(${(0.72 + 0.3 * d).toFixed(3)})`; e.style.opacity = (0.22 + 0.78 * d).toFixed(2); e.style.zIndex = z > 0 ? 3 : 1; }); }
    };
    const maju = (t) => {
      if (tampak && !D.hidden && gerak) { requestAnimationFrame(maju); if (t - lalu < 30) return; const s = Math.min(0.06, (t - lalu) / 1000), l = pelan ? 0.35 : 1; lalu = t; detik += s * l;
        if (!seret) { const jr = Math.atan2(Math.sin(muka - 118 * RD), Math.cos(muka - 118 * RD)), sp = 0.32 + 0.68 * (1 - Math.exp(-((jr / 0.75) ** 2))); muka -= s * (0.13 * sp * l + dorong); dorong *= 0.95; }
        sudut += s * 0.13 * l; lukis(); } else jalan = false;
    };
    let jalan = false; const mulai = () => { if (!jalan) { jalan = true; lalu = performance.now(); requestAnimationFrame(maju); } };
    ukur(); el.classList.add('hidup'); lukis(); mulai();
    new ResizeObserver(() => { ukur(); lukis(); }).observe(el); new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) mulai(); }).observe(el); D.addEventListener('visibilitychange', mulai); ketuk('[data-gerak]', () => setTimeout(mulai));
    c.addEventListener('pointerdown', (e) => { seret = { x: e.clientX, m: muka, t: e.timeStamp, k: 0 }; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (!seret) return; const n = seret.m - (e.clientX - seret.x) / R; seret.k = (muka - n) / Math.max(0.008, (e.timeStamp - seret.t) / 1000); seret.t = e.timeStamp; muka = n; }); const lepas = () => { if (seret) dorong = Math.max(-3, Math.min(3, seret.k)); seret = null; }; c.addEventListener('pointerup', lepas); c.addEventListener('pointercancel', lepas);
  }
})();
