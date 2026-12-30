/**
 * Penjagaan pintu masuk redaksi. Kode ini publik, jadi penjagaannya tidak mengandalkan kerahasiaan caranya:
 * 1. Setiap percobaan mengambil satu tempat dengan tulisan „buat sekali" R2. Seribu tebakan yang tiba bersamaan tetap berebut tempat yang sama.
 * 2. Satu jaringan: lima percobaan per 15 menit. Satu akun: lima kali salah menguncinya 15 menit, lalu 30 menit, dan seterusnya sampai sehari.
 *    Kata sandi admin utama: 60 percobaan per jam dari seluruh dunia. Pintu yang sudah tertutup hanya memakai satu bacaan, tidak ada tulisan.
 * 3. Peramban yang pernah berhasil masuk punya lima percobaan sendiri setiap hari yang tidak terpengaruh tebakan orang lain, jadi peretas tidak
 *    bisa mengunci pemiliknya di luar. Sesudah lima itu habis, ia diperlakukan seperti peramban lain.
 */
import { tandaTetap, jaringan, sama } from './kunci.js';

const acak = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n, menitLagi = (t) => Math.max(1, Math.ceil((t - Date.now()) / 6e4));
const urlAman = (s) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Nomor tempat yang didapat, atau -1 bila habis. `sebar`: tempat diambil acak, untuk jumlah besar. */
async function tempat(env, k, maks, sebar) {
  if (!sebar && await env.DATA.head(`${k}-${maks - 1}`)) return -1;
  for (let n = 0; n < (sebar ? 4 : maks); n += 1) { const i = sebar ? acak(maks) : n; if (await env.DATA.put(`${k}-${i}`, '', { onlyIf: new Headers({ 'if-none-match': '*' }) }).catch(() => null)) return i; }
  return -1;
}

const KENAL = /(?:^|; )__Host-mbp=([\w-]{22})\.([a-z0-9_+-]{1,240})\.([\w-]{43})(?:;|$)/;
/** Peramban ini pernah berhasil masuk redaksi? */
export async function peramban(env, req) { const [, id, a, s] = KENAL.exec(req.headers.get('cookie') || '') || []; return id && sama(s, urlAman(await tandaTetap(env, `peramban|${id}|${a}`))) ? { id, a: a.split('+') } : null; }
/** Kuki peramban yang dikenal: tanda acak dan akun yang pernah dibuka di sini, bertanda tangan kunci acak situs. Berlaku 180 hari sejak terakhir masuk. */
async function kenali(env, lama, akun) {
  const id = lama?.id || urlAman(btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))), a = [akun || '_', ...(lama?.a || []).filter((x) => x !== (akun || '_'))].slice(0, 4).join('+').slice(0, 240);
  return `__Host-mbp=${id}.${a}.${urlAman(await tandaTetap(env, `peramban|${id}|${a}`))}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=15552000`;
}

/**
 * Izin mencoba untuk satu akun PIN (k, x), atau admin utama bila k kosong. simpan(): menulis users.json. Hasil:
 * tunggu (menit, 0 = boleh mencoba), sisa (percobaan akun ini sebelum terkunci), kenal, benar() → kuki peramban, dan salah().
 */
export async function izinMasuk(env, req, k, x, simpan) {
  const kini = Date.now(), hari = `jaga/${new Date(kini).toISOString().slice(0, 10)}`, jam = Math.floor(kini / 36e5), w = Math.floor(kini / 9e5), lama = await peramban(env, req), dapat = [], gol = `${hari}/a-${k}-${x?.g || 0}`; // x.g berganti setiap akun terkunci atau PIN-nya disimpan, jadi tempat lama tidak pernah terpakai lagi
  const ambil = async (n, maks, sebar) => { const i = await tempat(env, `${hari}/${n}`, maks, sebar); if (i >= 0) dapat.push(`${hari}/${n}-${i}`); return i >= 0; };
  const kunciAkun = async () => { x.lock = Date.now() + Math.min(9e5 * 2 ** (x.tk || 0), 864e5); x.tk = (x.tk || 0) + 1; x.g = Date.now(); await simpan(); return menitLagi(x.lock); };
  const kenal = !!lama?.a.includes(k || '_') && await ambil(`p-${lama.id}`, 5); let tunggu = 0, ke = -1;
  if (!kenal) {
    const tutup = `${hari}/utama-tutup-${jam}`;
    if (x?.lock > kini) tunggu = menitLagi(x.lock);
    else if (!k && await env.DATA.head(tutup)) tunggu = menitLagi((jam + 1) * 36e5);
    else if (!await ambil(`j-${urlAman(await tandaTetap(env, `masuk|${jaringan(req)}`)).slice(0, 32)}-${w}`, 5)) tunggu = menitLagi((w + 1) * 9e5);
    else if (!k && !await ambil(`utama-${jam}`, 60, true)) { await env.DATA.put(tutup, '').catch(() => null); tunggu = menitLagi((jam + 1) * 36e5); }
    else if (k) { ke = await tempat(env, gol, 5); if (ke < 0) tunggu = await kunciAkun(); }
  }
  return {
    tunggu, kenal, sisa: ke < 0 ? null : 4 - ke,
    async benar() { await Promise.all([...dapat.map((d) => env.DATA.delete(d).catch(() => null)), ...(k && !kenal ? Array.from({ length: 5 }, (_, i) => env.DATA.delete(`${gol}-${i}`).catch(() => null)) : [])]); return kenali(env, lama, k); },
    async salah() { return k && !kenal && ke === 4 ? kunciAkun() : 0; },
  };
}
