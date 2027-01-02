/**
 * Data Media Bahari di R2 (bucket privat DATA), tanpa D1.
 *
 *   a/<slug>.json          berita lengkap; metadata m = ringkasannya
 *   idx/depan.json         { at, a: 240 berita terbaru segala status, u: perubahan berita yang lebih lama, x: yang dihapus }
 *                          diperbarui saat berita ditulis (compare-and-swap), dibersihkan rawat.mjs
 *   b/<bahasa>/<slug>.json terjemahan es, ar, zh, hi (Inggris ada di dalam a/); metadata m = judul dan ringkasannya
 *   s/<kode>               kosong; metadata p = slug berita pemilik kode itu (alamat.js), untuk membuka alamat berbahasa lain
 *   idx/bhs/<bahasa>.json  { a: { slug: [judul, ringkasan] } } untuk berita terdepan
 *   idx/<bahasa>/kanal|hari|topik/…, idx/<bahasa>/cari.json   daftar lengkap, disusun ulang rawat.mjs; idx/topik.json, idx/arsip.json ringkasannya
 *   populer.json           terpopuler hari ini dan sepekan + laju cuplikan hitungan pembaca
 *   info/laut.json         cuaca pelabuhan, peringatan dini (BMKG)
 *   video/daftar.json      video YouTube, ditulis mesin-video/
 *   kabar/, idx/kabar.json   langganan dan catatan notifikasi (kabar.js) · iklan/   hitungan iklan langsung (iklan.js) · idx/koreksi.json   semua catatan koreksi
 *   k/, es/, ks/, kh/      kiriman pembaca: menunggu, peti es, selesai, keadaannya untuk pengirim (meja.js); kf/ fotonya
 *   cfg.json, p/<hal>.json, users.json, m/ media, v/ hitungan pembaca, poll/, backup/
 *
 * Satu halaman publik hanya membaca satu sampai tiga objek; tidak ada list() saat dibuka pembaca.
 */
