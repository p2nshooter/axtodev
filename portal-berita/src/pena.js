/**
 * Pena: pintu model bahasa milik Media Bahari sendiri (pemilik, 29 Des 2026: kunci AI disimpan di R2 Media Bahari, „biar ga numpang“;
 * „Klo akun google itu sudah lebih dari cukup, ya sudah make itu aja“).
 *
 *   kunci    kunci/ai.json di R2 privat, setiap kunci AES-256-GCM; kunci sandinya secret situs (KUNCI_DATA). Isinya tidak pernah
 *            dikirim ke browser, ke runner, atau ke catatan kerja: mesin hanya mengirim naskah dan menerima jawabannya
 *   model    hanya yang gratis. Gemma 4 di Gemini API tidak punya tarif berbayar; Groq dipakai di paket gratisnya
 *   batas    satu kunci yang bekerja per penyedia; kunci lain hanya cadangan bila yang pertama ditolak. Batas gratis per menit ditunggu,
 *            batas harian membuat model itu berhenti sampai besok; kunci tidak pernah diputar untuk melewati batas
 */
import { json } from './alat.js';
import { sandiData } from './kunci.js';

const SIMPAN = 'kunci/ai.json', GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models/';
/** Bentuk kunci setiap penyedia; dipakai untuk mengenali kunci di dalam teks atau berkas apa pun yang ditempel pemilik. */
const POLA = { google: /AQ\.[\w-]{40,60}|AIza[\w-]{35}/g, groq: /gsk_[A-Za-z0-9]{40,60}/g, openrouter: /sk-or-v1-[0-9a-f]{64}/g, huggingface: /hf_[A-Za-z0-9]{34}/g, kaggle: /KGAT_[0-9a-f]{32}/g, nvidia: /nvapi-[\w-]{60,70}/g, github: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,100}/g, cerebras: /csk-[a-z0-9]{40,60}/g };
/** Pertanyaan ringan untuk mengetahui apakah satu kunci masih hidup. Yang tidak ada di sini hanya disimpan, belum dipakai mesin. */
const TANYA = {
  google: (k) => ['https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { 'x-goog-api-key': k }],
  groq: (k) => ['https://api.groq.com/openai/v1/models', { authorization: `Bearer ${k}` }],
  openrouter: (k) => ['https://openrouter.ai/api/v1/key', { authorization: `Bearer ${k}` }],
  huggingface: (k) => ['https://huggingface.co/api/whoami-v2', { authorization: `Bearer ${k}` }],
  github: (k) => ['https://api.github.com/repos/p2nshooter/axtodev', { authorization: `Bearer ${k}`, accept: 'application/vnd.github+json', 'user-agent': 'media-bahari' }],
};
/** Model yang boleh dipakai dan penyedianya. Semuanya gratis; model lain ditolak supaya tidak pernah ada tagihan. */
export const MODEL = { 'gemma-4-31b-it': 'google', 'gemma-4-26b-a4b-it': 'google', 'openai/gpt-oss-120b': 'groq', 'qwen/qwen3.8-27b': 'groq' };
/** Gemini Flash juga gratis, tetapi hanya di proyek Google yang penagihannya mati: kuncinya bertanda `b` (ops/pasang-pena.mjs memeriksanya). */
const GEMINI = /^gemini-\d[\d.]*-flash(?:-lite)?$/, milik = (m) => (Object.hasOwn(MODEL, m) ? MODEL[m] : GEMINI.test(m) ? 'google' : '');
export const PENYEDIA = { google: 'Google AI Studio', groq: 'Groq', openrouter: 'OpenRouter', huggingface: 'Hugging Face', kaggle: 'Kaggle', github: 'GitHub', nvidia: 'NVIDIA', cerebras: 'Cerebras' };
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, dari = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** Tanda pengenal pendek (FNV-1a) untuk membedakan kunci tanpa menyimpan atau menampilkan isinya. */
const sidik = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export async function tutup(env, t) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sandiData(env), new TextEncoder().encode(t))); return `${b64(iv)}.${b64(c)}`; }
export async function buka(env, e) { try { const [iv, c] = e.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dari(iv) }, await sandiData(env), dari(c))); } catch { return ''; } }
let ingat = {};

