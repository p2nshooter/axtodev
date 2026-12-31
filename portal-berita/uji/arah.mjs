/** Uji direct link: tombol di portal, daftar publiknya, dan penolakan tujuan yang salah atau berputar: node buat.mjs && node uji/arah.mjs */
import { R2 } from './r2.mjs';
const { default: situs } = await import('../dist/_worker.js/index.js');
const { rapikan } = await import('../dist/_worker.js/arah.js'), { lupakan } = await import('../dist/_worker.js/data.js');
globalThis.fetch = async () => new Response('tidak ada jaringan saat uji', { status: 503 });
const S = 'https://mediabahari.id', env = { DATA: R2(), SITE_NAME: 'Media Bahari', SITUS: S, ADMIN_PASSWORD: 'sandi-uji-12345' };
let gagal = 0, jumlah = 0, kuki = ''; const ok = (n, v, x = '') => { jumlah += 1; if (!v) { gagal += 1; console.log('GAGAL', n, x); } };
const g = async (p, o = {}) => { const t = [], r = await situs.fetch(new Request(S + p, { redirect: 'manual', ...o, headers: { ...(kuki && { cookie: kuki }), ...(o.method === 'POST' && { origin: S }), 'cf-connecting-ip': '10.0.0.7', ...o.headers } }), env, { waitUntil: (x) => t.push(x) }); await Promise.all(t); return r; };
const F = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const publik = async () => { lupakan('arah.json'); const r = await g('/arah.json'); const j = await r.json(); return { r, a: j.a, kunci: j.kunci }; };

