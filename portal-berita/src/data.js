/**
 * Data Media Bahari di R2 (bucket privat DATA), tanpa D1.
 *
 *   a/<slug>.json          berita lengkap; metadata m = ringkasannya
 *   idx/depan.json         { at, a: 240 berita terbaru segala status, u: perubahan berita yang lebih lama, x: yang dihapus }
 *                          diperbarui saat berita ditulis (compare-and-swap), dibersihkan rawat.mjs
 *   idx/kanal|topik|bulan  daftar lengkap, disusun ulang rawat.mjs tiap beberapa jam; idx/topik.json, idx/arsip.json ringkasannya
 *   populer.json           terpopuler hari ini dan sepekan + laju cuplikan hitungan pembaca
 *   info/laut.json         cuaca pelabuhan, peringatan dini (BMKG)
 *   video/daftar.json      video YouTube, ditulis mesin-video/
 *   cfg.json, p/<hal>.json, users.json, k/ kiriman, kf/ foto kiriman, m/ media, v/ hitungan pembaca, poll/, backup/
 *
 * Satu halaman publik hanya membaca satu sampai tiga objek; tidak ada list() saat dibuka pembaca.
 */
import { slugify, topikDari } from './alat.js';
import { aturKanal } from './kanal.js';

export const CATS = ['Nasional', 'Bahari', 'Daerah', 'Layanan Publik', 'Suara Warga', 'Politik', 'Ekonomi', 'Internasional', 'Olahraga', 'Teknologi', 'Gaya Hidup'];
export const key = (s) => `a/${slugify(s)}.json`;
export const match = (etag) => etag ? { etagMatches: etag } : new Headers({ 'if-none-match': '*' });
export const tayang = (a) => a.s === 'published' && !(Date.parse(a.d) > Date.now());
export const terbaru = (a, b) => String(b.d).localeCompare(String(a.d));

/** Baca objek JSON dengan ingatan per isolat: dalam `umur` detik tanpa R2, sesudahnya hanya diurai bila isinya berubah. */
const ingatan = new Map();
export async function baca(env, k, umur = 30) {
  const x = ingatan.get(k);
  if (x && Date.now() - x.at < umur * 1e3) return x.v;
  const o = await env.DATA.get(k, x?.etag ? { onlyIf: { etagDoesNotMatch: x.etag } } : undefined);
  const baru = o && !o.body && x ? { ...x, at: Date.now() } : { v: o ? await o.json() : null, etag: o?.etag, at: Date.now() };
  if (ingatan.size > 60) ingatan.delete(ingatan.keys().next().value);
  ingatan.set(k, baru);
  return baru.v;
}
export const lupakan = (k) => ingatan.delete(k);

