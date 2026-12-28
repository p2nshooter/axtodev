/**
 * Media Bahari, https://mediabahari.id: situs berita dan ruang redaksi di Cloudflare Pages, seluruhnya di paket gratis.
 * Halaman publik disimpan CDN (tata.js SIMPAN) sehingga ribuan pembaca tidak menyentuh jatah 100.000 permintaan Functions sehari.
 */
import { slugify, cut, tgl } from './alat.js';
import { pengaturan, tayang, satu, halTambahan } from './data.js';
import { SANDI, siap, pintu, bukaPintu, tanda, kunciIndeks, jaga } from './kunci.js';
import { mesin } from './mesin.js';
import { umpan } from './umpan.js';
import { redaksi } from './redaksi.js';
import { TETAP } from './tetap.js';
import * as H from './halaman.js';

const LAMA = 'media-bahari.pages.dev';
const pindah = (l, s = 301) => new Response(null, { status: s, headers: { location: l, 'cache-control': s === 301 ? 'public, max-age=3600' : 'no-store' } });

async function media(env, p) {
  const n = p.slice(7), kirim = (o, simpan) => new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/webp', 'cache-control': simpan, etag: o.httpEtag, 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
  if (!/^[\w.-]+$/.test(n)) return null;
  const o = await env.DATA.get(`m/${n}`); if (o) return kirim(o, 'public, max-age=31536000, immutable');
  // varian yang belum dibuat rawat.mjs: jawab gambar aslinya, disimpan sebentar saja
  const v = /^([\w-]+?)-(?:k\.webp|og\.jpg)$/.exec(n);
  if (v) for (const e of ['webp', 'jpeg', 'jpg', 'png']) { const a = await env.DATA.get(`m/${v[1]}.${e}`); if (a) return kirim(a, 'public, max-age=600'); }
  return null;
}
async function lapor(req, env, asal, u) {
  const b = await req.formData(), f = (k, n) => cut(b.get(k), n), kom = f('type', 20) === 'Komentar' && slugify(f('slug', 90)), isian = { type: f('type', 20), name: f('name', 60), contact: f('contact', 80), text: f('text', 3000) };
  const gagal = (teks) => H.borangLapor(env, asal, u, { teks }, isian);
  if (f('web', 9)) return pindah('/', 303);
  if (!isian.name || (kom ? isian.text.length < 3 : !isian.contact || isian.text.length < 20)) return gagal('Belum terkirim. Lengkapi nama, kontak, dan isi minimal 20 huruf.');
  if (kom) { const a = await satu(env, kom); if (!a || !tayang(a)) return gagal('Beritanya tidak ditemukan.'); }
  const foto = b.get('foto'); let gambar;
  if (foto?.size) {
    const h = new Uint8Array(await foto.slice(0, 12).arrayBuffer()), e = h[0] === 255 && h[1] === 216 ? 'jpeg' : h[0] === 137 && h[1] === 80 ? 'png' : h[8] === 87 && h[9] === 69 ? 'webp' : '';
    if (!e || foto.size > 5e6) return gagal('Foto harus JPG, PNG, atau WebP, paling besar 5 MB.');
    gambar = [`kf/${crypto.randomUUID()}.${e}`, e];
  }
  if (!await jaga(env, req, 'kirim', 8) || (await env.DATA.list({ prefix: 'k/', limit: 300 })).objects.length >= 300) return gagal('Belum terkirim. Kiriman hari ini sudah penuh, coba lagi besok.');
  if (gambar) await env.DATA.put(gambar[0], await foto.arrayBuffer(), { httpMetadata: { contentType: `image/${gambar[1]}` } });
  await env.DATA.put(`k/${Date.now()}-${crypto.randomUUID()}.json`, JSON.stringify({ type: kom ? 'Komentar' : H.JENIS.includes(isian.type) ? isian.type : H.JENIS[0], ...(kom ? { slug: kom } : {}), name: isian.name, contact: isian.contact, text: isian.text, ...(gambar ? { foto: gambar[0] } : {}), d: new Date().toISOString() }));
  return H.borangLapor(env, asal, u, { ok: true, teks: kom ? `Komentar terkirim dan tayang setelah disetujui redaksi. <a href="/berita/${kom}">Kembali ke berita</a>` : 'Terkirim. Terima kasih, redaksi akan memeriksanya.' });
}
async function pilih(req, env) {
  const v = +(await req.formData()).get('v'), q = env.cfg.poll_q, n = H.pilihanJajak(env.cfg).length;
  if (q && Number.isInteger(v) && v >= 0 && v < n) {
    const s = slugify(q), siapa = (await tanda(env, `poll|${req.headers.get('cf-connecting-ip')}`)).replace(/\W/g, '').slice(0, 32);
    if (await env.DATA.put(`poll/${s}/${siapa}`, '', { onlyIf: new Headers({ 'if-none-match': '*' }), customMetadata: { v: String(v) } })) for (let i = 0; i < 5; i += 1) {
      const o = await env.DATA.get(`poll/${s}.json`), d = o ? await o.json() : { n: [] }; d.n = Array.from({ length: n }, (_, k) => (d.n[k] || 0) + (k === v ? 1 : 0));
      if (await env.DATA.put(`poll/${s}.json`, JSON.stringify(d), { onlyIf: o ? { etagMatches: o.etag } : new Headers({ 'if-none-match': '*' }) })) break;
    }
  }
  return pindah('/#jajak', 303);
}
async function lihat(req, env, ctx) {
  const [s, l] = (await req.text()).slice(0, 100).split(' '), slug = slugify(s), bobot = { 1: 1, 0.5: 2, 0.2: 5, 0.1: 10, 0.02: 50 }[l] || 1;
  if (slug && !/bot|crawl|spider|preview|monitor/i.test(req.headers.get('user-agent') || '')) ctx.waitUntil((async () => { if (!await env.DATA.head(`a/${slug}.json`)) return; const o = await env.DATA.head(`v/${slug}`); await env.DATA.put(`v/${slug}`, '', { customMetadata: { n: String(bobot + (+o?.customMetadata?.n || 0)) } }).catch(() => null); })());
  return new Response(null, { status: 204 });
}

