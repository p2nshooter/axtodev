#!/usr/bin/env node
/**
 * Perawat Media Bahari: berjalan di GitHub Actions (gratis) setiap jam, sesudah mesin berita, dan sesudah situs dipasang.
 * Pekerjaan berat dikerjakan di sini supaya halaman situs cukup membaca satu sampai tiga berkas kecil.
 *
 *   gambar    varian kecil (-k.webp 400 px) dan JPEG untuk media sosial (-og.jpg; Instagram hanya menerima JPEG)
 *   indeks    daftar lengkap per bahasa: menu, hari, topik, pencarian; terpopuler; statistik; hanya yang berubah yang ditulis
 *   laut      ramalan cuaca pelabuhan dan daftar gempa dari data terbuka BMKG
 *   kurs      kurs acuan Bank Sentral Eropa, dihitung ke rupiah
 *   rapi      topik berita yang belum punya, menu yang berganti nama, IndexNow, catatan lama
 *   karya     gambar dan film berita menjadi karya asli 1/1 beserta harganya, tanda air gambar lama, berkas untuk pembeli (karya.mjs)
 *
 * Tandanya TANDA_PINTU dari ops/pintu.sh. Repository publik: yang dicetak hanya jumlah.
 */
import { createHash } from 'node:crypto';
import { slugify, terpotong, tgl, topikDari } from './src/alat.js';
import { kode, slugU } from './src/alamat.js';
import { karyaAsli } from './karya.mjs';

const SITUS = process.env.SITUS || 'https://media-bahari.pages.dev', PUBLIK = process.env.PUBLIK || 'https://mediabahari.id', AGEN = 'MediaBahari/1.0 (+https://mediabahari.id)';
const TOKEN = process.env.TANDA_PINTU || '', MULAI = Date.now(), JAM = 36e5, HARI = 864e5;
const tidur = (ms) => new Promise((s) => setTimeout(s, ms)), sidik = (x) => createHash('sha1').update(x).digest('hex').slice(0, 12);

/** Ambil dengan pengulangan; kesalahan 4xx tidak diulang, kecuali 401 dalam tiga menit pertama: situsnya mungkin sedang dipasang. */
async function ambil(url, o = {}, coba = 4) {
  for (let i = 1; ; i += 1) {
    const r = await fetch(url, { ...o, signal: AbortSignal.timeout(o.batas || 60_000) }).catch((e) => e);
    if (r instanceof Response && r.ok) return r;
    const kode = r instanceof Response ? r.status : r?.name; if (kode === 401 && TOKEN && Date.now() - MULAI < 18e4) { i -= 1; await tidur(15_000); continue; }
    if (i >= coba || (r instanceof Response && r.status >= 400 && r.status < 500 && r.status !== 429)) throw new Error(`${new URL(url).pathname.slice(0, 60)}: ${kode}`);
    await tidur(1500 * 2 ** i);
  }
}
const kepala = { authorization: `Bearer ${TOKEN}`, 'user-agent': 'mesin-berita' };
const api = async (isi) => (await ambil(`${SITUS}/api/mesin`, { method: 'POST', headers: { ...kepala, 'content-type': 'application/json' }, body: JSON.stringify(isi) })).json();
const taruh = (k, isi) => ambil(`${SITUS}/api/mesin/berkas?k=${encodeURIComponent(k)}`, { method: 'PUT', headers: kepala, body: isi });
const berkas = async (k) => Buffer.from(await (await ambil(/^m\//.test(k) ? `${SITUS}/media/${k.slice(2)}` : `${SITUS}/api/mesin/berkas?k=${encodeURIComponent(k)}`, { headers: kepala })).arrayBuffer());
const baca = async (k) => { try { return await api({ act: 'baca', k }); } catch { return null; } };
const objek = async (prefix) => { const l = []; let cursor; do { const r = await api({ act: 'indeks', prefix, cursor }); l.push(...r.k); cursor = r.cursor; } while (cursor); return l; };
/** Kerjakan daftar dengan n pekerja sekaligus. */
async function antre(l, n, f) { const q = [...l]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await f(q.shift()); })); }

