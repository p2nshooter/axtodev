/** Apakah akun Google pemilik yang sudah terpasang bisa memakai Gemma gratis tanpa kunci tambahan. Hanya membaca; nomor proyek dan token disamarkan. */
const E = process.env, bersih = (s) => String(s || '').replace(/[A-Za-z0-9_-]{24,}/g, '…').replace(/\d{6,}/g, '#').slice(0, 220);
const minta = async (u, o = {}) => { try { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(60_000) }), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ } return { s: r.status, j }; } catch (e) { return { s: 0, j: { error: { message: e.name } } }; } };
const sebab = (r) => `${r.s} ${(r.j?.error?.details || []).map((d) => d.reason).filter(Boolean).join('/')} ${bersih(r.j?.error?.message)}`;
for (const [n, i, s, t] of [['COLAB', E.CID, E.CSEC, E.CRT], ['YOUTUBE', E.YID, E.YSEC, E.YRT], ['MEDIABAHARI', E.MID, E.MSEC, E.MRT]]) {
  if (!i || !s || !t) { console.log(`${n}: belum lengkap`); continue; }
  const a = await minta('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: i.trim(), client_secret: s.trim(), refresh_token: t.trim(), grant_type: 'refresh_token' }) }), at = a.j?.access_token;
  if (!at) { console.log(`${n}: token gagal ${a.s} ${bersih(a.j?.error_description || a.j?.error)}`); continue; }
  console.log(`::add-mask::${at}`); console.log(`${n}: cakupan ${(a.j.scope || '').split(' ').map((x) => x.split('/').pop()).join(' ')}`); const h = { authorization: `Bearer ${at}` };
  const m = await minta('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: h }); console.log(`${n}: daftar model ${m.s === 200 ? `${m.j.models?.length} model, Gemma: ${(m.j.models || []).map((x) => x.name.split('/').pop()).filter((x) => /gemma/.test(x)).join(', ')}` : sebab(m)}`);
  if (m.s === 200) { const g = await minta('https://generativelanguage.googleapis.com/v1beta/models/gemma-4-31b-it:generateContent', { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Jawab satu kata: siap' }] }], generationConfig: { maxOutputTokens: 20 } }) }); console.log(`${n}: Gemma ${g.s === 200 ? 'menjawab' : sebab(g)}`); }
  if (/cloud-platform/.test(a.j.scope || '')) {
    const proyek = /^\d+/.exec(i.trim())?.[0], L = (x) => minta(`https://serviceusage.googleapis.com/v1/projects/${proyek}/services/${x}`, { headers: h });
    for (const x of ['serviceusage.googleapis.com', 'generativelanguage.googleapis.com', 'apikeys.googleapis.com', 'cloudbilling.googleapis.com', 'aiplatform.googleapis.com']) { const r = await L(x); console.log(`${n}: layanan ${x.split('.')[0]} ${r.s === 200 ? r.j.state : sebab(r)}`); }
    const k = await minta(`https://apikeys.googleapis.com/v2/projects/${proyek}/locations/global/keys?pageSize=100`, { headers: h }); console.log(`${n}: kunci di proyek ini ${k.s === 200 ? `${(k.j.keys || []).length}, untuk Gemini ${(k.j.keys || []).filter((x) => (x.restrictions?.apiTargets || []).some((y) => /generativelanguage/.test(y.service))).length}, tanpa batasan ${(k.j.keys || []).filter((x) => !x.restrictions?.apiTargets).length}` : sebab(k)}`);
    const b = await minta(`https://cloudbilling.googleapis.com/v1/projects/${proyek}/billingInfo`, { headers: h }); console.log(`${n}: penagihan ${b.s === 200 ? (b.j.billingEnabled ? 'MENYALA' : 'tidak ada') : sebab(b)}`);
  }
}
