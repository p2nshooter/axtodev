/** R2 di memori untuk uji: dapatkan, tulis bersyarat, daftar, hapus. */
import { createHash, randomUUID } from 'node:crypto';
const bita = async (v) => v == null ? Buffer.alloc(0) : typeof v === 'string' ? Buffer.from(v) : v instanceof ArrayBuffer ? Buffer.from(v) : ArrayBuffer.isView(v) ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : Buffer.from(await new Response(v).arrayBuffer());
export function R2() {
  const m = new Map();
  const obj = (k, o, isi) => ({ key: k, size: o.b.length, etag: o.e, httpEtag: `"${o.e}"`, uploaded: o.u, httpMetadata: o.h, customMetadata: o.c, ...(isi && { body: new Blob([o.b]).stream(), json: async () => JSON.parse(o.b.toString()), text: async () => o.b.toString(), arrayBuffer: async () => o.b.buffer.slice(o.b.byteOffset, o.b.byteOffset + o.b.length) }) });
  return {
    m,
    async get(k, o = {}) { return m.has(k) ? obj(k, m.get(k), m.get(k).e !== o.onlyIf?.etagDoesNotMatch) : null; },
    async head(k) { return m.has(k) ? obj(k, m.get(k)) : null; },
    async put(k, v, o = {}) { const c = o.onlyIf, ada = m.get(k); if (c instanceof Headers ? c.get('if-none-match') === '*' && ada : (c?.etagMatches && ada?.e !== c.etagMatches) || (c?.etagDoesNotMatch === '*' && ada)) return null; const b = await bita(v), x = { b, e: createHash('md5').update(b).update(randomUUID()).digest('hex'), h: o.httpMetadata || {}, c: o.customMetadata || {}, u: new Date() }; m.set(k, x); return obj(k, x); },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
    async list({ prefix = '', cursor, limit = 1000, startAfter } = {}) { const K = [...m.keys()].filter((k) => k.startsWith(prefix) && (!startAfter || k > startAfter)).sort(), i = +cursor || 0; return { objects: K.slice(i, i + limit).map((k) => obj(k, m.get(k))), truncated: K.length > i + limit, cursor: String(i + limit), delimitedPrefixes: [] }; },
  };
}
