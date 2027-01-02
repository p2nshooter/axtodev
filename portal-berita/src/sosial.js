/**
 * Autopost Media Bahari sendiri (pemilik, 29 Des 2026: „bikin control autopost sendiri aja yg bisa d lihat super admin & owner … ga usah
 * numpang di aisign“). Setiap lima menit jam situs (jam/) memanggil tik(): paling banyak dua kanal yang gilirannya tiba (ditambah kanal „penuh“: MSDIA lima bahasa) memposting satu
 * berita atau satu video. Berita dan videonya sama dengan yang tayang di situs, selalu dengan tautan dan tagar.
 *
 *   pos/atur.json      pengaturan setiap kanal dari portal        pos/keadaan.json   yang sudah diposting, jeda, dan galat terakhir
 *   pos/minta.json     „Kirim sekarang“ dari portal                pos/log.json       240 posting terakhir
 *   Halaman Facebook lain milik pemilik menjadi kanal bernama „f“ dan nomor Halamannya, masing-masing dengan topik dan sakelarnya (topik-fb.js)
 *   kunci/sosial.json  sambungan lewat tombol atau token yang ditempel (Facebook, Instagram, Threads, Pinterest, LinkedIn), terenkripsi; kunci tetap datang dari secret SOSIAL
 *                      juga kunci API Buffer pemilik („buffer“): Pinterest, X, dan LinkedIn ketiga memakai akun mana pun yang punya kanalnya, dan kunci Buffer
 *                      tersendiri untuk TikTok („buffertt“), karena akun Buffer gratis hanya memuat tiga kanal
 *
 * Posting yang tidak pasti gagal dianggap sudah terbit, supaya tidak pernah ganda.
 */
import { berita, baca, lupakan, satu, match } from './data.js';
import { al, alBerita, kode } from './alamat.js';
import { topikBahasa, varian, tgl, wib, slugify } from './alat.js';
import { tutup, buka } from './pena.js';
import { polos } from './umpan.js';
import { namaKanal } from './kanal.js';
import { cocokTopik, kataTopik, aturanTopik, pilihanTopik, TOPIK_AWAL } from './topik-fb.js';

const G = 'https://graph.facebook.com/v26.0', T = 'https://graph.threads.com', PIN = 'https://api.pinterest.com/v5', BUF = 'https://api.buffer.com', TIK = 'https://open.tiktokapis.com/v2';
const ATUR = 'pos/atur.json', KEADAAN = 'pos/keadaan.json', MINTA = 'pos/minta.json', LOG = 'pos/log.json', SAMBUNG = 'kunci/sosial.json';
const JAM = 36e5, HARI = 24 * JAM;

/**
 * maks = posting sehari, jeda = menit antarposting, dari dan sampai = jam WIB, v = video ikut dikirim, puncak = batas aman platformnya.
 * gilir = bahasa yang bergiliran (menggantikan bs): jatah sehari dibagi rata antarbahasa dan disebar rata sepanjang jam kanalnya.
 * tagar = jumlah tagar, ptagar = paling banyak: Instagram dan TikTok menolak lebih dari lima, Threads hanya memakai satu, Facebook menyarankan
 * lima atau kurang, Pinterest paling banyak dua puluh. foto = 1: gambar situs dengan ringkasan utuh dan tautan di komentar pertama.
 */
export const KANAL = {
  fb: { nama: 'Facebook', i: 'fb', akun: 'Halaman Media Bahari', on: 1, bs: '', maks: 60, jeda: 15, dari: 5, sampai: 24, v: 1, puncak: 120, tagar: 5, ptagar: 10, foto: 0, tombol: 'facebook' },
  ig3: { nama: 'Instagram', i: 'ig', akun: '@mediabahari', on: 1, bs: '', maks: 15, jeda: 60, dari: 5, sampai: 24, v: 1, puncak: 45, tagar: 5, ptagar: 5, kunci: 'instagram' },
  ig: { nama: 'Instagram', i: 'ig', akun: '@jurnalseru2an', on: 1, bs: '', maks: 15, jeda: 60, dari: 6, sampai: 23, v: 1, puncak: 45, tagar: 5, ptagar: 5 },
  ig2: { nama: 'Instagram', i: 'ig', akun: '@flagship_2026', on: 1, bs: 'en', maks: 15, jeda: 60, dari: 0, sampai: 24, v: 1, puncak: 45, tagar: 5, ptagar: 5 },
  th: { nama: 'Threads', i: 'th', akun: '', on: 1, bs: 'en', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, tagar: 1, ptagar: 1, tombol: 'threads' },
  th2: { nama: 'Threads', i: 'th', akun: '@jurnalseru2an', on: 1, bs: '', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, tagar: 1, ptagar: 1, kunci: 'threads2' },
  th3: { nama: 'Threads', i: 'th', akun: '@mediabahari', on: 1, bs: '', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, tagar: 1, ptagar: 1, kunci: 'threads3' },
  x: { nama: 'X', i: 'ex', akun: '@media_bahari', on: 1, bs: 'en', maks: 16, jeda: 80, dari: 0, sampai: 24, v: 0, puncak: 30, tagar: 3, ptagar: 5 },
  pin: { nama: 'Pinterest', i: 'pin', akun: '', on: 1, bs: 'en', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 0, puncak: 50, tagar: 10, ptagar: 20, tombol: 'pinterest' },
  // sambungan LinkedIn (pemilik, 30 Des 2026: „biar banyak yg ke posting“): lewat aplikasi LinkedIn sendiri (axto, xaa, dan msdia sejak 2 Jan 2027) dan satu lewat Buffer. Beritanya tidak pernah sama, jadi boleh juga semuanya memakai satu akun
  li: { nama: 'LinkedIn', i: 'li', akun: 'Sambungan pertama', on: 1, bs: 'en', maks: 3, jeda: 240, dari: 8, sampai: 22, v: 0, puncak: 10, tagar: 5, ptagar: 10, tombol: 'linkedin' },
  li2: { nama: 'LinkedIn', i: 'li', akun: 'Sambungan kedua', on: 1, bs: '', maks: 3, jeda: 240, dari: 7, sampai: 21, v: 0, puncak: 10, tagar: 5, ptagar: 10, tombol: 'linkedin2' },
  li3: { nama: 'LinkedIn', i: 'li', akun: 'Lewat Buffer', on: 1, bs: 'en', maks: 3, jeda: 240, dari: 8, sampai: 22, v: 0, puncak: 10, tagar: 5, ptagar: 10 },
  // MSDIA khusus berita (pemilik, 2 Jan 2027): 100 sehari dibagi lima bahasa (20 per bahasa), tanpa bahasa Indonesia, tagarnya diperbanyak. Jatahnya
  // sendiri („penuh“) dan disebar sepanjang hari. Batas resmi LinkedIn 150 posting per akun per hari
  li4: { nama: 'LinkedIn', i: 'li', akun: 'MSDIA, lima bahasa', on: 1, bs: 'en', gilir: ['en', 'es', 'zh', 'ar', 'hi'], maks: 100, jeda: 5, dari: 0, sampai: 24, v: 0, puncak: 145, tagar: 10, ptagar: 10, tombol: 'linkedin3', penuh: 1 },
  tt: { nama: 'TikTok', i: 'tt', akun: '', on: 1, bs: '', maks: 4, jeda: 180, dari: 7, sampai: 22, v: 1, puncak: 10, tagar: 5, ptagar: 5, tombol: 'tiktok' },
};
/** Kanal sebuah Halaman Facebook lain: „f“ dan nomor Halamannya. Mati sampai pemiliknya menyalakannya. */
const LI = /^li\d?$/, HAL = /^f\d{6,20}$/, DASAR_HAL = { nama: 'Facebook', i: 'fb', on: 0, bs: '', jeda: 180, dari: 6, sampai: 22, v: 1, puncak: 12, tagar: 5, ptagar: 10, foto: 1 };
export const halamanTopik = (k) => HAL.test(k);
const kanalHal = (S) => Object.fromEntries(Object.entries(S?.halaman || {}).map(([id, h]) => { const topik = TOPIK_AWAL[id] || ''; return [`f${id}`, { ...DASAR_HAL, akun: h.nama, hlm: id, topik, maks: aturanTopik(topik).maks }]; }));
/** Satu kanal menurut namanya, tetap atau Halaman yang sudah tersambung. */
export async function kanalDari(env, k) { return Object.hasOwn(KANAL, k) ? KANAL[k] : HAL.test(k) ? kanalHal(await bacaSambungan(env))[k] || null : null; }
/** Izin lewat tombol. Alamat kembalinya sudah terdaftar di aplikasi pemilik; aisign.my.id hanya meneruskannya ke situs ini. */
const IZIN = {
  facebook: ['https://www.facebook.com/v26.0/dialog/oauth', `${G}/oauth/access_token`, 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish', 'fbi', 'fbs'],
  threads: ['https://threads.com/oauth/authorize', `${T}/oauth/access_token`, 'threads_basic,threads_content_publish', 'thi', 'ths'],
  linkedin: ['https://www.linkedin.com/oauth/v2/authorization', 'https://www.linkedin.com/oauth/v2/accessToken', 'openid profile w_member_social', 'lii', 'lis'],
  linkedin2: ['https://www.linkedin.com/oauth/v2/authorization', 'https://www.linkedin.com/oauth/v2/accessToken', 'openid profile w_member_social', 'lii2', 'lis2'],
  linkedin3: ['https://www.linkedin.com/oauth/v2/authorization', 'https://www.linkedin.com/oauth/v2/accessToken', 'openid profile w_member_social', 'lii3', 'lis3'],
  pinterest: ['https://www.pinterest.com/oauth/', `${PIN}/oauth/token`, 'boards:read,boards:write,pins:read,pins:write,user_accounts:read', 'pni', 'pns'],
  tiktok: ['https://www.tiktok.com/v2/auth/authorize/', 'https://open.tiktokapis.com/v2/oauth/token/', 'user.info.basic,video.upload', 'tti', 'tts'],
};
/** Izin tambahan supaya tautannya bisa ditaruh di komentar pertama; diminta lewat tombol tersendiri, karena aplikasi Meta yang belum memuatnya menolak seluruh permintaan. */
const IZIN_KOMENTAR = 'pages_manage_engagement,pages_read_user_content';
/** Halaman Media Bahari (facebook.com/media.bahari): nomor Halaman dan nomor profilnya; Halaman lain tidak pernah dipakai. */
const HALAMAN_FB = ['1515930731606160', '61598275736228'], cariHalaman = (l) => l.find((x) => HALAMAN_FB.includes(String(x.id))) || l.find((x) => /^media\s*bahari$/i.test((x.name || '').trim())), 
  // alamat kembali yang terdaftar di aplikasi Meta (pemilik, 29 Des 2026); yang kedua dicoba lewat „Jalur lain“ bila yang pertama ditolak. Sambungan yang diminta diketahui dari state-nya
  JALUR = { facebook: ['instagram', 'facebook'], threads: ['threads', 'instagram'], linkedin: ['axto'], linkedin2: ['xaa'], linkedin3: ['msdia'], pinterest: ['mb', 'en'], tiktok: ['tiktok'] },
  // aplikasi Pinterest, TikTok, dan ketiga aplikasi LinkedIn pemilik mendaftarkan alamat di situs ini sendiri (index.js menangkapnya)
  alamatKembali = (j) => ({ mb: 'https://mediabahari.id/pinterest/callback', en: 'https://mediabahari.id/en', tiktok: 'https://mediabahari.id/tiktok/callback', axto: 'https://mediabahari.id/linked/axto/callback', xaa: 'https://mediabahari.id/linked/xaa/callback', msdia: 'https://mediabahari.id/linked/msdia/callback' })[j] || `https://aisign.my.id/oauth/${j}/callback`;
export const kembaliDari = (p, r = 0) => alamatKembali(JALUR[p][r] || JALUR[p][0]);
const LANJUT = { '': 'Baca selengkapnya di mediabahari.id', en: 'Read the full story at mediabahari.id', es: 'Lea la nota completa en mediabahari.id', zh: '阅读全文：mediabahari.id', ar: 'اقرأ الخبر كاملاً في mediabahari.id', hi: 'पूरी ख़बर पढ़ें: mediabahari.id' };
const TONTON = { '': 'Tonton di mediabahari.id', en: 'Watch at mediabahari.id', es: 'Véalo en mediabahari.id', zh: '观看：mediabahari.id', ar: 'شاهد على mediabahari.id', hi: 'यहाँ देखें: mediabahari.id' };

/** pasti = posting pasti tidak terbit; tunda = istirahatkan kanalnya selama itu; izin = kuncinya ditolak. */
export class Galat extends Error { constructor(p, { pasti = true, tunda = 0, izin = false } = {}) { super(p); Object.assign(this, { pasti, tunda, izin }); } }
const kunciTetap = (env) => { try { return JSON.parse(env.SOSIAL || '{}'); } catch { return {}; } };
async function bacaSambungan(env) { const o = await baca(env, SAMBUNG, 20); if (!o?.e) return {}; try { return JSON.parse(await buka(env, o.e) || '{}'); } catch { return {}; } }
async function tulisSambungan(env, k, v) {
  for (let i = 0; i < 4; i += 1) {
    const o = await env.DATA.get(SAMBUNG), lama = o ? JSON.parse(await buka(env, (await o.json()).e) || '{}') : {}; if (v) lama[k] = v; else delete lama[k];
    if (await env.DATA.put(SAMBUNG, JSON.stringify({ e: await tutup(env, JSON.stringify(lama)) }), { onlyIf: match(o?.etag) })) { lupakan(SAMBUNG); return true; }
  }
  return false;
}
export async function aturan(env, umur = 5, S = null) { const v = (await baca(env, ATUR, umur)) || {}; return Object.fromEntries(Object.entries({ ...KANAL, ...kanalHal(S) }).map(([k, d]) => [k, { ...d, ...(v[k] || {}) }])); }

/* ── jawaban platform ── */
const JENUH = new Set([4, 17, 32, 341, 613, 80001, 80002, 80006, 9007]), TOLAK = new Set([10, 102, 104, 190, 200, 210]);
async function jawab(nama, r, tahap, pasti = true) {
  const j = await r.json().catch(() => ({})), e = j.error || (j.errors?.[0] ? { message: j.errors[0].message } : !r.ok ? { message: j.message || j.error_description || `HTTP ${r.status}` } : null); if (!e) return j;
  const c = typeof e === 'object' ? e.code : 0, pesan = String(e.error_user_msg || e.message || e).slice(0, 180), izin = r.status === 401 || c === 190 || c === 102;
  throw new Galat(`${nama} menolak (${tahap}): ${pesan}`, { pasti: pasti || r.status < 500, izin, tunda: c === 368 ? 12 * JAM : JENUH.has(c) || r.status === 429 ? 3 * JAM : izin || TOLAK.has(c) || r.status === 403 ? 6 * JAM : 0 });
}
const kirimLah = async (nama, f, u, o, tahap) => { let r; try { r = await f(u, o); } catch { throw new Galat(`${nama} tidak menjawab saat ${tahap}`, { pasti: false }); } return jawab(nama, r, tahap, false); };
const isian = (o) => ({ method: 'POST', body: new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''))) });

