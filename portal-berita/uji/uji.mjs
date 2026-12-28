/** Uji situs dan ruang redaksi terhadap dist/ dengan R2 di memori: node buat.mjs && node uji/uji.mjs */
import { createHmac } from 'node:crypto';
import { R2 } from './r2.mjs';
const { default: situs } = await import('../dist/_worker.js/index.js');
// peringatan dini BMKG ditirukan: satu masih berlaku, satu sudah lewat; permintaan lain dijawab gagal
const BLN = 'January February March April May June July August September October November December'.split(' '), jamWib = (t) => { const w = new Date(t + 252e5); return `${w.getUTCDate()} ${BLN[w.getUTCMonth()]} ${w.getUTCFullYear()}, ${w.toISOString().slice(11, 16)} WIB`; };
const awasItem = (w, a, b) => `<item><title>Hujan Lebat disertai Petir di ${w}</title><description>Hujan lebat disertai petir akan terjadi pada ${jamWib(a)} di sebagian wilayah ${w}, khususnya di BATU AJI, KEP. SERIBU.\n Kondisi diperkirakan dapat berlangsung hingga ${jamWib(b)}.</description></item>`;
globalThis.fetch = async (u) => String(u).includes('/alerts/nowcast/') ? new Response(`<rss>${awasItem('Kep. Riau', Date.now() - 36e5, Date.now() + 36e5)}${awasItem('Banten', Date.now() - 9e6, Date.now() - 36e5)}</rss>`) : new Response('tidak ada jaringan saat uji', { status: 503 });

const S = 'https://mediabahari.id', DATA = R2(), env = { DATA, SITE_NAME: 'Media Bahari', SITUS: S, ALIHKAN: '1', ADSENSE: 'pub-1234567890123456', ADMIN_PASSWORD: 'sandi-uji-12345' };
let gagal = 0, jumlah = 0, kuki = ''; const ok = (n, v, x = '') => { jumlah += 1; if (!v) { gagal += 1; console.log('GAGAL', n, x); } };
const g = async (p, o = {}) => { const t = [], u = p.startsWith('http') ? p : S + p, r = await situs.fetch(new Request(u, { redirect: 'manual', ...o, headers: { ...(kuki && { cookie: kuki }), ...(o.method === 'POST' && { origin: S }), 'cf-connecting-ip': '10.0.0.1', ...o.headers } }), env, { waitUntil: (x) => t.push(x), passThroughOnException() {} }); await Promise.all(t); const c = r.headers.get('set-cookie'); if (c) { ok('kuki aman', /HttpOnly; Secure; SameSite=Strict; Path=\//.test(c), c.slice(0, 20)); [kuki] = c.split(';'); } return r; };
const F = (o, h) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...h }, body: new URLSearchParams(o).toString() });
const mesin = async (b, p = '', o = {}) => g(`https://media-bahari.pages.dev/api/mesin${p}`, { method: 'POST', body: JSON.stringify(b), ...o, headers: { 'content-type': 'application/json', authorization: `Bearer ${createHmac('sha256', env.ADMIN_PASSWORD).update('mesin').digest('base64')}`, ...o.headers } });

// ── isi contoh lewat pintu mesin ──
const MENU = ['Nasional', 'Bahari', 'Daerah', 'Layanan Publik', 'Suara Warga', 'Politik', 'Ekonomi', 'Internasional', 'Olahraga', 'Teknologi', 'Gaya Hidup'], isi = 'Kapal penumpang Tanjung Priok berangkat tepat waktu menurut Kementerian Perhubungan. '.repeat(24);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let r = await mesin({ act: 'list' }, '', { headers: { authorization: 'Bearer salah' } }); ok('pintu mesin menolak token salah', r.status === 401);
for (let i = 0; i < 26; i += 1) { r = await mesin({ act: 'publish', images: { [`g${i}.webp`]: PNG.toString('base64') }, article: { t: `Kapal penumpang ke-${i} tiba di Pelabuhan Tanjung Priok dengan aman`, e: `Ringkasan berita nomor ${i} tentang kapal penumpang yang tiba di Pelabuhan Tanjung Priok setelah pelayaran panjang.`, t_en: `Passenger ship ${i} arrives safely at Tanjung Priok port`, e_en: `Summary number ${i} about a passenger ship arriving at Tanjung Priok port after a long voyage.`, c: MENU[i % 11], body: `${isi}\n\n## Jadwal\n\n${isi}\n\n- satu\n- dua\n\n## Keselamatan\n\n${isi}\n\n${isi}`, body_en: isi, refs: [{ n: 'Antara', u: `https://www.antaranews.com/berita/${i}` }], i: `/media/g${i}.webp`, s: 'published' } }); ok(`terbit ${i}`, r.status === 200, await r.clone().text()); }
const daftar = await (await mesin({ act: 'list' })).json(); ok('daftar mesin', daftar.length === 26);
const umpan = await (await g('/feed.json')).json(), [{ id: slug }] = umpan.items;