import { slugify, topikDari, topikBahasa } from './alat.js';
import { aturKanal } from './kanal.js';
import { aturAlamat, kode, slugU } from './alamat.js';
import { KODE } from './bahasa.js';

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
/** Email redaksi resmi (pemilik, 2 Jan 2027): tampil di halaman Kontak selama kolom emailnya di portal belum diisi dengan alamat lain. */
const SUREL = 'redaksi@mediabahari.id';
/** Alias resmi untuk pembaca dan mitra (pemilik, 2 Jan 2027), diperlakukan sama. Alamat perorangan tidak pernah ditulis di kode. */
const SUREL_INFO = 'info@mediabahari.id', SUREL_BISNIS = 'bisnis@mediabahari.id';
/** Isian awal. Semua kolom ini bisa diganti dari portal; yang tersimpan di cfg.json selalu menang. */
export const AWAL = (env) => ({
  name: env.SITE_NAME, tagline: 'Informasi Aktual, Terpercaya dan Inspiratif', brand: 'Semangat Bahari', motto: 'Berani berlayar, jujur mengabarkan', tick: 'Terkini', find: 'Cari berita',
  tagline_en: 'Timely, Trusted, and Inspiring News', brand_en: 'Spirit of the Sea', motto_en: 'Sail bravely, report honestly', tick_en: 'Latest', find_en: 'Search the news',
  kaki: 'Portal berita umum Indonesia dengan perhatian khusus pada laut dan masyarakat pesisir.', kaki_en: 'News from Indonesia and the world, with a special eye on the sea and coastal communities.',
  cats: CATS, c1: '#0b2a5b', c2: '#1f8fd1', target_hari: 100, kabar_hari: 3, adsense: env.ADSENSE || '', adstxt: '',
  fb: 'https://www.facebook.com/media.bahari', yt: 'https://www.youtube.com/@mediabahari', ig: '', tt: '', ex: '', th: '',
});
export async function pengaturan(env, segar) {
  if (segar) lupakan('cfg.json');
  const c = { ...AWAL(env), ...await baca(env, 'cfg.json') };
  c.email ||= SUREL; c.email_info ||= SUREL_INFO; c.email_bisnis ||= SUREL_BISNIS; c.name = String(c.name).replace(/media bahri/i, 'Media Bahari'); c.adsense = /^pub-\d{16}$/.test(c.adsense) ? c.adsense : '';
  aturKanal(c.kanal_info); aturAlamat(c);
  return c;
}
/** Bagian satu menu dari target berita sehari (pemilik, 29 Des 2026: 100 berita setiap hari). */
export const targetMenu = (c) => Math.max(1, Math.ceil((c.target_hari || 100) / Math.max(1, c.cats.length)));
/** Akun media sosial yang diisi di portal: [ikon, nama, alamat]. */
export const sosial = (c) => [['fb', 'Facebook', c.fb], ['yt', 'YouTube', c.yt], ['ig', 'Instagram', c.ig], ['tt', 'TikTok', c.tt], ['ex', 'X', c.ex], ['th', 'Threads', c.th]].filter((x) => /^https:\/\//.test(x[2] || ''));
/** Halaman tambahan buatan redaksi: [[slug, nama menu, nama Inggris], …]; di bahasa lain hanya yang sudah punya nama dalam bahasa itu. */
export const halTambahan = (c, bs) => { const l = Array.isArray(c.hal) ? c.hal : []; return !bs ? l : bs === 'en' ? l.filter((x) => x[2]).map((x) => [x[0], x[2]]) : []; };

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
/** d.k = { slug: waktu } berita yang berubah dalam dua hari terakhir; salinan CDN-nya dihapus ops/denyut.mjs menurut catatan ini. */
function ubahan(d, slug, kini) { d.k ||= {}; for (const s of slug) d.k[s] = kini; const l = Object.entries(d.k).filter(([, t]) => kini - t < 1728e5).sort((x, y) => y[1] - x[1]).slice(0, 600); d.k = Object.fromEntries(l); }
/** Tandai berita yang tampilannya berubah tanpa beritanya ditulis ulang, misalnya karyanya baru terjual. */
export async function tandaiUbah(env, slug) { for (let i = 0; i < 5; i += 1) { const o = await env.DATA.get(DEPAN); if (!o) return; const d = await o.json(); ubahan(d, [slug], Date.now()); if (await env.DATA.put(DEPAN, JSON.stringify(d), { onlyIf: { etagMatches: o.etag } })) { lupakan(DEPAN); return; } await new Promise((s) => setTimeout(s, 40 * 2 ** i)); } }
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
    ubahan(d, ubah.map(([s]) => s), kini); d.at = kini;
    if (await env.DATA.put(DEPAN, JSON.stringify(d), { onlyIf: { etagMatches: o.etag } })) { lupakan(DEPAN); return; }
    await new Promise((s) => setTimeout(s, 30 * 2 ** i + Math.random() * 50));
  }
}
/* ── bahasa ── */
export const LAIN = KODE.filter((k) => k !== 'en');
/** Bahasa yang siap dibaca: sembilan dari sepuluh berita terdepan sudah ada di dalamnya. Yang belum siap tidak ditawarkan, supaya tidak ada pembaca yang menemukan halaman kosong. */
export async function bahasaSiap(env) {
  const l = (await depan(env, 30)).a.filter(tayang).slice(0, 60);
  return ['', ...KODE.filter((k) => l.filter((a) => (k === 'en' ? a.t_en : a.bh?.includes(k))).length >= l.length * 0.9)];
}
const inggris = (a) => (a.t_en ? { ...a, t: a.t_en, e: a.e_en, tn: a.tn_en } : null);
const PETA = (bs) => `idx/bhs/${bs}.json`;
/** Berita tayang terbaru dalam satu bahasa; hanya yang sudah ada terjemahannya. */
export async function berita(env, bs = '') {
  const l = (await depan(env)).a.filter(tayang); if (!bs) return l;
  if (bs === 'en') return l.map(inggris).filter(Boolean);
  const p = (await baca(env, PETA(bs), 20))?.a || {};
  return l.filter((a) => p[a.slug] && a.bh?.includes(bs)).map((a) => ({ ...a, t: p[a.slug][0], e: p[a.slug][1], tn: p[a.slug][2] }));
}
/** Simpan satu terjemahan dan catat judulnya di peta bahasa itu. */
export async function simpanBahasa(env, bs, slug, m, body) {
  await env.DATA.put(`b/${bs}/${slug}.json`, JSON.stringify({ ...m, body }), { customMetadata: { m: JSON.stringify(m) } });
  for (let i = 0; i < 6; i += 1) {
    const o = await env.DATA.get(PETA(bs)), d = o ? await o.json() : { a: {} }; delete d.a[slug]; d.a[slug] = m.tn?.length ? [m.t, m.e, m.tn] : [m.t, m.e];
    const k = Object.keys(d.a); for (const x of k.slice(0, Math.max(0, k.length - 340))) delete d.a[x];
    if (await env.DATA.put(PETA(bs), JSON.stringify(d), { onlyIf: match(o?.etag) })) { lupakan(PETA(bs)); return true; }
    await new Promise((s) => setTimeout(s, 40 * 2 ** i));
  }
  return false;
}
/** Daftar lengkap satu kanal, hari, topik, atau untuk pencarian: berita terdepan (paling segar) disambung berkas susunan rawat.mjs. */
export async function daftar(env, berkas, saring, bs = '') {
  const [d, segar, lama] = await Promise.all([depan(env), berita(env, bs), baca(env, `idx/${bs || 'id'}/${berkas}.json`, 60)]), ada = new Set(d.a.map((x) => x.slug));
  // d.u: berita lama yang baru saja diubah; judul bahasanya tetap dari berkas sampai rawat berikutnya
  const tua = (lama?.a || []).filter((x) => !ada.has(x.slug) && !d.x[x.slug]).map((x) => { const u = d.u[x.slug]; return !u ? x : !bs ? u : bs === 'en' ? inggris(u) : { ...u, t: x.t, e: x.e, tn: x.tn }; }).filter(Boolean);
  return [...segar, ...tua].filter((x) => tayang(x) && saring(x)).sort(terbaru);
}

