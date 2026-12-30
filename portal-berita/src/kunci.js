/**
 * Tanda tangan, alamat redaksi terenkripsi, dan kunci acak situs. ADMIN_PASSWORD (secret) tidak pernah keluar dari Worker, dan tidak
 * dipakai untuk nilai yang terlihat umum: alamat redaksi dan kunci IndexNow memakai kunci acak 32 bita yang dibuat sekali di R2.
 */
const b64 = (u) => btoa(String.fromCharCode(...u));
let acak;
async function rahasia(env) {
  if (acak) return acak;
  const k = 'kunci/situs.txt';
  if (!await env.DATA.head(k)) await env.DATA.put(k, b64(crypto.getRandomValues(new Uint8Array(32))), { onlyIf: new Headers({ 'if-none-match': '*' }) }).catch(() => null);
  acak = await (await env.DATA.get(k)).text(); return acak;
}
/** Kata sandi utama dari GitHub; spasi atau baris baru yang ikut tersalin tidak dihitung. */
export const sandiUtama = (env) => (env.ADMIN_PASSWORD || '').trim();
export async function tanda(env, v) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(sandiUtama(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(v)))));
}
/** Tanda tangan dengan kunci acak situs: PIN dan kata sandi dari portal tetap berlaku walau kata sandi utama di GitHub diganti. */
export const tandaTetap = async (env, v) => tanda({ ADMIN_PASSWORD: await rahasia(env) }, v);
export const siap = (env) => sandiUtama(env).length >= 6;
/** Perbandingan yang lamanya tidak bergantung pada letak bedanya. */
export function sama(a, b) { const e = new TextEncoder(), x = e.encode(String(a ?? '')), y = e.encode(String(b ?? '')); let d = x.length ^ y.length; for (let i = 0; i < x.length; i += 1) d |= x[i] ^ (y[i] ?? 0); return d === 0; }
/**
 * Tanda pintu mesin. Kode ini publik, jadi siapa pun tahu cara tandanya dibuat. Karena itu tandanya tidak pernah diturunkan dari kata sandi yang
 * dipilih orang (bisa ditebak tanpa batas percobaan), melainkan dari secret MESIN 256 bita yang dipasang portal-berita.yml (ops/pintu.sh).
 */
export async function mesinSah(env, req) {
  const t = /^Bearer (\S{20,200})$/.exec(req.headers.get('authorization') || '')?.[1]; if (!t) return false;
  return !!env.MESIN && sama(t, env.MESIN);
}
/** Jaringan pengunjung untuk hitungan percobaan. IPv6 dihitung per /64: satu orang memegang seluruh blok itu dan bisa berganti alamat sesukanya. */
export function jaringan(req) {
  const ip = req.headers.get('cf-connecting-ip') || ''; if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::'), x = a ? a.split(':') : [], y = b ? b.split(':') : []; return [...x, ...Array(b === undefined ? 0 : Math.max(0, 8 - x.length - y.length)).fill('0'), ...y].slice(0, 4).map((z) => (parseInt(z, 16) || 0).toString(16)).join(':');
}
/**
 * Kunci sandi untuk data rahasia di R2 (kunci AI, sambungan media sosial). Kunci induknya dibungkus dua kali, masing-masing dengan secret
 * pemasangan yang berbeda (KUNCI_DATA dan KUNCI_DATA2): bila salah satu secret diganti pemiliknya, bungkus yang lain tetap membuka datanya
 * dan bungkus yang usang diperbarui sendiri. Dengan begitu kunci yang tersimpan tidak hilang lagi karena satu kunci akun berganti.
 */
const INDUK = 'kunci/induk.json';
let induk;
export async function sandiData(env) {
  if (induk && induk.untuk === env.KUNCI_DATA) return induk.k;
  const sidik = (t) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)), aes = (r) => crypto.subtle.importKey('raw', r, 'AES-GCM', false, ['encrypt', 'decrypt']), dari = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const kek = await Promise.all([env.KUNCI_DATA, env.KUNCI_DATA2].map(async (x) => (x ? aes(await sidik(`induk|${x}`)) : null))), o = kek[0] || kek[1] ? await env.DATA.get(INDUK) : null, v = o ? (await o.json()).b || [] : []; let isi = null; const usang = [];
  for (const [i, k] of kek.entries()) if (k) { const [iv, c] = String(v[i] || '').split('.'), r = c ? await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dari(iv) }, k, dari(c)).catch(() => null) : null; if (r) isi ||= new Uint8Array(r); else usang.push(i); }
  if (!isi && o) throw new Error('kunci data tidak terbuka: kedua secret pemasangannya berganti bersamaan');
  isi ||= new Uint8Array(await sidik(`data|${env.KUNCI_DATA || await rahasia(env)}`));
  if (usang.length) { for (const i of usang) { const iv = crypto.getRandomValues(new Uint8Array(12)); v[i] = `${b64(iv)}.${b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek[i], isi)))}`; } await env.DATA.put(INDUK, JSON.stringify({ b: [v[0] || '', v[1] || ''] })); }
  induk = { untuk: env.KUNCI_DATA, k: await aes(isi) }; return induk.k;
}
/**
 * Alamat ruang redaksi terenkripsi dan selalu berganti (pemilik, 28 Des 2026: „masuk loginya di sembunyikan, make 5x ketuk di
 * hari tgl bln thn paling atas … di encryption jgn /admin“). Lima ketukan pada tanggal meminta /<sandi>: AES-256-GCM berisi batas
 * waktunya. Sandi palsu dijawab 404 biasa, sama seperti halaman yang tidak ada. Sandi asli yang lewat waktu diganti alamat baru yang
 * menuju papan masuk (index.js), supaya tab redaksi yang dibiarkan terbuka tidak berakhir di „Halaman tidak ditemukan“. Penjaga yang
 * sebenarnya tetap PIN dan kata sandi di belakangnya.
 */
export const SANDI = /^\/([\w-]{64})(\/[a-z]+)?$/;
const kunciPintu = async (dasar) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`pintu|${dasar}`)), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function pintu(env, menit) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), isi = crypto.getRandomValues(new Uint8Array(20));
  new DataView(isi.buffer).setUint32(0, Math.ceil(Date.now() / 6e4) + menit);
  const b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunciPintu(await rahasia(env)), isi));
  return `/${btoa(String.fromCharCode(...iv, ...b)).replace(/\+/g, '-').replace(/\//g, '_')}`;
}
/** Sisa menit sebuah alamat redaksi: di atas nol masih berlaku, di bawahnya sudah lewat. null: bukan buatan situs ini. */
export async function sisaPintu(env, sandi) {
  try { const b = Uint8Array.from(atob(sandi.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); return new DataView(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await kunciPintu(await rahasia(env)), b.slice(12))).getUint32(0) - Date.now() / 6e4; } catch { return null; }
}
/** Kunci IndexNow: umum, hanya membuktikan bahwa pengirimnya pemilik situs. */
export const kunciIndeks = async (env) => [...atob(await tandaTetap(env, 'indexnow'))].slice(0, 16).map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
/** Hitungan per koneksi per hari tanpa menyimpan alamat IP: benar selama belum melewati batas. */
export async function jaga(env, req, nama, maks) {
  const k = `jaga/${new Date().toISOString().slice(0, 10)}/${nama}-${(await tandaTetap(env, `jaga|${jaringan(req)}`)).replace(/\W/g, '').slice(0, 24)}`, n = +((await env.DATA.head(k))?.customMetadata?.n || 0);
  if (n >= maks) return false;
  await env.DATA.put(k, '', { customMetadata: { n: String(n + 1) } }).catch(() => null);
  return true;
}
