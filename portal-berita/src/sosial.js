/**
 * Autopost Media Bahari sendiri (pemilik, 29 Des 2026: „bikin control autopost sendiri aja yg bisa d lihat super admin & owner … ga usah
 * numpang di aisign“). Setiap lima menit jam situs (jam/) memanggil tik(): paling banyak dua kanal yang gilirannya tiba memposting satu
 * berita atau satu video. Berita dan videonya sama dengan yang tayang di situs, selalu dengan tautan dan tagar.
 *
 *   pos/atur.json      pengaturan setiap kanal dari portal        pos/keadaan.json   yang sudah diposting, jeda, dan galat terakhir
 *   pos/minta.json     „Kirim sekarang“ dari portal                pos/log.json       240 posting terakhir
 *   kunci/sosial.json  sambungan lewat tombol atau token yang ditempel (Facebook, Instagram, Threads, Pinterest, LinkedIn), terenkripsi; kunci tetap datang dari secret SOSIAL
 *                      juga kunci API Buffer pemilik („buffer“): Pinterest dan LinkedIn lewat Buffer memakai akun mana pun yang punya kanalnya
 *
 * Posting yang tidak pasti gagal dianggap sudah terbit, supaya tidak pernah ganda.
 */
import { berita, baca, lupakan, satu, match } from './data.js';
import { al, alBerita, kode } from './alamat.js';
import { topikBahasa, varian, tgl, wib } from './alat.js';
import { tutup, buka } from './pena.js';
import { polos } from './umpan.js';

const G = 'https://graph.facebook.com/v26.0', T = 'https://graph.threads.com', PIN = 'https://api.pinterest.com/v5', BUF = 'https://api.buffer.com', TIK = 'https://open.tiktokapis.com/v2';
const ATUR = 'pos/atur.json', KEADAAN = 'pos/keadaan.json', MINTA = 'pos/minta.json', LOG = 'pos/log.json', SAMBUNG = 'kunci/sosial.json';
const JAM = 36e5, HARI = 24 * JAM;