/** Semua berita satu hari segala status, untuk ruang redaksi. */
export async function daftarSemua(env, hari) {
  const [d, lama] = await Promise.all([depan(env, 0), baca(env, `idx/semua/${hari}.json`, 30)]), ini = (a) => new Date(Date.parse(a.d) + 252e5).toISOString().startsWith(hari), ada = new Set(d.a.map((x) => x.slug));
  return [...d.a, ...(lama?.a || []).filter((x) => !ada.has(x.slug) && !d.x[x.slug]).map((x) => d.u[x.slug] || x)].filter(ini).sort(terbaru);
}

/* ── berita ── */
/** Satu berita dalam satu bahasa. ada = bahasa yang tersedia ('' = Indonesia). Tanpa terjemahan: null. */
export async function satu(env, slug, bs = '') {
  const s = slugify(slug), o = s && await env.DATA.get(key(s)); if (!o) return null;
  const a = { ...await o.json(), slug: s, etag: o.etag }; a.ada = ['', ...(a.body_en ? ['en'] : []), ...(a.bh || []).filter((k) => LAIN.includes(k))];
  if (!bs) return a;
  const asli = { t0: a.t, e0: a.e };   // judul dan ringkasan Indonesianya, untuk mengenali topiknya
  if (bs === 'en') return a.body_en ? { ...a, ...asli, t: a.t_en, e: a.e_en, tn: a.tn_en, body: a.body_en } : null;
  const b = a.ada.includes(bs) && await env.DATA.get(`b/${bs}/${s}.json`); return b ? { ...a, ...asli, ...await b.json() } : null;
}
/** Satu-satunya jalan menulis berita: objeknya, metadatanya, dan indeksnya selalu ikut (tunda = indeksnya dicatat pemanggil sekaligus). */
export async function simpan(env, slug, m, isi, syarat, tunda) {
  const { slug: _, etag: __, ada: ___, ...meta } = m;
  const ok = await env.DATA.put(key(slug), JSON.stringify({ ...meta, ...isi }), { customMetadata: { m: JSON.stringify(meta) }, onlyIf: syarat });
  // berita baru: catat kodenya, supaya alamat bahasa lain tetap terbuka sesudah beritanya keluar dari daftar terdepan
  if (ok && syarat instanceof Headers) await env.DATA.put(`s/${kode(slugify(slug))}`, '', { customMetadata: { p: slugify(slug) } });
  if (ok && !tunda) await catat(env, [[slugify(slug), meta]]);
  return ok && meta;
}
export async function buang(env, slug) { const s = slugify(slug); await env.DATA.delete([key(s), `s/${kode(s)}`, ...LAIN.map((k) => `b/${k}/${s}.json`)]); await catat(env, [[s, null]]); }
/** Pisahkan isi panjang dari ringkasan yang masuk metadata. */
export const pisah = ({ body, body_en, refs, kom, jl, kor, hj, slug, etag, ada, ...m }) => [m, { body, body_en, refs, ...(jl ? { jl } : {}), ...(kom?.length ? { kom } : {}), ...(kor?.length ? { kor } : {}), ...(hj?.length ? { hj } : {}) }];
/**
 * Catatan koreksi satu berita: { d, j, b, t, t_en }, tersimpan di beritanya (kor) dan di daftar umum idx/koreksi.json. Yang sama persis tidak
 * dicatat dua kali. Pemanggil yang menyimpan beritanya sendiri cukup memakai daftarnya (hanyaDaftar).
 */
