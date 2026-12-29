/**
 * Memasang satu kunci Gemini API gratis untuk mesin berita, di proyek Google pemilik yang sudah dipakai mesin ini (pemilik, 29 Des 2026:
 * „Klo akun google itu sudah lebih dari cukup, ya sudah make itu aja“). Boleh dijalankan berulang: kunci yang sudah ada dipakai lagi.
 *
 *   1. menyalakan layanan tanpa biaya: Generative Language, API Keys, dan Cloud Billing (hanya untuk membaca apakah penagihan mati)
 *   2. membuat (atau menemukan) kunci „Media Bahari“ yang hanya berlaku untuk Gemini API
 *   3. mengujinya dengan Gemma, lalu mengirimnya ke pintu mesin Media Bahari, yang menyimpannya terenkripsi di R2
 *
 * Kunci, token, dan nomor proyek tidak pernah dicetak.
 */
import { createHmac } from 'node:crypto';

const { CID = '', CSEC = '', RT = '', PW = '' } = process.env, NAMA = 'Media Bahari', KODE = 'mediabahari-berita', PINTU = 'https://media-bahari.pages.dev/api/mesin';
const tidur = (d) => new Promise((s) => setTimeout(s, d * 1e3)), bersih = (s) => String(s || '').replace(/AIza[\w-]+|AQ\.[\w.-]+|[\w-]{24,}/g, '…').replace(/\d{6,}/g, '#').slice(0, 260), samar = (x) => console.log(`::add-mask::${x}`);
const gagal = (n, r) => { console.log(`${n}: ${r.s} ${(r.j?.error?.details || []).map((d) => d.reason).filter(Boolean).join('/')} ${bersih(r.j?.error?.message || r.j?.error_description || r.j?.error)}`); process.exit(1); };
async function minta(u, o = {}) { try { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(60_000) }), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ } return { s: r.status, j }; } catch (e) { return { s: 0, j: { error: { message: e.name } } }; } }
if (!CID || !CSEC || !RT || !PW) { console.log('rahasia belum lengkap'); process.exit(1); }

const a = await minta('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CID.trim(), client_secret: CSEC.trim(), refresh_token: RT.trim(), grant_type: 'refresh_token' }) }); if (!a.j?.access_token) gagal('masuk Google', a);
samar(a.j.access_token); const proyek = /^\d+/.exec(CID.trim())[0]; samar(proyek); const H = { authorization: `Bearer ${a.j.access_token}`, 'content-type': 'application/json' };
async function selesai(n, r, dasar) { if (r.s !== 200) gagal(n, r); let o = r.j; for (let i = 0; i < 40 && !o.done; i += 1) { await tidur(3); const x = await minta(`${dasar}${o.name}`, { headers: H }); if (x.s === 200) o = x.j; } if (!o.done || o.error) gagal(n, { s: 'operasi', j: { error: o.error || { message: 'kelamaan' } } }); return o.response; }

await selesai('layanan', await minta(`https://serviceusage.googleapis.com/v1/projects/${proyek}/services:batchEnable`, { method: 'POST', headers: H, body: JSON.stringify({ serviceIds: ['generativelanguage.googleapis.com', 'apikeys.googleapis.com', 'cloudbilling.googleapis.com'] }) }), 'https://serviceusage.googleapis.com/v1/'); console.log('layanan: menyala');
const API = 'https://apikeys.googleapis.com/v2/', D = `${API}projects/${proyek}/locations/global/keys`;
let l; for (let i = 0; i < 12; i += 1) { l = await minta(`${D}?pageSize=100`, { headers: H }); if (l.s === 200) break; await tidur(10); } if (l.s !== 200) gagal('daftar kunci', l);
let k = (l.j.keys || []).find((x) => x.displayName === NAMA && (x.restrictions?.apiTargets || []).some((y) => y.service === 'generativelanguage.googleapis.com'));
if (k) console.log('kunci: sudah ada, dipakai lagi'); else { k = await selesai('kunci', await minta(`${D}?keyId=${KODE}-${Date.now().toString(36)}`, { method: 'POST', headers: H, body: JSON.stringify({ displayName: NAMA, restrictions: { apiTargets: [{ service: 'generativelanguage.googleapis.com' }] } }) }), API); console.log('kunci: dibuat'); }
let s; for (let i = 0; i < 18; i += 1) { s = await minta(`${API}${k.name}/keyString`, { headers: H }); if (s.j?.keyString) break; await tidur(10); } const kunci = s.j?.keyString;   // layanan yang baru dinyalakan butuh beberapa menit if (!kunci) gagal('isi kunci', s); samar(kunci);

let ok = false; for (let i = 0; i < 12 && !ok; i += 1) {
  const r = await minta('https://generativelanguage.googleapis.com/v1beta/models/gemma-4-31b-it:generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': kunci }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Jawab satu kata saja: siap' }] }], generationConfig: { maxOutputTokens: 30, thinkingConfig: { thinkingLevel: 'minimal' } } }) });
  ok = r.s === 200; if (ok) console.log('Gemma menjawab:', bersih((r.j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join(' ')).slice(0, 40)); else if (i === 11) gagal('Gemma', r); else await tidur(10);
}
let t; for (let i = 0; i < 12; i += 1) { t = await minta(`https://cloudbilling.googleapis.com/v1/projects/${proyek}/billingInfo`, { headers: H }); if (t.s === 200) break; await tidur(10); }
const bebas = t.s === 200 && t.j.billingEnabled !== true; console.log(`penagihan proyek: ${t.s === 200 ? (bebas ? 'mati, tidak mungkin ada tagihan' : 'MENYALA, hanya Gemma yang dipakai') : `tidak terbaca (${t.s} ${bersih(t.j?.error?.message)}), hanya Gemma yang dipakai`}`);
const p = await minta(PINTU, { method: 'POST', headers: { authorization: `Bearer ${createHmac('sha256', PW.trim()).update('mesin').digest('base64')}`, 'content-type': 'application/json' }, body: JSON.stringify({ act: 'kunci-ai', k: kunci, asal: 'proyek Google pemilik', bebas }) }); if (!p.j?.ok) gagal('simpan', p);
console.log('tersimpan terenkripsi di R2 Media Bahari');