let x = await publik(); ok('awalnya semua mati', x.r.status === 200 && !Object.keys(x.a).length); ok('awalnya login yapida terkunci', x.kunci === true); ok('boleh dibaca situs lain, sebentar disimpan', x.r.headers.get('access-control-allow-origin') === '*' && x.r.headers.get('cache-control') === 'public, max-age=30');
const pintu = await (await g('/api/pintu', { method: 'POST' })).text(); let r = await g(`${pintu}/masuk`, F({ sandi: env.ADMIN_PASSWORD })); const R = r.headers.get('location').split('?')[0]; kuki = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const kirim = (o) => g(`${R}/arah`, F(o)), hal = async () => (await g(`${R}?t=arah`)).text();
let t = await hal(); ok('halaman terbuka', t.includes('<h1>Direct link</h1>') && t.includes('Semua mati') && ['yapida.sch.id', 'mi.yapida.sch.id', 'mart.yapida.sch.id', 'rubiy.de', 'velnixo.de', 'crone.skin'].every((h) => t.includes(`id="a-${h}"`)) && !/undefined|\[object|NaN/.test(t)); ok('ada di menu', t.includes('?t=arah" aria-current="page"'));

ok('tombol menyalakan login', t.includes('id="kunci"') && t.includes('value="buka"') && !t.includes('value="kunci"'));
r = await kirim({ act: 'buka' }); x = await publik(); t = await hal(); ok('login dinyalakan', r.status === 303 && r.headers.get('location').endsWith('?t=arah#kunci') && x.kunci === false && !Object.keys(x.a).length && t.includes('value="kunci"') && !t.includes('value="buka"'));
await kirim({ act: 'nyala', h: 'ra.yapida.sch.id', ke: 'rubiy.de' }); x = await publik(); ok('direct link tidak mengubah kunci', x.kunci === false && x.a['ra.yapida.sch.id']);
r = await kirim({ act: 'kunci' }); x = await publik(); ok('login dimatikan, direct link tetap', x.kunci === true && x.a['ra.yapida.sch.id']); await kirim({ act: 'mati', h: 'ra.yapida.sch.id' });

r = await kirim({ act: 'nyala', h: 'mi.yapida.sch.id', ke: 'mediabahari.id' }); x = await publik(); ok('mi saja', r.status === 303 && JSON.stringify(x.a) === '{"mi.yapida.sch.id":"https://mediabahari.id/"}', JSON.stringify(x.a));
r = await kirim({ act: 'nyala', h: 'mi.yapida.sch.id', ke: 'http://rubiy.de/werke' }); x = await publik(); ok('ganti tujuan, selalu https', x.a['mi.yapida.sch.id'] === 'https://rubiy.de/werke');
r = await kirim({ act: 'nyala', h: 'rubiy.de', ke: 'https://mi.yapida.sch.id/' }); ok('berputar ditolak', r.status === 400 && (await r.text()).includes('berputar') && !(await publik()).a['rubiy.de']);
r = await kirim({ act: 'nyala', h: 'yapida.sch.id', ke: 'https://www.yapida.sch.id/x' }); ok('tujuan diri sendiri ditolak', r.status === 400);
for (const ke of ['', 'javascript:alert(1)', 'ftp://a.id', 'https://a:b@c.id/', 'https://localhost/', 'https://1.2.3.4/', 'dua kata.id', 'https://a.id:8443/']) ok(`tujuan salah: ${ke}`, (await kirim({ act: 'nyala', h: 'yapida.sch.id', ke })).status === 400 && !rapikan(ke));
r = await kirim({ act: 'nyala', h: 'mediabahari.id', ke: 'https://rubiy.de/' }); ok('hanya alamat di daftar', r.status === 400); r = await kirim({ act: 'nyala', h: 'pmbm.yapida.sch.id', ke: 'https://rubiy.de/' }); ok('meja panitia tidak ikut', r.status === 400);
r = await kirim({ act: 'mati', h: 'mi.yapida.sch.id', ke: '' }); x = await publik(); t = await hal(); ok('dimatikan, tujuannya diingat', !Object.keys(x.a).length && t.includes('value="https://rubiy.de/werke"'));

r = await kirim({ act: 'nyala', g: 'alhuda', ke: 'https://mediabahari.id' }); x = await publik(); ok('semua Alhuda sekaligus', Object.keys(x.a).length === 16 && Object.values(x.a).every((u) => u === 'https://mediabahari.id/') && !x.a['rubiy.de'], Object.keys(x.a).length); ok('kembali ke kelompoknya', r.headers.get('location').endsWith('?t=arah#g-alhuda'));
r = await kirim({ act: 'mati', h: 'ra.yapida.sch.id' }); x = await publik(); ok('satu dimatikan, yang lain tetap', Object.keys(x.a).length === 15 && !x.a['ra.yapida.sch.id']); r = await kirim({ act: 'mati', g: 'alhuda' }); ok('semua dimatikan', !Object.keys((await publik()).a).length);
r = await kirim({ act: 'nyala', g: 'alhuda', ke: 'https://mi.yapida.sch.id/' }); x = await publik(); ok('tujuan di dalam kelompok: alamat itu sendiri tetap terbuka', Object.keys(x.a).length === 15 && !x.a['mi.yapida.sch.id']); await kirim({ act: 'mati', g: 'alhuda' });
r = await kirim({ act: 'nyala', g: 'artikel', ke: 'rubiy.de' }); x = await publik(); ok('semua website artikel', Object.keys(x.a).length === 36 && x.a['velnixo.de'] === 'https://rubiy.de/', Object.keys(x.a).length); await kirim({ act: 'mati', g: 'artikel' });
r = await kirim({ act: 'tambah', h: 'https://Baru.yapida.sch.id/' }); ok('tambah alamat Alhuda', r.status === 303 && (await hal()).includes('id="a-baru.yapida.sch.id"')); ok('alamat luar ditolak', (await kirim({ act: 'tambah', h: 'contoh.com' })).status === 400); await kirim({ act: 'nyala', h: 'baru.yapida.sch.id', ke: 'rubiy.de' }); ok('alamat tambahan menyala', (await publik()).a['baru.yapida.sch.id'] === 'https://rubiy.de/'); await kirim({ act: 'mati', h: 'baru.yapida.sch.id' }); await kirim({ act: 'hapus', h: 'baru.yapida.sch.id' }); ok('baris dihapus', !(await hal()).includes('baru.yapida.sch.id'));

await env.DATA.put('users.json', JSON.stringify({ 'admin-uji': { n: 'Admin Uji', r: 'admin', p: '13579' } })); const utama = kuki; kuki = '';
const p2 = await (await g('/api/pintu', { method: 'POST' })).text(); r = await g(`${p2}/masuk`, F({ peran: 'admin', nama_admin: 'admin-uji', sandi: '13579' })); const R2x = r.headers.get('location').split('?')[0]; kuki = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
await g(`${R2x}/arah`, F({ act: 'buka' })); ok('admin biasa tidak bisa menyalakan login', (await publik()).kunci === true);
r = await g(`${R2x}/arah`, F({ act: 'nyala', h: 'rubiy.de', ke: 'https://mediabahari.id/' })); ok('admin biasa tidak bisa', r.status === 303 && !(await publik()).a['rubiy.de'] && !(await (await g(`${R2x}?t=arah`)).text()).includes('id="a-rubiy.de"')); kuki = '';
r = await g(`${R}/arah`, F({ act: 'nyala', h: 'rubiy.de', ke: 'https://mediabahari.id/' })); ok('tanpa masuk tidak bisa', !(await publik()).a['rubiy.de']); await g(`${R}/arah`, F({ act: 'buka' })); ok('tanpa masuk login tetap mati', (await publik()).kunci === true); kuki = utama;
console.log(gagal ? `${gagal} dari ${jumlah} gagal` : `direct link: ${jumlah} pemeriksaan lulus`); process.exit(gagal ? 1 : 0);