export async function koreksi(env, slug, x, hanyaDaftar) {
  const s = slugify(slug), isi = { d: x.d || new Date().toISOString(), j: x.j || 'teks', ...(x.b?.length ? { b: x.b.filter((k) => KODE.includes(k)) } : {}), ...(x.t ? { t: String(x.t).slice(0, 400) } : {}), ...(x.t_en ? { t_en: String(x.t_en).slice(0, 400) } : {}) }, sama = (y) => y.j === isi.j && (y.t || '') === (isi.t || '') && (y.b || []).join() === (isi.b || []).join();
  if (!hanyaDaftar) { const a = await satu(env, s); if (!a) return false; const [m, k] = pisah(a); if (!(k.kor || []).some(sama)) { k.kor = [isi, ...(k.kor || [])].slice(0, 12); if (!await simpan(env, s, m, k, { etagMatches: a.etag })) return false; } }
  for (let i = 0; i < 5; i += 1) {
    const o = await env.DATA.get('idx/koreksi.json'), d = o ? await o.json() : { a: [] }; if (d.a.some((y) => y.slug === s && sama(y))) return true; d.a = [{ slug: s, ...isi }, ...d.a].slice(0, 300);
    if (await env.DATA.put('idx/koreksi.json', JSON.stringify(d), { onlyIf: match(o?.etag) })) { lupakan('idx/koreksi.json'); return true; }
    await new Promise((r) => setTimeout(r, 40 * 2 ** i));
  }
  return false;
}
/** Potongan alamat setiap bahasa selain Inggris, dari judul terjemahannya; disimpan di berita induk (jl) supaya satu halaman cukup membaca satu objek. */
export async function judulLain(env, slug, l) {
  const o = await Promise.all(l.map((k) => env.DATA.head(`b/${k}/${slug}.json`)));
  return Object.fromEntries(l.map((k, i) => [k, slugU(JSON.parse(o[i]?.customMetadata?.m || '{}').t || '', k)]).filter(([, x]) => x));
}
/** Slug berita pemilik sebuah kode alamat: dari daftar terdepan, atau dari catatan s/ untuk berita lama. */
export const dariKode = async (env, k) => (await depan(env)).a.find((a) => kode(a.slug) === k)?.slug || (await env.DATA.head(`s/${k}`))?.customMetadata?.p || '';
/** Topik menurut namanya di alamat bahasa bs. → [slug Indonesianya, nama bakunya] */
export async function dariTopik(env, bs, x) {
  const r = (await baca(env, 'idx/topik.json', 120))?.a || [], cocok = (n) => n && slugU(n, bs) === x;
  let t = r.find((y) => cocok(y.b?.[bs])) || r.find((y) => y.v?.[bs]?.includes(x)); if (t) return slugify(t.t);
  for (const a of await berita(env, bs)) { t = topikBahasa(a, bs).find(([, n]) => cocok(n)); if (t) return t[0]; }
  return '';
}
/** Nama sebuah topik dalam semua bahasa, dari indeks susunan rawat.mjs. */
export const namaTopik = async (env, s) => (await baca(env, 'idx/topik.json', 120))?.a?.find((y) => slugify(y.t) === s)?.b || {};

/** Berita yang paling dekat: topik yang sama didahulukan, lalu kanal yang sama. */
export function terkait(a, semua, n) {
  const t = new Set(topikDari(a));
  return semua.filter((x) => x.slug !== a.slug).map((x, i) => ({ x, n: topikDari(x).filter((y) => t.has(y)).length * 5 + (x.c === a.c ? 2 : 0) - i / 400 })).filter((y) => y.n > 0).sort((p, q) => q.n - p.n).slice(0, n).map((y) => y.x);
}
/** Topik yang sedang ramai: disebut paling banyak di berita tiga hari terakhir. */
export function hangat(semua, n = 10, bs = '') {
  const m = new Map(), batas = Date.now() - 2592e5;
  for (const a of semua) if (Date.parse(a.d) > batas) for (const [s, t] of topikBahasa(a, bs)) { const x = m.get(s) || [t, 0]; x[1] += 1; m.set(s, x); }
  return [...m].filter(([, v]) => v[1] > 1).sort((x, y) => y[1][1] - x[1][1]).slice(0, n).map(([s, [t]]) => [s, t]);
}
