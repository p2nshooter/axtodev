/**
 * Pintu mesin (mesin-berita/ dan rawat.mjs). Token = HMAC-SHA256('mesin') dari kata sandi admin.
 *   list      berita terakhir, untuk menolak judul ganda          publish   terbitkan satu berita
 *   tarik     berita mesin kembali ke draf                        purge     hapus berita, selalu dengan cadangan di backup/
 *   indeks    daftar objek a/ v/ m/ c/ per lembar                 baca      isi satu objek
 *   lengkapi  ganti kanal, topik, atau komentar satu berita       bersih    rapikan indeks depan dan catatan lama sesudah rawat
 *   kabari    IndexNow untuk berita yang baru tayang
 *   PUT /api/mesin/berkas?k=   simpan gambar atau berkas indeks langsung dari alirannya
 */
import { cut, slugify, topik, json } from './alat.js';
import { depan, daftar, tayang, simpan, satu, pisah, key, lupakan, CATS } from './data.js';
import { tanda, siap, kunciIndeks } from './kunci.js';
import { kabari } from './umpan.js';

const unb64 = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 1) u[i] = b.charCodeAt(i); return u; };
const BERKAS = /^(?:idx\/[\w/-]+\.json|info\/[\w-]+\.json|populer\.json|video\/[\w-]+\.json|m\/[\w-]+\.(?:webp|jpe?g|png))$/;
const TIPE = { json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

export async function mesin(req, env, ctx, u, asal) {
  if (!siap(env) || req.headers.get('authorization') !== `Bearer ${await tanda(env, 'mesin')}`) return json({ error: 'ditolak' }, 401);
  if (req.method === 'PUT' && u.pathname === '/api/mesin/berkas') {
    const k = u.searchParams.get('k') || ''; if (!BERKAS.test(k)) return json({ error: 'nama berkas' }, 400);
    await env.DATA.put(k, await req.arrayBuffer(), { httpMetadata: { contentType: TIPE[k.split('.').pop()] } }); lupakan(k);
    return json({ ok: true });
  }
  if (req.method !== 'POST' || u.pathname !== '/api/mesin') return json({ error: 'tidak ada' }, 404);
  const b = await req.json();
  if (b.act === 'list') {
    const d = await depan(env, 0), m = new Map(d.a.map((a) => [a.slug, a])), bln = new Date(Date.now() + 252e5).toISOString().slice(0, 7);
    for (const a of await daftar(env, `bulan/${bln}`, tayang)) if (!m.has(a.slug)) m.set(a.slug, a);
    return json([...m.values()].map(({ t, e, u: s, slug, s: st, ai, tarik, c, d: tg }) => ({ t, e, u: s, slug, s: st, ai, tarik, c, d: tg })));
  }
  if (b.act === 'tarik') { // berita mesin (ai) kembali ke draf, tidak dihapus
    const a = await satu(env, String(b.slug || '')); if (!a) return json({ error: 'tidak ada' }, 404);
    if (!a.ai) return json({ error: 'bukan berita mesin' }, 403);
    const [m, isi] = pisah(a); m.s = 'draft'; m.tarik = 1; // ditandai: mesin boleh menulis ulang peristiwanya dengan benar
    return json({ ok: !!await simpan(env, a.slug, m, isi, { etagMatches: a.etag }) });
  }
  if (b.act === 'purge') {
    const tg = `backup/${new Date().toISOString().slice(0, 10)}/`;
    const salin = async (k) => { const o = await env.DATA.get(k); if (!o) return ''; const isi = await o.arrayBuffer(); await env.DATA.put(tg + k, isi, { httpMetadata: o.httpMetadata, customMetadata: o.customMetadata }); await env.DATA.delete(k); return k.startsWith('a/') ? new TextDecoder().decode(isi) : ''; };
    let dihapus = 0;
    for (const prefix of ['a/', 'v/']) for (const { key: k } of (await env.DATA.list({ prefix, limit: 40 })).objects) {
      const isi = await salin(k); dihapus += 1;
      if (prefix === 'a/') for (const f of new Set([...isi.matchAll(/\/media\/([\w.-]+)/g)].map((x) => x[1]))) await salin(`m/${f}`);
    }
    await env.DATA.delete('idx/depan.json'); lupakan('idx/depan.json');
    return json({ dihapus });
  }
  if (b.act === 'publish') {
    for (const [nama, data] of Object.entries(b.images || {})) if (/^[\w-]+\.(?:webp|jpg)$/.test(nama)) await env.DATA.put(`m/${nama}`, unb64(data), { httpMetadata: { contentType: TIPE[nama.split('.').pop()] } });
    const a = b.article, m = { t: cut(a.t, 150), c: cut(a.c, 40) || CATS[0], e: cut(a.e, 250), i: /^\/media\/[\w.-]+$/.test(a.i) ? a.i : '', s: a.s === 'published' ? 'published' : 'review', by: 'Redaksi AI', d: new Date().toISOString(), t_en: cut(a.t_en, 150), e_en: cut(a.e_en, 250), u: cut(a.refs?.[0]?.u, 300), ai: 1 };
    m.tg = topik(m, String(a.body || ''));
    const dasar = slugify(m.t).slice(0, 74);
    for (let n = 1; n < 6; n += 1) {
      const slug = n === 1 ? dasar : `${dasar}-${n}`;
      if (await simpan(env, slug, m, { body: a.body, body_en: a.body_en, refs: a.refs }, new Headers({ 'if-none-match': '*' }))) { ctx.waitUntil(kunciIndeks(env).then((k) => kabari(env, asal, k, { ...m, slug }))); return json({ slug }); }
    }
    return json({ error: 'judul sudah dipakai' }, 409);
  }
  if (b.act === 'indeks' && /^(?:a|v|m|c)\/$/.test(b.prefix)) {
    const r = await env.DATA.list({ prefix: b.prefix, cursor: b.cursor || undefined, limit: b.prefix === 'm/' ? 1000 : 500, include: ['customMetadata'] });
    return json({ k: r.objects.map((o) => [o.key.slice(b.prefix.length), o.customMetadata?.m ?? o.customMetadata?.n ?? o.size]), cursor: r.truncated ? r.cursor : null });
  }
  if (b.act === 'baca' && /^(?:a\/[\w-]+\.json|c\/[\w./-]+|idx\/[\w/-]+\.json|info\/[\w-]+\.json|video\/[\w-]+\.json|populer\.json|cfg\.json)$/.test(b.k)) { const o = await env.DATA.get(b.k); return o ? new Response(o.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : json(null, 404); }
  if (b.act === 'lengkapi') {
    const a = await satu(env, String(b.slug || '')); if (!a) return json({ error: 'tidak ada' }, 404);
    const [m, isi] = pisah(a);
    if (Array.isArray(b.tg)) m.tg = b.tg.map((x) => cut(x, 60)).filter(Boolean).slice(0, 4); else if (!Array.isArray(m.tg)) m.tg = topik(m, String(a.body || ''));
    if (b.c) m.c = cut(b.c, 40);
    if (Array.isArray(b.kom)) isi.kom = b.kom.slice(0, 200).map((x) => ({ name: cut(x.name, 60), text: cut(x.text, 1000), d: cut(x.d, 30) }));
    return json({ ok: !!await simpan(env, a.slug, m, isi, { etagMatches: a.etag }), tg: m.tg });
  }
  if (b.act === 'kabari') { // berita yang baru tayang (termasuk yang terjadwal) ke IndexNow
    const l = (await depan(env)).a.filter((x) => tayang(x) && (b.slug || []).includes(x.slug)); if (!l.length) return json({ ok: true, n: 0 });
    await kabari(env, asal, await kunciIndeks(env), ...l); return json({ ok: true, n: l.length });
  }
  if (b.act === 'bersih') {
    // catatan kegiatan portal lebih tua dari 90 hari; kuncinya menurun menurut waktu, jadi yang tua ada di belakang
    const tua = (await env.DATA.list({ prefix: 'log/', startAfter: `log/${1e13 - (Date.now() - 7776e6)}`, limit: 500 })).objects.map((o) => o.key); if (tua.length) await env.DATA.delete(tua);
    const o = await env.DATA.get('idx/depan.json'); if (!o) return json({ ok: true });
    const d = await o.json(); for (const w of ['u', 'x']) for (const [k, v] of Object.entries(d[w])) if ((w === 'x' ? v : v._) < b.at) delete d[w][k];
    return json({ ok: !!await env.DATA.put('idx/depan.json', JSON.stringify(d), { onlyIf: { etagMatches: o.etag } }) });
  }
  return json({ error: 'perintah tidak dikenal' }, 400);
}
export { key };
