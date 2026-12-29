/**
 * Pena: pintu model bahasa milik Media Bahari sendiri (pemilik, 29 Des 2026: kunci AI disimpan di R2 Media Bahari, „biar ga numpang“;
 * „Klo akun google itu sudah lebih dari cukup, ya sudah make itu aja“).
 *
 *   kunci    kunci/ai.json di R2 privat, setiap kunci AES-256-GCM; kunci sandinya secret situs (KUNCI_DATA). Isinya tidak pernah
 *            dikirim ke browser, ke runner, atau ke catatan kerja: mesin hanya mengirim naskah dan menerima jawabannya
 *   model    hanya Gemma 4. Di Gemini API model ini gratis dan tidak punya tarif berbayar, jadi tidak mungkin ada tagihan
 *   batas    satu kunci yang bekerja; kunci lain hanya cadangan bila yang pertama ditolak Google. Batas gratis per menit ditunggu, batas
 *            harian membuat model itu berhenti sampai besok; kunci tidak pernah diputar untuk melewati batas
 */
import { json } from './alat.js';
import { sandiData } from './kunci.js';

const SIMPAN = 'kunci/ai.json', GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models/', POLA = /^(?:AIza[\w-]{35}|AQ\.[\w.-]{20,300})$/;
export const MODEL = ['gemma-4-31b-it', 'gemma-4-26b-a4b-it'];
const b64 = (u) => btoa(String.fromCharCode(...u)), dari = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sidik = async (t) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).slice(0, 12);
async function tutup(env, t) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sandiData(env), new TextEncoder().encode(t))); return `${b64(iv)}.${b64(c)}`; }
async function buka(env, e) { try { const [iv, c] = e.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dari(iv) }, await sandiData(env), dari(c))); } catch { return ''; } }
let ingat = { at: 0, k: '', s: '' };

/** Daftar kunci tanpa isinya, untuk portal. */
export async function daftarKunci(env) { const o = await env.DATA.get(SIMPAN); return ((o ? await o.json() : {}).google || []).map(({ s, d, a, m }) => ({ s, d, a, m: !!m })); }
/** Simpan satu kunci. Kunci pertama yang tidak mati itulah yang bekerja. */
export async function simpanKunci(env, k, asal, d = new Date().toISOString()) {
  const t = String(k || '').trim(); if (!POLA.test(t)) return { error: 'bukan kunci Google AI Studio' };
  for (let i = 0; i < 5; i += 1) {
    const o = await env.DATA.get(SIMPAN), v = o ? await o.json() : {}, s = await sidik(t), l = (v.google || []).filter((x) => x.s !== s);
    v.google = [...l, { s, e: await tutup(env, t), d, a: String(asal || 'portal').slice(0, 60) }].slice(-10);
    if (await env.DATA.put(SIMPAN, JSON.stringify(v), { onlyIf: o ? { etagMatches: o.etag } : new Headers({ 'if-none-match': '*' }) })) { ingat = { at: 0, k: '', s: '' }; return { ok: true, n: v.google.length }; }
  }
  return { error: 'sedang dipakai, coba lagi' };
}
export async function hapusKunci(env, s) { const o = await env.DATA.get(SIMPAN); if (!o) return false; const v = await o.json(); v.google = (v.google || []).filter((x) => x.s !== s); ingat = { at: 0, k: '', s: '' }; return !!await env.DATA.put(SIMPAN, JSON.stringify(v), { onlyIf: { etagMatches: o.etag } }); }
async function kerja(env) {
  if (ingat.k && Date.now() - ingat.at < 6e5) return ingat;
  const o = await env.DATA.get(SIMPAN), l = (o ? await o.json() : {}).google || [];
  for (const x of l) if (!x.m) { const k = await buka(env, x.e); if (k) return (ingat = { at: Date.now(), k, s: x.s }); }
  return null;
}
async function mati(env, s) { ingat = { at: 0, k: '', s: '' }; const o = await env.DATA.get(SIMPAN); if (!o) return; const v = await o.json(); (v.google || []).forEach((x) => { if (x.s === s) x.m = new Date().toISOString(); }); await env.DATA.put(SIMPAN, JSON.stringify(v), { onlyIf: { etagMatches: o.etag } }); }
/** Sebab 429 dari Google: batas harian atau batas menit, dan berapa detik lagi boleh dicoba. */
export function bacaBatas(t) { const harian = /PerDay/i.test(t), d = +(/"retryDelay":\s*"(\d+)/.exec(t)?.[1] || 0); return { harian, detik: Math.min(3600, d || (harian ? 3600 : 30)) }; }

/** Satu permintaan. Jawaban Google diteruskan sebagai aliran (SSE), jadi permintaan panjang tidak pernah terputus karena diam. */
export async function tulis(env, b, f = fetch) {
  const prompt = String(b.prompt || ''), sistem = String(b.system || ''), model = String(b.model || MODEL[0]); if (!prompt || prompt.length > 9e4 || sistem.length > 8e3 || !MODEL.includes(model)) return json({ error: 'permintaan' }, 400);
  const k = await kerja(env); if (!k) return json({ error: 'kunci AI belum terpasang' }, 503);
  const r = await f(`${GOOGLE}${model}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k.k }, body: JSON.stringify({ ...(sistem ? { systemInstruction: { parts: [{ text: sistem }] } } : {}), contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: Math.min(16384, Math.max(20, +b.maxTokens || 1500)), temperature: Math.min(1.5, Math.max(0, +(b.temperature ?? 0.4))), thinkingConfig: { thinkingLevel: 'minimal' } } }) }).catch(() => null);
  if (!r) return json({ error: 'sibuk' }, 503); if (r.ok) return new Response(r.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
  const t = await r.text().catch(() => '');
  if (r.status === 429) return json({ error: 'batas', ...bacaBatas(t) }, 429);
  if ([401, 403].includes(r.status) || (r.status === 400 && /API_KEY_INVALID|API key/i.test(t))) { await mati(env, k.s); return json({ error: 'kunci ditolak Google' }, 503); }
  return json({ error: r.status >= 500 ? 'sibuk' : `ditolak ${r.status} ${t.replace(/[\w-]{20,}/g, '…').replace(/\s+/g, ' ').slice(0, 160)}` }, r.status >= 500 ? 503 : 422);
}
