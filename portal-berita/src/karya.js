/**
 * Karya asli Media Bahari: setiap gambar dan film berita dijual satu kali (1/1) di jaringan Base (pemilik, 29 Des 2026: „Address NFT 1/1
 * aja ya, di deploy dan di cetak saat ada pembeli, tp address di bikin dr skrg, setiap NFT beda address, mediabahari jd ga perlu biaya“).
 *
 *   nft/atur.json         alamat pencipta dan pembayaran, penanda harga, harga terendah/tertinggi, buka-tutup penjualan
 *   nft/k/<kode>.json     satu karya: berkas, berita, sidik SHA-256 berkas aslinya, alamat kontraknya, harga, keadaan
 *   nft/jual/<kode>.json  pembeliannya di rantai (ditulis sekali)      nft/tawar/…   penawaran      nft/setuju/…  harga yang disetujui
 *   nft/serah/<kode>.json serah terima karya yang dibayar dengan rupiah nft/janji/…  harga yang baru diminta, untuk pemeriksa pembelian
 *   idx/nft.json          daftar 900 karya terbaru: [kode, jenis, berkas, berita, kanal, tanggal, harga, keadaan]
 *
 * Alamat pencipta dan pembayaran tidak bisa diganti dari mana pun: tertanam di alamat setiap kontrak, dan situs ini berhenti menjual bila
 * isi nft/atur.json tidak cocok dengan SIDIK_PENCIPTA (pemilik: „hati2 di curi orang dan di hack orang/d ganti address owner“).
 */
import { cut, slugify, json } from './alat.js';
import { baca, lupakan, match, satu, tayang, tandaiUbah } from './data.js';
import { tandaTetap, jaga } from './kunci.js';

const SIDIK_PENCIPTA = 'd588d876d11ffeb68af9ec041be13968758db453709edaf152a24b296d73f182';
export const POLA = /^MB-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/, TERENDAH = 1e5, TERTINGGI = 1e7, DAFTAR = 'idx/nft.json';
/** Keadaan karya: dijual, ditahan redaksi, sudah dimiliki kolektor. */
export const ST = { jual: 0, tahan: 1, terjual: 2 };
const rantai = () => import('./rantai.js');
const sha = async (x) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? new TextEncoder().encode(x) : x))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Nomor seri sebuah berkas (nama gambar, atau v-<id> untuk film): sepuluh aksara dari sidiknya, tetap sama selamanya. */
export async function kodeKarya(berkas) { const n = BigInt(`0x${(await sha(`karya|${berkas}`)).slice(0, 13)}`) >> 2n, a = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let s = ''; for (let i = 9n; i >= 0n; i -= 1n) s += a[Number((n >> (i * 5n)) & 31n)]; return `MB-${s.slice(0, 5)}-${s.slice(5)}`; }
/** Nama berkas karya dari alamat gambar beritanya. */
export const berkasDari = (i) => (/^\/media\/([\w-]+)\.webp$/.exec(i || '') || [])[1] || '';
/** Berita duka dan bencana: karyanya tidak ditawarkan di halaman beritanya, dan ramainya berita tidak menaikkan harganya. */
export const duka = (a) => /\b(?:tewas|meninggal|wafat|korban|jenazah|duka|banjir|gempa|longsor|tsunami|kebakaran|kecelakaan|tabrak\w*|tenggelam|serangan|perang|bom|ledakan|pembunuhan|penembakan|penculikan|perkosaan|pelecehan|kekerasan|bunuh|wabah|pengungsi\w*|evakuasi|sar)\b/i.test(`${a.t} ${a.e}`);