async function jawab(req, env, ctx) {
  const u = new URL(req.url), asal = env.SITUS || u.origin, kirim = req.method === 'POST'; let p = u.pathname;
  if (p === '/api/mesin' || p.startsWith('/api/mesin/')) return mesin(req, env, ctx, u, asal);
  // Alamat lama pindah selamanya ke mediabahari.id; pintu mesin di atas tetap melayani.
  if (env.ALIHKAN === '1' && u.hostname === LAMA && !kirim) return pindah(asal + p + u.search);
  if (!/^(?:GET|HEAD|POST)$/.test(req.method)) return new Response('Tidak didukung', { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  if (kirim && req.headers.get('origin') !== u.origin) return new Response('Ditolak', { status: 403 });
  if (siap(env)) {
    if (p === '/api/pintu' && kirim) return new Response(await pintu(env, 15), { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    const [, sandi, jalan = ''] = SANDI.exec(p) || [];
    if (sandi && await bukaPintu(env, sandi)) return redaksi(req, env, ctx, u, `/${sandi}`, jalan, asal);
  }
  if (p.startsWith('/media/')) return await media(env, p) || new Response('Tidak ada', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  if (p === '/lihat' && kirim) return lihat(req, env, ctx);
  if (p.length > 1 && p.endsWith('/')) return pindah(p.replace(/\/+$/, '') + u.search || '/');
  env = { ...env, cfg: await pengaturan(env) };
  if (p === '/polling') return kirim ? pilih(req, env) : pindah('/', 303);
  if (p === '/lapor') return kirim ? lapor(req, env, asal, u) : H.borangLapor(env, asal, u);
  if (kirim) return new Response('Tidak ada', { status: 404 });
  if (p === '/') return H.beranda(env, asal);
  if (p === '/search') return pindah(`/cari${u.search}`);
  const f = /\.(?:xml|json|txt|webmanifest)$/.test(p) && await umpan(env, asal, p); if (f) return f;
  if (/^\/[0-9a-f]{32}\.txt$/.test(p) && siap(env)) { const k = await kunciIndeks(env); if (p === `/${k}.txt`) return new Response(k, { headers: { 'content-type': 'text/plain' } }); }
  let r = null; const en = p === '/en' || p.startsWith('/en/'); if (en) p = p.slice(3) || '/';
  const kanal = env.cfg.cats.find((c) => `/${slugify(c)}` === p), [, a, s] = /^\/([a-z-]+)\/([^/]+)$/.exec(p) || [];
  if (en && p === '/') r = await H.depanInggris(env, asal, u);
  else if (kanal) r = await H.halKanal(env, asal, u, kanal, en);
  else if (a === 'berita') r = slugify(s) === s ? await H.halBerita(env, asal, s, en) : pindah(`${en ? '/en' : ''}/berita/${slugify(decodeURIComponent(s))}`);
  else if (!en) {
    if (a === 'topik') r = await H.halTopik(env, asal, u, slugify(s));
    else if (a === 'penulis') r = await H.penulis(env, asal, u, slugify(s));
    else if (a === 'indeks') r = s === tgl(0, 'iso') ? pindah('/indeks', 302) : await H.indeks(env, asal, s);
    else if (a === 'video') r = /^[\w-]{11}$/.test(s) ? await H.halVideo(env, asal, u, s) : null;
    else if (p === '/video') r = await H.halVideo(env, asal, u);
    else if (Object.hasOwn(TETAP, p.slice(1)) || halTambahan(env.cfg).some((x) => `/${x[0]}` === p)) r = await H.halTetap(env, asal, p.slice(1));
    else if (p === '/topik') r = await H.semuaTopik(env, asal);
    else if (p === '/indeks') r = await H.indeks(env, asal);
    else if (p === '/terpopuler') r = await H.terpopuler(env, asal);
    else if (p === '/info-bahari') r = await H.infoBahari(env, asal);
    else if (p === '/cari') r = await H.cari(env, asal, u);
    else if (p === '/galeri') r = await H.galeri(env, asal);
    else if (p === '/tersimpan') r = H.tersimpan(env, asal);
    else if (p === '/offline') r = H.luring(env, asal);
  }
  return r || H.hilang(env, asal, u.pathname);
}

export default {
  async fetch(req, env, ctx) {
    try { return await jawab(req, env, ctx); } catch (e) {
      console.error(req.method, new URL(req.url).pathname.slice(0, 40), e?.message);
      // 5xx: CDN tetap menyajikan salinan terakhir halamannya (stale-if-error)
      return new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Media Bahari</title><body style="font:17px/1.6 system-ui;margin:18vh auto;max-width:460px;padding:0 24px;color:#0b2a5b"><h1>Sebentar, ya</h1><p>Halamannya sedang disegarkan. Muat ulang beberapa detik lagi.</p><p><a href="/">Ke beranda</a></p>', { status: 503, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'retry-after': '20', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' } });
    }
  },
};
