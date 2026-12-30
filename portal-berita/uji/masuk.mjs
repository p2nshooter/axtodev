/** Uji serangan terhadap pintu masuk redaksi dan pintu mesin: node buat.mjs && node uji/masuk.mjs. Penyerangnya dianggap sudah membaca seluruh kode ini. */
import { createHmac } from 'node:crypto';
import { R2 } from './r2.mjs';
const { default: situs } = await import('../dist/_worker.js/index.js'), { lupakan } = await import('../dist/_worker.js/data.js');
globalThis.fetch = async () => new Response('tidak ada jaringan saat uji', { status: 503 });
const S = 'https://mediabahari.id', SANDI = 'sandi-uji-12345', DATA = R2(), env = { DATA, SITE_NAME: 'Media Bahari', SITUS: S, ALIHKAN: '1', ADMIN_PASSWORD: SANDI, MESIN: 'tanda-pintu-mesin-untuk-uji-0123456789' };
let gagal = 0, n = 0; const ok = (a, b, c = '') => { n += 1; if (!b) { gagal += 1; console.log('GAGAL', a, c); } };
const asli = Date.now; let geser = 0; Date.now = () => asli() + geser; const maju = (menit) => { geser += menit * 6e4; };
const panggil = async (u, { ip = '198.51.100.1', kuki = '', ...o } = {}) => { const t = [], r = await situs.fetch(new Request(u, { redirect: 'manual', ...o, headers: { ...(o.method === 'POST' && { origin: new URL(u).origin }), 'cf-connecting-ip': ip, ...(kuki && { cookie: kuki }), ...o.headers } }), env, { waitUntil: (x) => t.push(x), passThroughOnException() {} }); await Promise.all(t); return r; };
const pintu = async () => (await panggil(`${S}/api/pintu`, { method: 'POST' })).text();
const kue = (r) => Object.fromEntries(r.headers.getSetCookie().map((c) => { const [k, ...v] = c.split(';')[0].split('='); return [k, `${k}=${v.join('=')}`]; }));
const masuk = async (d, o) => { const r = await panggil(`${S}${await pintu()}/masuk`, { method: 'POST', body: new URLSearchParams(d), ...o }), t = r.status === 303 ? '' : await r.text(); return { s: r.status, t, k: kue(r), ke: r.headers.get('location'), tunggu: /Tunggu (\d+) (menit|jam)/.exec(t)?.slice(1).join(' ') || '' }; };
const PIN = (p, a = 'pemilik', r = 'owner') => ({ peran: r, [`nama_${r}`]: a, sandi: p }), akun = async () => (await DATA.get('users.json')).json(), hmac = (k, v) => createHmac('sha256', k).update(v).digest('base64');
await DATA.put('users.json', JSON.stringify({ pemilik: { n: 'Pemilik Uji', r: 'owner', p: '12345' }, penulis: { n: 'Penulis Uji', r: 'writer', p: '54321' } }));

