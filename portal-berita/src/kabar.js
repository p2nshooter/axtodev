/**
 * Notifikasi berita penting (Web Push), gratis dan tanpa akun: pembaca menyalakannya sendiri lewat tombol lonceng, dan mematikannya kapan saja.
 *
 *   kunci/kabar.json   pasangan kunci VAPID buatan situs ini; kunci rahasianya disegel seperti kunci lain (kunci.js)
 *   kabar/<sidik>      satu langganan: metadata { e: alamat kirim dari peramban, b: bahasa }; tanpa nama, tanpa alamat IP
 *   idx/kabar.json     { l: [{ slug, at, n }] yang sudah dikirim, sisa: penanda lembar yang belum selesai dikirim }
 *
 * Pesannya kosong: pekerja layanan (aset/sw.js) mengambil sendiri judulnya dari /kabar.json dalam bahasa pembaca. Sekali jalan paling banyak
 * 40 langganan, karena paket gratis membatasi 50 permintaan keluar; sisanya diteruskan denyut lima menit dan rawat.mjs.
 */
import { json, tgl, varian } from './alat.js';
import { alBerita } from './alamat.js';
import { KODE } from './bahasa.js';
import { berita, baca, lupakan, tayang, depan, match } from './data.js';
import { jaga, sandiData } from './kunci.js';

const KUNCI = 'kunci/kabar.json', CATAT = 'idx/kabar.json', LEMBAR = 40, enc = new TextEncoder();
/** Hanya layanan kirim milik peramban yang dikenal; alamat lain ditolak supaya situs ini tidak bisa disuruh menghubungi server sembarangan. */
const LAYANAN = /^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/;
const b64u = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dari = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));

let pasangan;
async function kunci(env) {
  if (pasangan) return pasangan;
  let o = await env.DATA.get(KUNCI);
  if (!o) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), iv = crypto.getRandomValues(new Uint8Array(12)), isi = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sandiData(env), enc.encode(JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey))));
    await env.DATA.put(KUNCI, JSON.stringify({ p: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), s: `${b64(iv)}.${b64(isi)}` }), { onlyIf: new Headers({ 'if-none-match': '*' }) }).catch(() => null); o = await env.DATA.get(KUNCI);
  }
  const { p, s } = await o.json(), [iv, isi] = s.split('.'), jwk = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dari(iv) }, await sandiData(env), dari(isi))));
  pasangan = { p, s: await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), t: new Map() }; return pasangan;
}
/** Tanda VAPID untuk satu layanan kirim, dipakai ulang selama berlaku. */
async function izin(env, asal, situs) {
  const k = await kunci(env), ada = k.t.get(asal), kini = Math.floor(Date.now() / 1e3); if (ada && ada.exp > kini + 600) return ada.h;
  const exp = kini + 11 * 3600, isi = `${b64u(enc.encode('{"typ":"JWT","alg":"ES256"}'))}.${b64u(enc.encode(JSON.stringify({ aud: asal, exp, sub: situs })))}`, h = `vapid t=${isi}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.s, enc.encode(isi)))}, k=${k.p}`;
  k.t.set(asal, { exp, h }); return h;
}
const sidik = async (e) => b64u(await crypto.subtle.digest('SHA-256', enc.encode(e))).slice(0, 32);
const alamat = (e) => { try { const u = new URL(String(e)); return u.protocol === 'https:' && !u.port && LAYANAN.test(u.hostname) && u.href.length < 1200 ? u : null; } catch { return null; } };