// ── perawat ──
const tua = `log/${1e13 - (Date.now() - 100 * 864e5)}-a`, muda = `log/${1e13 - (Date.now() - 2 * 864e5)}-b`; await DATA.put(tua, ''); await DATA.put(muda, '');
r = await mesin({ act: 'bersih', at: Date.now() }); ok('rapikan catatan lama', r.status === 200 && !DATA.m.has(tua) && DATA.m.has(muda)); await DATA.delete(muda);
r = await mesin({ act: 'kabari', slug: [slug, 'tidak-ada'] }); ok('kabari hanya berita yang tayang', (await r.json()).n === 1);
r = await (await g('/info-bahari')).text(); ok('peringatan dini yang masih berlaku', r.includes('Petir di Kep. Riau') && r.includes('Batu Aji, Kep. Seribu') && !r.includes('di Banten'));

// ── halaman publik ──
r = await (await g('/')).text(); { const id = [...r.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), dua = id.filter((x, i) => id.indexOf(x) !== i), pakai = [...r.matchAll(/<use href="#([^"]+)"/g)].map((x) => x[1]).filter((x) => !id.includes(x)); ok('setiap id hanya sekali', !dua.length, dua.join()); ok('setiap ikon ada', !pakai.length, pakai.join()); ok('tombol menu menunjuk panelnya', /<button[^>]*aria-controls="menu"/.test(r) && /<div id="menu" class="laci"/.test(r)); }
for (const p of ['/', '/en', '/nasional', '/en/bahari', '/topik', '/indeks', '/terpopuler', '/info-bahari', '/galeri', '/cari?q=kapal', '/video', '/lapor', '/tersimpan', '/offline', '/tentang', '/redaksi', '/kontak', '/pedoman-media-siber', '/koreksi', '/kecerdasan-buatan', '/disclaimer', '/syarat', '/privasi', `/berita/${slug}`, `/en/berita/${slug}`, '/tidak-ada']) {
  r = await g(p); const t = await r.text(), h1 = (t.match(/<h1/g) || []).length, desc = /name="description" content="(.*?)"/.exec(t)?.[1] || '', nonce = /nonce-([0-9a-f]+)/.exec(r.headers.get('content-security-policy'))?.[1], ada = p !== '/tidak-ada';
  ok(`${p} status`, r.status === (ada ? 200 : 404), r.status); ok(`${p} satu h1`, h1 === 1, h1); ok(`${p} uraian`, desc.length > 45 && desc.length < 260, desc.length);
  ok(`${p} tanpa sisa kode`, !/undefined|\[object|NaN|\$\{/.test(t.replace(/<script[\s\S]*?<\/script>/g, '')), (t.match(/.{30}(?:undefined|\[object|NaN|\$\{).{30}/) || [''])[0]);
  ok(`${p} tag AdSense`, t.split('name="google-adsense-account" content="ca-pub-1234567890123456"').length === 2); ok(`${p} semua skrip ber-nonce`, [...t.matchAll(/<script(?![^>]*ld\+json)([^>]*)>/g)].every((m) => m[1].includes(`nonce="${nonce}"`)));
  for (const m of t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  if (!ada || /cari|lapor|tersimpan|offline/.test(p)) ok(`${p} tanpa iklan`, !t.includes('adsbygoogle.js')); else if (p !== '/video') ok(`${p} cuplikan AdSense`, t.includes('adsbygoogle.js?client=ca-pub-1234567890123456'));
  if (ada) for (const m of t.matchAll(/(?:href|src)="(\/[^"?#]*)"/g)) if (!/^\/(?:aset|media|feed|manifest|opensearch|sitemap)/.test(m[1]) && m[1].length > 1 && !globalThis.sudah?.has(m[1])) { (globalThis.sudah ||= new Set()).add(m[1]); const x = await g(m[1]); ok(`tautan ${m[1]} di ${p}`, x.status < 400, x.status); }
}
r = await g(`/berita/${slug}`); let t = await r.text(); ok('NewsArticle', t.includes('"@type":"NewsArticle"') && t.includes('hreflang="en"')); ok('disimpan CDN', /max-age=60, stale-while-revalidate/.test(r.headers.get('cache-control')));
ok('ads.txt', await (await g('/ads.txt')).text() === 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
ok('umpan JPEG dan isi', umpan.items.every((i) => /-og\.jpg$/.test(i.image) && i.tags.length && i._isi)); const teks = await (await g(umpan.items[0]._isi)).json(); ok('isi berita polos', teks.content_text.length > 2000 && !/##|\*\*/.test(teks.content_text));
for (const p of ['/robots.txt', '/sitemap.xml', '/sitemap-halaman.xml', '/news-sitemap.xml', '/feed.xml', '/feed/bahari.xml', '/manifest.webmanifest', '/opensearch.xml', '/humans.txt']) { r = await g(p); t = await r.text(); ok(p, r.status === 200 && t.length > 40 && !t.includes('undefined')); }
for (const m of (await (await g('/sitemap.xml')).text()).matchAll(/<loc>(.*?)<\/loc>/g)) ok(`peta ${m[1]}`, (await g(m[1])).status === 200);
ok('gambar kecil', (await g('/media/g1-k.webp')).status === 200); ok('alamat lama pindah', (await g('https://media-bahari.pages.dev/berita/x?a=1')).headers.get('location') === `${S}/berita/x?a=1`);

// ── pintu redaksi tersembunyi ──
r = await g('/admin'); ok('/admin tidak ada', r.status === 404); ok('robots tidak menyebut redaksi', !/admin|redaksi/.test(await (await g('/robots.txt')).text()));
r = await situs.fetch(new Request(`${S}/api/pintu`, { method: 'POST' }), env, {}); ok('pintu menolak asal lain', r.status === 403);
const P = await (await g('/api/pintu', { method: 'POST' })).text(); ok('alamat 64 huruf', /^\/[\w-]{64}$/.test(P)); r = await g(P); t = await r.text(); ok('formulir masuk', r.status === 401 && t.includes(`${P}/masuk`) && /noindex/.test(r.headers.get('x-robots-tag')) && !t.includes('adsbygoogle') && r.headers.get('cache-control') === 'no-store');
const jam = Date.now; Date.now = () => jam() + 16 * 6e4; ok('alamat mati sesudah 15 menit', (await g(P)).status === 404); Date.now = jam;
for (let i = 0; i < 5; i += 1) r = await g(`${P}/masuk`, F({ sandi: 'salah' })); ok('kata sandi salah', (await r.text()).includes('Kata sandi salah'));
r = await g(`${P}/masuk`, F({ sandi: env.ADMIN_PASSWORD })); ok('terkunci sesudah 5 kali', r.status === 401 && (await r.text()).includes('Tunggu 15 menit'));
r = await g(`${P}/masuk`, F({ sandi: env.ADMIN_PASSWORD }, { 'cf-connecting-ip': '10.0.0.2' })); let R = r.headers.get('location').split('?')[0]; ok('masuk admin utama', r.status === 303 && /t=akun$/.test(r.headers.get('location')));
r = await g(`${R}/akun`, F({ act: 'baru', name: 'Pemilik Uji', role: 'owner', pin: '12345' })); ok('buat owner', r.status === 303); await g(`${R}/akun`, F({ act: 'baru', name: 'Penulis Uji', role: 'writer', pin: '54321' }));
await g(`${R}/keluar`, F({})); kuki = '';
r = await g(`${P}/masuk`, F({ peran: 'owner', nama_owner: 'pemilik-uji', sandi: '99999' })); ok('PIN salah', (await r.text()).includes('sisa 4'));
r = await g(`${P}/masuk`, F({ peran: 'owner', nama_owner: 'pemilik-uji', sandi: '12345' })); R = r.headers.get('location'); ok('masuk PIN', r.status === 303 && /^\/[\w-]{64}$/.test(R));
for (const q of ['', '?t=berita', '?t=berita&s=review&c=Bahari&q=kapal', '?t=kiriman', '?t=statistik', '?t=rencana', '?t=halaman', '?t=halaman&h=tentang', '?t=halaman&h=baru', '?t=tampilan', '?t=pengaturan', '?t=akun', '?t=pin', '?e=baru', `?e=${slug}`, `?v=${slug}`]) { r = await g(R + q); t = await r.text(); ok(`portal ${q || 'dasbor'}`, r.status === 200 && !/undefined|\[object|NaN|\$\{/.test(t.replace(/<script[\s\S]*?<\/script>/g, '')), (t.match(/.{30}(?:undefined|\[object|NaN|\$\{).{30}/) || [r.status])[0]); }

// ── menulis, menerbitkan, menarik, menghapus ──
const fd = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) x.set(k, v); return { method: 'POST', body: x }; }, B = { title: 'Berita uji ruang redaksi yang ditulis lewat formulir', by: 'Pemilik Uji', category: 'Bahari', excerpt: 'Ringkasan uji', body: `${isi}\n\n## Subjudul\n\n**tebal** dan [tautan](/tentang)`, status: 'published', refs: 'BMKG | https://www.bmkg.go.id' };
r = await g(`${R}/simpan`, fd(B)); const s = 'berita-uji-ruang-redaksi-yang-ditulis-lewat-formulir'; ok('simpan berita', r.headers.get('location') === `${R}?v=${s}`, r.status); ok('langsung tayang', (await g(`/berita/${s}`)).status === 200 && (await (await g('/bahari')).text()).includes(s));
await g(`${R}/massal`, F({ slug: s, act: 'tarik' })); ok('tarik', (await g(`/berita/${s}`)).status === 404); await g(`${R}/massal`, F({ slug: s, act: 'terbit' })); await g(`${R}/massal`, F({ slug: s, act: 'kanal:Ekonomi' })); ok('pindah menu', (await (await g('/ekonomi')).text()).includes(s));
await g('/lapor', { ...F({ type: 'Komentar', slug: s, name: 'Pembaca', contact: '', text: 'Terima kasih infonya' }) }); const kk = (await DATA.list({ prefix: 'k/' })).objects[0]?.key; ok('komentar masuk', Boolean(kk)); await g(`${R}/kiriman`, F({ id: kk, act: 'tayang' })); ok('komentar tayang', (await (await g(`/berita/${s}`)).text()).includes('Terima kasih infonya'));
await g(`${R}/hapus`, F({ slug: s })); ok('hapus dengan cadangan', (await g(`/berita/${s}`)).status === 404 && [...DATA.m.keys()].some((k) => k.startsWith('backup/') && k.endsWith(`${s}.json`)));

// ── semua pengaturan dinamis ──
const atur = async (o) => { const h = await (await g(`${R}?t=pengaturan`)).text(), b = new URLSearchParams({ etag: /name="etag" value="([^"]*)"/.exec(h)[1] }); for (const m of h.matchAll(/<input[^>]*name="(\w+)"[^>]*value="([^"]*)"/g)) if (m[1] !== 'etag') b.append(m[1], m[2].replace(/&amp;/g, '&')); for (const [k, v] of Object.entries(o)) b.set(k, v); return g(`${R}/pengaturan`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: b.toString() }); };
r = await atur({ name: 'Kabar Laut', email: 'redaksi@contoh.id', ig: 'https://www.instagram.com/contoh', adsense: '', adstxt: 'contoh.com, 123, DIRECT', target: '5' }); ok('simpan pengaturan', r.status === 303, r.status);
t = await (await g('/kontak')).text(); ok('nama, email, dan akun ikut berubah', t.includes('Kabar Laut') && t.includes('redaksi@contoh.id') && t.includes('instagram.com/contoh') && !t.includes('Media Bahari</b>')); t = await (await g('/ads.txt')).text(); ok('AdSense tidak terhapus, baris tambahan ikut', t.includes('pub-1234567890123456') && t.includes('contoh.com, 123, DIRECT'));
r = await g(`${R}/halaman`, F({ slug: 'baru', menu: 'Karier', title: 'Karier di sini', body: 'Lowongan.' })); ok('halaman baru', (await g('/karier')).status === 200 && (await (await g('/')).text()).includes('/karier')); await g(`${R}/halaman`, F({ slug: 'karier', act: 'hapus' })); ok('halaman dihapus', (await g('/karier')).status === 404);
kuki = ''; r = await g(`${P}/masuk`, F({ peran: 'writer', nama_writer: 'penulis-uji', sandi: '54321' })); const W = r.headers.get('location'); r = await g(`${W}?t=pengaturan`); ok('penulis tidak bisa membuka pengaturan', r.status === 303); r = await g(`${W}/simpan`, fd({ ...B, title: 'Tulisan penulis menunggu tinjauan redaksi dulu' })); ok('tulisan penulis menunggu tinjauan', (await g('/berita/tulisan-penulis-menunggu-tinjauan-redaksi-dulu')).status === 404);
kuki = ''; ok('tanpa kuki kembali ke formulir', (await g(R)).status === 401);
console.log(gagal ? `${gagal} dari ${jumlah} pemeriksaan GAGAL` : `Semua ${jumlah} pemeriksaan lulus`); process.exit(gagal ? 1 : 0);
