/** Kerangka halaman publik: kepala SEO, kepala situs, navigasi, dan kaki. */
import { esc, slugify, tgl, ikon } from './alat.js';
import { al } from './alamat.js';
import { BAHASA, KODE, pl, padan } from './bahasa.js';
import { SPRITE, MB, PERAHU, OMBAK } from './ikon.js';
import { namaKanal } from './kanal.js';
import { TETAP } from './tetap.js';
import { TETAP_EN } from './tetap-en.js';
import { TETAP_LAIN } from './tetap-lain.js';
import { sosial, halTambahan, AWAL } from './data.js';

/* global __ASET__ */
export const ASET = __ASET__;
/** Halaman publik: segar semenit; sesudah itu salinan CDN tetap tampil sambil diperbarui, juga saat situsnya sedang gagal. */
export const SIMPAN = 'public, max-age=60, stale-while-revalidate=600, stale-if-error=86400';
/**
 * Umur salinan di CDN (detik), terpisah dari umur di peramban yang selalu paling lama semenit. Halaman yang jarang berubah tinggal lama di CDN,
 * supaya robot dan keramaian tidak menghabiskan jatah harian Functions; begitu isinya diubah, ops/denyut.mjs menghapus salinannya menurut tandanya:
 *   h = semua halaman · b-<slug> = satu berita dalam semua bahasa
 */
export function diCDN(r, umur, tanda = 'h') {
  if (!/^public/.test(r.headers.get('cache-control') || '')) return r;
  r.headers.set('cache-control', `public, max-age=${Math.min(60, umur)}, stale-while-revalidate=600, stale-if-error=86400`);
  r.headers.set('cloudflare-cdn-cache-control', `public, max-age=${umur}, stale-while-revalidate=${Math.max(600, Math.min(umur, 86400))}, stale-if-error=604800`);
  r.headers.set('cache-tag', tanda); return r;
}
/** Umur salinan satu berita: berita baru masih sering berubah, berita lama hampir tidak pernah. */
export function umurBerita(a, kini = Date.now()) { const j = (kini - Math.max(Date.parse(a.d) || 0, Date.parse(a.up) || 0)) / 36e5; return j < 3 ? 180 : j < 24 ? 1800 : j < 72 ? 21600 : 86400; }
/**
 * Pengaman. Skrip hanya jalan dengan nonce. Bila AdSense terpasang dipakai aturan persis dari Google (support.google.com/adsense/
 * answer/16283098: „we only support strict CSP“); alamat iklannya selalu berganti sehingga tidak bisa didaftar satu per satu.
 */