let gagal = 0;
const langkah = async (nama, f) => { const t = Date.now(); try { console.log(`${nama}: ${await f()} (${((Date.now() - t) / 1e3).toFixed(1)} dtk)`); } catch (e) { gagal += 1; console.log(`${nama}: GAGAL ${String(e.message).slice(0, 160)}`); } };

const terbaru = (a, b) => String(b.d).localeCompare(String(a.d)), tayang = (a) => a.s === 'published' && Date.parse(a.d) <= MULAI;
const cfg = await baca('cfg.json') || {};
let semua = [];

/* ── berita: menu yang berganti nama dan topik yang belum ada ── */
await langkah('berita', async () => {
  semua = (await objek('a/')).map(([k, m]) => ({ ...JSON.parse(typeof m === 'string' ? m : '{}'), slug: k.replace(/\.json$/, '') })).sort(terbaru);
  // catatan kode alamat (src/alamat.js) dan alamat setiap bahasa untuk berita yang belum punya
  const kodeAda = new Set((await objek('s/')).map(([k]) => k));
  const ganti = cfg.ganti || {}, perlu = semua.filter((a) => ganti[a.c] || !Array.isArray(a.tg) || !Array.isArray(a.kw) || terpotong(a.e, 250) || terpotong(a.e_en, 250) || !kodeAda.has(kode(a.slug))).slice(0, 600);
  await antre(perlu, 4, async (a) => { const c = ganti[a.c], r = await api({ act: 'lengkapi', slug: a.slug, bh: a.bh || [], ...(c ? { c } : {}) }).catch(() => null); if (r?.ok) { a.tg = r.tg; a.kw = r.kw || a.kw; if (c) a.c = c; } });
  return `${semua.length} berita, ${semua.filter(tayang).length} tayang, ${perlu.length} dilengkapi`;
});

/* ── karya asli: tanda air untuk gambar lama (karya.mjs) ── */
const hitungan = {}, karya = karyaAsli({ api, taruh, baca, berkas, objek, antre, get semua() { return semua; }, tayang, hitungan, kering: process.env.KERING === '1' });
await langkah('tanda air', karya.tandai);

/* ── gambar ── */
await langkah('gambar', async () => {
  const ada = new Set((await objek('m/')).map(([k]) => k)), kerja = [];
  for (const f of ada) { const m = /^([\w-]+)\.(?:webp|jpe?g|png)$/.exec(f); if (m && !/-(?:k|og)$/.test(m[1]) && !(ada.has(`${m[1]}-k.webp`) && ada.has(`${m[1]}-og.jpg`))) kerja.push([f, m[1]]); }
  if (!kerja.length) return `${ada.size} berkas, semua varian sudah ada`;
  const sharp = (await import('sharp')).default; let n = 0, lewat = 0;
  await antre(kerja.slice(0, 900), 6, async ([f, dasar]) => {
    try {
      const b = Buffer.from(await (await ambil(`${PUBLIK}/media/${f}`, { headers: { 'user-agent': AGEN } })).arrayBuffer()), ukuran = (w) => sharp(b).rotate().resize(w, Math.round(w * 9 / 16), { fit: 'cover', position: 'attention', withoutEnlargement: false }).flatten({ background: '#0b2a5b' });
      await taruh(`m/${dasar}-k.webp`, await ukuran(400).webp({ quality: 72, effort: 5 }).toBuffer());
      await taruh(`m/${dasar}-og.jpg`, await ukuran(1200).jpeg({ quality: 84, mozjpeg: true }).toBuffer()); n += 1;
    } catch (e) { lewat += 1; console.log(`  gambar ${f} dilewati: ${String(e.message).slice(0, 90)}`); }
  });
  if (lewat > 5 && !n) throw new Error(`${lewat} gambar tidak bisa dibuat`);
  return `${n} gambar dibuatkan varian${lewat ? `, ${lewat} dilewati` : ''}`;
});