/* ── kuki dan tanda palsu ── */
let a = await masuk({ sandi: SANDI }); ok('admin utama masuk', a.s === 303 && a.k['__Host-mb'] && a.k['__Host-mbp']); const R = a.ke.split('?')[0], sesiUtama = a.k['__Host-mb'], kenalUtama = a.k['__Host-mbp'];
ok('sesi asli berlaku', (await panggil(S + R, { kuki: sesiUtama })).status === 200);
for (const [nama, k] of [['kata sandi', SANDI], ['kunci kosong', ''], ['tanda mesin', env.MESIN]]) for (const isi of ['|EXP|master', 'sesi||EXP|master', 'sesi||EXP|']) { const exp = Date.now() + 4e7; if (k) ok(`kuki palsu dari ${nama} (${isi}) ditolak`, (await panggil(S + R, { kuki: `__Host-mb=.${exp}.${hmac(k, isi.replace('EXP', exp))}` })).status === 401); }
ok('masa kuki tidak bisa diperpanjang', (await panggil(S + R, { kuki: sesiUtama.replace(/\.(\d+)\./, (_, x) => `.${+x + 1e9}.`) })).status === 401);
ok('kuki tidak bisa dipindah ke akun lain', (await panggil(S + R, { kuki: sesiUtama.replace('__Host-mb=', '__Host-mb=pemilik') })).status === 401);
const mesin = (t, u = 'https://media-bahari.pages.dev/api/mesin') => panggil(u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t !== null && { authorization: t }) }, body: '{"act":"list"}' });
ok('pintu mesin dengan tandanya', (await mesin(`Bearer ${env.MESIN}`)).status === 200); for (const t of [null, '', 'Bearer', 'Bearer ', 'Bearer undefined', 'Bearer null', `Bearer ${env.MESIN}x`, `Bearer ${env.MESIN.slice(0, -1)}`, `Basic ${env.MESIN}`]) ok(`pintu mesin menolak ${t}`, (await mesin(t)).status === 401);
{ const m = env.MESIN; delete env.MESIN; ok('tanpa secret MESIN pintu tertutup', (await mesin('Bearer undefined')).status === 401 && (await mesin(`Bearer ${m}`)).status === 401); env.MESIN = m; }
ok('tanda lama dari kata sandi tidak berlaku', (await mesin(`Bearer ${hmac(SANDI, 'mesin')}`)).status === 401);

/* ── alamat redaksi yang lewat waktu ── */
{
  const D = await pintu(), H = (o) => panggil(`${S}${D}?t=tim`, o); maju(16); let r = await H(); const ke = r.headers.get('location') || '';
  ok('alamat lewat waktu diteruskan ke alamat baru, isinya tetap diminta', r.status === 303 && /^\/[\w-]{64}\?t=tim$/.test(ke) && !ke.startsWith(D) && r.headers.get('cache-control') === 'no-store', `${r.status} ${ke}`);
  r = await panggil(S + ke); let t = await r.text(); ok('yang didapat hanya papan masuk', r.status === 401 && t.includes('Ruang redaksi') && t.includes('name="balik" value="&#63;t=tim"') === false && /name="balik" value="\?t=tim"/.test(t) && !t.includes('Dasbor'));
  r = await panggil(S + ke, { kuki: sesiUtama }); ok('yang masih masuk langsung melihat halamannya', r.status === 200);
  r = await panggil(`${S}${D}/masuk`, { method: 'POST', body: new URLSearchParams({ sandi: SANDI, balik: '?t=tim' }) }); ok('masuk dari papan yang lama terbuka tetap berhasil dan kembali ke tab tadi', r.status === 303 && /^\/[\w-]{64}\?t=tim$/.test(r.headers.get('location')), r.headers.get('location'));
  r = await panggil(`${S}${D}/masuk`, { method: 'POST', body: new URLSearchParams({ sandi: SANDI, balik: '//jahat.contoh/' }) }); ok('tujuan sesudah masuk tidak bisa dibelokkan', r.status === 303 && /^\/[\w-]{64}$/.test(r.headers.get('location')));
  r = await panggil(`${S}${D}/masuk`, { method: 'POST', body: new URLSearchParams({ sandi: 'salah' }), ip: '198.51.100.44' }); ok('alamat lama tidak melewati penjagaan kata sandi', r.status === 401);
  maju(1500); ok('sehari kemudian mati bagi peramban asing', (await H()).status === 404); ok('tetap dikenali di peramban yang pernah masuk', (await H({ kuki: kenalUtama })).status === 303); ok('kuki peramban palsu tidak membukanya', (await H({ kuki: `${kenalUtama.slice(0, -1)}${kenalUtama.endsWith('A') ? 'B' : 'A'}` })).status === 404);
  for (const x of ['A'.repeat(64), D.slice(1, 60) + 'AAAAA', D.slice(1).split('').reverse().join('')]) ok('alamat palsu tetap 404', (await panggil(`${S}/${x}`, { kuki: kenalUtama })).status === 404);
  for (const k of [...DATA.m.keys()].filter((x) => x.startsWith('jaga/'))) await DATA.delete(k);
}