/** GET: kunci umum untuk berlangganan. POST { e, b }: simpan langganan; { e, henti: 1 }: hapus. */
export async function langganan(req, env) {
  if (req.method !== 'POST') return json({ k: (await kunci(env)).p }, 200, { 'cache-control': 'public, max-age=3600' });
  const b = await req.json().catch(() => ({})), u = alamat(b.e); if (!u) return json({ error: 'alamat' }, 400);
  const k = `kabar/${await sidik(u.href)}`; if (b.henti) { await env.DATA.delete(k); return json({ ok: true }); }
  if (!await jaga(env, req, 'kabar', 20)) return json({ error: 'penuh' }, 429);
  await env.DATA.put(k, '', { customMetadata: { e: u.href, b: KODE.includes(b.b) ? b.b : '' } }); return json({ ok: true });
}
/** Berita yang terakhir dikirim, dalam bahasa pembaca: { t, e, u, i, id }. Yang belum ada terjemahannya diganti berita terbaru bahasa itu. */
export async function kabarKini(env, asal, bs) {
  const [d, l] = await Promise.all([baca(env, CATAT, 5), berita(env, bs)]), s = d?.l?.[0]?.slug, a = l.find((x) => x.slug === s) || l[0]; if (!a) return null;
  return { t: a.t, e: a.e, u: alBerita(bs, a.slug, a.t), id: a.slug, ...(a.i ? { i: a.i.startsWith('/') ? asal + varian(a.i, '-og.jpg') : a.i } : {}) };
}
async function catatan(env, ubah) {
  for (let i = 0; i < 5; i += 1) {
    const o = await env.DATA.get(CATAT), d = o ? await o.json() : { l: [] }, r = ubah(d); if (r === false) return d;
    if (await env.DATA.put(CATAT, JSON.stringify(d), { onlyIf: match(o?.etag) })) { lupakan(CATAT); return d; } await new Promise((s) => setTimeout(s, 40 * 2 ** i));
  }
  return null;
}
/** Mulai mengirim satu berita. false bila beritanya tidak tayang atau sudah pernah dikirim. */
export async function mulaiKabar(env, slug, oleh = '') {
  if (!(await depan(env, 0)).a.some((a) => a.slug === slug && tayang(a))) return false; let baru = false;
  await catatan(env, (d) => { if (d.l.some((x) => x.slug === slug)) return false; baru = true; d.l = [{ slug, at: Date.now(), n: 0, ...(oleh ? { o: oleh } : {}) }, ...d.l].slice(0, 200); d.sisa = '-'; return true; });
  return baru;
}
/** Teruskan pengiriman yang belum selesai, satu lembar. → { n, sisa } */
export async function lanjutKabar(env, asal, batas = LEMBAR) {
  const d = await baca(env, CATAT, 0); if (!d?.sisa) return { n: 0, sisa: false };
  const r = await env.DATA.list({ prefix: 'kabar/', limit: batas, cursor: d.sisa === '-' ? undefined : d.sisa, include: ['customMetadata'] }), mati = []; let n = 0;
  await Promise.all(r.objects.map(async (o) => {
    const u = alamat(o.customMetadata?.e); if (!u) return void mati.push(o.key);
    const h = await fetch(u.href, { method: 'POST', headers: { authorization: await izin(env, u.origin, asal), ttl: '14400', urgency: 'normal', 'content-length': '0' }, signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (h?.ok) n += 1; else if (h?.status === 404 || h?.status === 410) mati.push(o.key);
  }));
  if (mati.length) await env.DATA.delete(mati);
  const s = r.truncated ? r.cursor : ''; await catatan(env, (x) => { if (x.l[0]) x.l[0].n = (x.l[0].n || 0) + n; if (s) x.sisa = s; else delete x.sisa; return true; });
  return { n, sisa: !!s };
}
/** Pilih sendiri berita terpenting: paling banyak kabar_hari kali sehari, berjarak empat jam, dan hanya antara pukul 6 dan 21 WIB. → slug atau '' */
export async function kabarOtomatis(env) {
  const batas = env.cfg.kabar_hari ?? 3, jam = +tgl(0, 'jam').slice(0, 2), hari = tgl(0, 'iso'), d = await baca(env, CATAT, 0) || { l: [] }; if (!batas || jam < 6 || jam > 20 || d.sisa) return '';
  if (d.l.filter((x) => tgl(new Date(x.at).toISOString(), 'iso') === hari).length >= batas || Date.now() - (d.l[0]?.at || 0) < 144e5) return '';
  if (!(await env.DATA.list({ prefix: 'kabar/', limit: 1 })).objects.length) return '';
  const sudah = new Set(d.l.map((x) => x.slug)), a = (await berita(env)).filter((x) => Date.now() - Date.parse(x.d) < 216e5 && !sudah.has(x.slug)).sort((x, y) => (y.h ? 50 : 0) + (y.pn || 0) - (x.h ? 50 : 0) - (x.pn || 0))[0];
  return a && await mulaiKabar(env, a.slug) ? a.slug : '';
}
/** Ringkasan untuk portal: jumlah pelanggan dan kiriman terakhir. */
export async function keadaanKabar(env) {
  let n = 0, cursor; const bhs = {}; do { const r = await env.DATA.list({ prefix: 'kabar/', cursor, include: ['customMetadata'] }); for (const o of r.objects) { n += 1; const b = o.customMetadata?.b || 'id'; bhs[b] = (bhs[b] || 0) + 1; } cursor = r.truncated ? r.cursor : undefined; } while (cursor && n < 20000);
  return { n, bhs, l: (await baca(env, CATAT, 5))?.l || [] };
}
