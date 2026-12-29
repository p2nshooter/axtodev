/**
 * Pengatur jadwal mesin Media Bahari (pemilik, 29 Des 2026: „Pastikan semua ini 100% otomatis, tanpa perintah lg“). Jadwal bawaan GitHub
 * sering terlewat berjam-jam, jadi setiap mesin tidak punya jadwal sendiri lagi. Pengatur ini yang menyalakannya, dan ia dibangunkan oleh:
 *   1. setiap mesin yang selesai (job „bangunkan“),  2. jam Cloudflare (portal-berita/jam/),  3. jadwal lima menit GitHub sebagai cadangan.
 * Tim berita juga membangunkannya setiap seperempat jam selama bekerja. Bila giliran berikutnya kurang dari satu jam lagi, ia
 * menunggunya, juga selama mesin lain bekerja; jam-jam di bawah disusun supaya jeda antargiliran tidak pernah lebih dari itu.
 *
 * Satu jadwal dianggap terpenuhi bila mesinnya sudah berjalan sejak waktu itu. Jalan yang macet tanpa pekerjaan („hantu“) tidak dihitung,
 * dan yang gagal diulang sekali. Mesin sekelompok bergantian. Log hanya berisi nama mesin dan waktunya.
 * Meja pembaca tidak berjadwal: ia dinyalakan begitu ada koreksi atau hak jawab yang menunggu.
 */
import { createHmac } from 'node:crypto';
const { GITHUB_REPOSITORY: REPO, GH_TOKEN: T, PW = '', TANDA_PINTU = '' } = process.env, CABANG = 'main', MENIT = 6e4, JAM = 36e5, mulai = Date.now();
const tiap = (n, awal, menit) => Array.from({ length: 24 / n }, (_, i) => `${String((awal + i * n) % 24).padStart(2, '0')}:${menit}`);
/** Jam UTC (WIB = +7). jenis = masukan dan penanda di nama jalannya. */
export const JADWAL = [
  { alur: 'tim-berita.yml', nama: 'Tim berita', grup: 'berita', jam: tiap(3, 0, '05') },
  { alur: 'juru-bahasa.yml', nama: 'Juru bahasa', grup: 'berita', jam: ['02:20', '08:15', '14:20', '20:10'] },
  { alur: 'mesin-video.yml', nama: 'Kabar harian di YouTube', grup: 'video', jam: ['11:10', '22:10'], jenis: 'kabar' },
  { alur: 'mesin-video.yml', nama: 'Video pendek di YouTube', grup: 'video', jam: ['01:40', '05:40', '09:40', '13:40'], jenis: 'pendek' },
  { alur: 'rawat-berita.yml', nama: 'Perawat situs', grup: 'rawat', jam: tiap(1, 0, '20') },
  { alur: 'penjaga.yml', nama: 'Penjaga mesin', grup: 'jaga', jam: ['05:18', '11:34', '17:18', '23:18'] },
  { alur: 'portal-berita.yml', nama: 'Salinan cadangan situs', grup: 'situs', jam: ['18:40'] },
];
/** Waktu jadwal terakhir yang sudah lewat dan yang berikutnya. */
export function waktu(jam, kini = Date.now()) {
  const h = new Date(kini).toISOString().slice(0, 10), l = [-1, 0, 1].flatMap((d) => jam.map((j) => Date.parse(`${h}T${j}:00Z`) + d * 24 * JAM)).sort((a, b) => a - b);
  return { lewat: l.filter((x) => x <= kini).at(-1), nanti: l.find((x) => x > kini) };
}
/** Apa yang harus dilakukan untuk satu jadwal. jalan = [{status, conclusion, at, judul, hantu}], terbaru dulu. */
export function putuskan(j, jalan, kini = Date.now()) {
  const { lewat } = waktu(j.jam, kini), cocok = jalan.filter((r) => !r.hantu && (!j.jenis || r.judul.includes(j.jenis))), sejak = cocok.filter((r) => r.at >= lewat - 3 * MENIT);
  if (jalan.some((r) => !r.hantu && r.status !== 'completed')) return 'sedang jalan'; if (sejak.some((r) => r.conclusion === 'success')) return 'beres';
  return sejak.length >= 2 ? 'gagal dua kali, menunggu jadwal berikutnya' : 'nyalakan';
}