/* ── indeks: tulis hanya yang isinya berubah ── */
await langkah('indeks', async () => {
  if (!semua.length) throw new Error('daftar berita kosong, indeks lama dibiarkan');
  const cap = await baca('idx/cap.json') || {}, baru = {}; let tulis = 0;
  const simpan = async (k, isi) => { const t = JSON.stringify(isi), s = sidik(t); baru[k] = s; if (cap[k] !== s) { await taruh(k, t); tulis += 1; } };
  const live = semua.filter(tayang), grup = (l, f) => { const m = new Map(); for (const a of l) for (const k of f(a)) (m.get(k) || m.set(k, []).get(k)).push(a); return m; }, kerja = [], hari = (a) => tgl(a.d, 'iso');
  // judul dan ringkasan setiap bahasa: Inggris ada di berita induknya, bahasa lain di b/<bahasa>/
  const LAIN = ['zh', 'es', 'ar', 'hi'], judul = {}; let terjemahan = 0;
  for (const g of LAIN) { judul[g] = new Map((await objek(`b/${g}/`)).map(([k, m]) => { const x = JSON.parse(typeof m === 'string' ? m : '{}'); return [k.replace(/\.json$/, ''), x.tn?.length ? [x.t, x.e, x.tn] : [x.t, x.e]]; }).filter(([, x]) => x[0])); terjemahan += judul[g].size; }
  // ringkasan terjemahan yang dulu terpotong di tengah kata: dirapikan sekali di sumbernya, daftarnya ikut pada putaran berikutnya
  const potong = new Map(); for (const g of LAIN) for (const [s, x] of judul[g]) if (terpotong(x[1], 260)) potong.set(s, [...(potong.get(s) || []), g]);
  await antre([...potong].slice(0, 200), 4, async ([slug, e]) => { await api({ act: 'lengkapi', slug, e }).catch(() => null); });
  const dalam = (a, bs) => { const j = !bs ? [a.t, a.e] : bs === 'en' ? [a.t_en, a.e_en, a.tn_en] : judul[bs].get(a.slug); if (!j?.[0]) return null; const x = { slug: a.slug, t: j[0], e: j[1] || '' }; for (const k of ['c', 'd', 'i', 'by', 's', 'tg', 'up', 'h', 'pn', 'ai', 'bh', 'kw']) if (a[k]) x[k] = a[k]; if (j[2]?.length) x.tn = j[2]; if (!bs && a.t_en) x.t_en = 1; return x; };
  for (const bs of ['', 'en', ...LAIN]) {
    const lg = bs || 'id', l = live.map((a) => dalam(a, bs)).filter(Boolean); if (!l.length) continue;
    for (const [c, x] of grup(l, (a) => [a.c])) kerja.push([`idx/${lg}/kanal/${slugify(c)}.json`, { a: x.slice(0, 360) }]);
    for (const [k, x] of grup(l, (a) => a.kw || [])) kerja.push([`idx/${lg}/kawasan/${k}.json`, { a: x.slice(0, 360) }]);
    for (const [h, x] of grup(l, (a) => [hari(a)])) kerja.push([`idx/${lg}/hari/${h}.json`, { a: x }]);
    kerja.push([`idx/${lg}/cari.json`, { a: l.slice(0, 1200).map(({ by, bh, pn, h, ai, ...x }) => ({ ...x, e: x.e.slice(0, 140) })) }]);
  }
  // ruang redaksi memerlukan semua status; peta situs memerlukan daftar hari
  const perHari = grup(semua, (a) => [hari(a)]);
  for (const [h, l] of perHari) kerja.push([`idx/semua/${h}.json`, { a: l.map(({ e_en, ...x }) => x) }]);
  kerja.push(['idx/arsip.json', { h: [...perHari].map(([h, l]) => [h, l.filter(tayang)]).filter(([, l]) => l.length).map(([h, l]) => ({ h, n: l.length, d: l.map((a) => a.up || a.d).sort().at(-1) })).sort((x, y) => y.h.localeCompare(x.h)) }]);
  // topik: berkas sendiri hanya bila ada beritanya yang sudah keluar dari 240 berita terdepan
  const depan = new Set(semua.slice(0, 240).map((a) => a.slug)), topik = new Map();
  for (const a of live) for (const t of topikDari(a)) { const s = slugify(t); if (s) (topik.get(s) || topik.set(s, { t, l: [] }).get(s)).l.push(a); }
  const ramai = [...topik].filter(([, x]) => x.l.length > 2).sort((x, y) => y[1].l.length - x[1].l.length).slice(0, 500);
  for (const [s, { l }] of ramai) if (l.some((a) => !depan.has(a.slug))) for (const bs of ['', 'en', ...LAIN]) kerja.push([`idx/${bs || 'id'}/topik/${s}.json`, { a: l.slice(0, 180).map((a) => dalam(a, bs)).filter(Boolean) }]);
  // nama topik setiap bahasa: b = nama baku (paling sering dipakai; yang sudah tercatat didahulukan supaya alamatnya tetap), v = alamat dari nama lainnya
  const namaT = new Map(), bakuLama = new Map(((await baca('idx/topik.json'))?.a || []).map((x) => [slugify(x.t), x.b || {}]));
  for (const a of live) topikDari(a).forEach((t, i) => { const s = slugify(t), o = namaT.get(s) || namaT.set(s, {}).get(s); for (const g of ['en', ...LAIN]) { const n = g === 'en' ? a.tn_en?.[i] : judul[g].get(a.slug)?.[2]?.[i]; if (n) { const m = o[g] ||= new Map(); m.set(n, (m.get(n) || 0) + 1); } } });
  const namaBaku = (s) => { const b = {}, v = {}; for (const [g, m] of Object.entries(namaT.get(s) || {})) { const l = [...m].sort((x, y) => y[1] - x[1]).map(([n]) => n), d = bakuLama.get(s)?.[g]; b[g] = d && m.has(d) ? d : l[0]; const x = [...new Set(l.map((n) => slugU(n, g)))].filter((y) => y && y !== slugU(b[g], g)); if (x.length) v[g] = x.slice(0, 8); } return { b, ...(Object.keys(v).length ? { v } : {}) }; };
  kerja.push(['idx/topik.json', { a: [...topik].map(([s, { t, l }]) => ({ t, n: l.length, d: l[0].d, ...namaBaku(s) })).sort((x, y) => y.n - x.n || terbaru(x, y)).slice(0, 600) }]);
  await antre(kerja, 6, ([k, isi]) => simpan(k, isi));
  // judul terjemahan untuk berita terdepan: dilengkapi hanya bila ada yang belum tercatat
  for (const g of LAIN) {
    const p = await baca(`idx/bhs/${g}.json`), a = p?.a || {}, l = live.slice(0, 340).filter((x) => judul[g].has(x.slug)); if (!l.length || l.every((x) => JSON.stringify(a[x.slug]) === JSON.stringify(judul[g].get(x.slug)))) continue;
    await taruh(`idx/bhs/${g}.json`, JSON.stringify({ at: MULAI, a: Object.fromEntries([...Object.entries(a).filter(([k]) => !judul[g].has(k)), ...l.reverse().map((x) => [x.slug, judul[g].get(x.slug)])].slice(-340)) })); tulis += 1;
  }
  // indeks depan: cocokkan dengan isi sebenarnya, tulis ulang hanya bila menyimpang
  const d = await baca('idx/depan.json'), benar = semua.slice(0, 240), ringkas = (l) => sidik(JSON.stringify(l.map((a) => [a.slug, a.s, a.t, a.c, a.d])));
  let depanBaru = '';
  if (!d || (d.at < MULAI - 6e4 && ringkas(d.a.slice(0, 200)) !== ringkas(benar.slice(0, 200)))) { await taruh('idx/depan.json', JSON.stringify({ at: Date.now(), a: benar, u: {}, x: {}, k: d?.k || {} })); depanBaru = ', indeks depan disusun ulang'; }
  await taruh('idx/cap.json', JSON.stringify(baru));
  await api({ act: 'bersih', at: MULAI });
  return `${kerja.length} daftar, ${tulis} berubah, ${topik.size} topik, ${terjemahan} terjemahan${potong.size ? `, ${potong.size} ringkasan dirapikan` : ''}${depanBaru}`;
});

