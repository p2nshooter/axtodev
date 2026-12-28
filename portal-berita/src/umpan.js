/** Berkas untuk mesin pencari, pembaca umpan, dan autopost: robots, peta situs, RSS, JSON Feed, manifest. */
import { esc, slugify, tgl, topikDari, varian } from './alat.js';
import { berita, daftar, baca, satu, tayang, sosial, halTambahan } from './data.js';
import { SIMPAN } from './tata.js';
import { TETAP } from './tetap.js';

const xml = (isi, tipe = 'application/xml') => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${isi}`, { headers: { 'content-type': `${tipe};charset=utf-8`, 'cache-control': SIMPAN, 'x-content-type-options': 'nosniff' } });
const teks = (isi, tipe = 'text/plain') => new Response(isi, { headers: { 'content-type': `${tipe};charset=utf-8`, 'cache-control': SIMPAN, 'x-content-type-options': 'nosniff' } });
const iso = (d) => new Date(d).toISOString();
const gambar = (asal, i) => !i ? '' : i.startsWith('/') ? asal + varian(i, '-og.jpg') : i;
/** Alamat berita dalam peta situs, lengkap dengan padanan bahasanya. */
const urlBerita = (asal, a) => { const id = `${asal}/berita/${a.slug}`, en = `${asal}/en/berita/${a.slug}`, p = a.t_en ? `<xhtml:link rel="alternate" hreflang="id" href="${id}"/><xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="x-default" href="${id}"/>` : '', g = a.i ? `<image:image><image:loc>${esc(gambar(asal, a.i))}</image:loc></image:image>` : ''; return [id, ...(a.t_en ? [en] : [])].map((l) => `<url><loc>${l}</loc><lastmod>${iso(a.up || a.d)}</lastmod>${p}${g}</url>`).join(''); };
const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"';

function rss(env, asal, jalur, judul, l) {
  return xml(`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${esc(judul)}</title><link>${asal}/</link><description>${esc(env.cfg.tagline)}</description><language>id</language><atom:link href="${asal}${jalur}" rel="self" type="application/rss+xml"/>${l[0] ? `<lastBuildDate>${new Date(l[0].d).toUTCString()}</lastBuildDate>` : ''}<image><url>${asal}/aset/logo.png</url><title>${esc(judul)}</title><link>${asal}/</link></image>${l.slice(0, 80).map((a) => `<item><title>${esc(a.t)}</title><link>${asal}/berita/${a.slug}</link><guid isPermaLink="true">${asal}/berita/${a.slug}</guid><pubDate>${new Date(a.d).toUTCString()}</pubDate><dc:creator>${esc(a.by || 'Redaksi')}</dc:creator><category>${esc(a.c)}</category>${topikDari(a).map((t) => `<category>${esc(t)}</category>`).join('')}<description>${esc(a.e)}</description>${a.i ? `<media:content url="${esc(gambar(asal, a.i))}" medium="image" type="image/jpeg" width="1200" height="675"/>` : ''}</item>`).join('')}</channel></rss>`, 'application/rss+xml');
}

export async function umpan(env, asal, p) {
  const n = env.cfg.name;
  if (p === '/ads.txt') { const b = [...(env.cfg.adsense ? [`google.com, ${env.cfg.adsense}, DIRECT, f08c47fec0942fa0`] : []), ...String(env.cfg.adstxt || '').split('\n').map((x) => x.trim()).filter(Boolean)]; return b.length ? teks(`${[...new Set(b)].join('\n')}\n`) : null; }
  if (p === '/robots.txt') return teks(`User-agent: *\nDisallow: /api/\nDisallow: /cari?\nDisallow: /lihat\n\nSitemap: ${asal}/sitemap.xml\nSitemap: ${asal}/news-sitemap.xml\n${(await baca(env, 'video/daftar.json', 60))?.a?.length ? `Sitemap: ${asal}/video-sitemap.xml\n` : ''}`);
  if (p === '/sitemap.xml') {
    const [l, r] = await Promise.all([berita(env), baca(env, 'idx/arsip.json', 300)]), bln = [...new Set([tgl(0, 'iso').slice(0, 7), ...l.map((a) => tgl(a.d, 'iso').slice(0, 7)), ...(r?.b || []).map((x) => x.b)])].sort().reverse();
    return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${asal}/sitemap-halaman.xml</loc>${l[0] ? `<lastmod>${iso(l[0].d)}</lastmod>` : ''}</sitemap>${bln.map((b) => { const t = l.find((a) => tgl(a.d, 'iso').startsWith(b)); return `<sitemap><loc>${asal}/sitemap-berita-${b}.xml</loc>${t ? `<lastmod>${iso(t.up || t.d)}</lastmod>` : ''}</sitemap>`; }).join('')}</sitemapindex>`);
  }
  if (p === '/sitemap-halaman.xml') {
    const [l, r, v] = await Promise.all([berita(env), baca(env, 'idx/topik.json', 300), baca(env, 'video/daftar.json', 60)]), vid = v?.a || [], akhir = (c) => l.find((a) => a.c === c), u = (j, d, en) => `<url><loc>${asal}${j}</loc>${d ? `<lastmod>${iso(d)}</lastmod>` : ''}${en ? `<xhtml:link rel="alternate" hreflang="id" href="${asal}${en[0]}"/><xhtml:link rel="alternate" hreflang="en" href="${asal}${en[1]}"/>` : ''}</url>`, hidup = env.cfg.cats.filter(akhir);
    return xml(`<urlset ${NS}>${u('/', l[0]?.d, ['/', '/en'])}${u('/en', l[0]?.d, ['/', '/en'])}${hidup.map((c) => { const s = slugify(c), d = akhir(c).d, b = [`/${s}`, `/en/${s}`]; return u(b[0], d, b) + u(b[1], d, b); }).join('')}${['/info-bahari', '/indeks', ...(vid.length ? ['/video'] : []), '/terpopuler', '/topik', '/galeri'].map((j) => u(j, l[0]?.d)).join('')}${(r?.a || []).filter((t) => t.n > 2).slice(0, 400).map((t) => u(`/topik/${slugify(t.t)}`, t.d)).join('')}${[...Object.keys(TETAP), ...halTambahan(env.cfg).map((x) => x[0])].map((k) => u(`/${k}`)).join('')}${u('/lapor')}</urlset>`);
  }
  const m = /^\/sitemap-berita-(\d{4}-\d\d)\.xml$/.exec(p); if (m) { const l = await daftar(env, `bulan/${m[1]}`, (a) => tgl(a.d, 'iso').startsWith(m[1])); return l.length || m[1] === tgl(0, 'iso').slice(0, 7) ? xml(`<urlset ${NS}>${l.map((a) => urlBerita(asal, a)).join('')}</urlset>`) : null; }
  if (p === '/news-sitemap.xml') {
    // aturan Google News: hanya berita dua hari terakhir, tanggal tayang pertama, judul tanpa tambahan
    const l = (await berita(env)).filter((a) => Date.now() - Date.parse(a.d) < 1728e5), satu = (a, en) => `<url><loc>${asal}${en ? '/en' : ''}/berita/${a.slug}</loc><news:news><news:publication><news:name>${esc(n)}</news:name><news:language>${en ? 'en' : 'id'}</news:language></news:publication><news:publication_date>${iso(a.d)}</news:publication_date><news:title>${esc(en ? a.t_en : a.t)}</news:title></news:news>${a.i ? `<image:image><image:loc>${esc(gambar(asal, a.i))}</image:loc></image:image>` : ''}</url>`;
    return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${l.map((a) => satu(a) + (a.t_en ? satu(a, true) : '')).join('')}</urlset>`);
  }
  if (p === '/video-sitemap.xml') { const l = (await baca(env, 'video/daftar.json', 60))?.a || []; return l.length ? xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">${l.slice(0, 1000).map((v) => `<url><loc>${asal}/video/${v.id}</loc><video:video><video:thumbnail_loc>${esc(v.i ? (v.i.startsWith('/') ? asal + v.i : v.i) : `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}</video:thumbnail_loc><video:title>${esc(v.t)}</video:title><video:description>${esc(String(v.e || v.t).slice(0, 2000))}</video:description><video:player_loc>https://www.youtube.com/embed/${v.id}</video:player_loc>${v.s ? `<video:duration>${Math.round(v.s)}</video:duration>` : ''}<video:publication_date>${iso(v.d)}</video:publication_date></video:video></url>`).join('')}</urlset>`) : null; }
  if (p === '/feed.xml') return rss(env, asal, p, n, await berita(env));
  const f = /^\/feed\/([a-z0-9-]+)\.xml$/.exec(p); if (f) { const c = env.cfg.cats.find((x) => slugify(x) === f[1]); return c ? rss(env, asal, p, `${n} - ${c}`, (await daftar(env, `kanal/${f[1]}`, (a) => a.c === c))) : null; }
  // isi lengkap satu berita sebagai teks polos, untuk autopost (Facebook dan lainnya memuat isi beritanya, bukan hanya tautan)
  const q = /^\/isi\/([a-z0-9-]+)\.json$/.exec(p); if (q) {
    const a = await satu(env, q[1]); if (!a || !tayang(a)) return null;
    const polos = (t) => String(t || '').split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !/^!\[|^https:\/\/(?:www\.|m\.)?youtu/.test(x)).map((x) => x.replace(/^(?:## |> )/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).join('\n\n'), r = teks(JSON.stringify({ id: a.slug, url: `${asal}/berita/${a.slug}`, title: a.t, summary: a.e, content_text: polos(a.body), image: gambar(asal, a.i) || undefined, date_published: iso(a.d), tags: [a.c, ...topikDari(a)], sources: (a.refs || []).map((x) => x.n) }), 'application/json');
    r.headers.set('x-robots-tag', 'noindex'); return r;
  }
  // umpan autopost aisign: gambar JPEG, menu, topik, dan alamat isi lengkap setiap berita
  if (p === '/feed.json') return teks(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: n, home_page_url: `${asal}/`, feed_url: `${asal}/feed.json`, language: 'id', icon: `${asal}/aset/logo.png`, items: (await berita(env)).slice(0, 80).map((a) => ({ id: a.slug, url: `${asal}/berita/${a.slug}`, title: a.t, summary: a.e, ...(a.i ? { image: gambar(asal, a.i) } : {}), date_published: iso(a.d), authors: [{ name: a.by || 'Redaksi' }], tags: [a.c, ...topikDari(a)], _isi: `${asal}/isi/${a.slug}.json` })) }), 'application/feed+json');
  if (p === '/manifest.webmanifest') return teks(JSON.stringify({ id: '/', name: n, short_name: n, description: env.cfg.tagline, lang: 'id', dir: 'ltr', start_url: '/?dari=aplikasi', scope: '/', display: 'standalone', orientation: 'any', background_color: env.cfg.c1, theme_color: env.cfg.c1, categories: ['news', 'weather'], icons: [{ src: '/aset/ikon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/aset/ikon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/aset/ikon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], shortcuts: [['Bahari', '/bahari'], ['Info Bahari', '/info-bahari'], ['Terpopuler', '/terpopuler'], ['Tersimpan', '/tersimpan']].map(([name, url]) => ({ name, url, icons: [{ src: '/aset/ikon-192.png', sizes: '192x192' }] })) }), 'application/manifest+json');
  if (p === '/opensearch.xml') return xml(`<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"><ShortName>${esc(n)}</ShortName><Description>Cari berita di ${esc(n)}</Description><InputEncoding>UTF-8</InputEncoding><Image width="48" height="48" type="image/png">${asal}/aset/ikon-48.png</Image><Url type="text/html" template="${asal}/cari?q={searchTerms}"/></OpenSearchDescription>`, 'application/opensearchdescription+xml');
  if (p === '/humans.txt') return teks(`${n}\n${asal}\n${sosial(env.cfg).map((x) => x[2]).join('\n')}\n`);
  return null;
}
/** Kabari Bing, Yandex, dan mesin lain lewat IndexNow (gratis) begitu berita tayang atau berubah. */
export async function kabari(env, asal, kunci, ...l) {
  const u = l.filter(tayang).flatMap((a) => [`${asal}/berita/${a.slug}`, ...(a.t_en ? [`${asal}/en/berita/${a.slug}`] : [])]); if (!env.SITUS || !u.length) return;
  await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(asal).host, key: kunci, keyLocation: `${asal}/${kunci}.txt`, urlList: u }), signal: AbortSignal.timeout(5000) }).catch(() => null);
}
