/** Berkas untuk mesin pencari, pembaca umpan, dan autopost: robots, peta situs, RSS, JSON Feed, manifest. */
import { esc, slugify, tgl, topikDari, topikBahasa, varian } from './alat.js';
import { al, alBerita, alTopik } from './alamat.js';
import { BAHASA, KODE, pl } from './bahasa.js';
import { namaKanal, namaPenulis } from './kanal.js';
import { berita, daftar, baca, satu, tayang, sosial, halTambahan, LAIN } from './data.js';
import { SIMPAN, teksMerek } from './tata.js';
import { TETAP } from './tetap.js';
import { KAWASAN } from './kawasan.js';

/** Bahasa yang tersedia untuk satu berita di daftar. */
const adaBahasa = (a) => ['', ...(a.t_en ? ['en'] : []), ...(a.bh || []).filter((k) => LAIN.includes(k))];
/** di = (bahasa) => alamat halaman itu. */
const padanan = (asal, di, ada) => ada.length > 1 ? ada.map((k) => `<xhtml:link rel="alternate" hreflang="${BAHASA[k][0]}" href="${asal}${di(k)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${asal}${di('')}"/>` : '';

const xml = (isi, tipe = 'application/xml') => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${isi}`, { headers: { 'content-type': `${tipe};charset=utf-8`, 'cache-control': SIMPAN, 'x-content-type-options': 'nosniff' } });
const teks = (isi, tipe = 'text/plain') => new Response(isi, { headers: { 'content-type': `${tipe};charset=utf-8`, 'cache-control': SIMPAN, 'x-content-type-options': 'nosniff' } });
const iso = (d) => new Date(d).toISOString();
const gambar = (asal, i) => !i ? '' : i.startsWith('/') ? asal + varian(i, '-og.jpg') : i;
/** Isi berita sebagai teks polos: tanpa gambar, video, dan tanda baca Markdown. */
export const polos = (t) => String(t || '').split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !/^!\[|^https:\/\/(?:www\.|m\.)?youtu/.test(x)).map((x) => x.replace(/^(?:#{2,3} |> )/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).join('\n\n');
/** Alamat berita dalam peta situs, lengkap dengan padanan bahasanya. */
const urlBerita = (asal, a, judul) => { const ada = adaBahasa(a).filter((k) => !k || judul[k].has(a.slug)), di = (k) => alBerita(k, a.slug, k && judul[k].get(a.slug)), p = padanan(asal, di, ada), g = a.i ? `<image:image><image:loc>${esc(gambar(asal, a.i))}</image:loc></image:image>` : '', w = iso(a.up || a.d); return ada.map((k) => `<url><loc>${asal}${di(k)}</loc><lastmod>${w}</lastmod>${p}${g}</url>`).join(''); };
const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"';

function rss(env, asal, j0, judul, l, bs) {
  const jalur = al(bs, j0);
  return xml(`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${esc(judul)}</title><link>${asal}${al(bs, '/')}</link><description>${esc(teksMerek(env.cfg, bs).tagline)}</description><language>${BAHASA[bs][0]}</language><atom:link href="${asal}${jalur}" rel="self" type="application/rss+xml"/>${l[0] ? `<lastBuildDate>${new Date(l[0].d).toUTCString()}</lastBuildDate>` : ''}<image><url>${asal}/aset/logo.png</url><title>${esc(judul)}</title><link>${asal}${al(bs, '/')}</link></image>${l.slice(0, 80).map((a) => `<item><title>${esc(a.t)}</title><link>${asal}${alBerita(bs, a.slug, a.t)}</link><guid isPermaLink="${!bs}">${bs ? `${bs}:${a.slug}` : `${asal}/berita/${a.slug}`}</guid><pubDate>${new Date(a.d).toUTCString()}</pubDate><dc:creator>${esc(namaPenulis(a.by, bs))}</dc:creator><category>${esc(namaKanal(slugify(a.c), a.c, bs))}</category>${topikBahasa(a, bs).map(([, t]) => `<category>${esc(t)}</category>`).join('')}<description>${esc(a.e)}</description>${a.i ? `<media:content url="${esc(gambar(asal, a.i))}" medium="image" type="image/jpeg" width="1200" height="675"/>` : ''}</item>`).join('')}</channel></rss>`, 'application/rss+xml');
}

export async function umpan(env, asal, p, bs = '') {
  const n = env.cfg.name;
  // berkas berbahasa: umpan RSS, peta Google News, aplikasi, dan pencarian peramban; sisanya hanya di alamat utama
  if (bs && !/^\/(?:feed\.xml|feed\/[a-z0-9-]+\.xml|news-sitemap\.xml|manifest\.webmanifest|opensearch\.xml)$/.test(p)) return null;
  if (p === '/ads.txt') { const b = [...(env.cfg.adsense ? [`google.com, ${env.cfg.adsense}, DIRECT, f08c47fec0942fa0`] : []), ...String(env.cfg.adstxt || '').split('\n').map((x) => x.trim()).filter(Boolean)]; return b.length ? teks(`${[...new Set(b)].join('\n')}\n`) : null; }
  if (p === '/robots.txt') return teks(`User-agent: *\nDisallow: /api/\n${['', ...KODE].map((k) => `Disallow: ${al(k, '/cari')}?\n`).join('')}Disallow: /lihat\nDisallow: /h/\nDisallow: /sponsor/\n\n${['MJ12bot', 'AhrefsBot', 'SemrushBot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'serpstatbot'].map((x) => `User-agent: ${x}\n`).join('')}Disallow: /\n\nSitemap: ${asal}/sitemap.xml\n${env.siap.map((k) => `Sitemap: ${asal}${al(k, '/news-sitemap.xml')}\n`).join('')}${(await baca(env, 'video/daftar.json', 60))?.a?.length ? `Sitemap: ${asal}/video-sitemap.xml\n` : ''}`);
  if (p === '/sitemap.xml') {
    const [l, r] = await Promise.all([berita(env), baca(env, 'idx/arsip.json', 300)]), hari = new Map((r?.h || []).map((x) => [x.h, x.d]));
    for (const a of l) { const h = tgl(a.d, 'iso'), w = a.up || a.d; if (!(hari.get(h) > w)) hari.set(h, w); }
    return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${asal}/sitemap-halaman.xml</loc>${l[0] ? `<lastmod>${iso(l[0].d)}</lastmod>` : ''}</sitemap>${[...hari].sort((x, y) => y[0].localeCompare(x[0])).slice(0, 5000).map(([h, w]) => `<sitemap><loc>${asal}/sitemap-berita-${h}.xml</loc><lastmod>${iso(w)}</lastmod></sitemap>`).join('')}</sitemapindex>`);
  }
  if (p === '/sitemap-halaman.xml') {
    const [l, r, v, kr] = await Promise.all([berita(env), baca(env, 'idx/topik.json', 300), baca(env, 'video/daftar.json', 60), baca(env, 'idx/nft.json', 300)]), vid = v?.a || [], akhir = (c) => l.find((a) => a.c === c), semua = env.siap;
    const u = (j, d, ada = semua, di = (k) => al(k, j)) => { const p = padanan(asal, di, ada), w = d ? `<lastmod>${iso(d)}</lastmod>` : ''; return ada.map((k) => `<url><loc>${asal}${di(k)}</loc>${w}${p}</url>`).join(''); };
    return xml(`<urlset ${NS}>${u('/', l[0]?.d)}${env.cfg.cats.filter(akhir).map((c) => u(`/${slugify(c)}`, akhir(c).d)).join('')}${['/info-bahari', '/indeks', ...(vid.length ? ['/video'] : []), ...(kr?.a?.length ? ['/karya'] : []), '/terpopuler', '/topik', '/galeri', '/rangkuman', '/dunia', ...Object.keys(KAWASAN).filter((k) => l.some((a) => a.kw?.includes(k))).map((k) => `/dunia/${k}`), '/info-harian', '/aplikasi'].map((j) => u(j, l[0]?.d)).join('')}${(r?.a || []).filter((t) => t.n > 2).slice(0, 300).map((t) => u('', t.d, semua.filter((k) => !k || t.b?.[k]), (k) => alTopik(k, slugify(t.t), t.b?.[k]))).join('')}${Object.keys(TETAP).map((k) => u(`/${k}`)).join('')}${halTambahan(env.cfg).map((x) => u(`/${x[0]}`, '', [''])).join('')}${u('/lapor')}</urlset>`);
  }
  const m = /^\/sitemap-berita-(\d{4}-\d\d-\d\d)\.xml$/.exec(p); if (m) { const f = (a) => tgl(a.d, 'iso') === m[1], [l, ...per] = await Promise.all(['', ...KODE].map((k) => daftar(env, `hari/${m[1]}`, f, k))), judul = Object.fromEntries(KODE.map((k, i) => [k, new Map(per[i].map((a) => [a.slug, a.t]))])); return l.length ? xml(`<urlset ${NS}>${l.map((a) => urlBerita(asal, a, judul)).join('')}</urlset>`) : null; }
  if (p === '/news-sitemap.xml') {
    // aturan Google News: hanya berita dua hari terakhir, tanggal tayang pertama, judul tanpa tambahan
    // dibaca dari daftar per hari: dengan lebih dari 100 berita sehari, dua hari bisa melewati batas daftar terdepan
    const dua = [0, 1, 2].map((n) => tgl(new Date(Date.now() - n * 864e5).toISOString(), 'iso')), l = (await Promise.all(dua.map((h) => daftar(env, `hari/${h}`, (a) => tgl(a.d, 'iso') === h, bs)))).flat().filter((a) => Date.now() - Date.parse(a.d) < 1728e5).slice(0, 950), kode = bs === 'zh' ? 'zh-cn' : BAHASA[bs][0];
    return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${l.map((a) => `<url><loc>${asal}${alBerita(bs, a.slug, a.t)}</loc><news:news><news:publication><news:name>${esc(n)}</news:name><news:language>${kode}</news:language></news:publication><news:publication_date>${iso(a.d)}</news:publication_date><news:title>${esc(a.t)}</news:title></news:news>${a.i ? `<image:image><image:loc>${esc(gambar(asal, a.i))}</image:loc></image:image>` : ''}</url>`).join('')}</urlset>`);
  }
  if (p === '/video-sitemap.xml') { const l = (await baca(env, 'video/daftar.json', 60))?.a || []; return l.length ? xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">${l.slice(0, 1000).map((v) => `<url><loc>${asal}/video/${v.id}</loc><video:video><video:thumbnail_loc>${esc(v.i ? (v.i.startsWith('/') ? asal + v.i : v.i) : `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}</video:thumbnail_loc><video:title>${esc(v.t)}</video:title><video:description>${esc(String(v.e || v.t).slice(0, 2000))}</video:description><video:player_loc>https://www.youtube.com/embed/${v.id}</video:player_loc>${v.s ? `<video:duration>${Math.round(v.s)}</video:duration>` : ''}<video:publication_date>${iso(v.d)}</video:publication_date></video:video></url>`).join('')}</urlset>`) : null; }
  if (p === '/feed.xml') return rss(env, asal, p, n, await berita(env, bs), bs);
  const f = /^\/feed\/([a-z0-9-]+)\.xml$/.exec(p); if (f) { const c = env.cfg.cats.find((x) => slugify(x) === f[1]); return c ? rss(env, asal, p, `${n} - ${namaKanal(f[1], c, bs)}`, await daftar(env, `kanal/${f[1]}`, (a) => a.c === c, bs), bs) : null; }
  // isi lengkap satu berita sebagai teks polos, untuk autopost (Facebook dan lainnya memuat isi beritanya, bukan hanya tautan)
  const q = /^\/isi\/([a-z0-9-]+)\.json$/.exec(p); if (q) {
    const a = await satu(env, q[1]); if (!a || !tayang(a)) return null;
    const r = teks(JSON.stringify({ id: a.slug, url: `${asal}/berita/${a.slug}`, title: a.t, summary: a.e, content_text: polos(a.body), image: gambar(asal, a.i) || undefined, date_published: iso(a.d), tags: [a.c, ...topikDari(a)], sources: (a.refs || []).map((x) => x.n) }), 'application/json');
    r.headers.set('x-robots-tag', 'noindex'); return r;
  }
  // umpan autopost aisign: gambar JPEG, menu, topik, dan alamat isi lengkap setiap berita
  if (p === '/feed.json') return teks(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: n, home_page_url: `${asal}/`, feed_url: `${asal}/feed.json`, language: 'id', icon: `${asal}/aset/logo.png`, items: (await berita(env)).slice(0, 80).map((a) => ({ id: a.slug, url: `${asal}/berita/${a.slug}`, title: a.t, summary: a.e, ...(a.i ? { image: gambar(asal, a.i) } : {}), date_published: iso(a.d), authors: [{ name: a.by || 'Redaksi' }], tags: [a.c, ...topikDari(a)], _isi: `${asal}/isi/${a.slug}.json` })) }), 'application/feed+json');
  if (p === '/manifest.webmanifest') return teks(JSON.stringify({ id: '/', name: n, short_name: n, description: teksMerek(env.cfg, bs).tagline, lang: BAHASA[bs][0], dir: bs === 'ar' ? 'rtl' : 'ltr', start_url: `${al(bs, '/')}?dari=aplikasi`, scope: '/', display: 'standalone', orientation: 'any', background_color: env.cfg.c1, theme_color: env.cfg.c1, categories: ['news', 'weather'], icons: [{ src: '/aset/ikon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/aset/ikon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/aset/ikon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], related_applications: [{ platform: 'webapp', url: `${asal}/manifest.webmanifest` }, { platform: 'play', id: 'id.mediabahari.app' }], prefer_related_applications: false, shortcuts: [['Terbaru', 'Latest', '/indeks'], ['Terpopuler', 'Most read', '/terpopuler'], ['Info Bahari', 'Sea Info', '/info-bahari'], ['Untuk Anda', 'For you', '/tersimpan']].map(([x, y, j]) => ({ name: pl(bs)(x, y), url: al(bs, j), icons: [{ src: '/aset/ikon-192.png', sizes: '192x192' }] })) }), 'application/manifest+json');
  if (p === '/opensearch.xml') return xml(`<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"><ShortName>${esc(n)}</ShortName><Description>${pl(bs)('Cari berita', 'Search the news')}: ${esc(n)}</Description><InputEncoding>UTF-8</InputEncoding><Image width="48" height="48" type="image/png">${asal}/aset/ikon-48.png</Image><Url type="text/html" template="${asal}${al(bs, '/cari')}?q={searchTerms}"/></OpenSearchDescription>`, 'application/opensearchdescription+xml');
  if (p === '/humans.txt') return teks(`${n}\n${asal}\n${sosial(env.cfg).map((x) => x[2]).join('\n')}\n`);
  return null;
}
/** Kabari Bing, Yandex, dan mesin lain lewat IndexNow (gratis) begitu berita tayang atau berubah. */
export async function kabari(env, asal, kunci, ...l) {
  if (!env.SITUS || !l.some(tayang)) return;
  const judul = Object.fromEntries(await Promise.all(KODE.map(async (k) => [k, new Map((await berita(env, k)).map((a) => [a.slug, a.t]))]))), u = l.filter(tayang).flatMap((a) => adaBahasa(a).map((k) => asal + alBerita(k, a.slug, k && (judul[k].get(a.slug) || (k === 'en' && a.t_en)))));
  await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(asal).host, key: kunci, keyLocation: `${asal}/${kunci}.txt`, urlList: u }), signal: AbortSignal.timeout(5000) }).catch(() => null);
}