/* ── teks ── */
const tag = (t) => { const k = String(t || '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' '); return k.map((x) => (k.length > 1 ? x.charAt(0).toUpperCase() + x.slice(1) : x)).join(''); };
/** Tagar luas menurut bahasa; berganti menurut beritanya, supaya tidak selalu sama. */
const LUAS = { '': ['BeritaTerkini', 'BeritaHariIni', 'InfoTerkini', 'KabarHariIni', 'Indonesia'], 
  en: ['News', 'WorldNews', 'NewsToday', 'Indonesia', 'DailyNews', 'InternationalNews', 'CurrentAffairs', 'Asia', 'SoutheastAsia', 'GlobalNews'],
  es: ['Noticias', 'Actualidad', 'NoticiasDelMundo', 'Indonesia', 'NoticiasDeHoy', 'Internacional', 'NoticiasInternacionales', 'Asia', 'ÚltimasNoticias', 'Mundo'],
  zh: ['新闻', '国际新闻', '时事', '印度尼西亚', '今日新闻', '最新消息', '亚洲', '东南亚', '世界', '资讯'],
  ar: ['أخبار', 'أخبارالعالم', 'أخباراليوم', 'إندونيسيا', 'آخرالأخبار', 'أخباردولية', 'آسيا', 'العالم', 'الأخبار', 'جنوبشرقآسيا'],
  hi: ['समाचार', 'ताज़ासमाचार', 'हिंदीसमाचार', 'इंडोनेशिया', 'आजकीखबर', 'विश्वसमाचार', 'अंतरराष्ट्रीयसमाचार', 'एशिया', 'ताज़ाखबर', 'दुनिया'] };
const angkaDari = (t) => [...String(t || '')].reduce((n, h) => (n * 31 + h.codePointAt(0)) % 9973, 7);
/** Campuran tagar tempat atau tokoh, kanal atau topik, dan tagar luas, sampai n. Tagar beritanya sendiri selalu didahulukan. */
function tagarDari(x, n, bs = '', topik = '') {
  const l = LUAS[bs] || LUAS.en, m = angkaDari(x.kode || x.url || x.t), luas = l.map((_, i) => l[(i + m) % l.length]), kanal = x.c && x.c !== 'video' ? [namaKanal(slugify(x.c), x.c, bs)] : [], merek = 'MediaBahari', milik = x.tag || [];
  const dekat = topik ? [...kataTopik(topik, x), ...aturanTopik(topik).tg.map((_, i, a) => a[(i + m) % a.length])] : kanal;
  const urut = topik ? [milik[0], dekat[0], milik[1], luas[0], dekat[1], ...milik.slice(2), ...dekat.slice(2), merek, ...luas.slice(1)] : [merek, milik[0], dekat[0], luas[0], ...milik.slice(1), ...dekat.slice(1), ...luas.slice(1)];
  const lihat = new Set(); return urut.map(tag).filter((t) => t.length > 1 && t.length <= 30 && !lihat.has(t.toLowerCase()) && lihat.add(t.toLowerCase())).slice(0, n).map((t) => `#${t}`).join(' ');
}
const potong = (t, n) => { const h = [...t]; return h.length <= n ? t : `${h.slice(0, n - 1).join('').replace(/[,;:]?\s+\S*$/u, '')}…`; };
/** Paragraf utuh dari isi beritanya, tanpa subjudul, sampai batasnya. */
const petik = (isi, maks, lewati = 0) => { let n = 0; const l = []; for (const p of String(isi || '').split('\n\n').filter((y) => y.length >= 70).slice(lewati)) { if (n + p.length > maks) break; l.push(p); n += p.length + 2; } return l.join('\n\n'); };
/** Panjang menurut X: tautan dihitung 23, dan huruf seperti Mandarin dihitung dua. */
export const bobotX = (t) => [...String(t).replace(/https?:\/\/\S+/g, 'x'.repeat(23))].reduce((n, h) => { const c = h.codePointAt(0); return n + (c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2); }, 0);
const muatX = (t, maks) => { let n = [...t].length; while (n > 1 && bobotX(potong(t, n)) > maks) n -= 1; return potong(t, n); };
const susun = (bagian, maks) => { const ekor = bagian.slice(1).filter(Boolean).join('\n\n'); return [potong(bagian[0], Math.max(40, maks - [...ekor].length - 2)), ekor].filter(Boolean).join('\n\n'); };
/** Keterangan lengkap satu bahan untuk satu kanal. n = jumlah tagar; topik = topik Halamannya; komen = tautannya ditaruh di komentar pertama, jadi teksnya tanpa tautan. */
export function keterangan(k, x, bs, { n: banyak, topik = '', foto = 0, komen = false } = {}) {
  const ajak = (x.video || x.j === 'v' ? TONTON : LANJUT)[bs] || LANJUT.en, isi = (n) => petik(x.isi, n) || x.e, tagar = (l, n) => tagarDari(x, Math.min(banyak || n, n === 1 ? 1 : 30), bs, topik);
  // Halaman topik: dibuka dengan ringkasannya dan melanjutkan paragraf lain, supaya teksnya tidak sama dengan teks di Halaman Media Bahari
  if (HAL.test(k)) return susun([[x.e, petik(x.isi, 1100, 1)].filter(Boolean).join('\n\n'), komen ? '' : ajak, tagar(x.tag, 5)], 4500);
  if (k === 'fb') return susun([`${x.t}\n\n${isi(1500)}`, foto && komen ? '' : ajak, tagar(x.tag, 5)], 5000);
  if (k.startsWith('ig')) return susun([`${x.t}\n\n${isi(1300)}`, ajak, tagar(x.tag, 5)], 2150);
  if (k.startsWith('th')) return susun([[...`${x.t}\n\n${x.e}`].length + [...x.url].length < 440 ? `${x.t}\n\n${x.e}` : x.t, x.url, x.tag.length ? `#${tag(x.tag[0])}` : tagarDari({ ...x, tag: [] }, 1, bs)], 495);
  if (k === 'x') { const ekor = `${x.url}\n\n${tagar(x.tag, 3)}`, sisa = 276 - bobotX(ekor); return `${bobotX(`${x.t}\n\n${x.e}`) <= sisa ? `${x.t}\n\n${x.e}` : muatX(x.t, sisa)}\n\n${ekor}`; }
  if (LI.test(k)) return susun([`${x.t}\n\n${isi(900)}`, x.url, tagar(x.tag, 5)], 2900);
  if (k === 'tt') return susun([`${x.t}\n\n${x.e}`, tagar(x.tag, 5)], 2100);
  return susun([x.e, tagar(x.tag, 10)], 790);
}

/* ── setiap platform: hasil {id, url}, atau {wadah} bila videonya masih diolah ── */
const siapkan = async (periksa, tidur, kali = 9) => { for (let i = 0; i < kali; i += 1) { await tidur(i ? 4000 : 3000); if (await periksa()) return true; } return false; };
async function instagram({ f, tidur, R }, id, x, teks, wadah) {
  const at = R.igt, H = String(at).startsWith('IG') ? 'https://graph.instagram.com/v26.0' : G, w = wadah || (await jawab('Instagram', await f(`${H}/${id}/media`, isian(x.video ? { media_type: 'REELS', video_url: x.video, share_to_feed: 'true', caption: teks, access_token: at } : { image_url: x.gambar, caption: teks, alt_text: x.t.slice(0, 900), access_token: at })), 'media')).id;
  if (x.video && !wadah) return { wadah: w };
  const cek = async () => { const s = await jawab('Instagram', await f(`${H}/${w}?${new URLSearchParams({ fields: 'status_code,status', access_token: at })}`), 'status'); if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Galat(`Instagram menolak medianya: ${String(s.status || s.status_code).slice(0, 160)}`); return s.status_code === 'FINISHED'; };
  if (!(wadah ? await cek() : await siapkan(cek, tidur))) return { wadah: w };
  const { id: pid } = await kirimLah('Instagram', f, `${H}/${id}/media_publish`, isian({ creation_id: w, access_token: at }), 'menerbitkan');
  const l = await f(`${H}/${pid}?${new URLSearchParams({ fields: 'permalink', access_token: at })}`).then((r) => r.json()).catch(() => ({})); return { id: String(pid), url: l.permalink || '' };
}
async function threads({ f, tidur }, at, x, teks, wadah) {
  const w = wadah || (await jawab('Threads', await f(`${T}/v1.0/me/threads`, isian({ ...(x.video ? { media_type: 'VIDEO', video_url: x.video } : { media_type: 'IMAGE', image_url: x.gambar }), alt_text: x.t.slice(0, 900), text: teks, access_token: at })), 'media')).id;
  if (x.video && !wadah) return { wadah: w };
  const cek = async () => { const s = await jawab('Threads', await f(`${T}/v1.0/${w}?${new URLSearchParams({ fields: 'status,error_message', access_token: at })}`), 'status'); if (s.status === 'ERROR' || s.status === 'EXPIRED') throw new Galat(`Threads menolak medianya: ${String(s.error_message || s.status).slice(0, 160)}`); return s.status === 'FINISHED'; };
  if (!(wadah ? await cek() : await siapkan(cek, tidur))) return { wadah: w };
  const { id } = await kirimLah('Threads', f, `${T}/v1.0/me/threads_publish`, isian({ creation_id: w, access_token: at }), 'menerbitkan');
  const l = await f(`${T}/v1.0/${id}?${new URLSearchParams({ fields: 'permalink', access_token: at })}`).then((r) => r.json()).catch(() => ({})); return { id: String(id), url: l.permalink || '' };
}
const tanyaBuffer = (nama, f, tok) => async (query, variables, tahap) => (await kirimLah(nama, f, BUF, { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) }, tahap)).data || {};
/** Kunci Buffer: yang disimpan pemilik di R2 (kunci/sosial.json, „buffer“) dan yang dari pengaturan GitHub. s = asalnya, tidak pernah kuncinya. */
const kunciBuffer = (R, S, urut) => [['r2', S.buffer?.token], ['gh', R.buf]].filter(([, k]) => k).sort((a, b) => urut.indexOf(a[0]) - urut.indexOf(b[0]));
/** Cari kanal layanan itu di akun Buffer mana pun yang kuncinya ada. → {s, o, c} atau null */
async function kanalBuffer(nama, f, R, S, layanan, urut) {
  for (const [s, tok] of kunciBuffer(R, S, urut)) {
    const gql = tanyaBuffer(nama, f, tok), o = (await gql('query { account { organizations { id } } }', {}, 'membaca akun')).account?.organizations?.[0]?.id;
    const l = o ? (await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked metadata { ... on PinterestMetadata { boards { serviceId name } } } } }', { o }, 'membaca akun')).channels || [] : [];
    const c = l.find((y) => y.service === layanan && !y.isDisconnected && !y.isLocked); if (c) return { s, o, c };
  }
  return null;
}
const kunciDari = (R, S, s) => (s === 'r2' ? S.buffer?.token : R.buf);
async function pinLangsung({ f, S, st }, x, teks) {
  const headers = { authorization: `Bearer ${S.pinterest.token}`, 'content-type': 'application/json' };
  if (!st.papan) { const l = await jawab('Pinterest', await f(`${PIN}/boards?page_size=100`, { headers }), 'papan'); st.papan = l.items?.find((y) => /^media bahari$/i.test(String(y.name).trim()))?.id || (await jawab('Pinterest', await f(`${PIN}/boards`, { method: 'POST', headers, body: JSON.stringify({ name: 'Media Bahari', description: 'News from Indonesia and the world, mediabahari.id' }) }), 'papan baru')).id; }
  const p = await kirimLah('Pinterest', f, `${PIN}/pins`, { method: 'POST', headers, body: JSON.stringify({ board_id: st.papan, title: potong(x.t, 98), description: teks, alt_text: potong(x.t, 480), link: x.url, media_source: { source_type: 'image_url', url: x.gambar } }) }, 'membuat pin'); return { id: String(p.id), url: `https://www.pinterest.com/pin/${p.id}/` };
}
/** Pin lewat akun Pinterest yang tersambung di Buffer pemilik (jalur resmi yang sama dengan LinkedIn). */
async function pinBuffer({ f, R, S, st }, x, teks) {
  const belum = () => new Galat('Pinterest belum membuka izin membuat pin untuk aplikasi baru. Sambungkan akun Pinterest di Buffer; sesudah itu pin berangkat sendiri', { tunda: 6 * JAM }); if (!kunciBuffer(R, S, []).length) throw belum();
  if (!st.pb || !kunciDari(R, S, st.pb.s)) {
    const k = await kanalBuffer('Pinterest', f, R, S, 'pinterest', ['r2', 'gh']); if (!k) throw belum(); const papan = k.c.metadata?.boards || [], b = papan.find((y) => /^media bahari$/i.test(String(y.name).trim())) || papan.find((y) => /bahari|news|berita|indonesia|world|ocean/i.test(y.name)) || papan[0];
    if (!b) throw new Galat('Akun Pinterest di Buffer belum punya papan. Buat papan Media Bahari di Pinterest', { tunda: 6 * JAM }); st.pb = { id: k.c.id, o: k.o, b: b.serviceId, s: k.s };
  }
  const tok = kunciDari(R, S, st.pb.s), gql = tanyaBuffer('Pinterest', f, tok);
  const g = await jawab('Pinterest', await f('https://uploads.buffer.com/uploads/url', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json', prefer: 'wait=25' }, body: JSON.stringify({ url: x.gambar, metadata: { filename: x.gambar.split('/').pop(), organizationId: st.pb.o } }) }), 'mengirim gambar'); if (!g.id || g.status === 'processing') throw new Galat('Pinterest: gambarnya belum selesai diambil', { tunda: 10 * 6e4 });
  const h = (await gql('mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id externalLink } } ... on MutationError { message } } }', { input: { channelId: st.pb.id, schedulingType: 'automatic', mode: 'shareNow', text: potong(teks, 480), assets: [{ image: { id: g.id, metadata: { altText: potong(x.t, 480) } } }], metadata: { pinterest: { boardServiceId: st.pb.b, title: potong(x.t, 98), url: x.url } } } }, 'membuat pin')).createPost || {};
  if (!h.post?.id) { delete st.pb; throw new Galat(`Pinterest menolak: ${String(h.message || 'tanpa alasan').slice(0, 180)}`, { tunda: 2 * JAM }); } return { id: String(h.post.id), url: h.post.externalLink || '' };
}
/** Satu posting lewat akun yang tersambung di Buffer. Nomor kanalnya disimpan di st; akun yang disambungkan ulang bernomor baru, jadi yang tidak dikenal dicari sekali lagi. */
async function lewatBuffer({ f, R, S, st }, nama, layanan, urut, isi, saran) {
  for (let ulang = false; ; ulang = true) {
    if (!st.buf || !kunciDari(R, S, st.bs || 'gh')) { const k = await kanalBuffer(nama, f, R, S, layanan, urut); if (!k) { delete st.lewat; throw new Galat(`Akun ${nama} tidak ada di Buffer. ${saran}`, { tunda: 6 * JAM }); } st.buf = k.c.id; st.bs = k.s; }
    const h = (await tanyaBuffer(nama, f, kunciDari(R, S, st.bs || 'gh'))('mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id externalLink } } ... on MutationError { message } } }', { input: { channelId: st.buf, schedulingType: 'automatic', mode: 'shareNow', ...isi } }, 'memposting')).createPost || {};
    if (h.post?.id) { st.lewat = 'buffer'; return { id: String(h.post.id), url: h.post.externalLink || '' }; } const pesan = String(h.message || 'tanpa alasan').slice(0, 180);
    delete st.buf; delete st.bs; if (ulang || !/not found|disconnect/i.test(pesan)) throw new Galat(`${nama} menolak: ${pesan}`, { tunda: 2 * JAM });
  }
}
/**
 * Satu posting di sebuah Halaman Facebook. Bentuk foto: gambar situs dengan ringkasan utuh, video tegak sebagai Reel, dan tautannya di komentar
 * pertama; bentuk lama: kartu tautan. Komentar yang ditolak tidak membatalkan postingnya: sehari itu tautannya kembali ditulis di teksnya.
 */
async function facebook({ f, st, a }, h, x, teks) {
  const minta = (jalur, isi, tahap) => kirimLah('Facebook', f, `${G}/${h.id}/${jalur}`, isian({ ...isi, access_token: h.token }), tahap), komen = a.foto && bisaKomentar(h, st); let id, url;
  if (x.video && x.tegak && a.foto) {
    const mulai = await jawab('Facebook', await f(`${G}/${h.id}/video_reels`, isian({ upload_phase: 'start', access_token: h.token })), 'menyiapkan Reel');
    await jawab('Facebook', await f(mulai.upload_url, { method: 'POST', headers: { authorization: `OAuth ${h.token}`, file_url: x.video } }), 'mengirim Reel');
    const j = await minta('video_reels', { upload_phase: 'finish', video_id: mulai.video_id, video_state: 'PUBLISHED', title: x.t.slice(0, 250), description: teks, is_ai_generated: 'true' }, 'menerbitkan Reel');
    id = String(j.post_id || mulai.video_id); url = `https://www.facebook.com/reel/${mulai.video_id}`;
  } else if (x.video) {
    id = String((await minta('videos', { file_url: x.video, title: x.t.slice(0, 250), description: komen ? teks : `${teks}\n\n${x.url}` }, 'mengirim video')).id); url = `https://www.facebook.com/${h.id}/videos/${id}`;
  } else {
    const j = a.foto ? await minta('photos', { url: x.gambar, caption: teks, alt_text_custom: x.t.slice(0, 900) }, 'memposting foto') : await minta('feed', { message: teks, link: x.url }, 'memposting');
    id = String(j.post_id || j.id); url = `https://www.facebook.com/${id}`;
  }
  if (komen) { const r = await f(`${G}/${id}/comments`, isian({ message: `${KOMENTAR[a.bs] || KOMENTAR.en} ${x.url}`, access_token: h.token })).catch(() => null); if (!r?.ok) st.tk = Date.now() + HARI; }
  return { id, url };
}
const KOMENTAR = { '': 'Berita lengkapnya di sini:', en: 'Read the full story here:', es: 'Lea la nota completa aquí:', zh: '阅读全文：', ar: 'اقرأ الخبر كاملاً هنا:', hi: 'पूरी ख़बर यहाँ पढ़ें:' }, bisaKomentar = (h, st = {}) => !!h?.komen && !(st.tk > Date.now());
async function linkedin({ f }, t, x, teks) {
  const h = { authorization: `Bearer ${t.token}`, 'linkedin-version': '202607', 'x-restli-protocol-version': '2.0.0', 'content-type': 'application/json' }, lolos = teks.replace(/[\\|{}@[\]()<>*_~]/g, (c) => `\\${c}`);
  let r; try { r = await f('https://api.linkedin.com/rest/posts', { method: 'POST', headers: h, body: JSON.stringify({ author: `urn:li:person:${t.sub}`, commentary: lolos, visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, content: { article: { source: x.url, title: potong(x.t, 390), description: potong(x.e, 3900) } }, lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false }) }); } catch { throw new Galat('LinkedIn tidak menjawab saat memposting', { pasti: false }); }
  if (!r.ok) await jawab('LinkedIn', r, 'memposting', false); const id = r.headers.get('x-restli-id') || ''; return { id, url: id ? `https://www.linkedin.com/feed/update/${id}/` : '' };
}
/** Video singkat lewat akun Buffer khusus TikTok: Buffer mengambil videonya dari situs, lalu menerbitkannya langsung. Video yang masih diambil dilanjutkan denyut berikutnya. */
async function tiktokBuffer({ f, S, st }, x, teks, wadah) {
  const tok = S.buffertt.token, gql = tanyaBuffer('TikTok', f, tok);
  if (!st.tb) { const k = await kanalBuffer('TikTok', f, {}, { buffer: S.buffertt }, 'tiktok', ['r2']); if (!k) throw new Galat('Akun TikTok tidak ada di Buffer. Sambungkan akun TikTok di publish.buffer.com; sesudah itu berangkat sendiri', { tunda: 6 * JAM }); st.tb = { id: k.c.id, o: k.o }; }
  let id = wadah;
  if (!id) {
    const g = await jawab('TikTok', await f('https://uploads.buffer.com/uploads/url', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json', prefer: 'wait=25' }, body: JSON.stringify({ url: x.video, metadata: { filename: x.video.split('/').pop(), organizationId: st.tb.o } }) }), 'mengirim video');
    if (!g.id) throw new Galat('TikTok: videonya tidak diterima Buffer'); id = g.id; if (g.status === 'processing') return { wadah: id };
  } else {
    const n = (await gql('query($o: OrganizationId!, $i: [AssetId!]!) { assets(input: { organizationId: $o, ids: $i }) { edges { node { id status } } } }', { o: st.tb.o, i: [id] }, 'memeriksa video')).assets?.edges?.[0]?.node;
    if (!n || n.status === 'failed') throw new Galat('TikTok: Buffer gagal mengambil videonya'); if (n.status !== 'ready') return { wadah: id };
  }
  const h = (await gql('mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id externalLink } } ... on MutationError { message } } }', { input: { channelId: st.tb.id, schedulingType: 'automatic', mode: 'shareNow', text: teks, assets: [{ video: { id } }], metadata: { tiktok: { isAiGenerated: true } } } }, 'memposting')).createPost || {};
  if (!h.post?.id) { delete st.tb; throw new Galat(`TikTok menolak: ${String(h.message || 'tanpa alasan').slice(0, 180)}`, { tunda: 2 * JAM }); } st.ket = ''; return { id: String(h.post.id), url: h.post.externalLink || '' };
}
const KIRIM = {
  // Dengan kunci Buffer khusus TikTok videonya terbit sendiri. Tanpa itu TikTok hanya menerima berkasnya: videonya masuk Kotak Masuk akun itu, teksnya ditempel pemilik saat menekan Posting
  async tt(a, x, teks, wadah) {
    const { env, f, S, st } = a; if (S.buffertt?.token) return tiktokBuffer(a, x, teks, wadah);
    const o = await env.DATA.get(`film/${x.kode.slice(2)}.mp4`); if (!o) throw new Galat('TikTok: berkas videonya sudah tidak ada');
    const film = await o.arrayBuffer(), n = film.byteLength, r = await f(`${TIK}/post/publish/inbox/video/init/`, { method: 'POST', headers: { authorization: `Bearer ${S.tiktok.token}`, 'content-type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ source_info: { source: 'FILE_UPLOAD', video_size: n, chunk_size: n, total_chunk_count: 1 } }) }), j = await r.json().catch(() => ({}));
    if (j.error?.code !== 'ok') throw new Galat(`TikTok menolak: ${String(j.error?.message || j.error?.code || r.status).slice(0, 160)}`, { tunda: 6 * JAM });
    const u = await f(j.data.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-range': `bytes 0-${n - 1}/${n}` }, body: film }); if (!u.ok) throw new Galat(`TikTok: videonya tidak terunggah (HTTP ${u.status})`);
    st.ket = teks; return { id: String(j.data.publish_id), url: '' };
  },
  fb: (a, x, teks) => facebook(a, a.S.facebook, x, teks),
  ig: (a, x, teks, w) => instagram(a, a.R.ig, x, teks, w), ig2: (a, x, teks, w) => instagram(a, a.R.ig2, x, teks, w), ig3: (a, x, teks, w) => instagram({ ...a, R: { igt: a.S.instagram.token } }, a.S.instagram.id, x, teks, w),
  th: (a, x, teks, w) => threads(a, a.S.threads.token, x, teks, w), th2: (a, x, teks, w) => threads(a, a.S.threads2.token, x, teks, w), th3: (a, x, teks, w) => threads(a, a.S.threads3.token, x, teks, w),
  async pin(a, x, teks) {
    if (!(a.st.uji > Date.now())) try { return await pinLangsung(a, x, teks); } catch (e) {
      if (!/trial access/i.test(e.message)) throw e; a.st.uji = Date.now() + HARI;   // aplikasi baru belum boleh membuat pin; dicoba lagi setiap hari, dan begitu Pinterest membukanya jalur ini dipakai kembali
    }
    return pinBuffer(a, x, teks);
  },
  li: (a, x, teks) => linkedin(a, a.S.linkedin, x, teks), li2: (a, x, teks) => linkedin(a, a.S.linkedin2, x, teks),
  li4: (a, x, teks) => linkedin(a, a.S.linkedin3, x, teks),
  li3: (a, x, teks) => lewatBuffer(a, 'LinkedIn', 'linkedin', ['gh', 'r2'], { text: teks, metadata: { linkedin: { linkAttachment: { url: x.url, title: potong(x.t, 190) } } } }, 'Sambungkan akun LinkedIn di publish.buffer.com; sesudah itu berangkat sendiri'),
  // kartu berita di X dibuat X sendiri dari tautannya
  x: (a, x, teks) => lewatBuffer(a, 'X', 'twitter', ['r2', 'gh'], { text: teks, metadata: { twitter: { isAiGenerated: true } } }, 'Sambungkan akun X di publish.buffer.com; sesudah itu berangkat sendiri'),
};

/* ── kunci aplikasi TikTok: ditempel pemilik di portal (Sandbox atau Production), disimpan terenkripsi ── */
const denganTiktok = (R, S) => ({ ...R, ...(S.tiktokApp && { tti: S.tiktokApp.id, tts: S.tiktokApp.rahasia }) }), tokenTiktok = (t) => ({ token: t.access_token, segar: t.refresh_token, habis: Date.now() + (+t.expires_in || 86400) * 1e3, at: Date.now() });
export async function simpanApp(env, id, rahasia) { return [id, rahasia].every((x) => /^[\w-]{10,80}$/.test(x)) && tulisSambungan(env, 'tiktokApp', { id, rahasia }); }

/* ── keadaan setiap kanal ── */
/** Nama sambungan sebuah kanal di kunci/sosial.json; kosong bila kuncinya dari pengaturan GitHub. */
const laci = (a) => a?.tombol || a?.kunci || '', sambungan = (a, S) => (a?.hlm ? S.halaman?.[a.hlm] : S[laci(a)]);
const hidup = (t) => !!t?.token && !(t.habis < Date.now());
export const tersambung = (k, R, S) => HAL.test(k) ? !!S.halaman?.[k.slice(1)]?.token : ({ fb: !!S.facebook?.token, ig: !!(R.igt && R.ig), ig2: !!(R.igt && R.ig2), ig3: !!S.instagram?.token && !(S.instagram.habis < Date.now()), th: !!S.threads?.token && !(S.threads.habis < Date.now()), th2: !!S.threads2?.token && !(S.threads2.habis < Date.now()), th3: !!S.threads3?.token && !(S.threads3.habis < Date.now()), pin: !!S.pinterest?.token, tt: !!(S.buffertt?.token || S.tiktok?.token), li: hidup(S.linkedin), li2: hidup(S.linkedin2), li3: !!(R.buf || S.buffer?.token), li4: hidup(S.linkedin3), x: !!(R.buf || S.buffer?.token) })[k];
/** Alasan sebuah kanal belum memposting sekarang; kosong = gilirannya tiba. minta = diminta dari portal: jarak, jam, dan jatah tidak dihitung. */
export function halangan(k, a, st = {}, R = {}, S = {}, kini = Date.now(), minta = false) {
  if (!tersambung(k, R, S)) return 'sambung'; if (st.w) return ''; if (minta) return '';
  if (!a.on || (a.hlm && !a.topik)) return 'mati'; if (st.jeda > kini) return 'jeda'; const j = wib(new Date(kini).toISOString()).getUTCHours();
  if (a.dari < a.sampai ? j < a.dari || j >= a.sampai : j < a.dari && j >= a.sampai) return 'jam';
  if (st.hari === tgl(new Date(kini).toISOString(), 'iso') && st.n >= a.maks) return 'jatah'; return kini - (st.at || 0) < a.jeda * 6e4 - 3e4 || (a.gilir && st.berikut - kini > 3e4) ? 'jarak' : '';
}
/** Semua yang dibutuhkan halaman portal. */
export async function ringkasan(env) {
  const S = await bacaSambungan(env), [A, s, l] = await Promise.all([aturan(env, 0, S), baca(env, KEADAAN, 0), baca(env, LOG, 0)]), R = denganTiktok(kunciTetap(env), S), hari = tgl(0, 'iso');
  return { at: s?.at || 0, log: l?.a || [], kanal: Object.entries(A).map(([k, a]) => { const st = s?.k?.[k] || {}, sb = sambungan(a, S); return { k, ...a, hal: halangan(k, a, st, R, S), hariIni: st.hari === hari ? st.n : 0, perBahasa: (st.hari === hari && st.nb) || {}, berikut: (a.gilir && st.berikut) || 0, jedaSampai: st.jeda || 0, galat: st.g || '', galatPada: st.gd || 0, akhir: st.at || 0, diolah: !!st.w, ket: st.ket || '', diBuffer: !!(st.lewat || st.buf), bisaTombol: !!(a.tombol && R[IZIN[a.tombol][3]] && R[IZIN[a.tombol][4]]), lewatTombol: !!sb?.token, namaAkun: sb?.nama || a.akun, segarkan: a.hlm ? 0 : sb?.data || 0, komen: a.i === 'fb' && bisaKomentar(sb, st), habis: LI.test(k) ? sb?.habis || 0 : 0, lewatKunci: k === 'tt' && !!S.buffertt?.token }; }) };
}

/* ── memilih bahan ── */
/**
 * Satu bahan untuk satu kanal. Halaman topik hanya menerima berita yang cocok, dan satu berita tidak pernah terbit di dua Halaman topik; di
 * Halaman Media Bahari berita yang sama terbit dengan teks lain dan berjarak sedikitnya tiga jam. ambil() menjaga dua kanal dalam satu denyut.
 */
async function bahan(env, asal, k, a, st, semua = {}, klaim = new Set(), S = {}) {
  // kanal bergilir: berita yang sudah terbit dalam bahasa ini tidak diulang; yang sudah terbit dalam bahasa lain (pernah) baru dipakai bila yang segar habis
  const bs = a.bs, sudah = new Set(a.gilir ? st.bhs?.[bs] : st.sudah), pernah = new Set(a.gilir ? st.sudah : []), kini = Date.now(), umur = (d) => (kini - Date.parse(d)) / JAM, hal = HAL.test(k), fbLain = hal || k === 'fb' ? Object.entries(semua).filter(([y]) => y !== k && (y === 'fb' || HAL.test(y))) : [];
  if (hal) for (const [y, z] of fbLain) if (HAL.test(y)) for (const c of z.sudah || []) sudah.add(c);
  // Sambungan LinkedIn tidak mengulang berita sambungan lain. Kanal „penuh“ tidak ikut berbagi dan tidak mengurangi bahan yang lain, kecuali akunnya sama: satu profil tidak memuat berita yang sama dua kali
  const akunLi = (y) => S[KANAL[y]?.tombol]?.sub, samaAkun = (y) => y !== k && LI.test(y) && !!akunLi(k) && akunLi(y) === akunLi(k), gugus = hal || k === 'fb' ? 'fb' : LI.test(k) && (!a.penuh || Object.keys(KANAL).some(samaAkun)) ? 'li' : k;
  if (LI.test(k)) for (const [y, z] of Object.entries(semua)) if (y !== k && LI.test(y) && (samaAkun(y) || (!a.penuh && !KANAL[y]?.penuh))) for (const c of z.sudah || []) sudah.add(c);
  const dekat = (c) => fbLain.some(([, z]) => kini - (z.lalu?.[c] || 0) < 3 * JAM), ambil = (c) => { const n = `${gugus} ${c}`; return klaim.has(n) ? false : !!klaim.add(n); }, T = aturanTopik(a.topik);
  if (k === 'tt' || (a.v && kini - (st.vt || 0) > (hal ? 6 : 2) * JAM)) {
    const v = ((await baca(env, 'video/daftar.json', 60))?.a || []).find((x) => x.f && umur(x.d) < 72 && !sudah.has(`v-${x.id}`) && (k === 'fb' || x.p) && (!hal || cocokTopik(a.topik, x)) && !dekat(`v-${x.id}`) && ambil(`v-${x.id}`));
    if (v) return { tegak: !!v.p, kode: `v-${v.id}`, j: 'v', c: 'video', t: (bs && v[`t_${bs}`]) || v.t, e: (bs && v[`e_${bs}`]) || v.e || v.t, isi: '', url: asal + al(bs, `/video/${v.id}`), video: `${asal}/film/${v.id}.mp4`, gambar: asal + varian(v.i, '-og.jpg'), tag: v.tg || ['Berita', 'Video'] };
  }
  if (k === 'tt') return null;   // TikTok hanya video singkat
  // kata topiknya berbahasa Indonesia, jadi kecocokannya selalu dilihat dari judul dan ringkasan Indonesia
  const asli = hal && bs ? new Map((await berita(env)).map((x) => [x.slug, x])) : null, cocok = (x) => (hal ? cocokTopik(a.topik, asli?.get(x.slug) || x) : 1);
  const akhir = st.c || [], l = (await berita(env, bs)).filter((x) => x.i && umur(x.d) < (hal ? T.hari * 24 : 30) && !sudah.has(kode(x.slug)) && !dekat(kode(x.slug))).map((x) => [x, umur(x.d) + (hal ? -3 * cocok(x) : akhir.filter((c) => c === x.c).length * 5) + (pernah.has(kode(x.slug)) ? 1000 : 0), cocok(x)]).filter((x) => x[2]).sort((x, y) => x[1] - y[1]);
  for (const [x] of l.slice(0, 3)) {
    const y = await satu(env, x.slug, bs); if (!y?.body || !ambil(kode(x.slug))) continue;
    return { kode: kode(x.slug), j: 'b', c: x.c, t: y.t, e: y.e, isi: polos(y.body), url: asal + alBerita(bs, x.slug, y.t), gambar: asal + varian(x.i, '-og.jpg'), tag: topikBahasa({ ...x, t: y.t, e: y.e, tn: y.tn }, bs).map(([, n]) => n) };
  }
  return null;
}

/** Kanal bergilir: bahasa yang paling sedikit terkirim hari ini didahulukan, sampai jatah per bahasanya; bahasa tanpa bahan dilewati. */
async function bahanGilir(env, asal, k, a, st, semua, klaim, S) {
  const n = (bs) => (st.hari === tgl(0, 'iso') && st.nb?.[bs]) || 0, sisa = a.gilir.filter((bs) => n(bs) < Math.ceil(a.maks / a.gilir.length));
  for (const bs of [...(sisa.length ? sisa : a.gilir)].sort((x, y) => n(x) - n(y))) { const x = await bahan(env, asal, k, { ...a, bs }, st, semua, klaim, S); if (x) return { ...x, bs }; }
  return null;
}

/** Satu denyut: paling banyak dua kanal, ditambah kanal „penuh“. Hasilnya hanya angka dan kalimat, tidak pernah kunci. */
export async function tik(env, asal, { f = fetch, tidur = (ms) => new Promise((s) => setTimeout(s, ms)), maks = 2 } = {}) {
  const o = await env.DATA.get(KEADAAN), s = o ? await o.json() : { k: {} }; if (s.sibuk > Date.now()) return { ket: 'sedang bekerja' };
  s.sibuk = Date.now() + 24e4; if (!await env.DATA.put(KEADAAN, JSON.stringify(s), { onlyIf: match(o?.etag) })) return { ket: 'didahului denyut lain' };
  const hasil = [], catatan = [];
  try {
    const [S0, m] = await Promise.all([bacaSambungan(env), env.DATA.get(MINTA)]), R = kunciTetap(env), minta = m ? await m.json() : {}, S = await segarkan(env, S0, f), A = await aturan(env, 0, S), klaim = new Set();
    const siap = Object.keys(A).filter((k) => !halangan(k, A[k], s.k[k], R, S, Date.now(), !!minta[k])).sort((x, y) => (minta[y] ? 1 : 0) - (minta[x] ? 1 : 0) || (s.k[x]?.at || 0) - (s.k[y]?.at || 0));
    const giliran = [...siap.filter((k) => A[k].penuh), ...siap.filter((k) => !A[k].penuh).slice(0, maks)];   // kanal „penuh“ punya jatah sendiri, tidak mendesak kanal lain
    if (Object.keys(minta).length) await env.DATA.delete(MINTA);
    await Promise.all(giliran.map(async (k) => {
      const st = s.k[k] ||= {}, a = A[k], alat = { env, f, tidur, R, S, st, a }, hari = tgl(0, 'iso'); let x = st.w?.x;
      try {
        if (!x) x = await (a.gilir ? bahanGilir : bahan)(env, asal, k, a, st, s.k, klaim, S); if (!x) { hasil.push(`${k}: tidak ada bahan baru`); return; }
        const y = x.url ? { ...x, url: `${x.url}?dari=${a.hlm ? 'fb' : k.replace(/\d+$/, '')}` } : x, h = sambungan(a, S), teks = keterangan(k, y, x.bs || a.bs, { n: a.tagar, topik: a.topik, foto: a.foto, komen: a.i === 'fb' && !!a.foto && bisaKomentar(h, st) }), r = a.hlm ? await facebook(alat, h, y, teks) : await KIRIM[k](alat, y, teks, st.w?.id); // tanda saluran untuk statistik
        if (r.wadah) { if (st.w && Date.now() - st.w.at > 45 * 6e4) throw new Galat('medianya tidak selesai diolah'); st.w = { id: r.wadah, x: { ...x, isi: (x.isi || '').slice(0, 1600) }, at: st.w?.at || Date.now() }; hasil.push(`${k}: diolah`); return; }
        selesai(st, x, hari, a); Object.assign(st, { gagal: 0, g: '', jeda: 0 }); catatan.push({ k, d: new Date().toISOString(), t: x.t.slice(0, 120), u: r.url, l: x.url, ...(x.j === 'v' ? { v: 1 } : {}) }); hasil.push(`${k}: terkirim`);
      } catch (e) {
        const g = e instanceof Galat ? e : new Galat(String(e?.message || e).slice(0, 160), { pasti: false }), sama = st.gk === x?.kode; delete st.w;
        Object.assign(st, { g: g.message, gd: Date.now(), gk: x?.kode, gagal: (st.gagal || 0) + 1 }); st.jeda = Date.now() + (g.tunda || Math.min(6 * JAM, 10 * 6e4 * 2 ** (st.gagal - 1)));
        if (x && (!g.pasti || sama)) selesai(st, x, hari, a);   // tidak pasti gagal, atau sudah dua kali ditolak: tidak diulang
        catatan.push({ k, d: new Date().toISOString(), t: (x?.t || '').slice(0, 120), l: x?.url || '', g: g.message }); hasil.push(`${k}: ${g.message}`);
      }
    }));
    if (catatan.length) { const l = await env.DATA.get(LOG), v = l ? await l.json() : { a: [] }; await env.DATA.put(LOG, JSON.stringify({ a: [...catatan, ...v.a].slice(0, 240) })); lupakan(LOG); }
  } finally { s.sibuk = 0; s.at = Date.now(); await env.DATA.put(KEADAAN, JSON.stringify(s)); lupakan(KEADAAN); }
  return { ket: hasil.join(' · ') || 'belum ada giliran' };
}
/** Kanal bergilir: hitungan dan riwayat per bahasa, dan jadwal berikutnya supaya jatah sehari tersebar rata sepanjang jam kanalnya. */
function catatGilir(st, x, hari, a) {
  const jarak = (((a.sampai - a.dari + 24) % 24 || 24) * JAM) / a.maks, kini = Date.now(), nb = (st.hari === hari && st.nb) || {};
  st.nb = { ...nb, [x.bs]: (nb[x.bs] || 0) + 1 }; st.bhs = { ...st.bhs, [x.bs]: [x.kode, ...(st.bhs?.[x.bs] || [])].slice(0, 200) };
  st.berikut = Math.max(st.berikut || kini, kini - jarak) + jarak;
}
function selesai(st, x, hari, a) { if (x.bs) catatGilir(st, x, hari, a); st.at = Date.now(); if (x.j === 'v') st.vt = st.at; st.n = st.hari === hari ? (st.n || 0) + 1 : 1; st.hari = hari; st.sudah = [x.kode, ...(st.sudah || []).filter((c) => c !== x.kode)].slice(0, 500); st.lalu = { [x.kode]: st.at, ...Object.fromEntries(Object.entries(st.lalu || {}).filter(([, w]) => st.at - w < 6 * JAM)) }; st.c = [x.c, ...(st.c || [])].slice(0, 3); delete st.w; delete st.gk; }
const kepalaPin = (R) => ({ authorization: `Basic ${btoa(`${R.pni}:${R.pns}`)}`, 'content-type': 'application/x-www-form-urlencoded' }), tokenPin = (t) => ({ token: t.access_token, ...(t.refresh_token && { segar: t.refresh_token }), habis: Date.now() + (+t.expires_in || 2592e3) * 1e3, at: Date.now() });
/** Token Threads dan Instagram berlaku 60 hari dan diperpanjang sendiri setiap pekan. */
async function segarkan(env, S, f) {
  const tt = S.tiktok, app = S.tiktokApp; if (tt?.segar && app && tt.habis - Date.now() < JAM && Date.now() - (tt.coba || 0) > JAM) {   // TikTok: token sehari, diperbarui sendiri
    const j = await f(`${TIK}/oauth/token/`, isian({ client_key: app.id, client_secret: app.rahasia, grant_type: 'refresh_token', refresh_token: tt.segar })).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...tt, ...tokenTiktok(j), coba: 0 } : { ...tt, coba: Date.now() }; await tulisSambungan(env, 'tiktok', baru); S = { ...S, tiktok: baru };
  }
  const p = S.pinterest; if (p?.segar && p.habis - Date.now() < 5 * HARI && Date.now() - (p.coba || 0) > HARI) {   // Pinterest: 30 hari, diperbarui sendiri lima hari sebelum habis
    const j = await f(`${PIN}/oauth/token`, { ...isian({ grant_type: 'refresh_token', refresh_token: p.segar }), headers: kepalaPin(kunciTetap(env)) }).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...p, ...tokenPin(j) } : { ...p, coba: Date.now() }; await tulisSambungan(env, 'pinterest', baru); S = { ...S, pinterest: baru };
  }
  const hal = Object.values(S.halaman || {}); if (hal.length && hal.some((h) => Date.now() - (h.nl || h.at || 0) > JAM)) {   // nama Halaman bisa diganti pemiliknya di Facebook
    const baru = Object.fromEntries(await Promise.all(hal.map(async (h) => { const j = await f(`${G}/${h.id}?${new URLSearchParams({ fields: 'name', access_token: h.token })}`).then((r) => r.json()).catch(() => ({})); return [h.id, { ...h, nama: String(j.name || h.nama).slice(0, 80), nl: Date.now() }]; }))); await tulisSambungan(env, 'halaman', baru); S = { ...S, halaman: baru };
  }
  for (const [k, u, jenis] of [...SLOT_THREADS.map((k) => [k, `${T}/refresh_access_token`, 'th_refresh_token']), ['instagram', 'https://graph.instagram.com/refresh_access_token', 'ig_refresh_token']]) {
    const x = S[k], kini = Date.now(); if (!x?.token || !x.habis || kini - Math.max(x.at, x.coba || 0) < HARI || (kini - x.at < 7 * HARI && x.habis - kini > 10 * HARI)) continue;
    const j = await f(`${u}?${new URLSearchParams({ grant_type: jenis, access_token: x.token })}`).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...x, token: j.access_token, habis: kini + (+j.expires_in || 5184e3) * 1e3, at: kini, coba: 0 } : { ...x, coba: kini }; await tulisSambungan(env, k, baru); S = { ...S, [k]: baru };
  }
  return S;
}

/* ── tombol portal ── */
export async function simpanAtur(env, k, isi) {
  const d = await kanalDari(env, k); if (!d) return false; const n = (v, a, b, c) => (Number.isFinite(+v) && v !== '' ? Math.min(b, Math.max(a, Math.round(+v))) : c);
  for (let i = 0; i < 4; i += 1) {
    const o = await env.DATA.get(ATUR), v = o ? await o.json() : {};
    v[k] = { on: isi.on === '1' ? 1 : 0, bs: !d.gilir && ['', 'en', 'es', 'zh', 'ar', 'hi'].includes(isi.bs) ? isi.bs : d.bs, maks: n(isi.maks, 1, d.puncak, d.maks), jeda: n(isi.jeda, 5, 720, d.jeda), dari: n(isi.dari, 0, 23, d.dari), sampai: n(isi.sampai, 1, 24, d.sampai), v: isi.v === '1' ? 1 : 0, tagar: n(isi.tagar, 1, d.ptagar, d.tagar), ...(d.i === 'fb' && { foto: isi.foto === undefined || isi.foto === '' ? d.foto : isi.foto === '1' ? 1 : 0 }), ...(d.hlm && { topik: pilihanTopik().some(([t]) => t === isi.topik) ? isi.topik : d.topik }) };
    if (await env.DATA.put(ATUR, JSON.stringify(v), { onlyIf: match(o?.etag) })) { lupakan(ATUR); return v[k]; }
  }
  return false;
}
/** Nyalakan atau matikan semua Halaman topik sekaligus, tanpa mengubah pengaturan lainnya. */
export async function sakelarHalaman(env, on) {
  const l = Object.keys(kanalHal(await bacaSambungan(env)));
  for (let i = 0; l.length && i < 4; i += 1) {
    const o = await env.DATA.get(ATUR), v = o ? await o.json() : {}; for (const k of l) v[k] = { ...v[k], on: on ? 1 : 0 };
    if (await env.DATA.put(ATUR, JSON.stringify(v), { onlyIf: match(o?.etag) })) { lupakan(ATUR); return l.length; }
  }
  return 0;
}
export async function mintaKirim(env, k) { if (!await kanalDari(env, k)) return false; const o = await env.DATA.get(MINTA), v = o ? await o.json() : {}; v[k] = Date.now(); await env.DATA.put(MINTA, JSON.stringify(v)); return true; }
/** Kanal yang diistirahatkan karena galat boleh langsung dicoba lagi sesudah pemiliknya membereskan akunnya. */
export async function lepasJeda(env, k) { const o = await env.DATA.get(KEADAAN); if (!o) return; const s = await o.json(); if (!s.k[k]) return; Object.assign(s.k[k], { jeda: 0, gagal: 0, g: '' }); for (const n of ['papan', 'buf', 'bs', 'pb', 'uji', 'tk', 'tb']) delete s.k[k][n]; await env.DATA.put(KEADAAN, JSON.stringify(s), { onlyIf: { etagMatches: o.etag } }); lupakan(KEADAAN); }
export async function putuskan(env, k) { if (k === 'tt') await tulisSambungan(env, 'buffertt', null); if (!HAL.test(k)) return tulisSambungan(env, laci(KANAL[k]), null); const { [k.slice(1)]: _, ...sisa } = (await bacaSambungan(env)).halaman || {}; return tulisSambungan(env, 'halaman', sisa); }
/** Alamat halaman izin sebuah platform; state sekali pakai, berlaku 15 menit. */
export async function mulaiSambung(env, k, balik, r = 0, komentar = false) {
  const p = KANAL[k]?.tombol, R = denganTiktok(kunciTetap(env), await bacaSambungan(env)); if (!p || !R[IZIN[p][3]]) return ''; const state = `mb-${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/(?<!^mb)-/g, '');
  await env.DATA.put(`pos/izin/${state}.json`, JSON.stringify({ p, k, balik, u: kembaliDari(p, r), at: Date.now() })); return `${IZIN[p][0]}?${new URLSearchParams({ [p === 'tiktok' ? 'client_key' : 'client_id']: R[IZIN[p][3]], redirect_uri: kembaliDari(p, r), response_type: 'code', scope: IZIN[p][2] + (p === 'facebook' && komentar ? `,${IZIN_KOMENTAR}` : ''), state })}`;
}
/** Token Halaman Media Bahari dari token pengguna, system user, atau Halaman itu sendiri; lain = Halaman lain yang ikut dicentang. → {id, nama, token, lain} atau {galat} */
async function halamanDari(env, token, f, izin = 'pages_manage_posts') {
  const R = kunciTetap(env), tanya = async (p, d) => (await f(`${G}/${p}?${new URLSearchParams(d)}`)).json().catch(() => ({})), d = (await tanya('debug_token', { input_token: token, access_token: `${R.fbi}|${R.fbs}` })).data || {};
  if (d.is_valid === false) return { galat: /logged out/i.test(d.error?.message || '') ? 'Tokennya sudah tidak berlaku karena akunnya keluar (logout). Buat token baru.' : 'Tokennya sudah tidak berlaku. Buat token baru.' };
  if (d.scopes && !d.scopes.includes(izin)) return { galat: `Token ini belum boleh memposting. Izin yang kurang: ${izin}.` };
  const data = (+d.data_access_expires_at || 0) * 1e3, komen = !!d.scopes?.includes('pages_manage_engagement'), perpanjang = async () => (await tanya('oauth/access_token', { grant_type: 'fb_exchange_token', client_id: R.fbi, client_secret: R.fbs, fb_exchange_token: token })).access_token || token;
  if (d.type === 'PAGE') { const h = await tanya('me', { fields: 'id,name', access_token: token }); return cariHalaman([h]) ? { id: String(h.id), nama: h.name, token: await perpanjang(), at: Date.now(), data, komen } : { galat: `Token ini milik Halaman ${String(h.name || 'lain').slice(0, 60)}, bukan Media Bahari.` }; }
  const pakai = d.type === 'SYSTEM_USER' ? token : await perpanjang();
  const j = await tanya('me/accounts', { fields: 'id,name,access_token', limit: '100', access_token: pakai }), l = j.data || [], h = cariHalaman(l); if (h?.access_token) return { id: String(h.id), nama: h.name, token: h.access_token, at: Date.now(), data, komen, lain: Object.fromEntries(l.filter((x) => x !== h && x.access_token).map((x) => [String(x.id), { id: String(x.id), nama: String(x.name || '').slice(0, 80), token: x.access_token, at: Date.now(), komen }])) };
  return { galat: j.error ? `Facebook menolak: ${String(j.error.message || '').slice(0, 140)}` : l.length ? 'Halaman Media Bahari belum dicentang. Ulangi, lalu pilih Halaman Media Bahari.' : 'Belum ada Halaman yang dipilih. Ulangi, lalu centang Halaman Media Bahari.' };
}
/** Simpan sambungan Halaman Media Bahari, dan Halaman lain yang ikut dicentang sebagai kanal topik (mati sampai dinyalakan). → jumlah Halaman lain */
async function simpanHalaman(env, { lain = {}, ...s }) {
  if (!await tulisSambungan(env, 'facebook', s)) return -1; const n = Object.keys(lain).length; if (n && !await tulisSambungan(env, 'halaman', { ...(await bacaSambungan(env)).halaman, ...lain })) return -1; return n;
}
/** Akun Instagram yang terhubung ke Halaman Media Bahari, atau akun Instagram pemilik token IG itu sendiri. → {token, id, nama} atau {galat} */
async function instagramDari(env, token, f) {
  const nama = (u) => (u && !Object.values(KANAL).some((x) => x.i === 'ig' && x.kunci !== 'instagram' && x.akun === `@${u}`) ? `@${u}` : '');
  if (token.startsWith('IG')) {
    const j = await (await f(`https://graph.instagram.com/v26.0/me?${new URLSearchParams({ fields: 'user_id,username', access_token: token })}`)).json().catch(() => ({})), u = Array.isArray(j.data) ? j.data[0] : j;
    if (!u?.user_id) return { galat: `Instagram menolak tokennya${j.error?.message ? `: ${String(j.error.message).slice(0, 140)}` : ''}.` };
    return nama(u.username) ? { token, id: String(u.user_id), nama: nama(u.username), habis: Date.now() + 5184e6, at: Date.now() } : { galat: `Akun @${u.username} sudah berjalan di kartu lain.` };
  }
  const h = await halamanDari(env, token, f, 'instagram_content_publish'); if (h.galat) return h;
  const j = await (await f(`${G}/${h.id}?${new URLSearchParams({ fields: 'instagram_business_account{id,username}', access_token: h.token })}`)).json().catch(() => ({})), i = j.instagram_business_account;
  if (!i?.id) return { galat: j.error ? `Instagram menolak: ${String(j.error.message || '').slice(0, 140)}` : 'Halaman Media Bahari belum terhubung ke akun Instagram.' };
  return nama(i.username) ? { token: h.token, id: String(i.id), nama: nama(i.username), at: Date.now(), data: h.data } : { galat: `Akun @${i.username} sudah berjalan di kartu lain.` };
}
/** Token Threads 60 hari dari token pendek atau panjang. → {token, nama, habis} atau {galat} */
async function threadsDari(env, token, f) {
  const tanya = async (p, d) => (await f(`${T}/${p}?${new URLSearchParams(d)}`)).json().catch(() => ({})), j = await tanya('access_token', { grant_type: 'th_exchange_token', client_secret: kunciTetap(env).ths, access_token: token }), pakai = j.access_token || token, me = await tanya('v1.0/me', { fields: 'username', access_token: pakai });
  if (!me.username) return { galat: `Threads menolak tokennya${me.error?.message ? `: ${String(me.error.message).slice(0, 140)}` : ''}.` }; return { token: pakai, nama: `@${me.username}`, habis: Date.now() + (+j.expires_in || 5184e3) * 1e3, at: Date.now() };
}
/** Satu akun Threads hanya di satu kartu, supaya beritanya tidak terbit dua kali di akun yang sama. */
const SLOT_THREADS = ['threads', 'threads2', 'threads3'], threadsDipakai = async (env, slot, nama) => { const S = await bacaSambungan(env); return SLOT_THREADS.some((x) => x !== slot && S[x]?.nama === nama); };
const SUDAH_DIPAKAI = (nama) => `Akun ${nama} sudah berjalan di kartu Threads lain.`;
/** Token yang ditempel pemilik di portal; diperiksa dulu ke platformnya, lalu disimpan terenkripsi. */
export async function tempelToken(env, k, token, f = fetch) {
  if (k === 'buffer' || k === 'x') return tempelBuffer(env, token, f); if (k === 'tt') return tempelBuffer(env, token, f, 'buffertt');
  const p = laci(KANAL[k]), jenis = p.replace(/\d+$/, ''), t = String(token || '').trim(); if (!['facebook', 'threads', 'instagram'].includes(jenis) || !/^[\w|.-]{40,600}$/.test(t)) return { galat: 'Itu bukan token. Salin seluruh tokennya, tanpa spasi.' };
  const s = await ({ facebook: halamanDari, threads: threadsDari, instagram: instagramDari })[jenis](env, t, f); if (s.galat) return s; if (jenis === 'threads' && await threadsDipakai(env, p, s.nama)) return { galat: SUDAH_DIPAKAI(s.nama) }; const lain = jenis === 'facebook' ? await simpanHalaman(env, s) : await tulisSambungan(env, p, s) ? 0 : -1; if (lain < 0) return { galat: 'Belum tersimpan. Ulangi sekali lagi.' }; await lepasJeda(env, k); await mintaKirim(env, k); return { nama: lain ? `${s.nama} dan ${lain} Halaman lain` : s.nama };
}
/** Kunci API Buffer milik pemilik (pemilik, 29 Des 2026: „ini dulu masukan ke R2“): diuji dengan membaca akunnya, lalu disimpan terenkripsi. */
async function tempelBuffer(env, token, f, laciKunci = 'buffer') {
  const t = String(token || '').trim(); if (!/^[\w.-]{20,300}$/.test(t)) return { galat: 'Itu bukan kunci Buffer. Salin seluruh kuncinya, tanpa spasi.' };
  let c; try { const gql = tanyaBuffer('Buffer', f, t), o = (await gql('query { account { organizations { id } } }', {}, 'membaca akun')).account?.organizations?.[0]?.id; c = o ? (await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { service isDisconnected } }', { o }, 'membaca akun')).channels || [] : null; } catch (e) { return { galat: `Buffer menolak kuncinya: ${String(e.message).slice(0, 160)}` }; }
  if (!c) return { galat: 'Kunci Buffer itu tidak punya ruang kerja.' };
  const hidupnya = c.filter((y) => !y.isDisconnected).map((y) => y.service); if (!await tulisSambungan(env, laciKunci, { token: t, nama: hidupnya.join(', ') })) return { galat: 'Belum tersimpan. Ulangi sekali lagi.' };
  if (laciKunci === 'buffertt') { await lepasJeda(env, 'tt'); if (!hidupnya.includes('tiktok')) return { galat: 'Kuncinya tersimpan, tetapi belum ada akun TikTok di Buffer itu. Sambungkan TikTok di publish.buffer.com, lalu tekan Kirim sekarang di sini.' }; await mintaKirim(env, 'tt'); return { nama: 'Buffer' }; }
  for (const k of ['pin', 'x', 'li3']) if (hidupnya.includes({ pin: 'pinterest', x: 'twitter', li3: 'linkedin' }[k])) { await lepasJeda(env, k); await mintaKirim(env, k); } return { nama: c.map((y) => y.service).join(', ') };
}
/** Layanan di setiap akun Buffer yang kuncinya ada (tanpa nama akun). Bila LinkedIn tersambung di salah satunya, kanalnya langsung diminta mengirim. */
export async function cekLinkedinBuffer(env, f = fetch) {
  const R = kunciTetap(env), S = await bacaSambungan(env), akun = {}; let ada = false;
  for (const [s, tok] of kunciBuffer(R, S, ['gh', 'r2'])) {
    try {
      const gql = tanyaBuffer('Buffer', f, tok), o = (await gql('query { account { organizations { id } } }', {}, 'membaca akun')).account?.organizations?.[0]?.id;
      const l = o ? (await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { service isDisconnected isLocked } }', { o }, 'membaca akun')).channels || [] : [];
      akun[s] = l.map((c) => `${c.service}${c.isDisconnected ? ' (terputus)' : ''}${c.isLocked ? ' (terkunci)' : ''}`).join(', ') || 'tidak ada kanal';
      ada ||= l.some((c) => c.service === 'linkedin' && !c.isDisconnected && !c.isLocked);
    } catch (e) { akun[s] = String(e.message).slice(0, 120); }
  }
  if (ada) { await lepasJeda(env, 'li3'); await mintaKirim(env, 'li3'); }
  return { linkedin: ada, akun };
}
/**
 * Kembali dari halaman izin → {balik, teks, ok}. Ponsel bisa membuka tautan yang sama dua kali (peramban, lalu aplikasi yang terpasang):
 * kodenya hanya ditukar sekali, dan pembukaan berikutnya menampilkan hasil yang sama selama 15 menit.
 */
export async function terimaSambung(env, p, q, f = fetch, tidur = (ms) => new Promise((s) => setTimeout(s, ms))) {
  const state = q.get('state') || '', kn = `pos/izin/${state}.json`, o = /^mb-[0-9a-f]{40,80}$/.test(state) && await env.DATA.get(kn), v = o && await o.json(); if (!v) return { teks: 'Tautan izinnya tidak dikenal. Mulai lagi dari portal, menu Autopost.' };
  if (!IZIN[v.p] || v.u !== alamatKembali(p) || Date.now() - v.at > 9e5) return { balik: v.balik, teks: 'Tautan izinnya sudah lewat 15 menit. Ulangi dari portal.' }; if (v.hasil) return v.hasil;
  if (v.pakai || !await env.DATA.put(kn, JSON.stringify({ ...v, pakai: Date.now() }), { onlyIf: match(o.etag) })) {
    for (let i = 0; i < 8; i += 1) { await tidur(1000); const b = await (await env.DATA.get(kn))?.json(); if (b?.hasil) return b.hasil; } return { balik: v.balik, teks: 'Izinnya sedang diproses. Lihat hasilnya di portal, menu Autopost.' };
  }
  const hasil = await tukarIzin(env, v, q, f); await env.DATA.put(kn, JSON.stringify({ ...v, pakai: 1, hasil })).catch(() => {}); return hasil;
}
/** Tukar kode izinnya dan simpan sambungannya terenkripsi. */
async function tukarIzin(env, v, q, f) {
  const p = v.p, gagal = (teks) => ({ balik: v.balik, teks });
  if (!q.get('code')) return gagal(`Izinnya belum diberikan${q.get('error_description') || q.get('error_message') ? `: ${(q.get('error_description') || q.get('error_message')).slice(0, 160)}` : ''}.`); const R = denganTiktok(kunciTetap(env), await bacaSambungan(env)), [, tukar, , a, b] = IZIN[p], id = R[a], rahasia = R[b], ambil = async (u, d) => jawab(KANAL[v.k].nama, await f(`${u}?${new URLSearchParams(d)}`), 'menukar izin');
  try {
    const pin = p === 'pinterest', t = await jawab(KANAL[v.k].nama, await f(tukar, { ...isian({ grant_type: 'authorization_code', code: q.get('code').replace(/#_$/, ''), redirect_uri: v.u, ...(pin ? { continuous_refresh: 'true' } : p === 'tiktok' ? { client_key: id, client_secret: rahasia } : { client_id: id, client_secret: rahasia }) }), ...(pin && { headers: kepalaPin(R) }) }), 'menukar izin'); let s;
    if (p === 'facebook') {
      s = await halamanDari(env, t.access_token, f); if (s.galat) return gagal(s.galat);
      const ig = await instagramDari(env, t.access_token, f).catch(() => null); if (ig?.token && await tulisSambungan(env, 'instagram', ig)) { await lepasJeda(env, 'ig3'); s.nama = `${s.nama} dan Instagram ${ig.nama}`; }   // izin yang sama membuka akun Instagram Halamannya
    } else if (p === 'threads') {
      s = await threadsDari(env, t.access_token, f); if (s.galat) return gagal(s.galat); if (await threadsDipakai(env, p, s.nama)) return gagal(SUDAH_DIPAKAI(s.nama));
    } else if (pin) {
      const me = await f(`${PIN}/user_account`, { headers: { authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()).catch(() => ({})); s = { ...tokenPin(t), nama: me.username ? `@${me.username}` : '' };
    } else if (p === 'tiktok') {
      const me = await f(`${TIK}/user/info/?fields=display_name`, { headers: { authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()).catch(() => ({})); s = { ...tokenTiktok(t), nama: me.data?.user?.display_name || '' };
    } else { const me = await f('https://api.linkedin.com/v2/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()).catch(() => ({})); if (!me.sub) return gagal('LinkedIn tidak memberi nama profilnya. Ulangi sekali lagi.'); s = { token: t.access_token, sub: me.sub, nama: String(me.name || 'Profil pribadi').slice(0, 60), habis: Date.now() + (+t.expires_in || 5184e3) * 1e3, at: Date.now() }; }
    const lain = p === 'facebook' ? await simpanHalaman(env, s) : await tulisSambungan(env, p, s) ? 0 : -1; if (lain < 0) return gagal('Belum tersimpan. Ulangi sekali lagi.'); if (lain) s.nama = `${s.nama}, bersama ${lain} Halaman lain`; await lepasJeda(env, v.k); await mintaKirim(env, v.k); return { ok: true, balik: v.balik, teks: `${KANAL[v.k].nama} tersambung${s.nama ? ` sebagai ${s.nama}` : ''}. Posting pertama berangkat dalam lima menit.` };
  } catch (e) { return gagal(String(e?.message || e).slice(0, 200)); }
}

/**
 * Contoh posting jadi untuk setiap Halaman topik, tanpa mengirim apa pun: berita yang akan dipilih sekarang, teksnya, tagarnya, dan letak tautannya,
 * beserta banyaknya berita yang cocok. Halaman yang belum tersambung memakai topik bawaannya.
 */
export async function contohHalaman(env, asal, { komen = true, saja = '' } = {}) {
  const S = await bacaSambungan(env), A = await aturan(env, 0, { halaman: { ...Object.fromEntries(Object.keys(TOPIK_AWAL).map((id) => [id, { nama: '' }])), ...S.halaman } }), l = await berita(env), klaim = new Set(), kini = Date.now(), out = [];
  for (const [k, a] of Object.entries(A).filter(([y, z]) => HAL.test(y) && z.topik && (!saja || y === saja))) {
    const x = await bahan(env, asal, k, { ...a, v: 0 }, {}, {}, klaim), cocok = (hari) => l.filter((y) => kini - Date.parse(y.d) < hari * HARI && cocokTopik(a.topik, y));
    out.push({ k, topik: a.topik, maks: a.maks, jeda: a.jeda, sehari: cocok(1).length, tigaHari: cocok(3).length, lain: cocok(3).slice(0, 12).map((y) => y.t), ...(x && { judul: x.t, gambar: x.gambar, teks: keterangan(k, x, a.bs, { n: a.tagar, topik: a.topik, foto: 1, komen }), komentar: komen ? `${KOMENTAR[a.bs] || KOMENTAR.en} ${x.url}` : '' }) });
  }
  return { umur: l.length ? Math.round((kini - Date.parse(l.at(-1).d)) / HARI * 10) / 10 : 0, berita: l.length, halaman: out };
}