/* ── terpopuler dan statistik ── */
await langkah('pembaca', async () => {
  // v/: hitungan cara lama; idx/hitung.json: dibaca menurut catatan Cloudflare (ops/denyut.mjs), jumlah lama dan jam-jam terakhir
  const ht = await baca('idx/hitung.json') || {}, tambah = (l) => { for (const [s, n] of l) if (+n) hitungan[s] = (hitungan[s] || 0) + +n; };
  const kenal = new Set(semua.map((a) => a.slug)), sah = (o) => Object.entries(o || {}).filter(([s]) => kenal.has(s));
  tambah(await objek('v/')); tambah(sah(ht.b)); for (const x of Object.values(ht.jam || {})) tambah(sah(x.b));
  const hit = hitungan, laju = await baca('idx/laju.json') || { s: [] }, lama = await baca('idx/statistik.json') || {};
  const live = semua.filter(tayang), jumlah = (o) => Object.values(o).reduce((s, n) => s + n, 0), total = jumlah(hit), hari = tgl(0, 'iso');
  // cuplikan terdekat dengan 24 jam dan 7 hari lalu; sebelum ada, semua hitungan dianggap baru
  const dasar = (ms) => { const l = laju.s.filter((x) => MULAI - x.at > ms * 0.75); return l.sort((x, y) => Math.abs(MULAI - ms - x.at) - Math.abs(MULAI - ms - y.at))[0]?.v || {}; };
  const naik = (ms) => { const b = dasar(ms); return live.map((a) => ({ a, n: Math.max(0, (hit[a.slug] || 0) - (b[a.slug] || 0)) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n || terbaru(x.a, y.a)); };
  const kartu = ({ a, n }) => ({ slug: a.slug, t: a.t, e: a.e, i: a.i, c: a.c, d: a.d, n }), h = naik(HARI), p = naik(7 * HARI);
  await taruh('populer.json', JSON.stringify({ at: MULAI, hari: h.slice(0, 12).map(kartu), pekan: p.slice(0, 12).map(kartu), jumlah: { hari: h.reduce((s, x) => s + x.n, 0), pekan: p.reduce((s, x) => s + x.n, 0), semua: total } }));
  // simpan cuplikan: semua dalam 26 jam terakhir, lalu satu per hari sampai delapan hari
  const simpan = [], ada = new Set();
  for (const x of [{ at: MULAI, v: hit }, ...laju.s.sort((x, y) => y.at - x.at)]) { const tua = MULAI - x.at, t = new Date(x.at).toISOString().slice(0, 10); if (tua < 26 * JAM) simpan.push(x); else if (tua < 8.5 * HARI && !ada.has(t)) { ada.add(t); simpan.push(x); } }
  const mulaiHari = laju.h?.d === hari ? laju.h : { d: hari, n: total };
  await taruh('idx/laju.json', JSON.stringify({ s: simpan, h: mulaiHari }));
  const per = new Map((lama.hari || []).map((x) => [x.d, x]));
  if (laju.h && laju.h.d !== hari) per.set(laju.h.d, { ...per.get(laju.h.d), d: laju.h.d, v: Math.max(0, total - laju.h.n) });
  per.set(hari, { d: hari, v: laju.h ? Math.max(0, total - mulaiHari.n) : total });
  const terbit = {}; for (const a of live) { const d = tgl(a.d, 'iso'); terbit[d] = (terbit[d] || 0) + 1; }
  for (const d of Object.keys(terbit)) if (!per.has(d)) per.set(d, { d, v: 0 });
  const kanal = {}; for (const a of live) { const k = kanal[a.c] ||= { n: 0, v: 0 }; k.n += 1; k.v += hit[a.slug] || 0; }
  await taruh('idx/statistik.json', JSON.stringify({ at: MULAI, total: live.length, hari: [...per.values()].map((x) => ({ d: x.d, n: terbit[x.d] || 0, v: x.v || 0 })).sort((x, y) => x.d.localeCompare(y.d)).slice(-400), kanal }));
  return `dibaca ${total} kali, terpopuler ${p.length} berita, hari ini tayang ${terbit[hari] || 0}`;
});

/* ── karya asli: catat yang baru, lalu siapkan berkas untuk pembelinya ── */
await langkah('karya', karya.daftarkan);
await langkah('pesanan karya', karya.pesanan);

/* ── Info Bahari: data terbuka BMKG (sumber disebut di halamannya), paling banyak 60 permintaan per menit ── */
const PELABUHAN = [['Tanjung Priok', 'Jakarta', '31.72.02.1001'], ['Tanjung Perak', 'Surabaya', '35.78.12.1005'], ['Belawan', 'Medan', '12.71.08.1001'], ['Soekarno-Hatta', 'Makassar', '73.71.05.1003'], ['Merak', 'Cilegon', '36.72.03.1001'], ['Bakauheni', 'Lampung Selatan', '18.01.21.2004'], ['Ketapang', 'Banyuwangi', '35.10.21.2003'], ['Gilimanuk', 'Jembrana', '51.01.04.1001'], ['Batu Ampar', 'Batam', '21.71.02.1003'], ['Benoa', 'Denpasar', '51.71.01.1002'], ['Tanjung Emas', 'Semarang', '33.74.02.1008'], ['Semayang', 'Balikpapan', '64.71.06.1001'], ['Bitung', 'Bitung', '71.72.07.1005'], ['Yos Sudarso', 'Ambon', '81.71.02.1018'], ['Sorong', 'Sorong', '96.71.07.1001'], ['Tenau', 'Kupang', '53.71.01.1008'], ['Labuan Bajo', 'Manggarai Barat', '53.15.05.1025'], ['Balohan', 'Sabang', '11.72.02.2005']];
await langkah('laut', async () => {
  const bmkg = async (u) => (await ambil(u, { headers: { 'user-agent': AGEN }, batas: 20_000 }, 3)).json(), lama = await baca('info/laut.json'), daftar = Array.isArray(cfg.pelabuhan) && cfg.pelabuhan.length ? cfg.pelabuhan : PELABUHAN, hasil = new Map(); let gagalCuaca = 0;
  await antre(daftar, 3, async ([n, k, kode]) => {
    try {
      const x = await bmkg(`https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${kode}`), z = { 'Asia/Jakarta': 7, 'Asia/Pontianak': 7, 'Asia/Makassar': 8, 'Asia/Jayapura': 9 }[x.lokasi?.timezone] ?? 7;
      const j = x.data[0].cuaca.flat().map((c) => [Math.round(Date.parse(c.datetime) / JAM), Math.round(c.t), c.weather, c.weather_desc, Math.round(c.ws), c.wd, c.hu]).filter((c) => c[0] > MULAI / JAM - 4 && c[0] < MULAI / JAM + 40 && Number.isFinite(c[1]));
      if (j.length) hasil.set(kode, { n, k, z, j });
    } catch { gagalCuaca += 1; const x = lama?.pel?.find((y) => y.n === n && y.k === k); if (x) hasil.set(kode, x); }
    await tidur(700);
  });
  const teks = (s) => String(s || '').replace(/^Pusat gempa berada (?:di\s+)?/i, '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/^./, (c) => c.toUpperCase());
  const gempa = (await Promise.all(['gempaterkini', 'gempadirasakan'].map((f) => bmkg(`https://data.bmkg.go.id/DataMKG/TEWS/${f}.json`).catch(() => null)))).flatMap((x) => x?.Infogempa?.gempa || []);
  const unik = [...new Map(gempa.map((g) => [g.DateTime, g])).values()].sort((x, y) => String(y.DateTime).localeCompare(String(x.DateTime))).slice(0, 15).map((g) => ({ t: `${g.Tanggal}, ${String(g.Jam).replace(/:\d\d WIB/, ' WIB').replace(':', '.')}`, m: String(g.Magnitude).replace('.', ','), k: g.Kedalaman, w: teks(g.Wilayah) }));
  const pel = daftar.map((x) => hasil.get(x[2])).filter(Boolean); if (!pel.length && !unik.length) throw new Error('BMKG tidak menjawab');
  await taruh('info/laut.json', JSON.stringify({ at: MULAI, pel, gempa: unik.length ? unik : lama?.gempa || [] }));
  return `${pel.length} pelabuhan${gagalCuaca ? ` (${gagalCuaca} memakai ramalan sebelumnya)` : ''}, ${unik.length} gempa`;
});

/* ── kurs acuan untuk Info Harian ── */
await langkah('kurs', async () => {
  const x = await (await ambil('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { headers: { 'user-agent': AGEN }, batas: 20_000 }, 3)).text(), d = /time='(\d{4}-\d\d-\d\d)'/.exec(x)?.[1], e = Object.fromEntries([...x.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)].map((m) => [m[1], +m[2]]));
  if (!d || !(e.IDR > 1000) || !(e.USD > 0.3)) throw new Error('isi kurs tidak dikenal');
  const bulat = (n) => Math.round(n * 100) / 100, usd = e.IDR / e.USD, a = [['USD', bulat(usd)], ['EUR', bulat(e.IDR)], ...['SGD', 'MYR', 'JPY', 'CNY', 'AUD', 'GBP'].filter((k) => e[k]).map((k) => [k, bulat(e.IDR / e[k])]), ['SAR', bulat(usd / 3.75)]];
  await taruh('info/kurs.json', JSON.stringify({ d, a })); return `${a.length} mata uang, tanggal ${d}`;
});

/* ── mutu: berita kembar dan yang kurang lengkap, untuk halaman Tim berita di portal ── */
await langkah('mutu', async () => {
  const live = semua.filter(tayang), dekat = live.filter((a) => MULAI - Date.parse(a.d) < 4 * HARI), kata = (a) => new Set(String(a.t_en || a.t).toLowerCase().match(/[a-z]{4,}/g) || []), k = dekat.map(kata), kembar = [];
  for (let i = 0; i < dekat.length; i += 1) for (let j = i + 1; j < dekat.length; j += 1) { const irisan = [...k[i]].filter((w) => k[j].has(w)).length, sama = irisan / Math.max(1, k[i].size + k[j].size - irisan); if ((irisan >= 4 && sama >= 0.45) || (dekat[i].u && dekat[i].u === dekat[j].u && irisan >= 3)) kembar.push([dekat[i], dekat[j]].map((a) => ({ slug: a.slug, t: a.t, d: a.d }))); }
  const kurang = live.filter((a) => a.ai && (!a.i || !a.t_en || (a.bh || []).length < 4 || !a.u)).map((a) => ({ slug: a.slug, t: a.t, k: [!a.i && 'gambar', !a.t_en && 'Inggris', (a.bh || []).length < 4 && 'terjemahan', !a.u && 'sumber'].filter(Boolean) }));
  await taruh('idx/mutu.json', JSON.stringify({ at: MULAI, n: live.length, kembar: kembar.slice(0, 40), kurang: kurang.slice(0, 60) })); return `${kembar.length} pasang mungkin kembar, ${kurang.length} kurang lengkap`;
});

/* ── notifikasi berita penting kepada pembaca yang menyalakannya ── */
await langkah('notifikasi', async () => { let r = await api({ act: 'notifikasi' }), n = r.n || 0; const s = r.slug; for (let i = 0; r.sisa && i < 60; i += 1) { r = await api({ act: 'notifikasi', lanjut: 1 }); n += r.n || 0; } return s || n ? `${n} terkirim` : 'belum ada yang perlu dikirim'; });

/* ── IndexNow: berita terjadwal yang baru saja tayang ── */
await langkah('kabar', async () => { const l = semua.filter((a) => tayang(a) && MULAI - Date.parse(a.d) < 3.3 * JAM).slice(0, 40).map((a) => a.slug); if (l.length) await api({ act: 'kabari', slug: l }); return `${l.length} berita baru dikabarkan ke mesin pencari`; });

console.log(`selesai dalam ${Math.round((Date.now() - MULAI) / 1e3)} detik${gagal ? `, ${gagal} langkah gagal` : ''}`);
process.exitCode = gagal ? 1 : 0;
