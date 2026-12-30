/**
 * Iklan langsung: spanduk yang dipasang pemilik untuk pengiklannya sendiri, dengan letak, masa tayang, serta hitungan tampil dan klik.
 * Disimpan di cfg.json (iklanku); hitungannya di iklan/<kode>/<hari> (metadata t = tampil, k = klik), tanpa kuki dan tanpa data pembaca.
 * Bila tidak ada yang sedang berlaku di sebuah letak, gambar iklan lama dari menu Tampilan tetap dipakai; bila itu pun kosong, letaknya kosong.
 */
import { esc, tgl } from './alat.js';
import { pl } from './bahasa.js';
import { baca } from './data.js';

export const LETAK = { beranda: 'Beranda', berita: 'Di dalam berita', rusuk: 'Samping dan akhir berita', semua: 'Semua letak' };
export const berlaku = (x, hari = tgl(0, 'iso')) => !x.off && x.i && (!x.d || x.d <= hari) && (!x.s || x.s >= hari);
const bingkai = (bs, isi, k = '') => { const t = pl(bs); return `<aside class="iklan"${k ? ` data-iklan="${k}"` : ''}><small>${t('Iklan', 'Advertisement')}</small>${isi}</aside>`; };
export function iklan(c, bs, letak) {
  const t = pl(bs), l = (c.iklanku || []).filter((x) => (x.l === letak || x.l === 'semua') && berlaku(x)), x = l[Math.floor(Math.random() * l.length)];
  if (x) { const g = `<img src="${esc(x.i)}" alt="${esc(`${t('Iklan', 'Advertisement')}: ${x.n}`)}" loading="lazy">`; return bingkai(bs, x.u ? `<a href="/sponsor/${x.k}" rel="sponsored nofollow noopener" target="_blank">${g}</a>` : g, x.k); }
  return c.ad && letak !== 'rusuk' ? bingkai(bs, `<a${/^https:\/\//.test(c.ad_url) ? ` href="${esc(c.ad_url)}" rel="sponsored noopener" target="_blank"` : ''}><img src="${esc(c.ad)}" alt="${t('Iklan', 'Advertisement')}" loading="lazy"></a>`) : '';
}
/** Tambah hitungan satu iklan hari ini. apa: t (tampil) atau k (klik). */
export async function hitung(env, k, apa, n = 1) {
  const kk = `iklan/${k}/${tgl(0, 'iso')}`, m = (await env.DATA.head(kk))?.customMetadata || {};
  await env.DATA.put(kk, '', { customMetadata: { t: m.t || '0', k: m.k || '0', [apa]: String((+m[apa] || 0) + n) } }).catch(() => null);
}
/** Pembaca mengetuk iklan: dicatat, lalu diteruskan ke alamat yang diisi pemilik (tidak pernah ke alamat lain). */
export async function sponsor(env, ctx, k, bot) {
  const x = (env.cfg.iklanku || []).find((y) => y.k === k); if (!x?.u) return null;
  if (!bot && berlaku(x)) ctx.waitUntil(hitung(env, k, 'k'));
  return new Response(null, { status: 302, headers: { location: x.u, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}
/** Hitungan per hari satu iklan, terbaru di atas: [{ d, t, k }]. */
export async function laporan(env, k) {
  const [l, i] = await Promise.all([env.DATA.list({ prefix: `iklan/${k}/`, limit: 400, include: ['customMetadata'] }), baca(env, 'idx/iklan.json', 60)]), h = new Map(l.objects.map((o) => [o.key.split('/')[2], { t: +o.customMetadata?.t || 0, k: +o.customMetadata?.k || 0 }]));
  for (const [d, n] of Object.entries(i?.[k] || {})) { const x = h.get(d) || { t: 0, k: 0 }; x.t += n; h.set(d, x); }   // tampil: dihitung ops/denyut.mjs
  return [...h].map(([d, x]) => ({ d, ...x })).sort((x, y) => y.d.localeCompare(x.d));
}
