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
export async function tanda(env, v) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(v)))));
}
export const siap = (env) => (env.ADMIN_PASSWORD || '').length >= 8;
/**
 * Alamat ruang redaksi terenkripsi dan selalu berganti (pemilik, 28 Des 2026: „masuk loginya di sembunyikan, make 5x ketuk di
 * hari tgl bln thn paling atas … di encryption jgn /admin“). Lima ketukan pada tanggal meminta /<sandi>: AES-256-GCM berisi batas
 * waktunya. Sandi yang salah atau lewat waktu dijawab 404 biasa, sama seperti halaman yang tidak ada. Penjaga yang sebenarnya
 * tetap PIN dan kata sandi di belakangnya.
 */
export const SANDI = /^\/([\w-]{64})(\/[a-z]+)?$/;
const kunciPintu = async (dasar) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`pintu|${dasar}`)), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function pintu(env, menit) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), isi = crypto.getRandomValues(new Uint8Array(20));
  new DataView(isi.buffer).setUint32(0, Math.ceil(Date.now() / 6e4) + menit);
  const b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunciPintu(await rahasia(env)), isi));
  return `/${btoa(String.fromCharCode(...iv, ...b)).replace(/\+/g, '-').replace(/\//g, '_')}`;
}
export async function bukaPintu(env, sandi) {
  const b = Uint8Array.from(atob(sandi.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  // kunci kedua hanya untuk alamat yang sudah terbuka sebelum 29 Des 2026; boleh dihapus sesudah itu
  for (const dasar of [await rahasia(env), env.ADMIN_PASSWORD]) try {
    return new DataView(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await kunciPintu(dasar), b.slice(12))).getUint32(0) > Date.now() / 6e4;
  } catch { /* bukan kunci ini */ }
  return false;
}
/** Kunci IndexNow: umum, hanya membuktikan bahwa pengirimnya pemilik situs. */
export const kunciIndeks = async (env) => [...atob(await tanda({ ADMIN_PASSWORD: await rahasia(env) }, 'indexnow'))].slice(0, 16).map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
/** Hitungan per koneksi per hari tanpa menyimpan alamat IP: benar selama belum melewati batas. */
export async function jaga(env, req, nama, maks) {
  const k = `jaga/${new Date().toISOString().slice(0, 10)}/${nama}-${(await tanda(env, `jaga|${req.headers.get('cf-connecting-ip')}`)).replace(/\W/g, '').slice(0, 24)}`, n = +((await env.DATA.head(k))?.customMetadata?.n || 0);
  if (n >= maks) return false;
  await env.DATA.put(k, '', { customMetadata: { n: String(n + 1) } }).catch(() => null);
  return true;
}