/** Isi lemari: {p: {<penyedia>: {e: daftar kunci terenkripsi, l: catatan tiap kunci dengan urutan yang sama}}}. */
async function muat(env) {
  const o = await env.DATA.get(SIMPAN), v = o ? await o.json() : {}; if (v.p) return [v, o];
  const lama = []; for (const x of v.google || []) { const k = await buka(env, x.e); if (k) lama.push([k, { s: sidik(k), d: x.d, a: x.a, ...(x.m ? { m: x.m } : {}) }]); }   // bentuk pertama, sebelum ada banyak penyedia
  return [{ p: lama.length ? { google: { e: await tutup(env, JSON.stringify(lama.map((x) => x[0]))), l: lama.map((x) => x[1]) } } : {} }, o];
}
async function ubah(env, f) { for (let i = 0; i < 5; i += 1) { const [v, o] = await muat(env), r = await f(v); if (r === false) return r; if (await env.DATA.put(SIMPAN, JSON.stringify(v), { onlyIf: o ? { etagMatches: o.etag } : new Headers({ 'if-none-match': '*' }) })) { ingat = {}; return r; } } throw new Error('lemari kunci sedang dipakai'); }

/** Catatan semua kunci tanpa isinya: {google: [{s, d, a, m, u}], …}; m = ditolak sejak, u = terakhir terbukti hidup. */
export async function daftarKunci(env) { const [v] = await muat(env); return Object.fromEntries(Object.entries(v.p).map(([p, x]) => [p, x.l])); }
/** Simpan semua kunci yang ada di dalam satu teks. Kunci baru masuk di urutan belakang, kunci yang sudah ada dilewati. */
export async function simpanTeks(env, teks, asal, bebas = false, d = new Date().toISOString()) {
  const ada = {}; for (const [p, pola] of Object.entries(POLA)) { const l = [...new Set(String(teks).match(pola) || [])]; if (l.length) ada[p] = l; }
  if (!Object.keys(ada).length) return { error: 'tidak ada kunci yang dikenali' };
  return ubah(env, async (v) => {
    const baru = {}; for (const [p, l] of Object.entries(ada)) {
      const x = v.p[p] ||= { e: '', l: [] }, isi = x.e ? JSON.parse(await buka(env, x.e) || 'null') : []; if (!isi) throw new Error('kunci lama tidak terbuka');
      const punya = new Set(isi), tambah = l.filter((k) => !punya.has(k)).slice(0, 600 - isi.length); isi.push(...tambah); x.l.push(...tambah.map((k) => ({ s: sidik(k), d, a: String(asal || 'portal').slice(0, 60) }))); if (tambah.length) x.e = await tutup(env, JSON.stringify(isi)); baru[p] = tambah.length;
      if (p === 'google') isi.forEach((k, i) => { if (l.includes(k)) { if (bebas) x.l[i].b = 1; else if (String(asal || '').startsWith('proyek')) delete x.l[i].b; } });
    }
    return { ok: true, baru, jumlah: Object.fromEntries(Object.entries(v.p).map(([p, x]) => [p, x.l.length])) };
  });
}
/** Simpan berkas pemilik apa adanya, terenkripsi, supaya tidak ada yang hilang sesudah berkas aslinya dihapus. */
export async function simpanBerkas(env, nama, teks, asal) { const k = `kunci/berkas/${String(nama).replace(/[^\w.-]/g, '').slice(0, 80)}`; await env.DATA.put(k, await tutup(env, teks)); const o = await env.DATA.get(k); if (!o || await buka(env, await o.text()) !== teks) return { error: 'berkas belum tersimpan utuh' }; const r = await simpanTeks(env, teks, asal || nama); return r.error ? { ok: true, kosong: true, baru: {}, berkas: teks.length } : { ...r, berkas: teks.length }; }
export const hapusKunci = (env, p) => ubah(env, (v) => (v.p[p] ? delete v.p[p] : false));
const tandai = (env, p, s, isi) => ubah(env, (v) => { const x = v.p[p]?.l.find((y) => y.s === s); if (!x) return false; Object.assign(x, isi); if (isi.u) delete x.m; return true; }).catch(() => false);
/** Kunci yang bekerja untuk satu penyedia: yang pertama belum ditolak. Kunci lain hanya cadangan, tidak pernah diputar untuk melewati batas. */
export async function kerja(env, p) {
  if (ingat[p] && Date.now() - ingat[p].at < 6e5) return ingat[p];
  const [v] = await muat(env), x = v.p[p], i = x ? x.l.findIndex((y) => !y.m) : -1; if (i < 0) return null;
  const k = JSON.parse(await buka(env, x.e) || '[]')[i]; return k ? (ingat[p] = { at: Date.now(), k, s: x.l[i].s, b: !!x.l[i].b }) : null;
}
/** Cari kunci yang masih hidup: mulai dari yang pertama, berhenti begitu satu terbukti bekerja. Yang ditolak ditandai dan tidak dicoba lagi. */
export async function ujiKunci(env, p, f = fetch) {
  if (!TANYA[p]) return { ok: false, ket: 'hanya disimpan' }; let mati = 0;
  for (let i = 0; i < 12; i += 1) {
    const k = await kerja(env, p); if (!k) return { ok: false, mati, ket: 'tidak ada kunci yang hidup' };
    const [u, h] = TANYA[p](k.k), r = await f(u, { headers: h }).catch(() => null); if (!r) return { ok: false, mati, ket: 'penyedia tidak menjawab' };
    if (r.ok || r.status === 429) { await tandai(env, p, k.s, { u: new Date().toISOString() }); return { ok: true, mati }; }
    if (![400, 401, 403].includes(r.status)) return { ok: false, mati, ket: `penyedia menjawab ${r.status}` };
    await tandai(env, p, k.s, { m: new Date().toISOString() }); ingat = {}; mati += 1;
  }
  return { ok: false, mati, ket: 'belum selesai' };
}
/** Nama model Google yang bisa dipakai kunci yang bekerja, untuk memilih model gratis terbaru. */
export async function daftarModel(env, f = fetch) { const k = await kerja(env, 'google'); if (!k) return []; const r = await f('https://generativelanguage.googleapis.com/v1beta/models?pageSize=300', { headers: { 'x-goog-api-key': k.k } }).catch(() => null); return r?.ok ? ((await r.json()).models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.split('/').pop()) : []; }

