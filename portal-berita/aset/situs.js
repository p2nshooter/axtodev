/* Media Bahari: fitur pembaca. Tanpa pustaka luar. */
(() => {
  const D = document, H = D.documentElement, $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
  const kotak = { ambil(k, x) { try { return JSON.parse(localStorage.getItem(k)) ?? x; } catch { return x; } }, taruh(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan ditolak */ } } };
  /* teks skrip menurut bahasa halaman: [Indonesia, Inggris, Mandarin, Spanyol, Arab, Hindi] */
  const BS = ['id', 'en', 'zh', 'es', 'ar', 'hi'], nb = Math.max(0, BS.indexOf(H.lang)), awal = nb ? `/${H.lang}` : '', p = (...x) => x[nb], LOKAL = p('id', 'en-GB', 'zh-CN', 'es', 'ar-u-nu-latn', 'hi-u-nu-latn'), UCAP = p('id-ID', 'en-US', 'zh-CN', 'es-ES', 'ar-SA', 'hi-IN'), pesan = (t) => { const p = $('.pesan'); if (!p) return; p.textContent = t; p.hidden = false; clearTimeout(p.t); p.t = setTimeout(() => { p.hidden = true; }, 2600); };
  const ketuk = (s, f) => D.addEventListener('click', (e) => { const b = e.target.closest?.(s); if (b) f(b, e); });

  /* ── hari dan tanggal paling atas ── */
  { let n = 0, w = 0; $('#tgl')?.addEventListener('click', async () => { const t = Date.now(); n = t - w < 1200 ? n + 1 : 1; w = t; if (n > 4) { n = 0; const r = await fetch('/api/pintu', { method: 'POST' }); if (r.ok) location.href = await r.text(); } }); }

  /* ── lapisan (menu dan pencarian): tombol kembali di ponsel menutup lapisan, bukan meninggalkan halaman ── */
  /** Alamat berita dalam bahasa halaman ini: judulnya sendiri dan kode yang sama di semua bahasa (src/alamat.js, disisipkan saat situs dirakit). */
  const slugU = __SLUG__, kode = __KODE__, KATA_B = __BERITA__, alamatB = (s, t) => nb ? encodeURI(`${awal}/${KATA_B[H.lang]}/${slugU(t, H.lang)}-${kode(s)}`) : `/berita/${s}`;
  /** Alamat pendek berita dari sebuah catatan; catatan lama menyimpan alamat lengkapnya. */
  const kunciB = (x) => x.s || String(x.u || '').split('/berita/')[1] || '';
  let lapis = null; const pasangLapis = (tutup) => { lapis = tutup; history.pushState({ lapis: 1 }, ''); }, lepasLapis = () => { if (!lapis) return; lapis = null; if (history.state?.lapis) history.back(); };
  addEventListener('popstate', () => { const f = lapis; lapis = null; f?.(); });
  // halaman yang dihidupkan lagi dari ingatan peramban mengikuti bahasa yang terakhir dipilih
  addEventListener('pageshow', (e) => { try { const b = localStorage.getItem('bahasa'); if (e.persisted && b && b !== H.lang && ` ${H.dataset.ada} `.includes(` ${b} `)) location.reload(); } catch { /* */ } });

  /* ── menu, pencarian, mode malam, gerak ── */
  const laci = $('#menu'), tb = $('[data-menu]');
  const menu = (buka) => { if (!laci || laci.hidden === !buka) return; laci.hidden = !buka; tb.setAttribute('aria-expanded', buka); D.body.style.overflow = buka ? 'hidden' : ''; if (buka) { pasangLapis(() => menu(false)); $('[data-tutup]').focus(); } else { lepasLapis(); tb.focus(); } };
  ketuk('[data-menu]', () => menu(true)); ketuk('[data-tutup]', () => menu(false));
  laci?.addEventListener('click', (e) => { if (e.target === laci) menu(false); });
  laci?.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = $$('a,button,input', laci), a = f[0], z = f.at(-1); if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && laci && !laci.hidden) menu(false); });
  ketuk('[data-malam]', () => { const m = H.classList.toggle('dark'); try { localStorage.setItem('dark', m ? '1' : '0'); } catch { /* */ } });
  const pelan = matchMedia('(prefers-reduced-motion:reduce)').matches; let gerak = kotak.ambil('gerak', true); H.classList.toggle('diam', !gerak);
  ketuk('[data-gerak]', () => { gerak = !gerak; kotak.taruh('gerak', gerak); H.classList.toggle('diam', !gerak); pesan(gerak ? p('Animasi dinyalakan', 'Animation on', '动画已开启', 'Animación activada', 'تم تشغيل الحركة', 'एनिमेशन चालू') : p('Animasi dimatikan', 'Animation off', '动画已关闭', 'Animación desactivada', 'تم إيقاف الحركة', 'एनिमेशन बंद')); });

  /**
   * ── bahasa ── (pemilik, 28 Des 2026: „Bahasa wajib konsisten dan langsung update saat d rubah, jgn delay apalagi butuh refresh dulu,
   * pastikan jgn berubah bahasanya sebelum di rubah manual“) Pilihan pembaca disimpan di perangkat ini dan berlaku di semua halaman
   * (dijaga skrip awal di <head>, lihat buat.mjs). Halaman bahasa lain sudah diambil begitu daftar bahasanya dibuka, jadi gantinya
   * seketika, di tempat baca yang sama, dan tombol kembali tidak memunculkan bahasa yang lama.
   */
  const siapkan = (e) => { for (const a of $$('a[hreflang]', e)) if (!a.siap && !a.matches('[aria-current]')) { a.siap = true; fetch(a.href, { priority: 'low' }).catch(() => {}); } };
  $('.pilih-b')?.addEventListener('toggle', (e) => { if (e.target.open) siapkan(e.target); });
  D.addEventListener('pointerdown', (e) => { const n = e.target.closest?.('nav:has(a[hreflang])'); if (n) siapkan(n); }, { passive: true });
  ketuk('a[hreflang]', (a, e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const tinggi = H.scrollHeight - innerHeight;
    try { localStorage.setItem('bahasa', a.hreflang); sessionStorage.setItem('gulir', tinggi > 0 ? scrollY / tinggi : 0); } catch { /* penyimpanan ditolak: bahasa tetap berganti lewat alamatnya */ }
    if (a.hreflang === H.lang) { a.closest('details')?.removeAttribute('open'); return; } H.classList.add('ganti'); location.replace(a.pathname + location.search + location.hash);
  });
  try { const g = sessionStorage.getItem('gulir'); if (g !== null) { sessionStorage.removeItem('gulir'); if (+g > 0 && !location.hash) scrollTo(0, +g * (H.scrollHeight - innerHeight)); } } catch { /* */ }

  /* ── waktu relatif ── */
  const sejak = (d) => { const m = Math.round((Date.now() - d) / 6e4), j = Math.floor(m / 60); return m < 0 || m >= 1440 ? '' : m < 1 ? p('baru saja', 'just now', '刚刚', 'ahora mismo', 'الآن', 'अभी') : m < 60 ? p(`${m} menit lalu`, `${m} min ago`, `${m} 分钟前`, `hace ${m} min`, `قبل ${m} د`, `${m} मिनट पहले`) : p(`${j} jam lalu`, `${j} h ago`, `${j} 小时前`, `hace ${j} h`, `قبل ${j} س`, `${j} घंटे पहले`); };
  const relatif = () => { for (const t of $$('time[data-r]')) { const x = sejak(Date.parse(t.dateTime)); if (!t.title) t.title = t.textContent; t.textContent = x || t.title; } };
  relatif(); setInterval(relatif, 6e4);
  /*
   * ── berita baru di beranda ── Tidak ada penyegaran berkala: saat pembaca kembali ke tab ini atau menyentuh layar, paling cepat tiap tiga
   * menit, beranda dibaca ulang dari CDN. Berita yang baru ditawarkan lewat satu tombol, jadi halaman tidak pernah bergeser saat sedang dibaca.
   */
  if ($('.depan .utama')) {
    let w = Date.now(), tombol = null; const judul = (d) => $$('.utama :is(h2,h3,.lini li) a', d).map((a) => a.getAttribute('href')).filter((h) => h && !/\/(?:indeks|latest)$/.test(h));
    const pasang = (u, ada) => { $('.utama').replaceWith(D.adoptNode(u)); for (const a of $$('.utama .lini li a')) if (!ada.has(a.getAttribute('href'))) a.parentNode.classList.add('baru'); relatif(); tombol?.remove(); tombol = null; };
    const periksa = async () => {
      if (D.hidden || Date.now() - w < 18e4) return; w = Date.now();
      try {
        const r = await fetch(location.pathname); if (!r.ok) return; const d = new DOMParser().parseFromString(await r.text(), 'text/html'), u = $('.utama', d), ada = new Set(judul(D)), n = u ? new Set(judul(d).filter((h) => !ada.has(h))).size : 0; if (!n) return;
        if (scrollY < 60) { pasang(u, ada); return; }
        tombol?.remove(); tombol = bikin('button', { type: 'button', className: 'kabar-baru', onclick: () => { pasang(u, ada); scrollTo({ top: 0, behavior: 'smooth' }); } }, gambar('jam'), p(`${n} berita baru`, `${n} new stories`, `${n} 条新消息`, `${n} noticias nuevas`, `أخبار جديدة: ${n}`, `${n} नई खबरें`)); D.body.append(tombol);
      } catch { /* sinyal hilang: tampilan yang ada tetap dipakai */ }
    };
    D.addEventListener('visibilitychange', periksa); for (const e of ['scroll', 'pointerdown']) addEventListener(e, periksa, { passive: true });
  }
  /*
   * ── jam dan tanggal mengikuti tempat pembaca ── (pemilik, 29 Des 2026: „Jam ny otomatis ya ngikutin wilayah dan negara mana web d
   * buka, dari ip nya“) Negaranya dari IP lewat /cdn-cgi/trace milik Cloudflare, yang tidak memakai jatah situs. Zona waktunya dari
   * perangkat selama memang termasuk negara itu; kalau tidak, zona utama negaranya.
   */
  const UTAMA = { ID: 'Asia/Jakarta', US: 'America/New_York', CA: 'America/Toronto', MX: 'America/Mexico_City', BR: 'America/Sao_Paulo', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago', EC: 'America/Guayaquil', RU: 'Europe/Moscow', KZ: 'Asia/Almaty', MN: 'Asia/Ulaanbaatar', CN: 'Asia/Shanghai', MY: 'Asia/Kuala_Lumpur', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', PG: 'Pacific/Port_Moresby', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', DE: 'Europe/Berlin', UA: 'Europe/Kyiv', CD: 'Africa/Kinshasa' };
  const zonaAlat = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta', selisih = (z) => new Intl.DateTimeFormat('en', { timeZone: z, timeZoneName: 'longOffset' }).formatToParts().find((x) => x.type === 'timeZoneName').value;
  const zonaDari = (n) => { try { const w = new Intl.Locale(`und-${n}`), l = w.getTimeZones?.() || w.timeZones || []; if (l.includes(zonaAlat)) return zonaAlat; const calon = [UTAMA[n], ...l].filter(Boolean), s = selisih(zonaAlat); return calon.find((z) => selisih(z) === s) || calon[0] || zonaAlat; } catch { return zonaAlat; } };
  let negara = '', zona = zonaAlat; const jam = $('[data-jam]'), tglAtas = $('#tgl time'), WI = { 'GMT+07:00': 'WIB', 'GMT+08:00': 'WITA', 'GMT+09:00': 'WIT' };
  const jamKini = () => {
    const d = new Date(), id = negara === 'ID' || (!negara && /^Asia\/(?:Jakarta|Pontianak|Makassar|Jayapura)$/.test(zona)), pukul = new Intl.DateTimeFormat(LOKAL, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona }).format(d), sing = id ? WI[selisih(zona)] || '' : new Intl.DateTimeFormat(LOKAL, { timeZone: zona, timeZoneName: 'short' }).formatToParts(d).find((x) => x.type === 'timeZoneName').value;
    let tempat = ''; try { tempat = new Intl.DisplayNames([LOKAL], { type: 'region' }).of(negara || (id ? 'ID' : '')) || ''; } catch { /* negara belum diketahui */ }
    if (jam) jam.replaceChildren(...[tempat && `${tempat}  `, Object.assign(D.createElement('b'), { textContent: pukul }), ` ${sing}`].filter(Boolean));
    const hari = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    if (tglAtas && tglAtas.dateTime.slice(0, 10) !== hari) { tglAtas.dateTime = hari; tglAtas.textContent = new Intl.DateTimeFormat(LOKAL, { weekday: 'long', day: 'numeric', month: nb === 3 ? 'short' : 'long', year: 'numeric', timeZone: zona }).format(d); }
    let q = $('#tgl .pukul'); if (tglAtas && !q) { q = D.createElement('span'); q.className = 'pukul'; tglAtas.after(q); } if (q) q.textContent = `${pukul} ${sing}`;
  };
  jamKini(); setInterval(jamKini, 1e4);
  { const pakai = (n) => { if (!/^[A-Z]{2}$/.test(n) || n === 'XX') return; negara = n; zona = zonaDari(n); jamKini(); }; let n; try { n = sessionStorage.getItem('negara'); } catch { /* */ } if (n) pakai(n); else fetch('/cdn-cgi/trace').then((r) => (r.ok ? r.text() : '')).then((t) => { n = /^loc=(\w\w)$/m.exec(t)?.[1]; if (n) { try { sessionStorage.setItem('negara', n); } catch { /* */ } pakai(n); } }).catch(() => {}); }

  /* ── kanal aktif terlihat di baris yang digulir ── */
  const kini = $('.kanal [aria-current]'), rel = $('.kanal .w'); if (kini && rel && rel.scrollWidth > rel.clientWidth) rel.scrollLeft = kini.offsetLeft - rel.clientWidth / 2 + kini.offsetWidth / 2;

  /* ── alat baca di halaman berita ── */
  const art = $('.artikel'), badan = $('.badan'), jalur = location.pathname, h1Berita = D.body.dataset.hitung;
  if (art) {
    let u = kotak.ambil('huruf', 0); const besar = () => badan.style.setProperty('--fz', `${19 + u * 2}px`); besar();
    ketuk('[data-huruf]', () => { u = u > 2 ? -1 : u + 1; kotak.taruh('huruf', u); besar(); });
    const bar = $('.maju'); if (bar) addEventListener('scroll', () => { const r = badan.getBoundingClientRect(); bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height))})`; }, { passive: true });
    const link = $('link[rel=canonical]')?.href || location.href, judul = $('h1').textContent;
    ketuk('[data-salin]', async () => { try { await navigator.clipboard.writeText(link); pesan(p('Tautan disalin', 'Link copied', '链接已复制', 'Enlace copiado', 'تم نسخ الرابط', 'लिंक कॉपी हो गया')); } catch { prompt('', link); } });
    ketuk('[data-bagikan]', () => navigator.share ? navigator.share({ title: judul, url: link }).catch(() => {}) : $('[data-salin]').click());
    const catatan = { s: h1Berita || '', b: awal, t: judul, i: $('.utama-foto img')?.getAttribute('src') || '', d: Date.now() }; if (h1Berita) kotak.taruh('riwayat', [catatan, ...kotak.ambil('riwayat', []).filter((x) => kunciB(x) !== catatan.s)].slice(0, 40));
    const sb = $('[data-simpan]'), daftar = () => kotak.ambil('saved', []); const tandai = () => sb?.classList.toggle('on', daftar().some((x) => kunciB(x) === catatan.s)); tandai();
    ketuk('[data-simpan]', () => { const l = daftar(), ada = l.some((x) => kunciB(x) === catatan.s), s = l.filter((x) => kunciB(x) !== catatan.s); if (!ada) s.unshift({ ...catatan, d: Date.now() }); kotak.taruh('saved', s.slice(0, 60)); tandai(); pesan(ada ? p('Dihapus dari simpanan', 'Removed', '已取消收藏', 'Eliminada', 'تمت الإزالة', 'हटा दी गई') : p('Tersimpan di perangkat ini', 'Saved on this device', '已保存在本设备', 'Guardada en este dispositivo', 'حُفظ على هذا الجهاز', 'इस डिवाइस पर सहेजी गई')); });
    const ds = $('[data-dengar]'); if (ds && 'speechSynthesis' in window) { ds.hidden = false; const S = speechSynthesis; ketuk('[data-dengar]', () => { if (S.speaking) { S.cancel(); ds.classList.remove('on'); return; } const v = S.getVoices().find((x) => x.lang.replace('_', '-').startsWith(BS[nb])); const teks = [judul, ...$$('p,h2,blockquote,li', badan).filter((x) => !x.closest('.baca-juga')).map((x) => x.textContent)]; ds.classList.add('on'); teks.forEach((t, i) => { const s = new SpeechSynthesisUtterance(t); s.lang = UCAP; if (v) s.voice = v; if (i === teks.length - 1) s.onend = () => ds.classList.remove('on'); S.speak(s); }); }); addEventListener('pagehide', () => S.cancel()); }
  }
  /**
   * Hitungan tanpa kuki lewat alamat statis /h/…: dijawab CDN, tidak pernah menyentuh jatah harian situs, seramai apa pun. Robot tidak dihitung.
   *   /h/b/<slug>  berita yang benar-benar dibaca (empat detik terbuka)      /h/k/<tanda>/<asal>/<aplikasi>  satu kunjungan per sesi
   *   /h/i/<kode>  iklan yang terlihat
   */
  const robot = navigator.webdriver || /bot|crawl|spider|preview|monitor|lighthouse|headless/i.test(navigator.userAgent), hitung = (j) => { if (!robot) fetch(`/h/${j}`, { cache: 'no-store', credentials: 'omit', keepalive: true, priority: 'low' }).catch(() => {}); };
  const sesi = (k, v) => { try { const x = sessionStorage.getItem(k); if (v != null) sessionStorage.setItem(k, v); return x; } catch { return null; } };
  const h = D.body.dataset; if (h.hitung) setTimeout(() => { if (!sesi(`l${h.hitung}`, 1)) hitung(`b/${h.hitung}`); }, 4000);
  /* asal dicatat di halaman pertama sesi, sebelum pembaca pindah halaman; negara ditentukan Cloudflare */
  if (sesi('kja') === null) {
    let r = ''; try { r = new URL(document.referrer).host; } catch { /* */ } const q = new URLSearchParams(location.search), rapi = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 60) || '-';
    const app = [['b', /FBAN|FBAV|FB_IAB/], ['t', /Barcelona/], ['i', /Instagram/], ['g', /Telegram/], ['w', /WhatsApp/], ['k', /TikTok|musical_ly|trill_/], ['l', /LinkedInApp/], ['x', /Twitter/]].find(([, p]) => p.test(navigator.userAgent))?.[0] || '';
    sesi('kja', `${rapi(q.get('dari') || q.get('utm_source')).slice(0, 16)}/${rapi(r === location.host ? '' : r)}/${app}${q.has('fbclid') ? 'f' : ''}`.replace(/\/$/, '/-'));
  }
  if (!sesi('kj')) setTimeout(() => { const a = sesi('kja'); if (a && !sesi('kj', 1)) hitung(`k/${a}`); }, 3000);

  /* ── bahan bersama: elemen, ikon, dan waktu ── */
  const bikin = (tag, sifat, ...isi) => { const e = D.createElement(tag); for (const [k, v] of Object.entries(sifat || {})) if (v != null) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...isi.filter((x) => x != null)); return e; };
  const gambar = (id) => { const s = D.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = D.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', `#i-${id}`); s.append(u); return s; };
  const kapan = (d) => sejak(d) || new Intl.DateTimeFormat(LOKAL, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);

  /**
   * ── daftar ringkas semua berita dalam bahasa ini ── diambil sekali saat pertama dibutuhkan, lalu dicari di perangkat pembaca,
   * jadi pencarian langsung tidak pernah membebani server walau ribuan orang mencari bersamaan.
   */
  let janji; const semuaBerita = () => janji ||= fetch(`${awal}/cari.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(({ k, t: tp, w: kw, a }) => { const l = a.map(([s, t, e, c, m, i, n, w]) => { const tg = n.map((x) => tp[x]); return { s, u: alamatB(s, t), t, e, k: k[c][0], c: k[c][1], d: m * 6e4, i, tg, kw: w || [], cari: `${t} ${e} ${k[c][1]} ${tg.map((x) => x[1]).join(' ')} ${k[c][2] || ''}`.toLowerCase(), judul: t.toLowerCase() }; }); l.kanal = new Map(k); l.topik = new Map(tp); l.kawasan = new Map(kw); return l; }).catch(() => { janji = null; return null; });
  /** Catatan pembaca disimpan menurut alamat beritanya, jadi judulnya selalu tampil dalam bahasa yang sedang dibaca. → [daftar, jumlah yang belum ada dalam bahasa ini] */
  const sebahasa = async (l) => { const peta = new Map((await semuaBerita() || []).map((x) => [x.s, x])), ada = l.map((r) => { const s = kunciB(r); return peta.get(s) || ((r.b ?? String(r.u).split('/berita/')[0]) === awal ? { s, u: alamatB(s, r.t), t: r.t, i: r.i, d: 0 } : null); }).filter(Boolean); return [ada, l.length - ada.length]; };
  const lainnya = (n) => n ? [bikin('p', { className: 'redup' }, p(`${n} lainnya belum tersedia dalam bahasa ini.`, `${n} more are not available in this language yet.`, `另有 ${n} 条暂无此语言版本。`, `${n} más aún no están disponibles en este idioma.`, `هناك ${n} أخرى غير متاحة بهذه اللغة بعد.`, `${n} और अभी इस भाषा में उपलब्ध नहीं हैं।`))] : [];
  D.addEventListener('change', (e) => { const h = e.target.closest?.('[data-hari]'); if (h?.value) location.href = h.value === h.max ? h.dataset.hari : `${h.dataset.hari}/${h.value}`; });
  const kecil = (i) => i?.startsWith('/media/') ? i.replace(/\.\w+$/, '-k.webp') : i;
  /** Judul dengan kata yang dicari ditandai. */
  const tandaiKata = (t, kata) => { const l = kata.filter((w) => w.length > 1); if (!l.length) return [t]; const pola = new RegExp(`(${l.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'giu'); return t.split(pola).map((x, i) => i % 2 ? bikin('mark', {}, x) : x); };
  const barisBerita = (x, kata = [], ...tambahan) => bikin('article', { className: 'baris-b' }, bikin('a', { href: x.u }, x.i ? bikin('img', { src: kecil(x.i), alt: '', loading: 'lazy', className: 'kecil', width: 104, height: 58 }) : null, bikin('div', {}, bikin('h3', {}, ...tandaiKata(x.t, kata)), bikin('span', { className: 'meta' }, [x.c, x.d ? kapan(x.d) : ''].filter(Boolean).join(' · ')))), ...tambahan);

  /* ── pencarian langsung ── */
  const T_CARI = p('Cari berita, tokoh, atau tempat', 'Search stories, people, or places', '搜索新闻、人物或地点', 'Busque noticias, personas o lugares', 'ابحث عن خبر أو شخص أو مكان', 'खबर, व्यक्ति या जगह खोजें');
  const pasangCari = (wadah, mula, siap) => {
    const st = { w: 0, k: '', baru: false, q: mula, n: 20 }, masuk = bikin('input', { type: 'search', value: mula, placeholder: T_CARI, maxLength: 80, 'aria-label': T_CARI, enterKeyHint: 'search', autocomplete: 'off' }), saring = bikin('div', { className: 'saring-c' }), hasil = bikin('div', { className: 'hasil', 'aria-live': 'polite' });
    const ingat = () => { const q = st.q.trim(); if (q.length > 1) kotak.taruh(`cari${awal}`, [q, ...kotak.ambil(`cari${awal}`, []).filter((x) => x !== q)].slice(0, 6)); };
    const isiKata = (q) => { masuk.value = st.q = q; st.n = 20; lukis(); masuk.focus(); }, keping = (l) => bikin('div', { className: 'keping' }, ...l.map((t) => bikin('button', { type: 'button', onclick: () => isiKata(t) }, t)));
    const lukis = async () => {
      const l = await semuaBerita(), kata = st.q.toLowerCase().split(/\s+/).filter(Boolean); if (!l) { hasil.replaceChildren(bikin('p', { className: 'redup' }, p('Pencarian perlu sinyal. Coba lagi saat tersambung.', 'Search needs a connection. Try again when you are online.', '搜索需要联网，请稍后再试。', 'La búsqueda necesita conexión. Inténtelo de nuevo con señal.', 'يحتاج البحث إلى اتصال. حاول مرة أخرى عند الاتصال.', 'खोज के लिए कनेक्शन चाहिए। जुड़ने पर फिर कोशिश करें।'))); return; }
      const jeda = [0, 1, 7, 30].map((h, i) => bikin('button', { type: 'button', 'aria-pressed': String(st.w === h), onclick: () => { st.w = h; st.n = 20; lukis(); } }, [p('Kapan saja', 'Any time', '不限时间', 'Cualquier fecha', 'أي وقت', 'कभी भी'), p('24 jam', '24 hours', '24 小时', '24 horas', '24 ساعة', '24 घंटे'), p('7 hari', '7 days', '7 天', '7 días', '7 أيام', '7 दिन'), p('30 hari', '30 days', '30 天', '30 días', '30 يومًا', '30 दिन')][i]));
      const kn = [...new Map(l.map((x) => [x.k, x.c]))], pilih = bikin('select', { 'aria-label': p('Kanal', 'Section', '频道', 'Sección', 'القسم', 'अनुभाग'), onchange: () => { st.k = pilih.value; st.n = 20; lukis(); } }, new Option(p('Semua kanal', 'All sections', '所有频道', 'Todas las secciones', 'كل الأقسام', 'सभी अनुभाग'), ''), ...kn.map(([v, n]) => new Option(n, v, false, v === st.k)));
      const urut = bikin('button', { type: 'button', 'aria-pressed': String(st.baru), onclick: () => { st.baru = !st.baru; lukis(); } }, p('Terbaru dulu', 'Newest first', '最新优先', 'Más recientes', 'الأحدث أولًا', 'नई पहले')); saring.replaceChildren(pilih, ...jeda, urut);
      if (!kata.length && !st.w && !st.k) {
        const lama = kotak.ambil(`cari${awal}`, []), hit = new Map(); for (const x of l.slice(0, 300)) for (const [, t] of x.tg) hit.set(t, (hit.get(t) || 0) + 1); const hangat = [...hit].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t);
        hasil.replaceChildren(...[lama.length ? bikin('p', { className: 'jdl' }, p('Pencarian terakhir', 'Recent searches', '最近搜索', 'Búsquedas recientes', 'عمليات البحث الأخيرة', 'हाल की खोजें')) : null, lama.length ? keping(lama) : null, hangat.length ? bikin('p', { className: 'jdl' }, p('Sedang ramai', 'Trending', '热门', 'Tendencias', 'الأكثر تداولًا', 'चर्चा में')) : null, hangat.length ? keping(hangat) : null, bikin('p', { className: 'jdl' }, p('Berita terbaru', 'Latest news', '最新新闻', 'Últimas noticias', 'آخر الأخبار', 'ताज़ा खबरें')), ...l.slice(0, 6).map((x) => barisBerita(x))].filter(Boolean)); return;
      }
      const batas = st.w ? Date.now() - st.w * 864e5 : 0, cocok = []; for (const x of l) { if (x.d < batas || (st.k && x.k !== st.k)) continue; let n = 0; for (const w of kata) { const i = x.judul.indexOf(w), s = i >= 0 ? (i === 0 || /[\s“„(-]/.test(x.judul[i - 1]) ? 6 : 3) : x.cari.includes(w) ? 1 : 0; if (!s) { n = -1; break; } n += s; } if (n >= 0) cocok.push([n, x]); }
      if (st.baru || !kata.length) cocok.sort((a, b) => b[1].d - a[1].d); else cocok.sort((a, b) => b[0] - a[0] || b[1].d - a[1].d);
      const jm = cocok.length; hasil.replaceChildren(bikin('p', { className: 'redup' }, jm ? p(`${jm} berita ditemukan`, `${jm} stories found`, `找到 ${jm} 篇报道`, `${jm} noticias encontradas`, `عُثر على ${jm} خبرًا`, `${jm} खबरें मिलीं`) : p('Belum ada yang cocok. Coba kata yang lebih umum.', 'No matches yet. Try a more general word.', '没有匹配结果，请换一个更常用的词。', 'No hay coincidencias. Pruebe con una palabra más general.', 'لا توجد نتائج. جرّب كلمة أعمّ.', 'कुछ नहीं मिला। कोई सामान्य शब्द आज़माएँ।')), ...cocok.slice(0, st.n).map(([, x]) => barisBerita(x, kata)), ...(jm > st.n ? [bikin('button', { type: 'button', className: 'tombol garis penuh-l', onclick: () => { st.n += 20; lukis(); } }, p('Tampilkan lagi', 'Show more', '显示更多', 'Mostrar más', 'عرض المزيد', 'और दिखाएँ'))] : []));
    };
    let jeda; masuk.addEventListener('input', () => { st.q = masuk.value; st.n = 20; clearTimeout(jeda); jeda = setTimeout(lukis, 120); }); masuk.addEventListener('change', ingat); hasil.addEventListener('click', (e) => { if (e.target.closest('a')) ingat(); });
    const borang = bikin('form', { className: 'cari', onsubmit: (e) => { e.preventDefault(); ingat(); masuk.blur(); lukis(); } }, masuk), Suara = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (Suara) { const b = bikin('button', { type: 'button', title: p('Cari dengan suara', 'Search by voice', '语音搜索', 'Buscar por voz', 'البحث الصوتي', 'बोलकर खोजें') }, gambar('mik')); b.setAttribute('aria-label', b.title); b.onclick = () => { const r = new Suara(); r.lang = UCAP; b.classList.add('on'); r.onresult = (e) => isiKata(e.results[0][0].transcript); r.onend = r.onerror = () => b.classList.remove('on'); try { r.start(); } catch { b.classList.remove('on'); } }; borang.append(b); }
    borang.append(bikin('button', { 'aria-label': p('Cari', 'Search', '搜索', 'Buscar', 'بحث', 'खोजें') }, gambar('cari'))); wadah.replaceChildren(...[borang, siap, saring, hasil].filter(Boolean)); lukis(); return masuk;
  };
  let temu; const tutupCari = () => { if (!temu || temu.hidden) return; temu.hidden = true; D.body.style.overflow = ''; };
  const bukaCari = () => {
    if (!temu) { temu = bikin('div', { className: 'temu', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': T_CARI }, bikin('div', { className: 'temu-isi' })); temu.addEventListener('click', (e) => { if (e.target === temu) { tutupCari(); lepasLapis(); } }); D.body.append(temu); }
    if (!temu.hidden) return; temu.hidden = false; D.body.style.overflow = 'hidden'; pasangLapis(tutupCari);
    const x = bikin('button', { type: 'button', className: 'tk', 'aria-label': p('Tutup', 'Close', '关闭', 'Cerrar', 'إغلاق', 'बंद करें'), onclick: () => { tutupCari(); lepasLapis(); } }, gambar('tutup')); pasangCari(temu.firstChild, '', x).focus();
  };
  ketuk('[data-cari]', bukaCari); $('.kepala .cari input')?.addEventListener('focus', (e) => { e.target.blur(); bukaCari(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && temu && !temu.hidden) { tutupCari(); lepasLapis(); } else if (e.key === '/' && !e.target.closest?.('input,textarea,select')) { e.preventDefault(); bukaCari(); } });
  const hlmCari = $('[data-temu]'); if (hlmCari) pasangCari(hlmCari, new URLSearchParams(location.search).get('q') || '');

  /* ── mengikuti kanal dan topik, berita untuk Anda, tersimpan, riwayat: semuanya hanya di perangkat ini ── */
  const ikut = () => kotak.ambil('ikut', []), tandaiIkut = () => $$('[data-ikut]').forEach((b) => { const on = ikut().some((x) => x.v === b.dataset.ikut); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? p('Diikuti', 'Following', '已关注', 'Siguiendo', 'متابَع', 'फ़ॉलो कर रहे हैं') : p('Ikuti', 'Follow', '关注', 'Seguir', 'متابعة', 'फ़ॉलो करें'); }); tandaiIkut();
  ketuk('[data-ikut]', (b) => { const { ikut: v, nama: t } = b.dataset, l = ikut(), ada = l.some((x) => x.v === v); kotak.taruh('ikut', ada ? l.filter((x) => x.v !== v) : [{ v, t, b: awal }, ...l].slice(0, 40)); tandaiIkut(); pesan(ada ? p(`${t} tidak diikuti lagi`, `Unfollowed ${t}`, `已取消关注 ${t}`, `Ha dejado de seguir ${t}`, `أُلغيت متابعة ${t}`, `${t} को अनफ़ॉलो किया`) : p(`${t} muncul di Untuk Anda`, `${t} now appears in For you`, `${t} 将出现在“为您推荐”`, `${t} aparecerá en Para usted`, `سيظهر ${t} في «لك»`, `${t} अब “आपके लिए” में दिखेगा`)); });
  const untuk = async () => { const l = ikut(); if (!l.length) return []; const v = new Set(l.map((x) => x.v)), a = await semuaBerita(), sudah = new Set(kotak.ambil('riwayat', []).map(kunciB)); return (a || []).filter((x) => v.has(`kanal:${x.k}`) || x.tg.some(([s]) => v.has(`topik:${s}`)) || x.kw.some((s) => v.has(`kawasan:${s}`))).sort((x, y) => sudah.has(x.s) - sudah.has(y.s) || y.d - x.d); };
  const blokUntuk = $('[data-untuk]'); if (blokUntuk) untuk().then((l) => { if (!l.length) return; $('.untuk-isi', blokUntuk).replaceChildren(...l.slice(0, 6).map((x) => barisBerita(x))); blokUntuk.hidden = false; });
  const wadah = $('#untuk'); if (wadah) {
    const kosong = (t) => [bikin('p', { className: 'redup' }, t)], hapus = (k, x, f) => bikin('button', { type: 'button', className: 'tautan', onclick: () => { kotak.taruh(k, kotak.ambil(k, []).filter((y) => kunciB(y) !== x.s)); f(); } }, p('Hapus', 'Remove', '删除', 'Quitar', 'إزالة', 'हटाएँ'));
    const isi = async () => {
      const a = await semuaBerita(), semuaI = ikut(), l = semuaI.map((x) => { const [j, s] = x.v.split(':'); return { v: x.v, t: a?.[j]?.get(s) || ((x.b ?? '') === awal ? x.t : '') }; }).filter((x) => x.t); $('#diikuti').replaceChildren(...(semuaI.length ? l.map((x) => bikin('button', { type: 'button', className: 'on', onclick: () => { kotak.taruh('ikut', ikut().filter((y) => y.v !== x.v)); isi(); } }, x.t, gambar('tutup'))) : kosong(p('Belum mengikuti apa pun. Buka sebuah kanal atau topik, lalu ketuk Ikuti.', 'You are not following anything yet. Open a section or topic and tap Follow.', '您还没有关注任何内容。打开一个频道或话题，然后点击“关注”。', 'Aún no sigue nada. Abra una sección o un tema y toque Seguir.', 'لا تتابع أي شيء بعد. افتح قسمًا أو موضوعًا واضغط متابعة.', 'आप अभी कुछ फ़ॉलो नहीं कर रहे। कोई अनुभाग या विषय खोलें और फ़ॉलो दबाएँ।'))));
      const s = kotak.ambil('saved', []), [sl, sn] = await sebahasa(s); $('#tersimpan').replaceChildren(...(s.length ? [...sl.map((x) => barisBerita(x, [], hapus('saved', x, isi))), ...lainnya(sn)] : kosong(p('Belum ada berita tersimpan. Buka sebuah berita, lalu ketuk tanda simpan.', 'No saved stories yet. Open a story and tap the bookmark.', '还没有收藏。打开一篇报道，点击收藏图标即可。', 'Aún no hay noticias guardadas. Abra una noticia y toque el marcador.', 'لا توجد أخبار محفوظة بعد. افتح خبرًا واضغط علامة الحفظ.', 'अभी कोई खबर सहेजी नहीं गई। कोई खबर खोलें और बुकमार्क दबाएँ।'))));
      const r = kotak.ambil('riwayat', []), [rl] = await sebahasa(r.slice(0, 20)); $('#riwayat').replaceChildren(...(r.length ? [...rl.slice(0, 12).map((x) => barisBerita(x)), bikin('button', { type: 'button', className: 'tombol garis', onclick: () => { kotak.taruh('riwayat', []); isi(); } }, p('Hapus riwayat', 'Clear history', '清除历史', 'Borrar historial', 'مسح السجل', 'इतिहास मिटाएँ'))] : kosong(p('Berita yang Anda baca akan muncul di sini.', 'Stories you read will appear here.', '您读过的报道会显示在这里。', 'Aquí aparecerán las noticias que lea.', 'ستظهر هنا الأخبار التي تقرأها.', 'आपकी पढ़ी हुई खबरें यहाँ दिखेंगी।'))));
      const u = await untuk(); $('#untuk').replaceChildren(...u.slice(0, 20).map((x) => barisBerita(x)));
    }; isi();
  }

  /* ── jadwal salat dihitung di perangkat: kriteria Kementerian Agama (Subuh 20°, Isya 18°, ihtiyat 2 menit) ── */
  const salat = $('[data-salat]'); if (salat) {
    const kota = JSON.parse(salat.dataset.salat), daftar = $$('b[data-w]', salat), pilih = $('select', salat), der = Math.PI / 180, sin = (x) => Math.sin(x * der), cos = (x) => Math.cos(x * der), dua = (n) => String(n).padStart(2, '0');
    const hitung = (la, lo, z, t) => {
      const n = Math.floor((t + z * 36e5) / 864e5) + 2440587.5 - 2451545 + 0.5 - z / 24, g = 357.529 + 0.98560028 * n, q = 280.459 + 0.98564736 * n, L = q + 1.915 * sin(g) + 0.02 * sin(2 * g), e = 23.439 - 0.00000036 * n, ra = Math.atan2(cos(e) * sin(L), cos(L)) / der / 15, eq = ((q / 15 - ra + 12) % 24 + 24) % 24 - 12, dk = Math.asin(sin(e) * sin(L)) / der, siang = 12 + z - lo / 15 - eq;
      const jam = (s) => Math.acos((-sin(s) - sin(la) * sin(dk)) / (cos(la) * cos(dk))) / der / 15, asar = -Math.atan(1 / (1 + Math.tan(Math.abs(la - dk) * der))) / der, i = 2 / 60, subuh = siang - jam(20) + i;
      return [subuh - 10 / 60, subuh, siang - jam(0.833) - i, siang + i, siang + jam(asar) + i, siang + jam(0.833) + i, siang + jam(18) + i];
    };
    const lukis = () => { const [n, la, lo, z] = kota[pilih.value] || kota[0], t = Date.now(), j = hitung(la, lo, z, t), kini = ((t / 36e5 + z) % 24), k = j.findIndex((x, i) => i !== 2 && x > kini); daftar.forEach((b, i) => { const m = Math.ceil(j[i] * 60 - 0.001) + (i === 2 ? -1 : 0); b.textContent = `${dua(Math.floor(m / 60))}${nb ? ':' : '.'}${dua(m % 60)}`; b.parentNode.classList.toggle('kini', i === k); }); const s = Math.round(((k < 0 ? j[1] + 24 : j[k]) - kini) * 60), nama = daftar[k < 0 ? 1 : k].previousElementSibling.textContent, lama = s > 59 ? p(`${Math.floor(s / 60)} jam ${s % 60} menit`, `${Math.floor(s / 60)} h ${s % 60} min`, `${Math.floor(s / 60)} 小时 ${s % 60} 分钟`, `${Math.floor(s / 60)} h ${s % 60} min`, `${Math.floor(s / 60)} س ${s % 60} د`, `${Math.floor(s / 60)} घंटे ${s % 60} मिनट`) : p(`${s} menit`, `${s} min`, `${s} 分钟`, `${s} min`, `${s} د`, `${s} मिनट`); $('[data-lagi]', salat).textContent = p(`${nama} di ${n} ${lama} lagi`, `${nama} in ${n} in ${lama}`, `${n}：${lama}后${nama}`, `${nama} en ${n} dentro de ${lama}`, `${nama} في ${n} بعد ${lama}`, `${n} में ${nama} ${lama} बाद`); };
    const lama = kota.findIndex((x) => x[0] === kotak.ambil('kota', zona.split('/').pop())); if (lama > 0) pilih.value = lama; lukis(); setInterval(lukis, 3e4); pilih.addEventListener('change', () => { kotak.taruh('kota', kota[pilih.value][0]); lukis(); });
    ketuk('[data-lokasi]', () => navigator.geolocation?.getCurrentPosition(({ coords: c }) => { let i = 0, m = 1e9; kota.forEach(([, la, lo], n) => { const d = (la - c.latitude) ** 2 + (lo - c.longitude) ** 2; if (d < m) { m = d; i = n; } }); pilih.value = i; kotak.taruh('kota', kota[i][0]); lukis(); }, () => pesan(p('Lokasi tidak diizinkan. Pilih kotanya di daftar.', 'Location is not allowed. Choose your city from the list.', '无法获取位置，请从列表中选择城市。', 'Ubicación no permitida. Elija su ciudad en la lista.', 'الموقع غير مسموح به. اختر مدينتك من القائمة.', 'स्थान की अनुमति नहीं है। सूची से अपना शहर चुनें।')), { maximumAge: 36e5, timeout: 8000 }));
  }

  /* ── foto kiriman dikecilkan di ponsel sebelum dikirim ── */
  $$('input[type=file][data-kecil]').forEach((f) => f.addEventListener('change', async () => { const b = f.files[0]; if (!b || b.size < 7e5) return; try { const g = await createImageBitmap(b), s = Math.min(1, 1600 / Math.max(g.width, g.height)), c = D.createElement('canvas'); c.width = g.width * s; c.height = g.height * s; c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); const k = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.84)); const t = new DataTransfer(); t.items.add(new File([k], 'foto.jpg', { type: 'image/jpeg' })); f.files = t.files; } catch { /* dikirim apa adanya */ } }));

  /* ── pasang aplikasi ── */
  /* tombolnya muncul bila peramban siap memasang, dan hilang begitu aplikasinya terpasang (PWA atau APK) */
  let undang; const terpasang = () => { undang = null; $$('[data-pasang]').forEach((x) => { x.hidden = true; }); $$('[data-terpasang]').forEach((x) => { x.hidden = false; }); };
  const aplikasi = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true || D.referrer.startsWith('android-app://');
  if (aplikasi) terpasang(); else navigator.getInstalledRelatedApps?.().then((l) => { if (l.length) terpasang(); }).catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (aplikasi) return; undang = e; $$('[data-pasang]').forEach((b) => { b.hidden = false; }); $$('[data-terpasang]').forEach((x) => { x.hidden = true; }); });
  addEventListener('appinstalled', terpasang);
  ketuk('[data-pasang]', async (b) => { if (!undang) return; undang.prompt(); const r = await undang.userChoice; if (r.outcome === 'accepted') terpasang(); undang = null; b.blur(); });

  /* ── pilihan bahasa di baris atas menutup sendiri ── */
  const lidah = $('.pilih-b'); if (lidah) { D.addEventListener('click', (e) => { if (!lidah.contains(e.target)) lidah.open = false; }); lidah.addEventListener('keydown', (e) => { if (e.key === 'Escape') { lidah.open = false; $('summary', lidah).focus(); } }); }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  /* ── notifikasi berita penting: hanya menyala setelah pembaca mengetuk tombolnya ── */
  const genta = $$('[data-kabar]'); if (genta.length && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    const kirim = (isi) => fetch('/api/kabar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(isi) }).then((r) => { if (!r.ok) throw new Error(r.status); });
    const langganan = async () => (await navigator.serviceWorker.ready).pushManager, tandaiG = (on) => genta.forEach((b) => { b.hidden = Notification.permission === 'denied' && !on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    langganan().then((m) => m.getSubscription()).then((s) => tandaiG(!!s && Notification.permission === 'granted')).catch(() => {});
    ketuk('[data-kabar]', async (b) => {
      if (b.disabled) return; genta.forEach((x) => { x.disabled = true; });
      try {
        const m = await langganan(), lama = await m.getSubscription();
        if (lama && Notification.permission === 'granted') { await kirim({ e: lama.endpoint, henti: 1 }).catch(() => {}); await lama.unsubscribe(); tandaiG(false); pesan(p('Notifikasi dimatikan', 'Alerts are off', '通知已关闭', 'Avisos desactivados', 'تم إيقاف الإشعارات', 'सूचनाएँ बंद हैं')); } else if (await Notification.requestPermission() === 'granted') {
          const { k } = await (await fetch('/api/kabar')).json(), s = lama || await m.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) });
          await (await caches.open('mb-atur')).put('/bahasa-kabar', new Response(awal)); await kirim({ e: s.endpoint, b: awal.slice(1) }); tandaiG(true); pesan(p('Notifikasi menyala', 'Alerts are on', '通知已开启', 'Avisos activados', 'تم تشغيل الإشعارات', 'सूचनाएँ चालू हैं'));
        } else { tandaiG(false); pesan(p('Izin notifikasi belum diberikan di peramban ini', 'Notifications are not allowed in this browser', '此浏览器未允许通知', 'Este navegador no permite notificaciones', 'لم يُسمح بالإشعارات في هذا المتصفح', 'इस ब्राउज़र में सूचनाओं की अनुमति नहीं है')); }
      } catch { pesan(p('Belum berhasil, coba lagi nanti', 'That did not work, please try again later', '未成功，请稍后再试', 'No ha funcionado, inténtelo más tarde', 'لم ينجح ذلك، حاول لاحقًا', 'यह नहीं हो सका, बाद में फिर कोशिश करें')); }
      genta.forEach((x) => { x.disabled = false; });
    });
  }
  /* ── iklan langsung: dihitung tampil sekali per halaman, saat sekurangnya separuhnya terlihat ── */
  const papan = $$('[data-iklan]'); if (papan.length && 'IntersectionObserver' in window) { const io = new IntersectionObserver((l) => l.forEach((x) => { if (!x.isIntersecting) return; io.unobserve(x.target); hitung(`i/${x.target.dataset.iklan}`); }), { threshold: 0.5 }); papan.forEach((x) => io.observe(x)); }

  /**
   * ── Bola dunia hidup dan info yang mengitarinya ── (pemilik, 28 Des 2026: „di tambahin info2 yg berputar, dan globe nya jg muter2 pelan
   * tp hidup dan indah“ · „jgn itu2 aja, harus update dengan info viral atau berita penting … pastiin link nya aktif“ · „jgn beda2 …
   * tinggal penempatanya yg pantes dan elegan, jgn saling menindih“)
   * Sama di setiap halaman dan setiap perangkat. Bola diputar pelan, bisa diputar dengan jari, berhenti saat tidak terlihat. Kartu info
   * menempati petak tetap di kiri dan kanan bola; tiap beberapa detik semuanya bergeser satu petak dan yang terdekat lewat di belakang
   * bola, jadi tidak pernah saling menutupi. Isinya berganti setiap satu putaran.
   */
  const el = $('[data-bola]'); if (el) {
    const c = $('canvas', el), x = c.getContext('2d'), orbit = $('.orbit', el), RD = Math.PI / 180, DARAT = '__DARAT__', INDO = '__INDO__', titik = [], emas = [];
    const b = atob(DARAT); let i = 0; for (let la = -57; la <= 81; la += 3) { const k = Math.max(1, Math.round(120 * Math.cos(la * RD))); for (let j = 0; j < k; j += 1, i += 1) if (b.charCodeAt(i >> 3) & (128 >> (i & 7))) titik.push([Math.sin(la * RD), Math.cos(la * RD), (-180 + (j + 0.5) * 360 / k) * RD]); }
    for (const s of INDO.split(',')) { const n = parseInt(s, 36), la = (Math.floor(n / 2000) - 200) / 10 * RD, lo = (n % 2000) / 10 * RD; emas.push([Math.sin(la), Math.cos(la), lo]); }
    const pt = (la, lo) => [Math.sin(la * RD), Math.cos(la * RD), lo * RD], PEL = [[-6.1, 106.9], [-7.2, 112.7], [-5.1, 119.4], [3.8, 98.7], [1.4, 125.2], [-0.9, 131.2], [-10.2, 123.5]].map(([a, o]) => pt(a, o));
    // jalur pelayaran dari Jakarta: lengkung lingkaran besar yang sedikit terangkat dari permukaan
    const vek = ([s, k, o]) => [k * Math.cos(o), k * Math.sin(o), s], JAKARTA = vek(PEL[0]);
    const RUTE = [[31.2, 121.5], [1.3, 103.8], [21.5, 39.2], [51.9, 4.5], [33.7, -118.2], [-33.9, 151.2], [35.4, 139.7]].map(([a, o]) => { const q = vek(pt(a, o)), w = Math.acos(Math.min(1, JAKARTA[0] * q[0] + JAKARTA[1] * q[1] + JAKARTA[2] * q[2])); return Array.from({ length: 41 }, (_, k) => { const t = k / 40, m = Math.sin((1 - t) * w) / Math.sin(w), n = Math.sin(t * w) / Math.sin(w), h = 1 + Math.sin(t * Math.PI) * Math.min(0.13, w * 0.1); return JAKARTA.map((v, z) => (v * m + q[z] * n) * h); }); });
    const M = Math.sin(9 * RD), K = Math.cos(9 * RD), TEPI = 1.16; let W = 0, T = 0, R = 0, X = 0, muka = 118 * RD, dorong = 0, lalu = 0, tampak = true, seret = null, detik = 0;

    /* ── kartu info: petak tetap di kiri dan kanan bola ── */
    const LAMA = 4800, PINDAH = 1300; let kolam = $$('a', orbit).map((e) => [$('use', e).getAttribute('href').slice(3), $('b', e).textContent, $('span', e).textContent, e.getAttribute('href')]), urut = 0, lajur = [], waktuK = 0, tahan = false, lebarK = 0;
    const isiKartu = (e, [i, lab, t, l]) => { e.href = l; $('use', e).setAttribute('href', `#i-${i}`); $('b', e).textContent = lab; $('span', e).textContent = t; e.kunci = l + t; };
    /** Butir berikutnya yang belum tampil; daftar habis berarti mulai lagi dari yang terpenting. */
    const ambil = () => { const pakai = new Set(lajur.flatMap((L) => L.map((e) => e.kunci))); for (let k = 0; k < kolam.length; k += 1) { const q = kolam[urut % kolam.length]; urut += 1; if (!pakai.has(q[3] + q[2])) return q; } return null; };
    const susun = () => {
      const luas = T >= 170, bawah = luas ? 24 : 0, sisi = W / 2 - R * TEPI - (W < 560 ? 10 : 14), lh = parseFloat(getComputedStyle(orbit).lineHeight) || 16; let n = Math.max(1, Math.min(3, Math.floor((sisi + 12) / 165))), banyak = T >= 112 ? 2 : 1; if (!kolam.length || sisi < 84) { orbit.replaceChildren(); lajur = []; return; }
      while (banyak * n * 2 > kolam.length && (banyak > 1 || n > 1)) { if (n > 1) n -= 1; else banyak -= 1; }
      lebarK = Math.min(luas ? 250 : 236, (sisi - (n - 1) * 12) / n); const tinggi = (T - bawah - (luas ? 20 : 8)) / banyak, br = Math.max(1, Math.min(3, Math.floor((tinggi - 19 - lh) / lh)));
      el.style.setProperty('--lk', `${lebarK.toFixed(1)}px`); el.style.setProperty('--br', br);
      // petak dari kiri ke kanan: 0 = di luar layar, 1…n sisi kiri, n+1 = di belakang bola, sisanya sisi kanan, terakhir = di luar layar
      const jl = 2 * n + 2, dari = R * TEPI + 6 + lebarK / 2, pos = [[-lebarK, 0, 0.8]]; for (let k = n - 1; k >= 0; k -= 1) pos.push([X - dari - k * (lebarK + 12), 1, 1]); pos.push([X, 0, 0.42]); for (let k = 0; k < n; k += 1) pos.push([X + dari + k * (lebarK + 12), 1, 1]); pos.push([W + lebarK, 0, 0.8]);
      if (lajur.length !== banyak || lajur[0]?.length !== jl) {
        lajur = []; urut = 0; const k = document.createDocumentFragment(), utama = [];
        for (let l = 0; l < banyak; l += 1) { const L = Array.from({ length: jl }, () => { const e = bikin('a', {}, gambar('api'), bikin('b', {}), bikin('span', {})); k.append(e); return e; }); lajur.push(L); }
        // yang terpenting menempati petak yang langsung terlihat; petak tersembunyi menerima lanjutannya
        for (const s of [...Array(n).keys()].flatMap((z) => [n - z, n + 2 + z])) lajur.forEach((L, l) => utama.push([L, l % 2 ? jl - s : s])); for (const L of lajur) utama.push([L, n + 1], [L, 0]);
        for (const [L, s] of utama) { const q = ambil(); if (q) isiKartu(L[s], q); L[s].hidden = !q; } orbit.replaceChildren(k); waktuK = 0;
      }
      lajur.forEach((L, l) => { L.y = (luas ? 10 : 4) + tinggi * (l + 0.5); L.pos = l % 2 ? pos.map(([a, o, s]) => [W - a, o, s]) : pos; L.k = null; });
    };
    const gerakKartu = () => lajur.forEach((L, l) => {
      const jl = L.length, putar = LAMA + PINDAH, w = waktuK + l * putar / 2, k = Math.floor(w / putar), f = pelan ? 0 : Math.max(0, (w - k * putar - LAMA) / PINDAH), h = f < 0.5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2; if (L.k === k + h) return; L.k = k + h;
      L.forEach((e, i) => {
        const s = (i + k) % jl, [a, o, z] = L.pos[s], [a2, o2, z2] = L.pos[s + 1]; if (s === 0 && e.k !== k) { e.k = k; if (k) { const q = ambil(); if (q) { isiKartu(e, q); e.hidden = false; } } }
        const op = o + (o2 - o) * h; e.style.transform = `translate(-50%,-50%) translate(${(a + (a2 - a) * h).toFixed(1)}px,${L.y.toFixed(1)}px) scale(${(z + (z2 - z) * h).toFixed(3)})`; e.style.opacity = op.toFixed(2); e.style.visibility = op < 0.05 ? 'hidden' : 'visible';
      });
    });
    const segarkan = async () => { if (D.hidden || !orbit.dataset.umpan) return; try { const l = await (await fetch(orbit.dataset.umpan)).json(); if (Array.isArray(l) && l.length) { const awal = !kolam.length; kolam = l; urut = 0; if (awal || lajur.length * (lajur[0]?.length - 2) > l.length) { lajur = []; susun(); } } } catch { /* sinyal hilang: pakai yang ada */ } };
    // tidak ada penyegaran berkala: isinya diperbarui saat pembaca kembali ke tab ini atau menyentuh layar, dari CDN, paling cepat tiap dua menit
    segarkan(); { let w = Date.now(); const lagi = () => { if (!D.hidden && Date.now() - w > 12e4) { w = Date.now(); segarkan(); } }; D.addEventListener('visibilitychange', lagi); for (const e of ['scroll', 'pointerdown', 'keydown']) addEventListener(e, lagi, { passive: true }); }
    orbit.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') tahan = true; }); orbit.addEventListener('pointerout', () => { tahan = false; }); orbit.addEventListener('focusin', () => { tahan = true; }); orbit.addEventListener('focusout', () => { tahan = false; });

    /* ── bola ── */
    const ukur = () => { W = el.clientWidth; T = el.clientHeight; const luas = T >= 170; R = Math.round(Math.min((T - (luas ? 26 : 0)) * (luas ? 0.42 : 0.43), W * (W < 430 ? 0.152 : 0.17))); X = W / 2; const s = Math.round(R * TEPI * 2), p = Math.min(2, devicePixelRatio || 1); if (c.s !== s * p) { c.s = s * p; c.width = c.height = s * p; x.setTransform(p, 0, 0, p, 0, 0); } el.style.setProperty('--r', `${R}px`); el.style.setProperty('--s', `${s}px`); susun(); };
    const lihat = (s, k, o) => { const l = o - muka, q = k * Math.cos(l), O = R * TEPI; return [O + R * k * Math.sin(l), O - R * (s * K - q * M), s * M + q * K]; };
    const lihatV = (v) => { const co = Math.cos(muka), si = Math.sin(muka), q = v[0] * co + v[1] * si, O = R * TEPI; return [O + R * (v[1] * co - v[0] * si), O - R * (v[2] * K - q * M), v[2] * M + q * K]; };
    const lukis = () => {
      if (R < 8) return; // tidak tampak di layar ini
      const O = R * TEPI; x.clearRect(0, 0, O * 2, O * 2); let g = x.createRadialGradient(O - R * 0.38, O - R * 0.42, R * 0.08, O, O, R); g.addColorStop(0, '#2f86cf'); g.addColorStop(0.45, '#124a8d'); g.addColorStop(1, '#061a3d'); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(O, O, R, 0, 7); x.fill();
      // garis bujur dan lintang: sisi depan terang, sisi belakang samar
      const dp = new Path2D(), bl = new Path2D(); const garis = (f, n) => { let a = f(0); for (let k = 1; k <= n; k += 1) { const q = f(k), P = a[2] + q[2] > 0 ? dp : bl; P.moveTo(a[0], a[1]); P.lineTo(q[0], q[1]); a = q; } };
      for (let o = 0; o < 360; o += 30) garis((k) => { const la = (-90 + k * 7.5) * RD; return lihat(Math.sin(la), Math.cos(la), o * RD); }, 24);
      for (const la of [-60, -30, 0, 30, 60]) garis((k) => lihat(Math.sin(la * RD), Math.cos(la * RD), k * 7.5 * RD), 48);
      x.lineWidth = 0.7; x.strokeStyle = 'rgba(190,226,255,.07)'; x.stroke(bl); x.strokeStyle = 'rgba(190,226,255,.24)'; x.stroke(dp);
      const u = Math.max(0.62, R / 78);
      x.fillStyle = '#d9efff'; for (const [s, k, o] of titik) { const q = lihat(s, k, o); if (q[2] <= 0.02) continue; x.globalAlpha = 0.25 + 0.65 * q[2]; const z = u * (0.55 + 0.5 * q[2]); x.fillRect(q[0] - z, q[1] - z, z * 2, z * 2); }
      x.fillStyle = '#ffd45e'; for (const [s, k, o] of emas) { const q = lihat(s, k, o); if (q[2] <= 0.02) continue; x.globalAlpha = 0.45 + 0.55 * q[2]; const z = u * 0.78; x.fillRect(q[0] - z, q[1] - z, z * 2, z * 2); }
      RUTE.forEach((r, n) => { const maju = (detik * 0.11 + n * 0.29) % 1.35; for (let k = 0; k < 40; k += 1) { const a = lihatV(r[k]), q = lihatV(r[k + 1]), jauh = maju - k / 40; if (a[2] < -0.05) continue; const kuat = jauh > 0 && jauh < 0.3 ? 1 - jauh / 0.3 : 0; x.globalAlpha = 0.13 + 0.8 * kuat; x.strokeStyle = kuat ? '#ffe9ac' : '#8fd0ff'; x.lineWidth = 0.7 + kuat * 1.1; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(q[0], q[1]); x.stroke(); } });
      PEL.forEach(([s, k, o], n) => { const q = lihat(s, k, o); if (q[2] <= 0.1) return; const f = (detik * 0.55 + n * 0.21) % 1; x.globalAlpha = (1 - f) * 0.85; x.strokeStyle = '#fff'; x.lineWidth = 1; x.beginPath(); x.arc(q[0], q[1], u + f * u * 6, 0, 7); x.stroke(); x.globalAlpha = 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(q[0], q[1], u * 1.05, 0, 7); x.fill(); });
      g = x.createLinearGradient(O - R, O - R, O + R, O + R); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); x.globalAlpha = 1; x.strokeStyle = g; x.lineWidth = 1.2; x.beginPath(); x.arc(O, O, R - 0.6, 0, 7); x.stroke();
    };
    const maju = (t) => {
      if (tampak && !D.hidden && gerak) { requestAnimationFrame(maju); if (t - lalu < 30) return; const s = Math.min(0.06, (t - lalu) / 1000), l = pelan ? 0.35 : 1; lalu = t; detik += s * l;
        if (!seret) { const jr = Math.atan2(Math.sin(muka - 118 * RD), Math.cos(muka - 118 * RD)), sp = 0.32 + 0.68 * (1 - Math.exp(-((jr / 0.75) ** 2))); muka -= s * (0.13 * sp * l + dorong); dorong *= 0.95; }
        if (!tahan) waktuK += s * 1000; gerakKartu(); lukis(); } else jalan = false;
    };
    let jalan = false; const mulai = () => { if (!jalan) { jalan = true; lalu = performance.now(); requestAnimationFrame(maju); } };
    ukur(); gerakKartu(); el.classList.add('hidup'); lukis(); mulai();
    new ResizeObserver(() => { ukur(); gerakKartu(); lukis(); }).observe(el); new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) mulai(); }).observe(el); D.addEventListener('visibilitychange', mulai); ketuk('[data-gerak]', () => setTimeout(mulai));
    const pg = $('.pegang', el); pg.addEventListener('pointerdown', (e) => { seret = { x: e.clientX, m: muka, t: e.timeStamp, k: 0 }; pg.setPointerCapture(e.pointerId); }); pg.addEventListener('pointermove', (e) => { if (!seret) return; const n = seret.m - (e.clientX - seret.x) / R; seret.k = (muka - n) / Math.max(0.008, (e.timeStamp - seret.t) / 1000); seret.t = e.timeStamp; muka = n; }); const lepas = () => { if (seret) dorong = Math.max(-3, Math.min(3, seret.k)); seret = null; }; pg.addEventListener('pointerup', lepas); pg.addEventListener('pointercancel', lepas);
  }
})();
