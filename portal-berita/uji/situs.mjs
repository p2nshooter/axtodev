/** Uji menu Website artikel: tiket sekali pakai, demo dan live, satu kata sandi untuk semua: node buat.mjs && node uji/situs.mjs */
import { createHash } from 'node:crypto';
import { R2 } from './r2.mjs';
const { default: situs } = await import('../dist/_worker.js/index.js');
/** Pengganti portal di akun lain: memeriksa tanda tangannya dengan kunci umum situs, lalu mengingat isinya. */
const jauh = { jual: {}, sandi: 0, s: null, tiket: [], mati: false, angka: { 'byodd.de': { t: 2, n: 5, p: 1 }, 'xko.es': { t: 0, n: 1, p: 0 } } }, bita = (t) => Buffer.from(t, 'base64url');
globalThis.fetch = async (u, o) => {
  if (u !== 'https://byodd.de/portal/api/pusat' || jauh.mati) return new Response('tidak ada jaringan saat uji', { status: 503 });
  const [d, ttd] = o.headers['x-portal-pusat'].split('.'), isi = JSON.parse(bita(d)), b = JSON.parse(o.body), k = await crypto.subtle.importKey('raw', bita((await (await g('/kunci-portal.json')).json()).k), { name: 'Ed25519' }, false, ['verify']);
  if (!await crypto.subtle.verify('Ed25519', k, bita(ttd), Buffer.from(d)) || isi.h !== createHash('sha256').update(o.body).digest('hex') || Math.abs(isi.t - Date.now()) > 5000) return new Response('{}', { status: 403 });
  if (b.a === 'angka') return Response.json({ situs: jauh.angka, jual: jauh.jual, sandi: jauh.sandi });
  if (b.a === 'jual') { for (const h of b.h) jauh.jual[h] = { m: b.m }; return Response.json({ ok: true }); }
  if (b.a === 'sandi') { jauh.s = b.s; jauh.sandi = isi.t; return Response.json({ ok: true }); }
  const t = Buffer.from(crypto.getRandomValues(new Uint8Array(33))).toString('base64url'); jauh.tiket.push([b.h, t]); return Response.json({ u: `https://${b.h}/portal/api/admin/tiket?t=${t}` });
};
const S = 'https://mediabahari.id', env = { DATA: R2(), SITE_NAME: 'Media Bahari', SITUS: S, ADMIN_PASSWORD: 'sandi-uji-12345' };
let gagal = 0, jumlah = 0, kuki = ''; const ok = (n, v, x = '') => { jumlah += 1; if (!v) { gagal += 1; console.log('GAGAL', n, x); } };
const g = async (p, o = {}) => { const t = [], r = await situs.fetch(new Request(S + p, { redirect: 'manual', ...o, headers: { ...(kuki && { cookie: kuki }), ...(o.method === 'POST' && { origin: S }), 'cf-connecting-ip': '10.0.0.7', ...o.headers } }), env, { waitUntil: (x) => t.push(x) }); await Promise.all(t); return r; };
const F = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const masuk = async (o) => { const pintu = await (await g('/api/pintu', { method: 'POST' })).text(), r = await g(`${pintu}/masuk`, F(o)); kuki = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '); return r.headers.get('location').split('?')[0]; };

const R = await masuk({ sandi: env.ADMIN_PASSWORD }), kirim = (o) => g(`${R}/situs`, F(o)), hal = async () => (await g(`${R}?t=situs`)).text();
let t = await hal(); const alamat = [...t.matchAll(/<li id="s-([^"]+)"/g)].map((x) => x[1]);
ok('halaman dan menu', t.includes('<h1>Website artikel</h1>') && t.includes('?t=situs" aria-current="page"') && !/undefined|NaN|\[object/.test(t)); ok('ke-36 website ada', alamat.length === 36 && new Set(alamat).size === 36); ok('yang punya komentar menunggu di atas', alamat[0] === 'byodd.de' && t.includes('2 komentar menunggu') && t.includes('5 komentar tayang, 1 pembaca'));
ok('bawaan: semua live, sandi belum dipasang', t.includes('0 demo, 36 live') && t.includes('Belum dipasang') && !t.includes('Jadikan live'));

let r = await g(`${R}/situs?h=byodd.de`); const ke = r.headers.get('location') || '', tiket = new URL(ke).searchParams.get('t');
ok('buka admin: tiket di website yang benar', r.status === 303 && ke.startsWith('https://byodd.de/portal/api/admin/tiket?t=') && /^[\w-]{40,60}$/.test(tiket), ke); ok('tiketnya untuk satu website', jauh.tiket.at(-1)[0] === 'byodd.de' && jauh.tiket.at(-1)[1] === tiket);
ok('tiket berbeda tiap kali', (await g(`${R}/situs?h=byodd.de`)).headers.get('location') !== ke); r = await g(`${R}/situs?h=contoh.com`); ok('alamat lain ditolak', !(r.headers.get('location') || '').includes('contoh.com'));

r = await kirim({ act: 'demo', h: 'xko.es' }); t = await hal(); ok('satu website demo', r.status === 303 && r.headers.get('location').endsWith('?t=situs#s-xko.es') && jauh.jual['xko.es'].m === 'demo' && t.includes('1 demo, 35 live'));
await kirim({ act: 'demo', h: 'semua' }); ok('semua demo', Object.values(jauh.jual).filter((y) => y.m === 'demo').length === 36); await kirim({ act: 'live', h: 'xko.es' }); ok('satu kembali live', jauh.jual['xko.es'].m === 'live' && (await hal()).includes('35 demo, 1 live')); await kirim({ act: 'live', h: 'semua' }); ok('semua live', (await hal()).includes('0 demo, 36 live'));
ok('alamat dan tombol asing ditolak', (await kirim({ act: 'demo', h: 'contoh.com' })).status === 400 && (await kirim({ act: 'lain', h: 'xko.es' })).status === 400);

const daftar = t.match(/data-sandi-situs="([^"]+)"/)[1].split(' '), k = daftar.map((_, i) => String(i).padStart(43, 'A'));
r = await kirim({ act: 'sandi', k: k.join(' ') }); ok('kata sandi dipasang di semua', r.status === 303 && Object.keys(jauh.s).length === 36 && jauh.s[daftar[7]] === createHash('sha256').update(`awal|${k[7]}`).digest('hex')); const v0 = jauh.sandi; ok('yang dikirim bukan kiriman aslinya', !JSON.stringify(jauh.s).includes(k[3])); ok('halamannya bilang terpasang', (await hal()).includes('Terpasang'));
ok('kiriman tidak lengkap ditolak', (await kirim({ act: 'sandi', k: k.slice(1).join(' ') })).status === 400 && (await kirim({ act: 'sandi', k: k.join(' ').replace('A', '<') })).status === 400 && jauh.sandi === v0);
jauh.mati = true; ok('portal tidak menjawab: bilang apa adanya', (await hal()).includes('sedang tidak menjawab') && (await kirim({ act: 'demo', h: 'xko.es' })).status === 400 && !(await g(`${R}/situs?h=byodd.de`)).headers.get('location')?.includes('byodd.de')); jauh.mati = false;
const kunci = await (await g('/kunci-portal.json')).text(); ok('yang tampil hanya kunci umum', /^\{"k":"[\w-]{43}"\}$/.test(kunci) && !(await (await env.DATA.get('kunci/portal.json')).text()).includes('MC4CAQAwBQYDK2Vw'));

await env.DATA.put('users.json', JSON.stringify({ 'admin-uji': { n: 'Admin Uji', r: 'admin', p: '13579' } })); kuki = ''; const n0 = jauh.tiket.length, R2x = await masuk({ peran: 'admin', nama_admin: 'admin-uji', sandi: '13579' });
ok('admin biasa tidak bisa', !(await (await g(`${R2x}?t=situs`)).text()).includes('Kata sandi untuk semua website') && !((await g(`${R2x}/situs?h=byodd.de`)).headers.get('location') || '').includes('byodd.de') && (await g(`${R2x}/situs`, F({ act: 'demo', h: 'byodd.de' }))).status === 303 && jauh.jual['byodd.de'].m === 'live'); kuki = '';
await g(`${R}/situs`, F({ act: 'demo', h: 'byodd.de' })); ok('tanpa masuk tidak bisa', jauh.jual['byodd.de'].m === 'live' && !((await g(`${R}/situs?h=byodd.de`)).headers.get('location') || '').includes('byodd.de') && jauh.tiket.length === n0);
console.log(gagal ? `${gagal} dari ${jumlah} gagal` : `website artikel: ${jumlah} pemeriksaan lulus`); process.exit(gagal ? 1 : 0);