/** Sebab 429: batas harian atau batas menit, berapa detik lagi boleh dicoba, dan besarnya batas bila disebutkan. */
export function bacaBatas(t, tunggu) { const harian = /PerDay|per day|\(TPD\)|\(RPD\)|free-models-per-day/i.test(t), d = +(/"retryDelay":\s*"(\d+)/.exec(t)?.[1] || tunggu || 0), besar = +(/"quotaValue":\s*"(\d+)/.exec(t)?.[1] || /Limit (\d+)/.exec(t)?.[1] || 0); return { harian, detik: Math.min(3600, Math.ceil(d) || (harian ? 3600 : 30)), ...(besar ? { besar } : {}) }; }

/** Satu permintaan. Jawabannya diteruskan sebagai aliran (SSE), jadi permintaan panjang tidak pernah terputus karena diam. */
export async function tulis(env, b, f = fetch) {
  const prompt = String(b.prompt || ''), sistem = String(b.system || ''), model = String(b.model || 'gemma-4-31b-it'), p = milik(model), flash = GEMINI.test(model); if (!prompt || prompt.length > 9e4 || sistem.length > 8e3 || !p) return json({ error: 'permintaan' }, 400);
  const k = await kerja(env, p); if (!k || (flash && !k.b)) return json({ error: 'kunci AI belum terpasang untuk model ini' }, 503);
  const n = Math.min(16384, Math.max(20, +b.maxTokens || 1500)), suhu = Math.min(1.5, Math.max(0, +(b.temperature ?? 0.4)));
  const [u, h, isi] = p === 'google' ? [`${GOOGLE}${model}:streamGenerateContent?alt=sse`, { 'x-goog-api-key': k.k }, { ...(sistem ? { systemInstruction: { parts: [{ text: sistem }] } } : {}), contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: n, ...(flash ? {} : { temperature: suhu }), thinkingConfig: { thinkingLevel: flash && !/lite/.test(model) ? 'low' : 'minimal' } } }]
    : ['https://api.groq.com/openai/v1/chat/completions', { authorization: `Bearer ${k.k}` }, { model, stream: true, stream_options: { include_usage: true }, max_completion_tokens: n, temperature: suhu, reasoning_effort: /gpt-oss/.test(model) ? 'low' : 'none', messages: [...(sistem ? [{ role: 'system', content: sistem }] : []), { role: 'user', content: prompt }] }];
  const r = await f(u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(isi) }).catch(() => null);
  if (!r) return json({ error: 'sibuk' }, 503); if (r.ok) return new Response(r.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
  const t = await r.text().catch(() => '');
  if (r.status === 429) return json({ error: 'batas', ...bacaBatas(t, r.headers.get('retry-after')) }, 429);
  if ([401, 403].includes(r.status) || (r.status === 400 && /API_KEY_INVALID|API key/i.test(t))) { await tandai(env, p, k.s, { m: new Date().toISOString() }); ingat = {}; return json({ error: 'kunci ditolak penyedia' }, 503); }
  const pesan = `${r.status} ${t.replace(/[\w-]{20,}/g, '…').replace(/\s+/g, ' ').slice(0, 160)}`; return json(r.status >= 500 ? { error: 'sibuk', pesan } : { error: `ditolak ${pesan}` }, r.status >= 500 ? 503 : 422);
}

