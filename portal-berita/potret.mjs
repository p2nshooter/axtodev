#!/usr/bin/env node
/**
 * Salinan statis ke dist/ sebelum situs dipasang. Pages menyajikannya sendiri (fail open) bila jatah harian Functions di paket gratis sampai
 * habis, dan index.js memakainya bila penyimpanan datanya sedang gagal. Selama semuanya sehat, berkas ini tidak dipakai.
 *
 * Membuat salinan juga memakai jatah itu, jadi hanya jalan harian (PENUH=1, dari ops/jam.mjs) yang menyalin semuanya ke salinan/, yang
 * disimpan antarjalan oleh workflow. Pemasangan biasa memakai salinan itu lagi dan hanya menyegarkan halaman depan.
 * Gaya dan skrip versi sebelumnya ikut dipasang beberapa hari, sehingga halaman lama yang masih tersimpan di CDN tetap utuh dan CDN tidak
 * perlu dikosongkan pada setiap pemasangan.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url)), D = join(SINI, 'dist'), G = join(SINI, 'salinan'), S = process.env.PUBLIK || 'https://mediabahari.id', HARI = 864e5, UMUR = 5 * HARI, kini = Date.now();
const h = { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' }, PENUH = process.env.PENUH === '1' || !existsSync(G) || !readdirSync(G).length;
const minta = async (p) => { const r = await fetch(S + p, { headers: h, signal: AbortSignal.timeout(20_000) }).catch(() => null); return r?.ok ? r : null; }, ambil = async (p) => (await minta(p))?.text() ?? null;
const taruh = (akar, f, isi) => { const t = join(akar, f); mkdirSync(dirname(t), { recursive: true }); writeFileSync(t, isi); };
async function antre(l, n, f) { const q = [...l]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }

/* ── gaya, skrip, dan huruf versi sebelumnya ── */
const lama = JSON.parse(await ambil(`/aset/versi.json?${kini}`) || '{}'), versi = Object.fromEntries(readdirSync(join(D, 'aset')).filter((f) => /-[0-9a-f]{10}\.\w+$/.test(f)).map((f) => [f, kini])); let sisa = 0;
if (!Object.keys(lama).length) for (const [, f] of (await ambil('/') || '').matchAll(/\/aset\/([\w-]+-[0-9a-f]{10}\.\w+)/g)) lama[f] = kini;
await antre(Object.entries(lama).filter(([f, at]) => !versi[f] && kini - at < UMUR && /^[\w-]+-[0-9a-f]{10}\.\w+$/.test(f)), 4, async ([f, at]) => { const r = await minta(`/aset/${f}`); if (!r) return; writeFileSync(join(D, 'aset', f), Buffer.from(await r.arrayBuffer())); versi[f] = at; sisa += 1; });
writeFileSync(join(D, 'aset', 'versi.json'), JSON.stringify(versi));

/* ── halaman ── */
const loc = (t) => [...String(t || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(S, '') || '/'), hari = (n) => new Date(kini + 252e5 - n * HARI).toISOString().slice(0, 10);
const depan = ['/', '/en', '/zh', '/es', '/ar', '/hi'], [hal, ...per] = await Promise.all([ambil('/sitemap-halaman.xml'), ...(PENUH ? [0, 1, 2] : [0]).map((n) => ambil(`/sitemap-berita-${hari(n)}.xml`))]);
const bersih = (l) => l.filter((p) => /^\/[^.?#]*$/.test(p)), berita = bersih(per.flatMap(loc)), l = [...new Set(PENUH ? [...depan, ...bersih(loc(hal)), ...berita] : [...depan, ...bersih(loc(hal)).filter((p) => !/^\/(?:en|zh|es|ar|hi)\//.test(p)), ...berita.filter((p) => p.startsWith('/berita/')).slice(0, 25)])].slice(0, PENUH ? 1200 : 60);
const berkasDari = (p) => (p === '/' ? 'index.html' : `${decodeURI(p).slice(1)}.html`); let n = 0;
if (PENUH) rmSync(G, { recursive: true, force: true }); mkdirSync(G, { recursive: true });
await antre(l, 6, async (p) => { const t = await ambil(p); if (!t || !t.includes('</html>')) return; taruh(G, berkasDari(p), t); n += 1; });
await antre(['ads.txt', 'robots.txt', 'feed.xml', 'feed.json', 'news-sitemap.xml', ...['', ...(PENUH ? ['en/', 'zh/', 'es/', 'ar/', 'hi/'] : [])].flatMap((b) => ['manifest.webmanifest', 'putaran.json', 'cari.json'].map((x) => b + x))], 6, async (f) => { const t = await ambil(`/${f}`); if (t) taruh(G, f, t); });
let semua = 0; for (const f of readdirSync(G, { recursive: true }).map(String)) if (statSync(join(G, f)).isFile()) { mkdirSync(dirname(join(D, f)), { recursive: true }); cpSync(join(G, f), join(D, f)); semua += 1; }
// halaman yang belum punya salinan, saat jatah habis: ajakan ke beranda, bukan isi beranda di alamat yang salah
if (existsSync(join(D, 'index.html'))) writeFileSync(join(D, '404.html'), '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Media Bahari</title><body style="font:17px/1.6 system-ui;margin:18vh auto;max-width:460px;padding:0 24px;color:#0b2a5b"><h1>Halaman ini belum bisa dibuka</h1><p>Situs sedang sangat ramai. Berita terbaru tetap bisa dibaca dari beranda, dan halaman ini terbuka lagi sebentar lagi.</p><p><a href="/">Ke beranda</a></p></body></html>');
console.log(`salinan cadangan: ${PENUH ? 'lengkap' : 'halaman depan saja'}, ${n} dari ${l.length} halaman disegarkan, ${semua} berkas terpasang, ${sisa} aset versi lama dipertahankan`);
