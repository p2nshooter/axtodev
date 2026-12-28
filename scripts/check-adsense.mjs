// AdSense on this domain is CLEARED (owner, 7 Dec 2026, file "Baca ini untuk adsense": „Sisa domain yg lain yg tidak di
// cantumkan kode adsense nya di bersihkan total untuk nunggu di berikan kode baru“). This check fails the deploy if any
// AdSense loader, google-adsense-account meta tag, publisher id or public/ads.txt comes back before the owner gives a
// new code. Source of truth: adsense-stack.json "none" in the ulyah.com repository.
//   node scripts/check-adsense.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname;
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) bad++; };
ok(!existsSync(join(ROOT, 'public/ads.txt')), 'no public/ads.txt');
const hits = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?|mjs|html|json)$/.test(n) && /adsbygoogle|google-adsense-account|ca-pub-\d{16}/.test(readFileSync(p, 'utf8'))) hits.push(p.slice(ROOT.length));
  }
};
for (const d of ['app', 'components', 'lib', 'public']) if (existsSync(join(ROOT, d))) walk(join(ROOT, d));
ok(hits.length === 0, `no AdSense code in app/, components/, lib/ or public/${hits.length ? ` (${hits.join(', ')})` : ''}`);
if (bad) { console.log(`${bad} AdSense check(s) failed`); process.exit(1); }
console.log('ALL OK');