/* ── pengaturan ── */
export async function aturan(env, segar) {
  if (segar) lupakan('nft/atur.json');
  const a = { buka: true, min: TERENDAH, maks: TERTINGGI, tanpa: ['ID'], ...await baca(env, 'nft/atur.json', 30) };
  a.aman = !!a.alamat && !!a.penanda && await sha(a.alamat.toLowerCase()) === SIDIK_PENCIPTA; return a;
}
/** Kunci penanda harga: dibuat sekali, disimpan rangkap dua di R2 tertutup. Paling jauh ia hanya bisa menjual seharga batas terendah. */
async function kunci(env, buat) {
  const o = await env.DATA.get('kunci/nft.json') || await env.DATA.get('kunci/nft-salinan.json'); if (o) return (await o.json()).k; if (!buat) return '';
  const k = `0x${[...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')}`, isi = JSON.stringify({ k, d: new Date().toISOString() });
  if (!await env.DATA.put('kunci/nft.json', isi, { onlyIf: match() })) return kunci(env); await env.DATA.put('kunci/nft-salinan.json', isi, { onlyIf: match() }); return k;
}
/** Pasang pengaturan pertama kali (lewat masukan tertutup atur.mjs). Alamat yang tidak cocok dengan sidiknya ditolak. */
export async function pasang(env, alamat) {
  const R = await rantai(); if (!R.alamatSah(alamat) || await sha(alamat.toLowerCase()) !== SIDIK_PENCIPTA) return { error: 'alamat tidak cocok dengan sidiknya' };
  const penanda = R.alamatKunci(await kunci(env, true)), o = await env.DATA.get('nft/atur.json'), a = o ? await o.json() : {};
  if (a.penanda && a.penanda !== penanda) return { error: 'kunci penanda berubah' };
  const ok = !!await env.DATA.put('nft/atur.json', JSON.stringify({ ...a, alamat: R.rapikan(alamat), penanda }), { onlyIf: match(o?.etag) }); lupakan('nft/atur.json'); return { ok };
}
/** Pengaturan dari portal. Alamat pencipta dan penanda selalu diambil dari isi lamanya, tidak pernah dari formulir. */
export async function simpanAturan(env, { buka, min, maks }) {
  const o = await env.DATA.get('nft/atur.json'); if (!o) return false;
  const ok = await env.DATA.put('nft/atur.json', JSON.stringify({ ...await o.json(), buka, min, maks }), { onlyIf: { etagMatches: o.etag } }); lupakan('nft/atur.json'); return !!ok;
}

