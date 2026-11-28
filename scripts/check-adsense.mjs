// Fails when public/ads.txt, the meta tags and the loader would name different AdSense accounts (src/lib/adsense.ts).
// Owner, 24 Nov 2026: five accounts on every site (+ pub-5092800160376210) — one ads.txt line and one meta tag per account; since 27 Nov 2026 one code snippet per account too.
//   node scripts/check-adsense.mjs
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const site = read('src/lib/site.ts');
const lib = read('src/lib/adsense.ts');
const layout = read('src/app/layout.tsx');
const primary = (/adClient: '(ca-pub-\d{16})'/.exec(site) || [])[1];
const stack = [...(/ADSENSE_STACK = \[([\s\S]*?)\]/.exec(lib) || ['', ''])[1].matchAll(/ca-pub-\d{16}/g)].map((m) => m[0]);
const accounts = [...new Set([primary, ...stack])];
const want = accounts.map((a) => `google.com, ${a.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`).join('\n') + '\n';
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) bad++; };
ok(Boolean(primary), `primary account ${primary}`);
ok(stack.length === 5 && new Set(stack).size === 5 && stack.includes("ca-pub-6701063918838796") && stack.includes("ca-pub-5092800160376210"), `five distinct accounts, 24 Nov 2026 (${stack.length})`);
ok(read('public/ads.txt') === want, `public/ads.txt has exactly the ${accounts.length} lines, primary first`);
ok(/AD_ACCOUNTS\.map\(\(account\) => \(\s*<meta key=\{account\} name="google-adsense-account" content=\{account\} \/>/.test(layout), 'layout renders one meta tag per account');
// 27 Nov 2026 (owner: "bikinin cuplikanya manual"): one code snippet per account, mapped over AD_ACCOUNTS (primary first).
ok((layout.match(/adsbygoogle\.js\?client=/g) || []).length === 1 && /AD_ACCOUNTS\.map\(\(account\) => \(\s*<script\s+key=\{`ads-\$\{account\}`\}\s+async\s+src=\{`https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=\$\{account\}`\}/.test(layout), 'layout renders one code snippet per account (AD_ACCOUNTS, primary first)');
ok(!/ca-pub-\d/.test(layout), 'layout hard-codes no publisher id');
if (bad) { console.log(`${bad} AdSense check(s) failed`); process.exit(1); }
console.log('ALL OK');