export const keamanan = (nonce, iklan) => ({ 'content-security-policy': iklan ? `object-src 'none'; script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; base-uri 'none'; worker-src 'self' blob:; form-action 'self'; frame-ancestors 'none'` : `default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' https: data: blob:; script-src 'nonce-${nonce}' 'strict-dynamic'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-src https://www.youtube-nocookie.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'strict-transport-security': 'max-age=31536000' });
export const buatNonce = () => crypto.randomUUID().replace(/-/g, '');

/** Warna pilihan redaksi menjadi variabel tema; teks di atasnya otomatis gelap bila warnanya terang. */
export function tema({ c1, c2 }) {
  const lum = (h) => (parseInt(h.slice(1, 3), 16) * 0.299 + parseInt(h.slice(3, 5), 16) * 0.587 + parseInt(h.slice(5), 16) * 0.114) / 255;
  return `:root{--c1:${c1};--c2:${c2};--di-atas:${lum(c1) > 0.6 ? '#141a22' : '#fff'}}`;
}
export const penerbit = (env, asal, bs) => ({ '@type': 'NewsMediaOrganization', '@id': `${asal}/#penerbit`, name: env.cfg.name, url: `${asal}/`, logo: { '@type': 'ImageObject', url: `${asal}/aset/logo.png`, width: 512, height: 512 }, sameAs: sosial(env.cfg).map((x) => x[2]), publishingPrinciples: asal + al(bs, '/pedoman-media-siber'), correctionsPolicy: asal + al(bs, '/koreksi'), ownershipFundingInfo: asal + al(bs, '/tentang'), ethicsPolicy: asal + al(bs, '/pedoman-media-siber'), contactPoint: { '@type': 'ContactPoint', contactType: 'editorial', url: asal + al(bs, '/kontak'), availableLanguage: Object.values(BAHASA).map((x) => x[0]), ...(env.cfg.email ? { email: env.cfg.email } : {}), ...(env.cfg.wa ? { telephone: `+${env.cfg.wa}` } : {}) }, ...(env.cfg.alamat ? { address: { '@type': 'PostalAddress', streetAddress: env.cfg.alamat, addressCountry: 'ID' } } : {}) });
export const remah = (asal, isi) => ({ '@type': 'BreadcrumbList', itemListElement: isi.map(([name, l], i) => ({ '@type': 'ListItem', position: i + 1, name, item: asal + l })) });
const ld = (x) => x?.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': x }).replace(/</g, '\\u003c')}</script>` : '';

/** Kalimat merek bawaan (Inggris): padanannya di KAMUS dipakai selama kalimat baru dari portal belum diterjemahkan. */
const MEREK_EN = AWAL({});
for (const k of Object.keys(MEREK_EN)) if (k.endsWith('_en')) MEREK_EN[k.slice(0, -3)] = MEREK_EN[k];
/** Kalimat merek dari portal: Indonesia dan Inggris diisi redaksi, bahasa lain memakai padanan kalimat Inggrisnya. */
export const teksMerek = (cfg, bs) => Object.fromEntries(['tagline', 'brand', 'motto', 'tick', 'find', 'kaki'].map((k) => [k, !bs ? cfg[k] : bs === 'en' ? String(cfg[`${k}_en`] || '') : cfg[`${k}_${bs}`] || padan(bs, cfg[`${k}_en`]) || padan(bs, MEREK_EN[k]) || '']));
/**
 * Ajakan mengikuti media sosial: beranda dan akhir berita. Tampil hanya untuk akun yang diisi di portal. Di akhir berita (hal), Facebook-nya Halaman
 * yang sesuai topik berita itu, dan YouTube selalu ada (pemilik, 30 Des 2026). Hanya tautan biasa, tanpa skrip dari luar.
 */
export function ikuti({ cfg }, bs, hal) {
  const l = sosial(cfg), t = pl(bs); if (!l.length) return '';
  if (hal !== undefined) return `<aside class="ikuti kecil"><p><b>${t('Ikuti {n}', 'Follow {n}', { n: esc(hal?.nama || cfg.name) })}</b>${t('Berita sejenis di Facebook, dan video beritanya di YouTube.', 'More stories like this on Facebook, and the news on video on YouTube.')}</p><div>${l.slice(0, 4).map(([k, n, u]) => { const fb = k === 'fb' && hal; return `<a class="tombol putih" href="${esc(fb ? hal.url : u)}" target="_blank" rel="noopener"${k === 'fb' || k === 'yt' ? ` aria-label="${n}: ${esc(fb ? hal.nama : cfg.name)}"` : ''}>${ikon(k)}${n}</a>`; }).join('')}</div></aside>`;
  return `<aside class="ikuti"><p><b>${t('Ikuti {n}', 'Follow {n}', { n: esc(cfg.name) })}</b>${t('Setiap berita baru langsung muncul di beranda Anda.', 'Every new story, straight to your feed.')}</p><div>${l.slice(0, 4).map(([k, n, u]) => `<a class="tombol putih" href="${esc(u)}" target="_blank" rel="noopener">${ikon(k)}${n}</a>`).join('')}</div></aside>`;
}

/**
 * o: { judul, desc, isi, jalur, bs, ada, status, simpan, noindex, aktif, gambar, altGambar, tipe, artikel, ld, kitar, kelas, prev, next, umpan }
 * jalur, prev, next = alamat Indonesianya; bs = bahasa halaman ('' = Indonesia); ada = bahasa yang tersedia untuk halaman ini (bawaan: semua).
 * alamat = (bahasa) => alamat halaman ini, bila katanya bergantung pada judul atau nama topik (bawaan: jalur diterjemahkan al()).
 * cadang = halaman yang dibuka saat pembaca memilih bahasa yang belum punya halaman ini (bawaan: beranda), supaya tidak pernah buntu.
 */
export function halaman(env, asal, o) {
  const { cfg } = env, n = esc(cfg.name), bs = o.bs || '', t = pl(bs), [lang, namaBs, og] = BAHASA[bs], l = (j) => al(bs, j), merek = teksMerek(cfg, bs), di = o.alamat || ((k) => al(k, o.jalur)), url = asal + di(bs), ada = (o.ada || ['', ...KODE]).filter((k) => !env.siap || env.siap.includes(k)), dasar = o.jalur.split('?')[0];
  const judul = o.judulPenuh || (o.judul ? `${o.judul} - ${cfg.name}` : cfg.name), desc = o.desc || `${cfg.name}: ${merek.tagline}.`, gbr = o.gambar || `${asal}/aset/bagikan.jpg`;
  const robots = o.noindex || !ada.includes(bs) || (o.status || 200) >= 400 ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const kanal = cfg.cats.map((c) => [slugify(c), namaKanal(slugify(c), c, bs)]);
  const kan = (kelas) => kanal.map(([s, x]) => `<a href="${l(`/${s}`)}"${o.aktif === s ? ' aria-current="page"' : ''}${kelas ? ` class="${kelas}"` : ''}>${esc(x)}</a>`).join('');
  const tetap = (keys) => keys.map((k) => `<a href="${l(`/${k}`)}">${esc((!bs ? TETAP : bs === 'en' ? TETAP_EN : TETAP_LAIN[bs])[k][0])}</a>`).join('');
  const lingua = (kelas) => `<nav class="${kelas}" aria-label="${t('Pilih bahasa', 'Choose a language')}">${Object.entries(BAHASA).filter(([k]) => k === bs || !env.siap || env.siap.includes(k)).map(([k, [h, x]]) => `<a href="${esc(!o.alamat ? al(k, dasar) : ada.includes(k) || k === bs ? di(k) : al(k, o.cadang || '/'))}" hreflang="${h}" lang="${h}"${k === bs ? ' aria-current="true"' : ''}><bdi>${x}</bdi></a>`).join('')}</nav>`;
  const nonce = buatNonce(), iklan = cfg.adsense, sos = sosial(cfg), tambahan = halTambahan(cfg, bs);
  // AdSense: tag meta di setiap halaman, cuplikan kode di halaman berisi yang diindeks (bukan 404, pencarian, atau formulir)
  const ads = iklan ? `<meta name="google-adsense-account" content="ca-${iklan}">${o.noindex || o.iklan === false || (o.status || 200) >= 400 ? '' : `<script nonce="${nonce}" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${iklan}" crossorigin="anonymous"></script>`}` : '';
  const kepala = `<!doctype html><html lang="${lang}"${bs === 'ar' ? ' dir="rtl"' : ''} data-ada="${ada.map((k) => `${BAHASA[k][0]}=${esc(di(k))}`).join(' ')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(judul)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">${(o.status || 200) < 400 ? `<link rel="canonical" href="${esc(url)}">` : ''}${(o.status || 200) < 400 && !o.noindex && ada.length > 1 ? ada.map((k) => `<link rel="alternate" hreflang="${BAHASA[k][0]}" href="${esc(asal + di(k))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${esc(asal + di(''))}">` : ''}${o.prev ? `<link rel="prev" href="${esc(asal + l(o.prev))}">` : ''}${o.next ? `<link rel="next" href="${esc(asal + l(o.next))}">` : ''}
<meta property="og:site_name" content="${n}"><meta property="og:locale" content="${og}"><meta property="og:type" content="${o.artikel ? 'article' : 'website'}"><meta property="og:title" content="${esc(o.judulPenuh || o.judul || cfg.name)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(gbr)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="${o.gambar ? 675 : 630}"><meta property="og:image:alt" content="${esc(o.altGambar || o.judul || cfg.name)}">${o.artikel ? `<meta property="article:published_time" content="${esc(o.artikel.d)}"><meta property="article:modified_time" content="${esc(o.artikel.up || o.artikel.d)}"><meta property="article:section" content="${esc(o.artikel.c)}">${cfg.fb ? `<meta property="article:publisher" content="${esc(cfg.fb)}">` : ''}${o.artikel.tag.map((x) => `<meta property="article:tag" content="${esc(x)}">`).join('')}` : ''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(o.judul || cfg.name)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(gbr)}">
<link rel="alternate" type="application/rss+xml" title="${n}" href="${l('/feed.xml')}">${o.umpan ? `<link rel="alternate" type="application/rss+xml" title="${esc(o.judul)} - ${n}" href="${l(o.umpan)}">` : ''}<link rel="icon" href="/aset/ikon-48.png" sizes="48x48" type="image/png"><link rel="icon" href="/aset/ikon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/aset/ikon-180.png"><link rel="manifest" href="${l('/manifest.webmanifest')}"><link rel="search" type="application/opensearchdescription+xml" title="${n}" href="${l('/opensearch.xml')}"><meta name="theme-color" content="${cfg.c1}"><meta name="apple-mobile-web-app-title" content="${n}">${[bs === 'ar' ? ASET.arab : ASET.judul, o.artikel && bs !== 'ar' ? ASET.naskah : '', bs === 'ar' ? '' : ASET.sans].filter(Boolean).map((x) => `<link rel="preload" href="${x}" as="font" type="font/woff2" crossorigin>`).join('')}${o.pramuat ? `<link rel="preload" as="image" href="${esc(o.pramuat)}" fetchpriority="high">` : ''}<link rel="stylesheet" href="${ASET.css}"><style>${tema(cfg)}</style><script nonce="${nonce}">${ASET.gelap}</script><script nonce="${nonce}" src="${ASET.js}" defer></script>${ads}${ld(o.ld)}</head>`;
  const badan = `<body class="${cfg.anim === false ? '' : 'fx'} ${o.kelas || ''}"${o.hitung ? ` data-hitung="${o.hitung}"` : ''}>${SPRITE}<a class="lewat" href="#isi">${t('Langsung ke isi', 'Skip to content')}</a>
<div class="atas"><div class="w"><span id="tgl">${ikon('kalender')}<time datetime="${tgl(0, 'iso')}">${bs === 'es' ? `${tgl(0, 'penuh', 'es').split(',')[0]}, ${tgl(0, 'pendek', 'es')}` : tgl(0, 'penuh', lang)}</time></span><nav class="cepat" aria-label="${t('Menu utama', 'Main menu')}">${tautan(CEPAT, bs, dasar)}</nav><span class="kn"><details class="pilih-b"><summary aria-label="${t('Pilih bahasa', 'Choose a language')}">${ikon('bola')}<span>${namaBs}</span></summary>${lingua('daftar-b')}</details>${sos.slice(0, 4).map(([k, x, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener" aria-label="${x}">${ikon(k)}</a>`).join('')}</span></div></div>
<header class="kepala${o.kitar ? ' luas' : ''}"><div class="w"><button class="tk" type="button" data-menu aria-expanded="false" aria-controls="menu" aria-label="${t('Menu', 'Menu')}">${ikon('menu')}<span>${t('Menu', 'Menu')}</span></button><a class="merek" href="${l('/')}" aria-label="${n}, ${t('Beranda', 'Home')}">${MB}<span><b>${n}</b><small>${esc(merek.tagline)}</small></span></a><form class="cari" action="${l('/cari')}" role="search"><input name="q" type="search" placeholder="${esc(merek.find)}" aria-label="${t('Cari', 'Search')}" enterkeyhint="search" maxlength="80" required><button aria-label="${t('Cari', 'Search')}">${ikon('cari')}</button></form><button class="tk" type="button" data-cari aria-label="${t('Cari', 'Search')}">${ikon('cari')}<span>${t('Cari', 'Search')}</span></button>${panggung(bs, o.kitar)}</div></header>
<nav class="kanal" aria-label="${t('Kanal', 'Sections')}"><div class="w"><a href="${l('/')}" class="rm"${o.aktif === '' ? ' aria-current="page"' : ''}>${ikon('rumah')}<span>${t('Beranda', 'Home')}</span></a>${kan()}</div></nav>
<div id="menu" class="laci" hidden><div class="laci-isi" role="dialog" aria-modal="true" aria-label="${t('Menu', 'Menu')}"><div class="laci-atas">${MB}<b>${n}</b><button class="tk" type="button" data-tutup aria-label="${t('Tutup', 'Close')}">${ikon('tutup')}</button></div><form class="cari" action="${l('/cari')}" role="search"><input name="q" type="search" placeholder="${esc(merek.find)}" aria-label="${t('Cari', 'Search')}" maxlength="80" required><button aria-label="${t('Cari', 'Search')}">${ikon('cari')}</button></form><div class="laci-k"><section><p class="jdl">${t('Kanal', 'Sections')}</p><nav class="dua">${kan()}</nav></section><section><p class="jdl">${t('Layanan', 'Services')}</p><nav class="dua ber-i">${tautan([...CEPAT.slice(1), ...LAYANAN], bs, dasar)}</nav></section><section><p class="jdl">${t('Pengaturan', 'Settings')}</p><button class="baris" type="button" data-malam>${ikon('malam')}<span>${t('Mode malam', 'Dark mode')}</span><i class="sakelar"></i></button><button class="baris gerak" type="button" data-gerak>${ikon('bola')}<span>${t('Animasi', 'Animation')}</span><i class="sakelar"></i></button><button class="baris" type="button" data-kabar aria-pressed="false" hidden>${ikon('lonceng')}<span>${t('Notifikasi berita penting', 'Breaking news alerts')}</span><i class="sakelar"></i></button><button class="baris" type="button" data-pasang hidden>${ikon('ponsel')}<span>${t('Pasang aplikasi', 'Install the app')}</span>${ikon('unduh')}</button><p class="jdl">${t('Bahasa', 'Language')}</p>${lingua('dua')}</section><section><p class="jdl">${n}</p><nav class="dua">${tetap(['tentang', 'redaksi', 'kontak', 'pedoman-media-siber', 'koreksi', 'privasi'])}</nav>${sos.length ? `<div class="sos">${sos.map(([k, x, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener" aria-label="${x}">${ikon(k)}</a>`).join('')}</div>` : ''}</section></div></div></div>
<main id="isi" class="w">${o.isi}</main>
${cfg.brand ? `<section class="bahari">${PERAHU}<b>${esc(merek.brand)}</b><small>${esc(merek.motto)}</small>${OMBAK}</section>` : ''}
<footer class="kaki"><div class="w"><div class="k1"><a class="merek" href="${l('/')}">${MB}<span><b>${n}</b><small>${esc(merek.tagline)}</small></span></a><p>${esc(merek.kaki)}</p><div class="sos">${sos.map(([k, x, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener" aria-label="${x}">${ikon(k)}</a>`).join('')}</div></div><div><p class="jdl">${t('Kanal', 'Sections')}</p><div class="dua">${kan()}</div></div><div><p class="jdl">${n}</p>${tetap(['tentang', 'redaksi', 'kontak', 'pedoman-media-siber', 'koreksi', 'kecerdasan-buatan', 'disclaimer', 'syarat', 'privasi'])}${tambahan.map(([k, x]) => `<a href="${l(`/${k}`)}">${esc(x)}</a>`).join('')}</div><div class="k-l"><p class="jdl">${t('Layanan', 'Services')}</p><div class="dua">${[...CEPAT.slice(1), ...LAYANAN].map(([j, x, y]) => `<a href="${l(j)}">${t(x, y)}</a>`).join('')}<a href="${l('/feed.xml')}">RSS</a></div></div></div><div class="hak"><div class="w"><span>© ${tgl(0, 'iso').slice(0, 4)} ${n}</span><span>${t('Data cuaca dan gempa: BMKG', 'Weather and earthquake data: BMKG')}</span></div></div></footer>
<div class="pesan" role="status" aria-live="polite" hidden></div></body></html>`;
  const simpan = o.simpan !== false;
  return new Response(kepala + badan.replaceAll('nonce="__N__"', `nonce="${nonce}"`), { status: o.status || 200, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': !simpan ? 'no-store' : (o.status || 200) >= 400 ? 'public, max-age=20' : SIMPAN, ...keamanan(nonce, iklan) } });
}
/**
 * Satu susunan menu untuk semua perangkat; hanya letaknya yang menyesuaikan layar.
 * (pemilik, 28 Des 2026: „Tolong menu2 nya di samakan antara setiap device, jgn beda2 gitu, cuma penempatanya aja di pantesan“)
 *   CEPAT    lima tujuan utama: baris bawah di ponsel dan tablet, baris atas di layar lebar
 *   LAYANAN  ubin di beranda, kolom di menu, dan kaki halaman
 */
const CEPAT = [['/', 'Beranda', 'Home', 'rumah'], ['/indeks', 'Terbaru', 'Latest', 'jam'], ['/terpopuler', 'Terpopuler', 'Most read', 'api'], ['/video', 'Video', 'Video', 'putar'], ['/karya', 'Karya NFT', 'NFT art', 'bingkai']];
const LAYANAN = [['/tersimpan', 'Untuk Anda', 'For you', 'simpan'], ['/rangkuman', 'Rangkuman', 'Briefing', 'berkas'], ['/dunia', 'Dunia per kawasan', 'World by region', 'bola'], ['/topik', 'Topik', 'Topics', 'indeks'], ['/info-bahari', 'Info Bahari', 'Sea Info', 'jangkar'], ['/info-harian', 'Info Harian', 'Daily Info', 'kalender'], ['/cari', 'Cari berita', 'Search', 'cari'], ['/galeri', 'Galeri', 'Gallery', 'kamera'], ['/lapor', 'Kirim berita', 'Send a story', 'pena'], ['/aplikasi', 'Aplikasi', 'App', 'ponsel']];
const tautan = (l, bs, kini) => l.map(([j, x, y, i]) => `<a href="${al(bs, j)}"${j === kini ? ' aria-current="page"' : ''}>${ikon(i)}<span>${pl(bs)(x, y)}</span></a>`).join('');
/**
 * Bola dunia dengan info viral dan penting di kiri dan kanannya: sama di setiap halaman dan perangkat, lebih tinggi di beranda dan Info
 * Bahari. Isinya datang dari /putaran.json (situs.js); kitar = butir yang sudah ikut di halamannya: [[ikon, label, teks, alamat], …].
 */
const panggung = (bs, kitar) => `<nav class="panggung" data-bola aria-label="${pl(bs)('Info viral dan penting', 'Trending and important')}"><canvas aria-hidden="true"></canvas><i class="pegang"></i><div class="orbit" data-umpan="${al(bs, '/putaran.json')}">${(kitar || []).slice(0, 8).map(([i, lab, x, l]) => `<a href="${esc(l)}">${ikon(i)}<b>${esc(lab)}</b><span>${esc(x)}</span></a>`).join('')}</div>${kitar ? '<span class="jamz" data-jam></span>' : ''}</nav>`;
/** Ubin akses cepat di beranda. */
export const akses = (bs) => `<nav class="akses" aria-label="${pl(bs)('Akses cepat', 'Quick access')}">${tautan(LAYANAN, bs)}</nav>`;
