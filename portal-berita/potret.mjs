#!/usr/bin/env node
/**
 * Salinan statis halaman utama ke dist/ sebelum situs dipasang. Pages menyajikannya sendiri (fail open) bila jatah harian Functions
 * di paket gratis sampai habis, jadi pembaca tetap melihat berita, bukan halaman kosong. Selama jatah masih ada, berkas ini tidak dipakai.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const D = join(dirname(fileURLToPath(import.meta.url)), 'dist'), S = process.env.PUBLIK || 'https://mediabahari.id', h = { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' };
const ambil = async (p) => { const r = await fetch(S + p, { headers: h, signal: AbortSignal.timeout(20_000) }).catch(() => null); return r?.ok ? r.text() : null; };
const loc = (t) => [...String(t || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(S, '') || '/'), hari = (n) => new Date(Date.now() + 252e5 - n * 864e5).toISOString().slice(0, 10);
const [hal, ...per] = await Promise.all([ambil('/sitemap-halaman.xml'), ...[0, 1, 2].map((n) => ambil(`/sitemap-berita-${hari(n)}.xml`))]);
const l = [...new Set(['/', '/en', '/zh', '/es', '/ar', '/hi', ...loc(hal), ...per.flatMap(loc)])].filter((p) => /^\/[^.?#]*$/.test(p)).slice(0, 1500), q = [...l]; let n = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) { const p = q.shift(), t = await ambil(p); if (!t || !t.includes('</html>')) continue; const f = join(D, p === '/' ? 'index.html' : `${decodeURI(p).slice(1)}.html`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t); n += 1; } }));
for (const f of ['ads.txt', 'robots.txt', 'feed.xml', 'feed.json', 'news-sitemap.xml', ...['', 'en/', 'zh/', 'es/', 'ar/', 'hi/'].flatMap((b) => ['manifest.webmanifest', 'putaran.json', 'cari.json'].map((x) => b + x))]) { const t = await ambil(`/${f}`); if (!t) continue; mkdirSync(dirname(join(D, f)), { recursive: true }); writeFileSync(join(D, f), t); }
console.log(`salinan cadangan: ${n} dari ${l.length} halaman`);
