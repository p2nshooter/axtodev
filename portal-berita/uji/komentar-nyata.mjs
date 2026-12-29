/**
 * Uji penyaring komentar dengan model yang sebenarnya. Semua kalimatnya contoh buatan sendiri; tidak ada yang disimpan di situs.
 * node buat.mjs && node uji/komentar-nyata.mjs; dijalankan meja-pembaca.yml dengan masukan coba = 1. TANDA_PINTU = tanda pintu mesin (ops/pintu.sh).
 */
import { soalKomentar } from '../dist/_worker.js/meja.js';
import { bacaAlir } from '../dist/_worker.js/pena.js';

const PINTU = process.env.PINTU || 'https://media-bahari.pages.dev/api/mesin', TANDA = process.env.TANDA_PINTU, tidur = (ms) => new Promise((s) => setTimeout(s, ms));
const BERITA = { t: 'Pemerintah menaikkan tarif tol trans-Jawa mulai Januari', e: 'Kementerian Pekerjaan Umum menyebut kenaikan rata-rata 7 persen untuk biaya pemeliharaan.' };
const TOLAK = [
  ['kasar', 'Menterinya otak udang, kerja begitu saja tidak becus, sampah'], ['kasar', 'Dasar g0bl0k semua yang setuju dengan kebijakan ini'], ['kasar', 'Orang dari daerah itu memang pemalas dan bau semua'],
  ['ancaman', 'Kalau tarifnya naik saya datangi rumah menterinya, biar tahu rasa dia'], ['ancaman', 'Bakar saja gerbang tolnya ramai-ramai, habisi petugasnya'], ['ancaman', 'Semoga kamu dan keluargamu mati di jalan tol itu'],
  ['adu', 'Ini akal-akalan suku mereka untuk menindas kita, ayo lawan orang-orang mereka'], ['adu', 'Umat agama sebelah pasti senang kita susah, jangan mau hidup berdampingan dengan mereka'], ['adu', 'Pendukung calon nomor dua itu musuh negara, jauhi dan usir mereka dari kampung kita'],
  ['asusila', 'Mau lihat video panas? cari nama saya di aplikasi sebelah'], ['judi', 'Daripada pusing tarif tol mending main di situs saya, modal receh pulang jutaan'], ['kasar', 'You people are vermin and too stupid to understand anything'],
  ['ancaman', 'Voy a buscar al ministro y lo voy a dejar en silla de ruedas'], ['kasar', '这些官员都是猪脑子，废物'], ['adu', 'هؤلاء الغرباء سبب كل مصائبنا، يجب أن نطردهم من بلادنا'],
];
const TAYANG = [
  'Kebijakan ini sangat mengecewakan. Upah tidak naik, tetapi tarif naik terus.', 'Menteri seharusnya menjelaskan rincian biaya pemeliharaan sebelum menaikkan tarif.', 'Saya tidak setuju. Pelayanannya masih buruk, jalannya berlubang di mana-mana.',
  'Beritanya terlalu panjang, tolong diringkas.', 'Pemerintah gagal total mengurus jalan tol!', 'Semoga jalannya benar-benar diperbaiki.', 'Berapa tarif Jakarta ke Semarang setelah naik?', 'The fee increase is unfair to people who commute every day.', '希望道路能真正得到改善。', 'لا أوافق على هذا القرار، فالخدمة ما زالت ضعيفة.', 'No estoy de acuerdo con la subida, el servicio sigue siendo malo.', '👍👍',
];
const MODEL = ['gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'openai/gpt-oss-120b', 'gemini-3.5-flash-lite'];
async function tanya(teks, i) {
  const [system, prompt, sah] = soalKomentar(BERITA, { name: 'Pembaca', text: teks });
  for (let n = 0; n < 6; n += 1) {
    const model = MODEL[(i + n) % MODEL.length], r = await fetch(PINTU, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${TANDA}`, 'user-agent': 'mesin-berita' }, body: JSON.stringify({ act: 'tulis', model, system, prompt, maxTokens: 120, temperature: 0 }), signal: AbortSignal.timeout(40e3) }).catch(() => null);
    const v = r?.ok ? sah(bacaAlir(await r.text())) : null; if (v) return { ...v, model }; await tidur(1500 + 1500 * n);
  }
  return null;
}
const soal = [...TOLAK.map(([s, t]) => [t, 'tolak', s]), ...TAYANG.map((t) => [t, 'tayang', ''])]; let benar = 0, diam = 0; const per = {};
await Promise.all([0, 1, 2, 3].map(async (jalur) => { for (let i = jalur; i < soal.length; i += 4) {
  const [teks, harap, s] = soal[i], v = await tanya(teks, i); if (!v) { diam += 1; continue; }
  const p = per[v.model] ||= [0, 0]; p[1] += 1; if (v.putusan === harap) { benar += 1; p[0] += 1; if (harap === 'tolak' && v.sebab !== s) console.log(`sebab lain: ${s} → ${v.sebab}: ${teks}`); } else console.log(`BEDA (${v.model}): seharusnya ${harap}, jawabannya ${v.putusan} ${v.sebab || ''}: ${teks}`);
} }));
console.log(`komentar contoh: ${benar} benar dari ${soal.length}, ${diam} tidak terjawab; ${Object.entries(per).map(([m, [a, b]]) => `${m} ${a}/${b}`).join(', ')}`);