/* ── alamat lain dari situs yang sama ── */
for (const h of ['media-bahari.pages.dev', '0a1b2c3d.media-bahari.pages.dev']) { ok(`${h} tidak menerima kiriman`, (await panggil(`https://${h}/api/pintu`, { method: 'POST' })).status === 404 && (await panggil(`https://${h}/lapor`, { method: 'POST', body: new URLSearchParams({ name: 'x' }) })).status === 404); const r = await panggil(`https://${h}/terbaru`); ok(`${h} mengalihkan pembaca`, r.status === 301 && r.headers.get('location') === `${S}/terbaru`); }

/* ── menebak PIN ── */
maju(20); a = await masuk(PIN('12345')); ok('pemilik masuk', a.s === 303); const kenal = a.k['__Host-mbp'], sesi = a.k['__Host-mb'], RP = a.ke;
ok('tempat percobaan dikembalikan sesudah berhasil', ![...DATA.m.keys()].some((k) => /\/(?:j|p|a|utama)-/.test(k)));
let l = await Promise.all(Array.from({ length: 300 }, (_, i) => masuk(PIN(i === 200 ? '12345' : String(20000 + i)), { ip: `203.0.${i >> 8}.${i & 255}` })));
ok('300 tebakan serentak: PIN yang benar pun tidak lolos sesudah tempatnya habis', l.every((x) => x.s === 401)); ok('paling banyak lima yang diperiksa', l.filter((x) => /sisa \d/.test(x.t)).length <= 4, l.filter((x) => /sisa \d/.test(x.t)).length); ok('akun terkunci', (await akun()).pemilik.lock > Date.now());
a = await masuk(PIN('12345'), { ip: '192.0.2.77' }); ok('peramban lain menunggu', a.s === 401 && /^1[45] menit$/.test(a.tunggu), a.tunggu); a = await masuk(PIN('12345'), { ip: '192.0.2.78', kuki: kenal }); ok('pemilik di ponselnya sendiri tetap masuk', a.s === 303 && !!a.k['__Host-mb']); ok('masuk dari peramban sendiri tidak membuka kunci bagi peretas', (await akun()).pemilik.lock > Date.now());
{ const put = DATA.put; let tulis = 0; DATA.put = (...x) => { tulis += 1; return put.apply(DATA, x); }; for (let i = 0; i < 50; i += 1) await masuk(PIN('99999'), { ip: `192.0.2.${i}` }); ok('pintu tertutup tidak menulis apa pun', tulis === 0, tulis); DATA.put = put; }
const lama = []; for (let putaran = 1; putaran < 9; putaran += 1) { const x = (await akun()).pemilik; maju(Math.ceil((x.lock - Date.now()) / 6e4) + 1); for (let i = 0; i < 5; i += 1) await masuk(PIN('00000'), { ip: `198.18.${putaran}.${i}` }); lama.push(Math.round(((await akun()).pemilik.lock - Date.now()) / 6e4)); }
ok('kunci makin lama: 30 menit sampai sehari', lama.join() === '30,60,120,240,480,960,1440,1440', lama.join());
maju(1441); a = await masuk(PIN('12345'), { ip: '192.0.2.80' }); ok('PIN benar sesudah waktunya', a.s === 303 && !(await akun()).pemilik.tk && !(await akun()).pemilik.lock); ok('jejak percobaan dibersihkan', ![...DATA.m.keys()].some((k) => k.includes('/a-pemilik-') && k.startsWith(`jaga/${new Date(Date.now()).toISOString().slice(0, 10)}/`)));
ok('akun lain tidak ikut terkunci', (await masuk(PIN('54321', 'penulis', 'writer'), { ip: '192.0.2.81' })).s === 303);

/* ── satu jaringan ── */
maju(20); for (let i = 0; i < 5; i += 1) a = await masuk(PIN('11111', 'penulis', 'writer'), { ip: `2001:db8:1:2:${i}::${i}` }); a = await masuk(PIN('12345'), { ip: '2001:db8:1:2:ffff:1:2:3' }); ok('IPv6 dihitung per jaringan', a.s === 401 && a.tunggu !== ''); ok('jaringan IPv6 lain tidak ikut', (await masuk(PIN('12345'), { ip: '2001:db8:1:3::1' })).s === 303);

