/** Uji menu Website artikel: tiket sekali pakai, demo dan live, satu kata sandi untuk semua: node buat.mjs && node uji/situs.mjs */
import { createHash } from 'node:crypto';
import { R2 } from './r2.mjs';
const { default: situs } = await import('../dist/_worker.js/index.js');
globalThis.fetch = async () => new Response('tidak ada jaringan saat uji', { status: 503 });
const S = 'https://mediabahari.id', env = { DATA: R2(), PORTAL: R2(), SITE_NAME: 'Media Bahari', SITUS: S, ADMIN_PASSWORD: 'sandi-uji-12345' };
let gagal = 0, jumlah = 0, kuki = ''; const ok = (n, v, x = '') => { jumlah += 1; if (!v) { gagal += 1; console.log('GAGAL', n, x); } };
const g = async (p, o = {}) => { const t = [], r = await situs.fetch(new Request(S + p, { redirect: 'manual', ...o, headers: { ...(kuki && { cookie: kuki }), ...(o.method === 'POST' && { origin: S }), 'cf-connecting-ip': '10.0.0.7', ...o.headers } }), env, { waitUntil: (x) => t.push(x) }); await Promise.all(t); return r; };
const F = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const isi = async (k) => (await env.PORTAL.get(k))?.json();
const masuk = async (o) => { const pintu = await (await g('/api/pintu', { method: 'POST' })).text(), r = await g(`${pintu}/masuk`, F(o)); kuki = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '); return r.headers.get('location').split('?')[0]; };

const R = await masuk({ sandi: env.ADMIN_PASSWORD }), kirim = (o) => g(`${R}/situs`, F(o)), hal = async () => (await g(`${R}?t=situs`)).text();
await env.PORTAL.put('byodd.de/k/satu.json', '{}', { customMetadata: { t: '2', n: '5' } }); await env.PORTAL.put('byodd.de/p/mira.json', '{}'); await env.PORTAL.put('xko.es/k/dos.json', '{}', { customMetadata: { t: '0', n: '1' } });
let t = await hal(); const alamat = [...t.matchAll(/<li id="s-([^"]+)"/g)].map((x) => x[1]);
ok('halaman dan menu', t.includes('<h1>Website artikel</h1>') && t.includes('?t=situs" aria-current="page"') && !/undefined|NaN|\[object/.test(t)); ok('ke-36 website ada', alamat.length === 36 && new Set(alamat).size === 36); ok('yang punya komentar menunggu di atas', alamat[0] === 'byodd.de' && t.includes('2 komentar menunggu') && t.includes('5 komentar tayang, 1 pembaca'));
ok('bawaan: semua live, sandi belum dipasang', t.includes('0 demo, 36 live') && t.includes('Belum dipasang') && !t.includes('Jadikan live'));

let r = await g(`${R}/situs?h=byodd.de`); const ke = r.headers.get('location') || '', tiket = new URL(ke).searchParams.get('t');
ok('buka admin: tiket di website yang benar', r.status === 303 && ke.startsWith('https://byodd.de/portal/api/admin/tiket?t=') && /^[\w-]{40,60}$/.test(tiket), ke); const x = await isi(`_umum/tiket/${tiket}`); ok('tiketnya dua menit untuk satu website', x.s === 'byodd.de' && x.a > Date.now() + 6e4 && x.a < Date.now() + 121e3);
ok('tiket berbeda tiap kali', (await g(`${R}/situs?h=byodd.de`)).headers.get('location') !== ke); r = await g(`${R}/situs?h=contoh.com`); ok('alamat lain ditolak', !(r.headers.get('location') || '').includes('contoh.com'));

r = await kirim({ act: 'demo', h: 'xko.es' }); t = await hal(); ok('satu website demo', r.status === 303 && r.headers.get('location').endsWith('?t=situs#s-xko.es') && (await isi('_umum/jual.json')).s['xko.es'].m === 'demo' && t.includes('1 demo, 35 live'));
await kirim({ act: 'demo', h: 'semua' }); ok('semua demo', Object.values((await isi('_umum/jual.json')).s).filter((y) => y.m === 'demo').length === 36); await kirim({ act: 'live', h: 'xko.es' }); ok('satu kembali live', (await isi('_umum/jual.json')).s['xko.es'].m === 'live' && (await hal()).includes('35 demo, 1 live')); await kirim({ act: 'live', h: 'semua' }); ok('semua live', (await hal()).includes('0 demo, 36 live'));
ok('alamat dan tombol asing ditolak', (await kirim({ act: 'demo', h: 'contoh.com' })).status === 400 && (await kirim({ act: 'lain', h: 'xko.es' })).status === 400);

const daftar = t.match(/data-sandi-situs="([^"]+)"/)[1].split(' '), k = daftar.map((_, i) => String(i).padStart(43, 'A'));
r = await kirim({ act: 'sandi', k: k.join(' ') }); const a = await isi('_umum/awal.json'); ok('kata sandi dipasang di semua', r.status === 303 && Object.keys(a.s).length === 36 && a.s[daftar[7]] === createHash('sha256').update(`awal|${k[7]}`).digest('hex') && Math.abs(a.v - Date.now()) < 9000); ok('yang disimpan bukan kiriman aslinya', !JSON.stringify(a).includes(k[3])); ok('halamannya bilang terpasang', (await hal()).includes('Terpasang'));
ok('kiriman tidak lengkap ditolak', (await kirim({ act: 'sandi', k: k.slice(1).join(' ') })).status === 400 && (await kirim({ act: 'sandi', k: k.join(' ').replace('A', '<') })).status === 400 && (await isi('_umum/awal.json')).v === a.v);

await env.DATA.put('users.json', JSON.stringify({ 'admin-uji': { n: 'Admin Uji', r: 'admin', p: '13579' } })); kuki = ''; const n0 = env.PORTAL.m.size, R2x = await masuk({ peran: 'admin', nama_admin: 'admin-uji', sandi: '13579' });
ok('admin biasa tidak bisa', !(await (await g(`${R2x}?t=situs`)).text()).includes('Kata sandi untuk semua website') && !((await g(`${R2x}/situs?h=byodd.de`)).headers.get('location') || '').includes('byodd.de') && (await g(`${R2x}/situs`, F({ act: 'demo', h: 'byodd.de' }))).status === 303 && (await isi('_umum/jual.json')).s['byodd.de'].m === 'live'); kuki = '';
await g(`${R}/situs`, F({ act: 'demo', h: 'byodd.de' })); ok('tanpa masuk tidak bisa', (await isi('_umum/jual.json')).s['byodd.de'].m === 'live' && !((await g(`${R}/situs?h=byodd.de`)).headers.get('location') || '').includes('byodd.de') && env.PORTAL.m.size === n0);
console.log(gagal ? `${gagal} dari ${jumlah} gagal` : `website artikel: ${jumlah} pemeriksaan lulus`); process.exit(gagal ? 1 : 0);