/* ── jawaban pendek untuk situs sendiri ── */
/** Model untuk satu jawaban pendek, yang paling cepat di depan. Setiap model punya batas gratisnya sendiri; yang penuh dilewati sampai waktunya lewat. */
const SINGKAT = ['gemini-3.5-flash-lite', 'gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b'], lewati = new Map();
/** Teks dari jawaban yang mengalir (SSE) Google maupun Groq, tanpa catatan pikirannya. */
export function bacaAlir(t) {
  let s = ''; for (const b of t.split('\n')) {
    if (!b.startsWith('data:') || b.includes('[DONE]')) continue; let j; try { j = JSON.parse(b.slice(5)); } catch { continue; }
    for (const p of j.candidates?.[0]?.content?.parts || []) if (!p.thought) s += p.text || ''; s += j.choices?.[0]?.delta?.content || '';
  }
  return s.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}
/** Objek JSON pertama di dalam jawaban model, atau null. */
export function uraiJson(t) { const i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i < 0 || j <= i) return null; try { const x = JSON.parse(t.slice(i, j + 1)); return x && typeof x === 'object' && !Array.isArray(x) ? x : null; } catch { return null; } }
/** Satu pertanyaan ke model gratis, dicoba berurutan sampai `sah(teks)` menghasilkan sesuatu. → hasil sah(), atau null bila semuanya sedang tidak bisa. */
export async function tanyaAI(env, sistem, isi, sah, { n = 300, suhu = 0.2, model = SINGKAT, lama = 12e3, susul = 0, f = globalThis.fetch } = {}) {
  const coba = async (m) => {
    if ((lewati.get(m) || 0) > Date.now()) return null;
    const r = await tulis(env, { system: sistem, prompt: isi, model: m, maxTokens: n, temperature: suhu }, (u, o) => f(u, { ...o, signal: AbortSignal.timeout(lama) })).catch(() => null); if (!r) return null;
    if (!r.ok) { const j = r.status === 429 ? await r.json().catch(() => ({})) : null; if (j) lewati.set(m, Date.now() + (j.harian ? 18e5 : Math.min(120, j.detik || 30) * 1e3)); return null; }
    return sah(bacaAlir(await r.text().catch(() => ''))) || null;
  };
  if (!susul) { for (const m of model) { const x = await coba(m); if (x) return x; } return null; }
  // ada orang yang menunggu: model yang belum menjawab sesudah `susul` milidetik disusul model berikutnya, dan jawaban sah yang pertama dipakai
  return new Promise((jadi) => {
    let sisa = model.length, usai = false; const tutup = (x) => { usai = true; jadi(x); };
    const lari = async (i) => {
      if (usai || i >= model.length) return; let sudah = false; const berikut = () => { if (!sudah) { sudah = true; lari(i + 1); } }, t = setTimeout(berikut, susul), x = await coba(model[i]).catch(() => null);
      clearTimeout(t); if (usai) return; if (x) return tutup(x); berikut(); if (!(sisa -= 1)) tutup(null);
    };
    if (!sisa) tutup(null); else lari(0);
  });
}