/* ── peramban yang dikenal ── */
maju(1500); ok('kuki peramban palsu tidak dianggap', (await (async () => { for (let i = 0; i < 5; i += 1) await masuk(PIN('22222'), { ip: `192.0.3.${i}` }); return masuk(PIN('12345'), { ip: '192.0.3.9', kuki: kenal.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) }); })()).s === 401);
ok('kuki peramban akun lain tidak dianggap', (await masuk(PIN('12345'), { ip: '192.0.3.10', kuki: kenalUtama })).s === 401); for (let i = 0; i < 5; i += 1) a = await masuk(PIN('33333'), { ip: '192.0.3.11', kuki: kenal }); ok('peramban sendiri salah lima kali', a.s === 401); a = await masuk(PIN('12345'), { ip: '192.0.3.11', kuki: kenal }); ok('sesudah itu ikut aturan umum', a.s === 401 && a.tunggu !== '');

/* ── kata sandi admin utama ── */
maju(1500); l = await Promise.all(Array.from({ length: 200 }, (_, i) => masuk({ sandi: `tebakan-${i}` }, { ip: `203.1.${i >> 8}.${i & 255}` }))); const cek = l.filter((x) => x.t.includes('Kata sandi salah')).length; ok('dari 200 jaringan paling banyak 60 yang diperiksa per jam', cek <= 60 && l.every((x) => x.s === 401), cek);
a = await masuk({ sandi: SANDI }, { ip: '192.0.4.1' }); ok('pintu umum tertutup', a.s === 401 && a.tunggu !== ''); ok('admin utama di perambannya sendiri tetap masuk', (await masuk({ sandi: SANDI }, { ip: '192.0.4.2', kuki: kenalUtama })).s === 303); maju(61); ok('terbuka lagi sejam kemudian', (await masuk({ sandi: SANDI }, { ip: '192.0.4.3' })).s === 303);

/* ── kata sandi atau PIN diganti: semua sesi lama keluar ── */
a = await masuk({ sandi: SANDI }, { ip: '192.0.5.1' }); let k = a.k['__Host-mb'], r = a.ke.split('?')[0]; ok('sesi baru', (await panggil(S + r, { kuki: k })).status === 200); env.ADMIN_PASSWORD = 'sandi-github-yang-lain'; ok('kata sandi GitHub diganti: sesi lama keluar', (await panggil(S + r, { kuki: k })).status === 401); env.ADMIN_PASSWORD = SANDI;
await panggil(`${S}${r}/akun`, { method: 'POST', kuki: k, body: new URLSearchParams({ act: 'utama', sandi: 'sandi-portal-yang-baru' }) }); ok('kata sandi portal diganti: sesi lama keluar', (await panggil(S + r, { kuki: k })).status === 401); ok('kata sandi portal berlaku', (await masuk({ sandi: 'sandi-portal-yang-baru' }, { ip: '192.0.5.2' })).s === 303);
a = await masuk(PIN('54321', 'penulis', 'writer'), { ip: '192.0.5.3' }); k = a.k['__Host-mb']; r = a.ke; const u = await akun(); u.penulis.p = '67890'; delete u.penulis.h; await DATA.put('users.json', JSON.stringify(u)); lupakan('users.json'); ok('PIN diganti: sesi lama keluar', (await panggil(S + r, { kuki: k })).status === 401); u.penulis.off = true; await DATA.put('users.json', JSON.stringify(u)); lupakan('users.json'); ok('akun yang diblokir tidak bisa masuk', (await masuk(PIN('67890', 'penulis', 'writer'), { ip: '192.0.5.4' })).s === 401);
ok('formulir dari situs lain ditolak', (await panggil(`${S}/api/pintu`, { method: 'POST', headers: { origin: 'https://jahat.contoh' } })).status === 403);
console.log(gagal ? `${gagal} dari ${n} pemeriksaan pintu masuk GAGAL` : `Semua ${n} pemeriksaan pintu masuk lulus`); process.exit(gagal ? 1 : 0);