/** maks = posting sehari, jeda = menit antarposting, dari dan sampai = jam WIB, v = video ikut dikirim, puncak = batas aman platformnya. */
export const KANAL = {
  fb: { nama: 'Facebook', i: 'fb', akun: 'Halaman Media Bahari', on: 1, bs: '', maks: 60, jeda: 15, dari: 5, sampai: 24, v: 1, puncak: 120, tombol: 'facebook' },
  ig3: { nama: 'Instagram', i: 'ig', akun: '@mediabahari', on: 1, bs: '', maks: 15, jeda: 60, dari: 5, sampai: 24, v: 1, puncak: 45, kunci: 'instagram' },
  ig: { nama: 'Instagram', i: 'ig', akun: '@jurnalseru2an', on: 1, bs: '', maks: 15, jeda: 60, dari: 6, sampai: 23, v: 1, puncak: 45 },
  ig2: { nama: 'Instagram', i: 'ig', akun: '@flagship_2026', on: 1, bs: 'en', maks: 15, jeda: 60, dari: 0, sampai: 24, v: 1, puncak: 45 },
  th: { nama: 'Threads', i: 'th', akun: '', on: 1, bs: 'en', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, tombol: 'threads' },
  th2: { nama: 'Threads', i: 'th', akun: '@jurnalseru2an', on: 1, bs: '', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, kunci: 'threads2' },
  th3: { nama: 'Threads', i: 'th', akun: '@mediabahari', on: 1, bs: '', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 1, puncak: 100, kunci: 'threads3' },
  x: { nama: 'X', i: 'ex', akun: '@media_bahari', on: 1, bs: 'en', maks: 16, jeda: 80, dari: 0, sampai: 24, v: 0, puncak: 30 },
  pin: { nama: 'Pinterest', i: 'pin', akun: '', on: 1, bs: 'en', maks: 24, jeda: 40, dari: 0, sampai: 24, v: 0, puncak: 50, tombol: 'pinterest' },
  li: { nama: 'LinkedIn', i: 'li', akun: '', on: 1, bs: 'en', maks: 3, jeda: 240, dari: 8, sampai: 22, v: 0, puncak: 10, tombol: 'linkedin' },
  tt: { nama: 'TikTok', i: 'tt', akun: '', on: 1, bs: '', maks: 2, jeda: 360, dari: 7, sampai: 21, v: 1, puncak: 5, tombol: 'tiktok' },
};
/** Izin lewat tombol. Alamat kembalinya sudah terdaftar di aplikasi pemilik; aisign.my.id hanya meneruskannya ke situs ini. */
const IZIN = {
  facebook: ['https://www.facebook.com/v26.0/dialog/oauth', `${G}/oauth/access_token`, 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish', 'fbi', 'fbs'],
  threads: ['https://threads.com/oauth/authorize', `${T}/oauth/access_token`, 'threads_basic,threads_content_publish', 'thi', 'ths'],
  linkedin: ['https://www.linkedin.com/oauth/v2/authorization', 'https://www.linkedin.com/oauth/v2/accessToken', 'openid profile w_member_social', 'lii', 'lis'],
  pinterest: ['https://www.pinterest.com/oauth/', `${PIN}/oauth/token`, 'boards:read,boards:write,pins:read,pins:write,user_accounts:read', 'pni', 'pns'],
  tiktok: ['https://www.tiktok.com/v2/auth/authorize/', 'https://open.tiktokapis.com/v2/oauth/token/', 'user.info.basic,video.upload', 'tti', 'tts'],
};
/** Halaman Media Bahari (facebook.com/media.bahari): nomor Halaman dan nomor profilnya; Halaman lain tidak pernah dipakai. */
const HALAMAN_FB = ['1515930731606160', '61598275736228'], cariHalaman = (l) => l.find((x) => HALAMAN_FB.includes(String(x.id))) || l.find((x) => /^media\s*bahari$/i.test((x.name || '').trim())), 
  // alamat kembali yang terdaftar di aplikasi Meta (pemilik, 29 Des 2026); yang kedua dicoba lewat „Jalur lain“ bila yang pertama ditolak. Sambungan yang diminta diketahui dari state-nya
  JALUR = { facebook: ['instagram', 'facebook'], threads: ['threads', 'instagram'], linkedin: ['linkedin'], pinterest: ['mb', 'en'], tiktok: ['tiktok'] },
  // aplikasi Pinterest pemilik mendaftarkan alamat di situs ini sendiri (index.js menangkapnya)
  alamatKembali = (j) => ({ mb: 'https://mediabahari.id/pinterest/callback', en: 'https://mediabahari.id/en', tiktok: 'https://mediabahari.id/tiktok/callback' })[j] || `https://aisign.my.id/oauth/${j}/callback`;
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
export async function aturan(env, umur = 5) { const v = (await baca(env, ATUR, umur)) || {}; return Object.fromEntries(Object.entries(KANAL).map(([k, d]) => [k, { ...d, ...(v[k] || {}) }])); }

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
const tagar = (l, n) => [...new Set(['MediaBahari', ...l.map(tag)].filter((x) => x.length > 1 && x.length < 40))].slice(0, n).map((x) => `#${x}`).join(' ');
const potong = (t, n) => { const h = [...t]; return h.length <= n ? t : `${h.slice(0, n - 1).join('').replace(/[,;:]?\s+\S*$/u, '')}…`; };
/** Paragraf utuh dari isi beritanya, tanpa subjudul, sampai batasnya. */
const petik = (isi, maks) => { let n = 0; const l = []; for (const p of String(isi || '').split('\n\n')) { if (p.length < 70) continue; if (n + p.length > maks) break; l.push(p); n += p.length + 2; } return l.join('\n\n'); };
/** Panjang menurut X: tautan dihitung 23, dan huruf seperti Mandarin dihitung dua. */
export const bobotX = (t) => [...String(t).replace(/https?:\/\/\S+/g, 'x'.repeat(23))].reduce((n, h) => { const c = h.codePointAt(0); return n + (c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2); }, 0);
const muatX = (t, maks) => { let n = [...t].length; while (n > 1 && bobotX(potong(t, n)) > maks) n -= 1; return potong(t, n); };
const susun = (bagian, maks) => { const ekor = bagian.slice(1).filter(Boolean).join('\n\n'); return [potong(bagian[0], Math.max(40, maks - [...ekor].length - 2)), ekor].filter(Boolean).join('\n\n'); };
/** Keterangan lengkap satu bahan untuk satu kanal. */
export function keterangan(k, x, bs) {
  const ajak = (x.video || x.j === 'v' ? TONTON : LANJUT)[bs] || LANJUT.en, isi = (n) => petik(x.isi, n) || x.e;
  if (k === 'fb') return susun([`${x.t}\n\n${isi(1500)}`, ajak, tagar(x.tag, 5)], 5000);
  if (k.startsWith('ig')) return susun([`${x.t}\n\n${isi(1300)}`, ajak, tagar(x.tag, 5)], 2150);
  if (k.startsWith('th')) return susun([[...`${x.t}\n\n${x.e}`].length + [...x.url].length < 440 ? `${x.t}\n\n${x.e}` : x.t, x.url, tagar(x.tag.length ? [x.tag[0]] : [], 2).split(' ').at(-1)], 495);
  if (k === 'x') { const ekor = `${x.url}\n\n${tagar(x.tag, 3)}`, sisa = 276 - bobotX(ekor); return `${bobotX(`${x.t}\n\n${x.e}`) <= sisa ? `${x.t}\n\n${x.e}` : muatX(x.t, sisa)}\n\n${ekor}`; }
  if (k === 'li') return susun([`${x.t}\n\n${isi(900)}`, x.url, tagar(x.tag, 5)], 2900);
  if (k === 'tt') return susun([`${x.t}\n\n${x.e}`, tagar(x.tag, 5)], 2100);
  return susun([x.e, tagar(x.tag, 5)], 790);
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
const KIRIM = {
  // TikTok hanya menerima berkasnya: videonya masuk Kotak Masuk akun itu, teksnya ditempel pemilik saat menekan Posting
  async tt({ env, f, S, st }, x, teks) {
    const o = await env.DATA.get(`film/${x.kode.slice(2)}.mp4`); if (!o) throw new Galat('TikTok: berkas videonya sudah tidak ada');
    const film = await o.arrayBuffer(), n = film.byteLength, r = await f(`${TIK}/post/publish/inbox/video/init/`, { method: 'POST', headers: { authorization: `Bearer ${S.tiktok.token}`, 'content-type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ source_info: { source: 'FILE_UPLOAD', video_size: n, chunk_size: n, total_chunk_count: 1 } }) }), j = await r.json().catch(() => ({}));
    if (j.error?.code !== 'ok') throw new Galat(`TikTok menolak: ${String(j.error?.message || j.error?.code || r.status).slice(0, 160)}`, { tunda: 6 * JAM });
    const u = await f(j.data.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-range': `bytes 0-${n - 1}/${n}` }, body: film }); if (!u.ok) throw new Galat(`TikTok: videonya tidak terunggah (HTTP ${u.status})`);
    st.ket = teks; return { id: String(j.data.publish_id), url: '' };
  },
  async fb(a, x, teks) {
    const h = a.S.facebook, j = x.video ? await kirimLah('Facebook', a.f, `${G}/${h.id}/videos`, isian({ file_url: x.video, title: x.t.slice(0, 250), description: `${teks}\n\n${x.url}`, access_token: h.token }), 'mengirim video')
      : await kirimLah('Facebook', a.f, `${G}/${h.id}/feed`, isian({ message: teks, link: x.url, access_token: h.token }), 'memposting');
    const id = String(j.post_id || j.id); return { id, url: x.video ? `https://www.facebook.com/${h.id}/videos/${id}` : `https://www.facebook.com/${id}` };
  },
  ig: (a, x, teks, w) => instagram(a, a.R.ig, x, teks, w), ig2: (a, x, teks, w) => instagram(a, a.R.ig2, x, teks, w), ig3: (a, x, teks, w) => instagram({ ...a, R: { igt: a.S.instagram.token } }, a.S.instagram.id, x, teks, w),
  th: (a, x, teks, w) => threads(a, a.S.threads.token, x, teks, w), th2: (a, x, teks, w) => threads(a, a.S.threads2.token, x, teks, w), th3: (a, x, teks, w) => threads(a, a.S.threads3.token, x, teks, w),
  async pin(a, x, teks) {
    if (!(a.st.uji > Date.now())) try { return await pinLangsung(a, x, teks); } catch (e) {
      if (!/trial access/i.test(e.message)) throw e; a.st.uji = Date.now() + HARI;   // aplikasi baru belum boleh membuat pin; dicoba lagi setiap hari, dan begitu Pinterest membukanya jalur ini dipakai kembali
    }
    return pinBuffer(a, x, teks);
  },
  async li({ f, R, S, st }, x, teks) {
    if (S.linkedin?.token) {
      const h = { authorization: `Bearer ${S.linkedin.token}`, 'linkedin-version': '202607', 'x-restli-protocol-version': '2.0.0', 'content-type': 'application/json' }, lolos = teks.replace(/[\\|{}@[\]()<>*_~]/g, (c) => `\\${c}`);
      let r; try { r = await f('https://api.linkedin.com/rest/posts', { method: 'POST', headers: h, body: JSON.stringify({ author: `urn:li:person:${S.linkedin.sub}`, commentary: lolos, visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, content: { article: { source: x.url, title: potong(x.t, 390), description: potong(x.e, 3900) } }, lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false }) }); } catch { throw new Galat('LinkedIn tidak menjawab saat memposting', { pasti: false }); }
      if (!r.ok) await jawab('LinkedIn', r, 'memposting', false); const id = r.headers.get('x-restli-id') || ''; return { id, url: id ? `https://www.linkedin.com/feed/update/${id}/` : '' };
    }
    return lewatBuffer({ f, R, S, st }, 'LinkedIn', 'linkedin', ['gh', 'r2'], { text: teks, metadata: { linkedin: { linkAttachment: { url: x.url, title: potong(x.t, 190) } } } }, 'Tekan Sambungkan LinkedIn di kartu ini; sesudah itu berangkat sendiri');
  },
  // kartu berita di X dibuat X sendiri dari tautannya
  x: (a, x, teks) => lewatBuffer(a, 'X', 'twitter', ['r2', 'gh'], { text: teks, metadata: { twitter: { isAiGenerated: true } } }, 'Sambungkan akun X di publish.buffer.com; sesudah itu berangkat sendiri'),
};

/* ── kunci aplikasi TikTok: ditempel pemilik di portal (Sandbox atau Production), disimpan terenkripsi ── */
const denganTiktok = (R, S) => ({ ...R, ...(S.tiktokApp && { tti: S.tiktokApp.id, tts: S.tiktokApp.rahasia }) }), tokenTiktok = (t) => ({ token: t.access_token, segar: t.refresh_token, habis: Date.now() + (+t.expires_in || 86400) * 1e3, at: Date.now() });
export async function simpanApp(env, id, rahasia) { return [id, rahasia].every((x) => /^[\w-]{10,80}$/.test(x)) && tulisSambungan(env, 'tiktokApp', { id, rahasia }); }

/* ── keadaan setiap kanal ── */
/** Nama sambungan sebuah kanal di kunci/sosial.json; kosong bila kuncinya dari pengaturan GitHub. */
const laci = (a) => a?.tombol || a?.kunci || '';
export const tersambung = (k, R, S) => ({ fb: !!S.facebook?.token, ig: !!(R.igt && R.ig), ig2: !!(R.igt && R.ig2), ig3: !!S.instagram?.token && !(S.instagram.habis < Date.now()), th: !!S.threads?.token && !(S.threads.habis < Date.now()), th2: !!S.threads2?.token && !(S.threads2.habis < Date.now()), th3: !!S.threads3?.token && !(S.threads3.habis < Date.now()), pin: !!S.pinterest?.token, tt: !!S.tiktok?.token, li: !!(S.linkedin?.token || R.buf || S.buffer?.token), x: !!(R.buf || S.buffer?.token) })[k];
/** Alasan sebuah kanal belum memposting sekarang; kosong = gilirannya tiba. minta = diminta dari portal: jarak, jam, dan jatah tidak dihitung. */
export function halangan(k, a, st = {}, R = {}, S = {}, kini = Date.now(), minta = false) {
  if (!tersambung(k, R, S)) return 'sambung'; if (st.w) return ''; if (minta) return '';
  if (!a.on) return 'mati'; if (st.jeda > kini) return 'jeda'; const j = wib(new Date(kini).toISOString()).getUTCHours();
  if (a.dari < a.sampai ? j < a.dari || j >= a.sampai : j < a.dari && j >= a.sampai) return 'jam';
  if (st.hari === tgl(new Date(kini).toISOString(), 'iso') && st.n >= a.maks) return 'jatah'; return kini - (st.at || 0) < a.jeda * 6e4 - 3e4 ? 'jarak' : '';
}
/** Semua yang dibutuhkan halaman portal. */
export async function ringkasan(env) {
  const [A, s, S, l] = await Promise.all([aturan(env, 0), baca(env, KEADAAN, 0), bacaSambungan(env), baca(env, LOG, 0)]), R = denganTiktok(kunciTetap(env), S), hari = tgl(0, 'iso');
  return { at: s?.at || 0, log: l?.a || [], kanal: Object.entries(A).map(([k, a]) => { const st = s?.k?.[k] || {}; return { k, ...a, hal: halangan(k, a, st, R, S), hariIni: st.hari === hari ? st.n : 0, jedaSampai: st.jeda || 0, galat: st.g || '', galatPada: st.gd || 0, akhir: st.at || 0, diolah: !!st.w, ket: st.ket || '', diBuffer: !!(st.lewat || st.buf), bisaTombol: !!(a.tombol && R[IZIN[a.tombol][3]] && R[IZIN[a.tombol][4]]), lewatTombol: !!S[laci(a)]?.token, namaAkun: S[laci(a)]?.nama || a.akun, segarkan: S[laci(a)]?.data || 0 }; }) };
}

/* ── memilih bahan ── */
async function bahan(env, asal, k, a, st) {
  const bs = a.bs, sudah = new Set(st.sudah || []), kini = Date.now(), umur = (d) => (kini - Date.parse(d)) / JAM;
  if (k === 'tt' || (a.v && kini - (st.vt || 0) > 2 * JAM)) {
    const v = ((await baca(env, 'video/daftar.json', 60))?.a || []).find((x) => x.f && umur(x.d) < 72 && !sudah.has(`v-${x.id}`) && (k === 'fb' || x.p));
    if (v) return { kode: `v-${v.id}`, j: 'v', c: 'video', t: (bs && v[`t_${bs}`]) || v.t, e: (bs && v[`e_${bs}`]) || v.e || v.t, isi: '', url: asal + al(bs, `/video/${v.id}`), video: `${asal}/film/${v.id}.mp4`, gambar: asal + varian(v.i, '-og.jpg'), tag: v.tg || ['Berita', 'Video'] };
  }
  if (k === 'tt') return null;   // TikTok hanya video singkat
  const akhir = st.c || [], l = (await berita(env, bs)).filter((x) => x.i && umur(x.d) < 30 && !sudah.has(kode(x.slug))).map((x) => [x, umur(x.d) + akhir.filter((c) => c === x.c).length * 5]).sort((x, y) => x[1] - y[1]);
  for (const [x] of l.slice(0, 3)) {
    const y = await satu(env, x.slug, bs); if (!y?.body) continue;
    return { kode: kode(x.slug), j: 'b', c: x.c, t: y.t, e: y.e, isi: polos(y.body), url: asal + alBerita(bs, x.slug, y.t), gambar: asal + varian(x.i, '-og.jpg'), tag: topikBahasa({ ...x, t: y.t, e: y.e, tn: y.tn }, bs).map(([, n]) => n) };
  }
  return null;
}

/** Satu denyut: paling banyak dua kanal. Hasilnya hanya angka dan kalimat, tidak pernah kunci. */
export async function tik(env, asal, { f = fetch, tidur = (ms) => new Promise((s) => setTimeout(s, ms)), maks = 2 } = {}) {
  const o = await env.DATA.get(KEADAAN), s = o ? await o.json() : { k: {} }; if (s.sibuk > Date.now()) return { ket: 'sedang bekerja' };
  s.sibuk = Date.now() + 24e4; if (!await env.DATA.put(KEADAAN, JSON.stringify(s), { onlyIf: match(o?.etag) })) return { ket: 'didahului denyut lain' };
  const hasil = [], catatan = [];
  try {
    const [A, S0, m] = await Promise.all([aturan(env, 0), bacaSambungan(env), env.DATA.get(MINTA)]), R = kunciTetap(env), minta = m ? await m.json() : {}, S = await segarkan(env, S0, f);
    const giliran = Object.keys(KANAL).filter((k) => !halangan(k, A[k], s.k[k], R, S, Date.now(), !!minta[k])).sort((x, y) => (minta[y] ? 1 : 0) - (minta[x] ? 1 : 0) || (s.k[x]?.at || 0) - (s.k[y]?.at || 0)).slice(0, maks);
    if (Object.keys(minta).length) await env.DATA.delete(MINTA);
    await Promise.all(giliran.map(async (k) => {
      const st = s.k[k] ||= {}, a = A[k], alat = { env, f, tidur, R, S, st }, hari = tgl(0, 'iso'); let x = st.w?.x;
      try {
        if (!x) x = await bahan(env, asal, k, a, st); if (!x) { hasil.push(`${k}: tidak ada bahan baru`); return; }
        const y = x.url ? { ...x, url: `${x.url}?dari=${k.replace(/\d+$/, '')}` } : x, r = await KIRIM[k](alat, y, keterangan(k, y, a.bs), st.w?.id); // tanda saluran untuk statistik
        if (r.wadah) { if (st.w && Date.now() - st.w.at > 45 * 6e4) throw new Galat('medianya tidak selesai diolah'); st.w = { id: r.wadah, x: { ...x, isi: (x.isi || '').slice(0, 1600) }, at: st.w?.at || Date.now() }; hasil.push(`${k}: diolah`); return; }
        selesai(st, x, hari); Object.assign(st, { gagal: 0, g: '', jeda: 0 }); catatan.push({ k, d: new Date().toISOString(), t: x.t.slice(0, 120), u: r.url, l: x.url, ...(x.j === 'v' ? { v: 1 } : {}) }); hasil.push(`${k}: terkirim`);
      } catch (e) {
        const g = e instanceof Galat ? e : new Galat(String(e?.message || e).slice(0, 160), { pasti: false }), sama = st.gk === x?.kode; delete st.w;
        Object.assign(st, { g: g.message, gd: Date.now(), gk: x?.kode, gagal: (st.gagal || 0) + 1 }); st.jeda = Date.now() + (g.tunda || Math.min(6 * JAM, 10 * 6e4 * 2 ** (st.gagal - 1)));
        if (x && (!g.pasti || sama)) selesai(st, x, hari);   // tidak pasti gagal, atau sudah dua kali ditolak: tidak diulang
        catatan.push({ k, d: new Date().toISOString(), t: (x?.t || '').slice(0, 120), l: x?.url || '', g: g.message }); hasil.push(`${k}: ${g.message}`);
      }
    }));
    if (catatan.length) { const l = await env.DATA.get(LOG), v = l ? await l.json() : { a: [] }; await env.DATA.put(LOG, JSON.stringify({ a: [...catatan, ...v.a].slice(0, 240) })); lupakan(LOG); }
  } finally { s.sibuk = 0; s.at = Date.now(); await env.DATA.put(KEADAAN, JSON.stringify(s)); lupakan(KEADAAN); }
  return { ket: hasil.join(' · ') || 'belum ada giliran' };
}
function selesai(st, x, hari) { st.at = Date.now(); if (x.j === 'v') st.vt = st.at; st.n = st.hari === hari ? (st.n || 0) + 1 : 1; st.hari = hari; st.sudah = [x.kode, ...(st.sudah || [])].slice(0, 500); st.c = [x.c, ...(st.c || [])].slice(0, 3); delete st.w; delete st.gk; }
const kepalaPin = (R) => ({ authorization: `Basic ${btoa(`${R.pni}:${R.pns}`)}`, 'content-type': 'application/x-www-form-urlencoded' }), tokenPin = (t) => ({ token: t.access_token, ...(t.refresh_token && { segar: t.refresh_token }), habis: Date.now() + (+t.expires_in || 2592e3) * 1e3, at: Date.now() });
/** Token Threads dan Instagram berlaku 60 hari dan diperpanjang sendiri setiap pekan. */
async function segarkan(env, S, f) {
  const tt = S.tiktok, app = S.tiktokApp; if (tt?.segar && app && tt.habis - Date.now() < JAM && Date.now() - (tt.coba || 0) > JAM) {   // TikTok: token sehari, diperbarui sendiri
    const j = await f(`${TIK}/oauth/token/`, isian({ client_key: app.id, client_secret: app.rahasia, grant_type: 'refresh_token', refresh_token: tt.segar })).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...tt, ...tokenTiktok(j), coba: 0 } : { ...tt, coba: Date.now() }; await tulisSambungan(env, 'tiktok', baru); S = { ...S, tiktok: baru };
  }
  const p = S.pinterest; if (p?.segar && p.habis - Date.now() < 5 * HARI && Date.now() - (p.coba || 0) > HARI) {   // Pinterest: 30 hari, diperbarui sendiri lima hari sebelum habis
    const j = await f(`${PIN}/oauth/token`, { ...isian({ grant_type: 'refresh_token', refresh_token: p.segar }), headers: kepalaPin(kunciTetap(env)) }).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...p, ...tokenPin(j) } : { ...p, coba: Date.now() }; await tulisSambungan(env, 'pinterest', baru); S = { ...S, pinterest: baru };
  }
  for (const [k, u, jenis] of [...SLOT_THREADS.map((k) => [k, `${T}/refresh_access_token`, 'th_refresh_token']), ['instagram', 'https://graph.instagram.com/refresh_access_token', 'ig_refresh_token']]) {
    const x = S[k], kini = Date.now(); if (!x?.token || !x.habis || kini - Math.max(x.at, x.coba || 0) < HARI || (kini - x.at < 7 * HARI && x.habis - kini > 10 * HARI)) continue;
    const j = await f(`${u}?${new URLSearchParams({ grant_type: jenis, access_token: x.token })}`).then((r) => r.json()).catch(() => ({})), baru = j.access_token ? { ...x, token: j.access_token, habis: kini + (+j.expires_in || 5184e3) * 1e3, at: kini, coba: 0 } : { ...x, coba: kini }; await tulisSambungan(env, k, baru); S = { ...S, [k]: baru };
  }
  return S;
}

/* ── tombol portal ── */
export async function simpanAtur(env, k, isi) {
  if (!Object.hasOwn(KANAL, k)) return false; const d = KANAL[k], n = (v, a, b, c) => (Number.isFinite(+v) && v !== '' ? Math.min(b, Math.max(a, Math.round(+v))) : c);
  for (let i = 0; i < 4; i += 1) {
    const o = await env.DATA.get(ATUR), v = o ? await o.json() : {};
    v[k] = { on: isi.on === '1' ? 1 : 0, bs: ['', 'en', 'es', 'zh', 'ar', 'hi'].includes(isi.bs) ? isi.bs : d.bs, maks: n(isi.maks, 1, d.puncak, d.maks), jeda: n(isi.jeda, 5, 720, d.jeda), dari: n(isi.dari, 0, 23, d.dari), sampai: n(isi.sampai, 1, 24, d.sampai), v: isi.v === '1' ? 1 : 0 };
    if (await env.DATA.put(ATUR, JSON.stringify(v), { onlyIf: match(o?.etag) })) { lupakan(ATUR); return v[k]; }
  }
  return false;
}
export async function mintaKirim(env, k) { if (!Object.hasOwn(KANAL, k)) return false; const o = await env.DATA.get(MINTA), v = o ? await o.json() : {}; v[k] = Date.now(); await env.DATA.put(MINTA, JSON.stringify(v)); return true; }
/** Kanal yang diistirahatkan karena galat boleh langsung dicoba lagi sesudah pemiliknya membereskan akunnya. */
export async function lepasJeda(env, k) { const o = await env.DATA.get(KEADAAN); if (!o) return; const s = await o.json(); if (!s.k[k]) return; Object.assign(s.k[k], { jeda: 0, gagal: 0, g: '' }); for (const n of ['papan', 'buf', 'bs', 'pb', 'uji']) delete s.k[k][n]; await env.DATA.put(KEADAAN, JSON.stringify(s), { onlyIf: { etagMatches: o.etag } }); lupakan(KEADAAN); }
export const putuskan = (env, k) => tulisSambungan(env, laci(KANAL[k]), null);
/** Alamat halaman izin sebuah platform; state sekali pakai, berlaku 15 menit. */
export async function mulaiSambung(env, k, balik, r = 0) {
  const p = KANAL[k]?.tombol, R = denganTiktok(kunciTetap(env), await bacaSambungan(env)); if (!p || !R[IZIN[p][3]]) return ''; const state = `mb-${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/(?<!^mb)-/g, '');
  await env.DATA.put(`pos/izin/${state}.json`, JSON.stringify({ p, k, balik, u: kembaliDari(p, r), at: Date.now() })); return `${IZIN[p][0]}?${new URLSearchParams({ [p === 'tiktok' ? 'client_key' : 'client_id']: R[IZIN[p][3]], redirect_uri: kembaliDari(p, r), response_type: 'code', scope: IZIN[p][2], state })}`;
}
/** Token Halaman Media Bahari dari token pengguna, system user, atau Halaman itu sendiri. → {id, nama, token} atau {galat} */
async function halamanDari(env, token, f, izin = 'pages_manage_posts') {
  const R = kunciTetap(env), tanya = async (p, d) => (await f(`${G}/${p}?${new URLSearchParams(d)}`)).json().catch(() => ({})), d = (await tanya('debug_token', { input_token: token, access_token: `${R.fbi}|${R.fbs}` })).data || {};
  if (d.is_valid === false) return { galat: /logged out/i.test(d.error?.message || '') ? 'Tokennya sudah tidak berlaku karena akunnya keluar (logout). Buat token baru.' : 'Tokennya sudah tidak berlaku. Buat token baru.' };
  if (d.scopes && !d.scopes.includes(izin)) return { galat: `Token ini belum boleh memposting. Izin yang kurang: ${izin}.` };
  const data = (+d.data_access_expires_at || 0) * 1e3, perpanjang = async () => (await tanya('oauth/access_token', { grant_type: 'fb_exchange_token', client_id: R.fbi, client_secret: R.fbs, fb_exchange_token: token })).access_token || token;
  if (d.type === 'PAGE') { const h = await tanya('me', { fields: 'id,name', access_token: token }); return cariHalaman([h]) ? { id: String(h.id), nama: h.name, token: await perpanjang(), at: Date.now(), data } : { galat: `Token ini milik Halaman ${String(h.name || 'lain').slice(0, 60)}, bukan Media Bahari.` }; }
  const pakai = d.type === 'SYSTEM_USER' ? token : await perpanjang();
  const j = await tanya('me/accounts', { fields: 'id,name,access_token', limit: '100', access_token: pakai }), l = j.data || [], h = cariHalaman(l); if (h?.access_token) return { id: String(h.id), nama: h.name, token: h.access_token, at: Date.now(), data };
  return { galat: j.error ? `Facebook menolak: ${String(j.error.message || '').slice(0, 140)}` : l.length ? 'Halaman Media Bahari belum dicentang. Ulangi, lalu pilih Halaman Media Bahari.' : 'Belum ada Halaman yang dipilih. Ulangi, lalu centang Halaman Media Bahari.' };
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
  if (k === 'buffer') return tempelBuffer(env, token, f);
  const p = laci(KANAL[k]), jenis = p.replace(/\d+$/, ''), t = String(token || '').trim(); if (!['facebook', 'threads', 'instagram'].includes(jenis) || !/^[\w|.-]{40,600}$/.test(t)) return { galat: 'Itu bukan token. Salin seluruh tokennya, tanpa spasi.' };
  const s = await ({ facebook: halamanDari, threads: threadsDari, instagram: instagramDari })[jenis](env, t, f); if (s.galat) return s; if (jenis === 'threads' && await threadsDipakai(env, p, s.nama)) return { galat: SUDAH_DIPAKAI(s.nama) }; if (!await tulisSambungan(env, p, s)) return { galat: 'Belum tersimpan. Ulangi sekali lagi.' }; await lepasJeda(env, k); await mintaKirim(env, k); return { nama: s.nama };
}
/** Kunci API Buffer milik pemilik (pemilik, 29 Des 2026: „ini dulu masukan ke R2“): diuji dengan membaca akunnya, lalu disimpan terenkripsi. */
async function tempelBuffer(env, token, f) {
  const t = String(token || '').trim(); if (!/^[\w.-]{20,300}$/.test(t)) return { galat: 'Itu bukan kunci Buffer. Salin seluruh kuncinya, tanpa spasi.' };
  let c; try { const gql = tanyaBuffer('Buffer', f, t), o = (await gql('query { account { organizations { id } } }', {}, 'membaca akun')).account?.organizations?.[0]?.id; c = o ? (await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { service isDisconnected } }', { o }, 'membaca akun')).channels || [] : null; } catch (e) { return { galat: `Buffer menolak kuncinya: ${String(e.message).slice(0, 160)}` }; }
  if (!c) return { galat: 'Kunci Buffer itu tidak punya ruang kerja.' };
  if (!await tulisSambungan(env, 'buffer', { token: t, nama: c.filter((y) => !y.isDisconnected).map((y) => y.service).join(', ') })) return { galat: 'Belum tersimpan. Ulangi sekali lagi.' };
  await lepasJeda(env, 'pin'); await mintaKirim(env, 'pin'); return { nama: c.map((y) => y.service).join(', ') };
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
  if (ada) { await lepasJeda(env, 'li'); await mintaKirim(env, 'li'); }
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
    } else { const me = await f('https://api.linkedin.com/v2/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()).catch(() => ({})); if (!me.sub) return gagal('LinkedIn tidak memberi nama profilnya. Ulangi sekali lagi.'); s = { token: t.access_token, sub: me.sub, nama: 'Profil pribadi', habis: Date.now() + (+t.expires_in || 5184e3) * 1e3, at: Date.now() }; }
    if (!await tulisSambungan(env, p, s)) return gagal('Belum tersimpan. Ulangi sekali lagi.'); await lepasJeda(env, v.k); await mintaKirim(env, v.k); return { ok: true, balik: v.balik, teks: `${KANAL[v.k].nama} tersambung${s.nama ? ` sebagai ${s.nama}` : ''}. Posting pertama berangkat dalam lima menit.` };
  } catch (e) { return gagal(String(e?.message || e).slice(0, 200)); }
}