/* ── karya ── */
export const karya = async (env, k, umur = 60) => (POLA.test(k) ? baca(env, `nft/k/${k}.json`, umur) : null);
export const hargaKarya = (w, a) => Math.min(a.maks, Math.max(a.min, TERENDAH, w.hp || w.hr || TERENDAH));
export const dijual = (w, a) => a.aman && a.buka && !w.st;
const isian = (w, a) => ({ pencipta: a.alamat, penanda: a.penanda, sidik: `0x${w.sha}`, kode: w.k }), barisan = (w, a) => [w.k, w.j, w.b, w.s, w.c, w.d, hargaKarya(w, a), w.st || 0];
async function catatDaftar(env, l) {
  for (let i = 0; i < 7; i += 1) {
    const o = await env.DATA.get(DAFTAR), d = o ? await o.json() : { n: 0, jual: 0, a: [] }, ada = new Map(d.a.map((x) => [x[0], x])), baru = l.filter((x) => !ada.has(x[0]));
    for (const x of l) { const y = ada.get(x[0]); if (x[7] === 2 && y?.[7] !== 2) d.jual += 1; ada.set(x[0], x); }
    d.n += baru.length; d.a = [...ada.values()].sort((x, y) => String(y[5]).localeCompare(String(x[5]))).slice(0, 900); d.at = Date.now();
    if (await env.DATA.put(DAFTAR, JSON.stringify(d), { onlyIf: match(o?.etag) })) { lupakan(DAFTAR); return true; }
    await new Promise((s) => setTimeout(s, 40 * 2 ** i));
  }
  return false;
}
/** Karya baru dari perawat (rawat.mjs), paling banyak 40 sekali kirim: alamat kontraknya dihitung di sini dan tidak pernah berubah lagi. */
export async function tambah(env, l) {
  const a = await aturan(env, true); if (!a.aman) return { error: 'pengaturan karya belum terpasang' }; const R = await rantai(), baris = [];
  for (const x of l.slice(0, 40)) {
    if (!/^[\w-]{3,90}$/.test(x.b) || !/^[0-9a-f]{64}$/.test(x.sha) || !['g', 'v'].includes(x.j)) continue;
    const k = await kodeKarya(x.b), w = { k, j: x.j, b: x.b, s: slugify(x.s), c: cut(x.c, 40), d: cut(x.d, 30), sha: x.sha, w: +x.w || 0, h: +x.h || 0, wn: (x.wn || []).filter((y) => /^#[0-9a-f]{6}$/.test(y)).slice(0, 5), u: Math.round(+x.u || 0), hr: Math.round(Math.min(TERTINGGI, Math.max(TERENDAH, +x.hr || TERENDAH))), ...(x.th ? { st: ST.tahan } : {}) }; // berita duka dan bencana: tidak dijual, kecuali redaksi membukanya sendiri
    w.al = R.alamatKarya(isian(w, a));
    if (await env.DATA.put(`nft/k/${k}.json`, JSON.stringify(w), { onlyIf: match() })) { lupakan(`nft/k/${k}.json`); baris.push(barisan(w, a)); }
  }
  if (baris.length) await catatDaftar(env, baris); return { ok: true, n: baris.length };
}
export async function ubahKarya(env, k, f) {
  for (let i = 0; i < 5; i += 1) {
    const o = POLA.test(k) && await env.DATA.get(`nft/k/${k}.json`); if (!o) return null; const w = f(await o.json()); if (!w) return null;
    if (await env.DATA.put(`nft/k/${k}.json`, JSON.stringify(w), { onlyIf: { etagMatches: o.etag } })) { lupakan(`nft/k/${k}.json`); await catatDaftar(env, [barisan(w, await aturan(env))]); return w; }
  }
  return null;
}

/* ── pembelian ── */
const dompetPendek = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
/** Catat pembelian yang sudah pasti di rantai. Boleh dipanggil berulang. */
async function catatJual(env, ctx, w, b) {
  const a = await aturan(env), nilai = b.mata === 'usdc' ? Math.round(Number(b.jumlah) / 1e6) : 0, usd = nilai || (await env.DATA.head(`nft/janji/${w.k}`))?.customMetadata?.usd || hargaKarya(w, a);
  const baru = await env.DATA.put(`nft/jual/${w.k}.json`, JSON.stringify({ k: w.k, ...b, usd: +usd, at: new Date().toISOString() }), { onlyIf: match() });
  await ubahKarya(env, w.k, (x) => ({ ...x, st: ST.terjual, pm: b.ke })); await env.DATA.delete(`nft/janji/${w.k}`);
  if (baru) { if (w.s) ctx.waitUntil(tandaiUbah(env, w.s).catch(() => null)); ctx.waitUntil(verifikasi(env, w)); await env.DATA.put(`log/${1e13 - Date.now()}-nft`, '', { customMetadata: { m: JSON.stringify({ n: dompetPendek(b.ke), a: 'membeli karya', t: `${w.k}, US$ ${(+usd).toLocaleString('id-ID')}`, d: new Date().toISOString() }) } }).catch(() => null); }
  return true;
}
/** Sumber kontraknya didaftarkan ke Sourcify, supaya siapa pun bisa membaca dan memeriksanya di BaseScan. */
async function verifikasi(env, w) {
  try { const { VERSI_SOLC } = await import('./kontrak.js'), s = await (await env.ASSETS.fetch('https://mediabahari.id/aset/kontrak-karya.json')).json(); await fetch(`https://sourcify.dev/server/v2/verify/8453/${w.al}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stdJsonInput: s, compilerVersion: VERSI_SOLC, contractIdentifier: 'KaryaBahari.sol:KaryaBahari' }), signal: AbortSignal.timeout(15e3) }); } catch { /* perawat mencobanya lagi */ }
}
/** Pemeriksa berkala (rawat.mjs): karya yang harganya baru diminta tetapi pembeliannya tidak dilaporkan peramban pembelinya. */
export async function periksaJanji(env, ctx) {
  const R = await rantai(), l = (await env.DATA.list({ prefix: 'nft/janji/', limit: 30, include: ['customMetadata'] })).objects; let n = 0;
  for (const o of l) {
    const w = await karya(env, o.key.slice(10), 0), p = w && await R.pemilik(w.al);
    if (p) { const b = await R.cariBeli(w.al) || { ke: p, mata: 'usdc', jumlah: '0', tx: '', blok: 0 }; await catatJual(env, ctx, w, b); n += 1; } else if (!w || (p === '' && Date.now() - Date.parse(o.uploaded) > 1728e5)) await env.DATA.delete(o.key);
  }
  return { diperiksa: l.length, terjual: n };
}
/** Karya terjual yang berkas bersih resolusi tingginya belum ada: dikerjakan mesin gambar atau mesin video. */
export async function pesanan(env) {
  const l = []; for (const o of (await env.DATA.list({ prefix: 'nft/jual/', limit: 200 })).objects) { const w = await karya(env, o.key.slice(9, -5), 0); if (w && !await env.DATA.head(w.j === 'v' ? `asli/video/${w.b.slice(2)}.mp4` : `asli/${w.b}-cetak.jpg`)) l.push({ j: w.j, b: w.b }); }
  return { l };
}
/** Tautan pribadi pemilik karya: berlaku hanya selama dompet itu masih memegang tokennya. */
export const tokenMilik = async (env, k, dompet) => `${k}-${(await sha(await tandaTetap(env, `milik|${k}|${dompet.toLowerCase()}`))).slice(0, 32)}`;
export async function bukaMilik(env, token) {
  const [, k, m] = /^(MB-\w{5}-\w{5})-([0-9a-f]{32})$/.exec(token) || [], w = k && await karya(env, k, 0); if (!w || w.st !== ST.terjual) return null;
  const p = await (await rantai()).pemilik(w.al) || (w.pm && await tokenMilik(env, k, w.pm) === token ? w.pm : ''); // rantai sedang tidak menjawab: pemilik terakhir yang tercatat
  return p && await tokenMilik(env, k, p) === `${k}-${m}` ? { w, pemilik: p, jual: await baca(env, `nft/jual/${k}.json`, 300) } : null;
}

/* ── permintaan dari halaman karya ── */
const salah = (error, s = 400) => json({ error }, s);
const WAKTU = 6e5, pesanMasuk = (d, w) => `mediabahari.id\n\nMembuka koleksi karya saya / Open my collection\n\nDompet / Wallet: ${d}\nWaktu / Time: ${w}`;
const pesanTawar = (k, d, usd, w) => `mediabahari.id\n\nPenawaran karya / Offer for the work ${k}\nNilai / Amount: US$ ${usd}\n\nDompet / Wallet: ${d}\nWaktu / Time: ${w}`;
const segar = (w) => Math.abs(Date.now() - Date.parse(w)) < WAKTU;

export async function layanan(req, env, ctx, p, u) {
  if (req.method === 'GET') {
    if (p === '/api/karya/kurs') { try { return json({ eth: Number(await (await rantai()).kursEth()) / 1e8 }, 200, { 'cache-control': 'public, max-age=120' }); } catch { return json({ eth: 0 }, 200, { 'cache-control': 'public, max-age=20' }); } }
    if (p === '/api/karya/alamat') { const x = u.searchParams.get('a'), R = await rantai(); return R.alamatSah(x) ? json({ a: R.rapikan(x) }, 200, { 'cache-control': 'public, max-age=86400' }) : salah('dompet'); }
    const w = p === '/api/karya/pemilik' && await karya(env, u.searchParams.get('k') || ''); if (!w) return salah('tidak ada', 404);
    return json({ pemilik: await (await rantai()).pemilik(w.al) }, 200, { 'cache-control': 'public, max-age=60' });
  }
  let b; try { b = JSON.parse((await req.text()).slice(0, 2e4)); } catch { return salah('isi'); }
  const R = await rantai(), ke = R.alamatSah(b.ke) ? R.rapikan(b.ke) : '';
  if (p === '/api/karya/saya') {
    if (!ke || !segar(b.waktu) || !await R.tandaBenar(ke, pesanMasuk(ke, b.waktu), b.ttd)) return salah('tanda', 403);
    const punya = []; for (const o of (await env.DATA.list({ prefix: 'nft/jual/', limit: 300 })).objects) { const w = await karya(env, o.key.slice(9, -5), 0), m = w && (await R.pemilik(w.al) ?? w.pm); if (m && m.toLowerCase() === ke.toLowerCase()) { if (m !== w.pm) await ubahKarya(env, w.k, (x) => ({ ...x, pm: m })); punya.push({ k: w.k, b: w.b, j: w.j, l: `/milik/${await tokenMilik(env, w.k, ke)}` }); } }
    const tawar = (await env.DATA.list({ prefix: 'nft/tawar/', limit: 1000, include: ['customMetadata'] })).objects.map((o) => JSON.parse(o.customMetadata?.m || '{}')).filter((x) => x.ke === ke).slice(0, 30).map(({ k, usd, st, b: bl, d }) => ({ k, usd, st, b: bl, d }));
    return json({ punya, tawar });
  }
  const w = await karya(env, String(b.k || ''), 5), a = await aturan(env); if (!w) return salah('tidak ada', 404);
  if (p === '/api/karya/terima') { // peramban pembeli melaporkan transaksinya; yang dipercaya hanya catatan di rantai
    if (!/^0x[0-9a-f]{64}$/i.test(b.tx || '')) return salah('tx'); if (w.st === ST.terjual) return json({ ok: true, pemilik: w.pm });
    const j = await R.bacaBeli(w.al, b.tx).catch(() => undefined); if (j === undefined) return json({ tunggu: true }, 202); if (!j) return salah('bukan pembelian', 409);
    await catatJual(env, ctx, w, j); return json({ ok: true, pemilik: j.ke });
  }
  if (!dijual(w, a)) return salah(w.st === ST.terjual ? 'terjual' : 'tutup', 409);
  const usdTawar = Math.round(+b.usd || 0), negara = req.cf?.country || req.headers.get('cf-ipcountry') || '';
  if (p === '/api/karya/tawar') {
    const kontak = cut(b.kontak, 90), nama = cut(b.nama, 60); if (b.web) return json({ ok: true });
    if (usdTawar < a.min || usdTawar > a.maks * 10) return salah('nilai'); if (!nama || (!ke && !kontak)) return salah('kontak');
    if (ke && (!segar(b.waktu) || !await R.tandaBenar(ke, pesanTawar(w.k, ke, usdTawar, b.waktu), b.ttd))) return salah('tanda', 403);
    if (!await jaga(env, req, 'tawar', 6)) return salah('penuh', 429);
    await env.DATA.put(`nft/tawar/${1e13 - Date.now()}-${crypto.randomUUID().slice(0, 8)}`, '', { customMetadata: { m: JSON.stringify({ k: w.k, usd: usdTawar, ke, n: nama, kt: kontak, p: cut(b.pesan, 300), ng: negara.slice(0, 2), h: hargaKarya(w, a), st: 'baru', d: new Date().toISOString() }) } });
    return json({ ok: true });
  }
  if (!ke) return salah('dompet');
  const lengkapi = isian(w, a); if (R.alamatKarya(lengkapi) !== w.al) return salah('alamat', 409); // karya ini tidak dibuat untuk alamat pencipta yang sah: tidak dijual
  const kc = await kunci(env); if (!kc || R.alamatKunci(kc) !== a.penanda) return salah('kunci', 503);
  if (!await jaga(env, req, 'nft', 80)) return salah('penuh', 429);
  if (p === '/api/karya/serah') { // karya yang sudah dibayar dengan rupiah
    const s = await baca(env, `nft/serah/${w.k}.json`, 5); if (!s || s.ke !== ke || s.batas < Date.now() / 1e3) return salah('tidak ada', 404);
    await env.DATA.put(`nft/janji/${w.k}`, '', { customMetadata: { usd: String(s.usd || hargaKarya(w, a)) } }); return json({ tx: R.transaksiSerah(lengkapi, { karya: w.al, ke, batas: s.batas }, kc, s.ttd, await R.terpasang(w.al)) });
  }
  if (p !== '/api/karya/harga' || !['usdc', 'eth'].includes(b.mata)) return salah('tidak ada', 404);
  if (a.tanpa.includes(negara)) return salah('rupiah', 451); // di Indonesia alat pembayaran yang sah hanya rupiah (UU 7/2011): lewat redaksi
  const setuju = await baca(env, `nft/setuju/${w.k}-${ke.toLowerCase()}.json`, 5), usd = setuju && Date.parse(setuju.sampai) > Date.now() ? setuju.usd : hargaKarya(w, a);
  try {
    const [ada, milik, kurs, kontrakkah] = await Promise.all([R.terpasang(w.al), R.pemilik(w.al), b.mata === 'eth' ? R.kursEth() : 0n, R.terpasang(ke)]);
    if (milik) { ctx.waitUntil(R.cariBeli(w.al).then((j) => j && catatJual(env, ctx, w, j)).catch(() => null)); return salah('terjual', 409); }
    const batas = b.mata === 'usdc' && b.izin && +b.batas > Date.now() / 1e3 + 60 && +b.batas < Date.now() / 1e3 + 1300 ? +b.batas : Math.floor(Date.now() / 1e3) + 1200;
    const x = { karya: w.al, ke, mata: b.mata, jumlah: b.mata === 'usdc' ? BigInt(usd) * 1000000n : R.weiDari(usd, kurs), batas }, saldo = await (b.mata === 'usdc' ? R.saldoUsdc(ke) : R.saldoEth(ke));
    const hasil = { usd, jumlah: String(x.jumlah), batas, karya: w.al }; if (saldo < x.jumlah) return json({ ...hasil, error: 'saldo' }, 402);
    let izin = ''; if (b.mata === 'usdc' && await R.izinkah(ke, w.al) < x.jumlah) { if (/^0x[0-9a-f]{130}$/i.test(b.izin || '')) izin = b.izin; else return json({ ...hasil, ...(kontrakkah || b.biasa ? { setujui: R.izinBiasa(x) } : { izin: R.pesanIzin(x, await R.nonceUsdc(ke)) }) }); }
    await env.DATA.put(`nft/janji/${w.k}`, '', { customMetadata: { usd: String(usd) } });
    return json({ ...hasil, tx: R.transaksiBeli(lengkapi, x, kc, { ada, izin }) });
  } catch (e) { console.error('harga karya', e?.message); return salah('rantai', 503); }
}

/* ── ruang redaksi ── */
export const daftarTawar = async (env) => (await env.DATA.list({ prefix: 'nft/tawar/', limit: 100, include: ['customMetadata'] })).objects.map((o) => ({ id: o.key.slice(10), ...JSON.parse(o.customMetadata?.m || '{}') }));
/** Terima, tolak, atau balas satu penawaran. Yang diterima berlaku tujuh hari untuk dompet itu saja. */
export async function jawabTawar(env, id, act, usd, dompet) {
  const kn = `nft/tawar/${id}`, o = /^[\w-]+$/.test(id) && await env.DATA.head(kn); if (!o) return 'Penawarannya tidak ditemukan.'; const R = await rantai(), x = JSON.parse(o.customMetadata.m), ke = R.alamatSah(dompet) ? R.rapikan(dompet) : x.ke;
  if (act === 'tolak') x.st = 'ditolak'; else {
    const n = act === 'balas' ? Math.round(+usd || 0) : x.usd; if (n < TERENDAH) return 'Harga paling rendah US$ 100.000; angka itu terkunci di kontraknya.'; if (!ke) return 'Isi alamat dompet pembelinya dulu.';
    Object.assign(x, { st: act === 'balas' ? 'dibalas' : 'diterima', b: n, ke }); await env.DATA.put(`nft/setuju/${x.k}-${ke.toLowerCase()}.json`, JSON.stringify({ usd: n, sampai: new Date(Date.now() + 6048e5).toISOString() })); lupakan(`nft/setuju/${x.k}-${ke.toLowerCase()}.json`);
  }
  await env.DATA.put(kn, '', { customMetadata: { m: JSON.stringify(x) } }); return '';
}
/** Serah terima karya berbayar rupiah: pesan untuk ditandatangani dompet pencipta, lalu simpan tanda tangannya. */
export async function serahkan(env, k, dompet, usd, ttd, batas) {
  const R = await rantai(), w = await karya(env, k, 0), a = await aturan(env, true); if (!w || w.st === ST.terjual || !a.aman || !R.alamatSah(dompet)) return { error: 'Karya atau alamat dompetnya tidak benar.' };
  const x = { karya: w.al, ke: R.rapikan(dompet), batas: ttd ? +batas : Math.floor(Date.now() / 1e3) + 30 * 86400 }; if (!ttd) return { pesan: R.pesanSerah(x), batas: x.batas };
  if (R.penandaSerah(x, ttd).toLowerCase() !== a.alamat.toLowerCase()) return { error: 'Tanda tangannya bukan dari dompet pencipta.' };
  await env.DATA.put(`nft/serah/${k}.json`, JSON.stringify({ ke: x.ke, batas: x.batas, ttd, usd: Math.round(+usd || 0) })); lupakan(`nft/serah/${k}.json`); return { ok: true };
}
/** Data umum token untuk OpenSea dan dompet. */
export async function metadata(env, asal, nama) {
  const [, k, kol] = /^(MB-\w{5}-\w{5})(-koleksi)?$/.exec(nama) || [], w = k && await karya(env, k, 300); if (!w) return null;
  const a = await satu(env, w.s, 'en') || await satu(env, w.s), gbr = w.j === 'v' ? ((await baca(env, 'video/daftar.json', 300))?.a || []).find((v) => `v-${v.id}` === w.b)?.i : `/media/${w.b}.webp`, judul = a && tayang(a) ? a.t : '';
  const uraian = `An original digital ${w.j === 'v' ? 'film' : 'illustration'} by the newsroom of Media Bahari${judul ? ` for the story “${judul}”` : ''}. One work, one contract, one owner. Made with AI assistance in an animated style; it is not a photograph of the event. The owner receives the file without the watermark, a high-resolution edition, and a certificate at mediabahari.id.`;
  const dasar = { name: `Media Bahari ${k}`, description: uraian, image: gbr ? (gbr.startsWith('/') ? asal + gbr : gbr) : `${asal}/aset/logo.png` }, sifat = [['Edition', '1 of 1'], ['Medium', w.j === 'v' ? 'Digital film' : 'Digital illustration'], ['Section', w.c], ['Published', w.d.slice(0, 10)], ['Serial code', k], ...(w.w ? [['Original size', `${w.w} × ${w.h} px`]] : [])];
  return json(kol ? { ...dasar, external_link: `${asal}/karya/${k}` } : { ...dasar, external_url: `${asal}/karya/${k}`, attributes: sifat.map(([trait_type, value]) => ({ trait_type, value })) }, 200, { 'cache-control': 'public, max-age=300, stale-while-revalidate=3600', 'access-control-allow-origin': '*' });
}
export { tayang, dompetPendek };