const gh = async (m, p, isi) => { const r = await fetch(`https://api.github.com/repos/${REPO}/actions/${p}`, { method: m, headers: { authorization: `Bearer ${T}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' }, body: isi ? JSON.stringify(isi) : undefined, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`github ${m} ${p.split('?')[0]}: ${r.status}`); return r.status === 204 ? {} : r.json().catch(() => ({})); };
const tidur = (ms) => new Promise((s) => setTimeout(s, ms)), jam = (t) => new Date(t).toISOString().slice(11, 16);
/** Jalan terakhir sebuah mesin; yang antre lama tanpa satu pekerjaan pun ditandai hantu. */
async function jalanDari(alur) {
  const l = (await gh('GET', `workflows/${alur}/runs?per_page=15&branch=${CABANG}`)).workflow_runs || [];
  return Promise.all(l.map(async (r) => { const at = Date.parse(r.created_at), antre = r.status !== 'completed' && r.status !== 'in_progress' && Date.now() - at > 2 * MENIT; return { id: r.id, status: r.status, conclusion: r.conclusion, at, judul: String(r.display_title || '').toLowerCase(), hantu: antre && !(await gh('GET', `runs/${r.id}/jobs?per_page=1`)).total_count }; }));
}
const nyalakan = (j) => gh('POST', `workflows/${j.alur}/dispatches`, { ref: CABANG, ...(j.jenis ? { inputs: { jenis: j.jenis } } : {}) });
const tanda = () => `Bearer ${TANDA_PINTU}`, PINTU = 'https://media-bahari.pages.dev/api/mesin';
/** Kata sandi admin yang baru diganti di GitHub langsung dipasang ke situs. */
async function sandi() {
  if (PW.trim().length < 6) { console.log('::warning::PORTAL_ADMIN_PASSWORD kosong atau kurang dari 6 huruf'); return false; }
  const r = await fetch(PINTU, { method: 'POST', headers: { authorization: tanda(), 'content-type': 'application/json' }, body: JSON.stringify({ act: 'sandi', h: createHmac('sha256', PW.trim()).update('sandi-cek').digest('base64') }), signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null);
  if (r?.cocok !== false) return true; if ((await jalanDari('portal-berita.yml')).some((x) => x.status !== 'completed' && !x.hantu)) return false;
  await gh('POST', 'workflows/portal-berita.yml/dispatches', { ref: CABANG }); console.log('kata sandi admin berganti: situs dipasang ulang'); return false;
}

async function putaran() {
  const alur = [...new Set(JADWAL.map((j) => j.alur))], semua = Object.fromEntries(await Promise.all(alur.map(async (a) => [a, await jalanDari(a)]))), sibuk = new Set(JADWAL.filter((j) => semua[j.alur].some((r) => !r.hantu && r.status !== 'completed')).map((j) => j.grup)), dinyalakan = [];
  for (const j of [...JADWAL].sort((a, b) => waktu(a.jam).lewat - waktu(b.jam).lewat)) {   // yang paling lama menunggu didahulukan
    j.st = putuskan(j, semua[j.alur]); if (j.st !== 'nyalakan') continue; if (sibuk.has(j.grup)) { j.st = 'menunggu giliran'; continue; }
    await nyalakan(j); sibuk.add(j.grup); dinyalakan.push(j); j.st = 'baru dinyalakan';
  }
  const kabar = { at: Date.now(), a: JADWAL.map((j) => { const r = semua[j.alur].find((x) => !x.hantu && (!j.jenis || x.judul.includes(j.jenis))), b = semua[j.alur].find((x) => x.conclusion === 'success' && (!j.jenis || x.judul.includes(j.jenis))); return { n: j.nama, st: j.st, akhir: r?.at || 0, hasil: r ? r.conclusion || r.status : '', beres: b?.at || 0, nanti: waktu(j.jam).nanti }; }) };
  if (TANDA_PINTU) await fetch(`${PINTU}/berkas?k=mesin/jam.json`, { method: 'PUT', headers: { authorization: tanda(), 'content-type': 'application/json' }, body: JSON.stringify(kabar), signal: AbortSignal.timeout(30_000) }).catch(() => null);
  console.log(`${jam(Date.now())} ${JADWAL.map((j) => `${j.nama}: ${j.st}`).join(' · ')}`); return { dinyalakan, sibuk: sibuk.size };
}
/** Keadaan autopost untuk catatan: jumlah hari ini, jam terakhir, dan penolakan setiap kanal. Bila jam Cloudflare diam lebih dari 12 menit, denyutnya diberikan dari sini. */
async function autopost() {
  if (!TANDA_PINTU) return; const minta = (isi, lama = 30_000) => fetch(PINTU, { method: 'POST', headers: { authorization: tanda(), 'content-type': 'application/json' }, body: JSON.stringify(isi), signal: AbortSignal.timeout(lama) }).then((r) => r.json()).catch(() => null);
  let s = await minta({ act: 'baca', k: 'pos/keadaan.json' }); if (s?.at && Date.now() - s.at > 12 * MENIT) { console.log(`autopost diam sejak ${jam(s.at)}: ${(await minta({ act: 'denyut' }, 120_000))?.ket || 'tidak menjawab'}`); s = await minta({ act: 'baca', k: 'pos/keadaan.json' }); }
  console.log(`autopost: denyut ${s?.at ? jam(s.at) : 'belum ada'}${Object.entries(s?.k || {}).map(([k, x]) => ` · ${k} ${x.n || 0} terkirim, terakhir ${x.at ? jam(x.at) : '-'}${x.g ? `, ${String(x.g).replace(/[\w-]{24,}/g, '…').slice(0, 140)}` : ''}`).join('')}`);
}
/** Koreksi atau hak jawab dari pembaca yang menunggu sumbernya dibaca ulang (mesin-berita/meja.py). */
async function meja() {
  if (!TANDA_PINTU) return; const { n = 0 } = await fetch(PINTU, { method: 'POST', headers: { authorization: tanda(), 'content-type': 'application/json' }, body: JSON.stringify({ act: 'meja-daftar', hitung: true }), signal: AbortSignal.timeout(30_000) }).then((r) => r.json()).catch(() => ({})) || {}; if (!n) return;
  const l = await jalanDari('meja-pembaca.yml'); if (!perluMeja(n, l)) { console.log(`meja pembaca: ${n} menunggu, sudah ditangani`); return; }
  await gh('POST', 'workflows/meja-pembaca.yml/dispatches', { ref: CABANG }); console.log(`meja pembaca: ${n} menunggu, dinyalakan`);
}
/** Satu jalan saja sekaligus, dan paling cepat sepuluh menit sesudah yang sebelumnya. */
export const perluMeja = (n, jalan, kini = Date.now()) => n > 0 && !jalan.some((r) => !r.hantu && (r.status !== 'completed' || kini - r.at < 10 * MENIT));
/** Pastikan yang baru dinyalakan benar-benar mendapat pekerjaan; bila hantu, nyalakan lagi. */
async function pastikan(l) { for (let i = 0; i < 3 && l.length; i += 1) { await tidur(80_000); const lagi = []; for (const j of l) { const r = (await jalanDari(j.alur))[0]; if (r && !r.hantu && (r.status !== 'queued' || Date.now() - r.at < 2 * MENIT)) continue; await nyalakan(j); lagi.push(j); console.log(`${j.nama}: macet sebelum mulai, dinyalakan lagi`); } l = lagi; } }
/** Jam Cloudflare sedang bekerja? Jalan pengatur yang dinyalakan pemilik token, bukan oleh GitHub sendiri, dalam 25 menit terakhir. */
async function jamLuar() { const l = (await gh('GET', 'workflows/jam.yml/runs?per_page=10&event=workflow_dispatch')).workflow_runs || []; return l.filter((r) => r.triggering_actor?.type === 'User' && Date.now() - Date.parse(r.created_at) < 25 * MENIT).length >= 2; }

if (process.argv[1]?.endsWith('/ops/jam.mjs')) {
  await tidur(12e3); await sandi().catch((e) => console.log('kata sandi:', e.message)); await autopost(); await meja().catch(() => {}); let galat = 0, bekerja = 0;
  for (;;) {
    try {
      const { dinyalakan, sibuk } = await putaran(); galat = 0; if (dinyalakan.length) await pastikan(dinyalakan);
      if (sibuk && !dinyalakan.length && Date.now() - mulai < 90e3) { await tidur(45e3); continue; }   // mesin yang membangunkan pengatur ini mungkin baru menutup diri
      bekerja = sibuk; if (await jamLuar()) { console.log('jam Cloudflare sedang bekerja'); break; }
    } catch (e) { console.log(`putaran gagal: ${e.message}`); if ((galat += 1) > 3) { process.exitCode = 1; break; } }
    // selama ada mesin yang bekerja, keadaannya dilihat lagi setiap sepuluh menit: giliran kelompok lain tetap berangkat tepat waktu
    const nanti = Math.min(...JADWAL.map((j) => waktu(j.jam).nanti)) - Date.now() + 5e3, jeda = galat ? MENIT : bekerja ? Math.min(nanti, 10 * MENIT) : nanti;
    if (jeda > 60 * MENIT || Date.now() - mulai > 55 * MENIT) { console.log(bekerja ? 'waktu tunggu habis; mesin yang selesai membangunkan pengatur ini lagi' : 'giliran berikutnya masih lama'); break; }
    console.log(`menunggu sampai ${jam(Date.now() + jeda)}`); for (let sisa = jeda; sisa > 0; sisa -= 13 * MENIT) { await tidur(Math.min(sisa, 13 * MENIT)); await autopost().catch(() => {}); await meja().catch(() => {}); }
  }
}