/* ── pengaturan dan halaman tetap ── */
/** Isian awal. Semua kolom ini bisa diganti dari portal; yang tersimpan di cfg.json selalu menang. */
export const AWAL = (env) => ({
  name: env.SITE_NAME, tagline: 'Informasi Aktual, Terpercaya dan Inspiratif', brand: 'Semangat Bahari', motto: 'Berani berlayar, jujur mengabarkan', tick: 'Terkini', find: 'Cari berita',
  kaki: 'Portal berita umum Indonesia dengan perhatian khusus pada laut dan masyarakat pesisir.', kaki_en: 'Indonesian news portal with a special eye on the sea and coastal communities.',
  cats: CATS, c1: '#0b2a5b', c2: '#1f8fd1', target: 2, adsense: env.ADSENSE || '', adstxt: '',
  fb: 'https://www.facebook.com/media.bahari', yt: 'https://www.youtube.com/@mediabahari', ig: '', tt: '', ex: '', th: '',
});
export async function pengaturan(env, segar) {
  if (segar) lupakan('cfg.json');
  const c = { ...AWAL(env), ...await baca(env, 'cfg.json') };
  c.name = String(c.name).replace(/media bahri/i, 'Media Bahari'); c.adsense = /^pub-\d{16}$/.test(c.adsense) ? c.adsense : '';
  aturKanal(c.kanal_info);
  return c;
}
/** Akun media sosial yang diisi di portal: [ikon, nama, alamat]. */
export const sosial = (c) => [['fb', 'Facebook', c.fb], ['yt', 'YouTube', c.yt], ['ig', 'Instagram', c.ig], ['tt', 'TikTok', c.tt], ['ex', 'X', c.ex], ['th', 'Threads', c.th]].filter((x) => /^https:\/\//.test(x[2] || ''));
/** Halaman tambahan buatan redaksi: [[slug, nama menu], …]. */
export const halTambahan = (c) => (Array.isArray(c.hal) ? c.hal : []);

/* ── indeks ── */
const DEPAN = 'idx/depan.json', MAKS = 240;
/** Susun indeks dari daftar objek. Hanya saat pertama kali, sebelum rawat.mjs pernah berjalan. */
async function susunAwal(env) {
  const a = []; let cursor;
  do {
    const r = await env.DATA.list({ prefix: 'a/', cursor, include: ['customMetadata'] });
    for (const o of r.objects) a.push({ ...JSON.parse(o.customMetadata?.m || '{}'), slug: o.key.slice(2, -5) });
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  const d = { at: Date.now(), a: a.sort(terbaru).slice(0, MAKS), u: {}, x: {} };
  await env.DATA.put(DEPAN, JSON.stringify(d), { onlyIf: match() }).catch(() => null);
  return d;
}
export const depan = async (env, umur = 10) => await baca(env, DEPAN, umur) || susunAwal(env);
/** Catat perubahan di indeks depan: [[slug, ringkasan], …]; ringkasan null = beritanya dihapus. */
export async function catat(env, ubah) {
  for (let i = 0; i < 7; i += 1) {
    const o = await env.DATA.get(DEPAN);
    if (!o) return void await susunAwal(env);
    const d = await o.json(), kini = Date.now(), kena = new Set(ubah.map(([s]) => s));
    d.a = d.a.filter((x) => !kena.has(x.slug));
    for (const [slug, m] of ubah) { delete d.u[slug]; delete d.x[slug]; if (m) d.a.push({ ...m, slug }); else d.x[slug] = kini; }
    d.a.sort(terbaru);
    for (const x of d.a.splice(MAKS)) if (kena.has(x.slug)) d.u[x.slug] = { ...x, _: kini };
    d.at = kini;
    if (await env.DATA.put(DEPAN, JSON.stringify(d), { onlyIf: { etagMatches: o.etag } })) { lupakan(DEPAN); return; }
    await new Promise((s) => setTimeout(s, 30 * 2 ** i + Math.random() * 50));
  }
}
/** Berita tayang terbaru. */
export const berita = async (env) => (await depan(env)).a.filter(tayang);
/** Daftar lengkap satu kanal, topik, atau bulan: indeks depan (paling segar) disambung berkas susunan rawat.mjs. */
export async function daftar(env, berkas, saring) {
  const [d, lama] = await Promise.all([depan(env), baca(env, `idx/${berkas}.json`, 60)]), ada = new Set(d.a.map((x) => x.slug));
  return [...d.a, ...(lama?.a || []).filter((x) => !ada.has(x.slug) && !d.x[x.slug]).map((x) => d.u[x.slug] || x)].filter((x) => tayang(x) && saring(x)).sort(terbaru);
}

/* ── berita ── */
export async function satu(env, slug) {
  const s = slugify(slug), o = s && await env.DATA.get(key(s));
  return o ? { ...await o.json(), slug: s, etag: o.etag } : null;
}
/** Satu-satunya jalan menulis berita: objeknya, metadatanya, dan indeksnya selalu ikut (tunda = indeksnya dicatat pemanggil sekaligus). */
export async function simpan(env, slug, m, isi, syarat, tunda) {
  const { slug: _, etag: __, ...meta } = m;
  const ok = await env.DATA.put(key(slug), JSON.stringify({ ...meta, ...isi }), { customMetadata: { m: JSON.stringify(meta) }, onlyIf: syarat });
  if (ok && !tunda) await catat(env, [[slugify(slug), meta]]);
  return ok && meta;
}
export async function buang(env, slug) { await env.DATA.delete(key(slug)); await catat(env, [[slugify(slug), null]]); }
/** Pisahkan isi panjang dari ringkasan yang masuk metadata. */
export const pisah = ({ body, body_en, refs, kom, slug, etag, ...m }) => [m, { body, body_en, refs, ...(kom?.length ? { kom } : {}) }];

/** Berita yang paling dekat: topik yang sama didahulukan, lalu kanal yang sama. */
export function terkait(a, semua, n) {
  const t = new Set(topikDari(a));
  return semua.filter((x) => x.slug !== a.slug).map((x, i) => ({ x, n: topikDari(x).filter((y) => t.has(y)).length * 5 + (x.c === a.c ? 2 : 0) - i / 400 })).filter((y) => y.n > 0).sort((p, q) => q.n - p.n).slice(0, n).map((y) => y.x);
}
/** Topik yang sedang ramai: disebut paling banyak di berita tiga hari terakhir. */
export function hangat(semua, n = 10) {
  const m = new Map(), batas = Date.now() - 2592e5;
  for (const a of semua) if (Date.parse(a.d) > batas) for (const t of topikDari(a)) m.set(t, (m.get(t) || 0) + 1);
  return [...m].filter(([, v]) => v > 1).sort((x, y) => y[1] - x[1]).slice(0, n).map(([t]) => t);
}
