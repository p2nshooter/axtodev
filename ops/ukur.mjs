#!/usr/bin/env node
/**
 * Pengukur beban mediabahari.id, hanya membaca (dinyalakan dengan tangan lewat ukur.yml): berapa bagian permintaan yang dijawab CDN, berapa
 * yang menyentuh jatah harian Functions, dan tautan di dalam situs yang buntu. Log repositori ini umum, jadi angkanya berupa persentase.
 */
const { CLOUDFLARE_ACCOUNT_ID: AKUN, CLOUDFLARE_EMAIL: EMAIL, CLOUDFLARE_API_KEY: KUNCI, APA = 'beban kepala rayap' } = process.env;
const S = 'https://mediabahari.id', JAM = 36e5, LAMA = +(/\b(\d+)jam\b/.exec(APA)?.[1] || 24) * JAM, kepala = { 'X-Auth-Email': EMAIL, 'X-Auth-Key': KUNCI, 'content-type': 'application/json' };
const cf = async (p) => (await fetch(`https://api.cloudflare.com/client/v4${p}`, { headers: kepala, signal: AbortSignal.timeout(30_000) })).json();
const gql = async (query, variables) => { const j = await (await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: kepala, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(60_000) })).json(); if (j.errors?.length) throw new Error(j.errors.map((e) => e.message).join('; ').replace(/[0-9a-f]{32}/g, '…').slice(0, 300)); return j.data.viewer; };
const persen = (a, b) => `${b ? (100 * a / b).toFixed(1) : '0'}%`, sensor = (p) => p.replace(/^\/[\w-]{64}/, '/<redaksi>').slice(0, 70);

/** Kelompok permintaan menurut alamatnya. */
export const jenis = (p, m = 'GET') => (p.startsWith('/aset/') || p.startsWith('/h/') || p === '/sw.js' || p === '/favicon.ico' ? 'aset (gratis)' : p.startsWith('/cdn-cgi') ? 'cdn-cgi (gratis)' : p === '/lihat' ? 'hitungan pembaca' : p.startsWith('/media/') ? 'gambar' : p.endsWith('putaran.json') ? 'putaran.json' : p.startsWith('/api/') ? 'api' : /\.(xml|json|txt|webmanifest)$/.test(p) ? 'umpan' : /^\/[\w-]{64}/.test(p) ? 'redaksi' : m !== 'GET' ? 'kiriman lain' : 'halaman');

async function beban() {
  const Z = (await cf('/zones?name=mediabahari.id')).result[0].id, dari = new Date(Date.now() - LAMA).toISOString(), sampai = new Date().toISOString();
  const atur = await gql('query($z:string!){viewer{zones(filter:{zoneTag:$z}){settings{httpRequestsAdaptiveGroups{enabled maxDuration notOlderThan maxPageSize availableFields}}}}}', { z: Z }).catch((e) => ({ galat: e.message }));
  const a = atur.zones?.[0]?.settings?.httpRequestsAdaptiveGroups; console.log('analitik zona:', atur.galat || JSON.stringify({ ...a, availableFields: (a?.availableFields || []).filter((f) => /Path|Query|country|cacheStatus|datetime|userAgent|visits|sample|Method|Status|Host|Referer/i.test(f)) }));
  const v = await gql('query($z:string!,$a:Time!,$b:Time!){viewer{zones(filter:{zoneTag:$z}){r:httpRequestsAdaptiveGroups(limit:9000,filter:{datetime_geq:$a,datetime_leq:$b,requestSource:"eyeball",clientRequestHTTPHost:"mediabahari.id"},orderBy:[count_DESC]){count avg{sampleInterval} dimensions{clientRequestPath clientRequestHTTPMethodName cacheStatus edgeResponseStatus}}}}}', { z: Z, a: dari, b: sampai });
  const r = v.zones[0].r, kel = {}, st = {}; let semua = 0, situs = 0;
  for (const x of r) {
    const d = x.dimensions, k = jenis(d.clientRequestPath, d.clientRequestHTTPMethodName), g = (kel[k] ||= { n: 0, hit: 0, mati: 0, fn: 0 }); semua += x.count; g.n += x.count;
    if (/gratis/.test(k)) continue; if (/^(hit|stale|updating|revalidated)$/.test(d.cacheStatus)) g.hit += x.count; else { situs += x.count; g.fn += x.count; } st[d.cacheStatus] = (st[d.cacheStatus] || 0) + x.count; if (d.edgeResponseStatus === 404) g.mati += x.count;
  }
  console.log(`cuplikan 1:${Math.max(...r.map((x) => x.avg.sampleInterval), 1)}; bagian yang menyentuh Functions: ${persen(situs, semua)}`);
  for (const [k, g] of Object.entries(kel).sort((x, y) => y[1].fn - x[1].fn)) console.log(`${k.padEnd(18)} ${persen(g.n, semua).padStart(6)} permintaan, ${persen(g.hit, g.n).padStart(6)} dijawab CDN, ${persen(g.fn, situs).padStart(6)} dari beban Functions, 404 ${persen(g.mati, g.n)}`);
  console.log('status CDN:', Object.entries(st).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${persen(n, semua)}`).join(', '));
  const rusak = (f) => r.filter((x) => f(x.dimensions.edgeResponseStatus));
  console.log('404 terbanyak:', rusak((s) => s === 404).slice(0, 25).map((x) => sensor(x.dimensions.clientRequestPath)).join('  '));
  console.log('5xx:', persen(rusak((s) => s >= 500).reduce((n, x) => n + x.count, 0), semua), [...new Set(rusak((s) => s >= 500).map((x) => `${x.dimensions.edgeResponseStatus} ${sensor(x.dimensions.clientRequestPath)}`))].slice(0, 12).join('  '));
  const w = await gql('query($a:string!,$d:Time!,$b:Time!){viewer{accounts(filter:{accountTag:$a}){f:pagesFunctionsInvocationsAdaptiveGroups(limit:500,filter:{datetime_geq:$d,datetime_leq:$b}){sum{requests errors} quantiles{cpuTimeP50 cpuTimeP99} dimensions{scriptName status}}}}}', { a: AKUN, d: dari, b: sampai }).catch((e) => ({ galat: e.message }));
  const f = w.accounts?.[0]?.f || [], tot = f.reduce((n, x) => n + x.sum.requests, 0); console.log(w.galat ? `functions: ${w.galat}` : `jatah Functions 100.000 sehari terpakai: ${persen(tot * 24 * JAM / LAMA, 1e5)}${LAMA < 24 * JAM ? ' (setara sehari)' : ''}`);
  for (const x of f.sort((p, q) => q.sum.requests - p.sum.requests).filter((y) => /media-bahari/.test(y.dimensions.scriptName)).slice(0, 8)) console.log(`  media-bahari ${x.dimensions.status}: ${persen(x.sum.requests, tot)}, CPU tengah ${(x.quantiles.cpuTimeP50 / 1e3).toFixed(1)} ms, P99 ${(x.quantiles.cpuTimeP99 / 1e3).toFixed(1)} ms`);
}
/** Siapa yang memakai jatah Functions: menurut jam, peramban atau robot, dan jenis halamannya. Hanya persentase. */
async function siapa() {
  const Z = (await cf('/zones?name=mediabahari.id')).result[0].id, sampai = new Date().toISOString(), dari = new Date(Date.now() - LAMA).toISOString(), saring = 'datetime_geq:$a,datetime_leq:$b,requestSource:"eyeball",clientRequestHTTPHost:"mediabahari.id"', luput = 'cacheStatus_in:["miss","expired","dynamic","none","bypass"]';
  const tanya = async (dim, lebih = '', urut = 'count_DESC', n = 60) => (await gql(`query($z:string!,$a:Time!,$b:Time!){viewer{zones(filter:{zoneTag:$z}){r:httpRequestsAdaptiveGroups(limit:${n},filter:{${saring}${lebih}},orderBy:[${urut}]){count avg{sampleInterval} dimensions{${dim}}}}}}`, { z: Z, a: dari, b: sampai })).zones[0].r;
  const [jam, ua, neg, hit] = await Promise.all([tanya('datetimeHour', `,${luput}`, 'datetimeHour_ASC'), tanya('userAgent', `,${luput}`, 'count_DESC', 400), tanya('clientCountryName', `,${luput}`), tanya('datetimeHour', ',clientRequestPath:"/lihat"', 'datetimeHour_ASC')]);
  const tot = (l) => l.reduce((n, x) => n + x.count, 0), T = tot(jam);
  console.log('luput per jam (UTC):', jam.map((x) => `${x.dimensions.datetimeHour.slice(11, 13)}h ${persen(x.count, T)}`).join(' '));
  const kel = {}; for (const x of ua) { const u = x.dimensions.userAgent, k = /([\w.-]*(?:bot|crawler|spider|externalagent|Bytespider|MediaBahari|mesin-berita|python|curl|node|undici|Go-http|HeadlessChrome|preview)[\w.-]*)/i.exec(u)?.[1] || (/Mozilla/.test(u) ? 'peramban' : u.slice(0, 30) || '(kosong)'); kel[k] = (kel[k] || 0) + x.count; }
  console.log('luput menurut pengirim:', Object.entries(kel).sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, n]) => `${k} ${persen(n, T)}`).join(', '));
  console.log('peramban terbanyak:', ua.filter((x) => /Mozilla/.test(x.dimensions.userAgent) && !/bot|crawl|spider/i.test(x.dimensions.userAgent)).slice(0, 8).map((x) => `${x.dimensions.userAgent.slice(0, 110)} ${persen(x.count, T)}`).join('\n  '));
  console.log('negara:', neg.slice(0, 12).map((x) => `${x.dimensions.clientCountryName} ${persen(x.count, T)}`).join(', ')); console.log('cuplikan hitungan pembaca per jam:', hit.map((x) => `${x.dimensions.datetimeHour.slice(11, 13)}h 1:${x.avg.sampleInterval.toFixed(1)}`).join(' '));
  const f = (await gql('query($a:string!,$d:Time!,$b:Time!){viewer{accounts(filter:{accountTag:$a}){f:pagesFunctionsInvocationsAdaptiveGroups(limit:500,filter:{datetime_geq:$d,datetime_leq:$b}){sum{requests} quantiles{cpuTimeP50 cpuTimeP99} dimensions{scriptName status}} w:workersInvocationsAdaptive(limit:500,filter:{datetime_geq:$d,datetime_leq:$b}){sum{requests} dimensions{scriptName status}}}}}', { a: AKUN, d: dari, b: sampai })).accounts[0], F = tot(f.f.map((x) => ({ count: x.sum.requests }))), W = tot(f.w.map((x) => ({ count: x.sum.requests })));
  const proyek = Object.fromEntries(((await cf(`/accounts/${AKUN}/pages/projects?per_page=25`)).result || []).map((p) => [p.production_script_name, p.name]));
  console.log(`Functions: Pages ${persen(F, 1e5)} dan Workers ${persen(W, 1e5)} dari jatah sehari`); for (const x of f.f.sort((p, q) => q.sum.requests - p.sum.requests).slice(0, 8)) console.log(`  ${proyek[x.dimensions.scriptName] === 'media-bahari' ? 'media-bahari' : 'proyek lain'} ${x.dimensions.status}: ${persen(x.sum.requests, F)}, CPU tengah ${(x.quantiles.cpuTimeP50 / 1e3).toFixed(1)} ms, P99 ${(x.quantiles.cpuTimeP99 / 1e3).toFixed(1)} ms`);
}
async function periksaKepala() {
  for (const p of ['/', '/', '/?fbclid=uji123', '/en', '/putaran.json', '/indeks', '/indeks', '/aset/logo.png', '/buffer/callback', '/linkedin/callback', '/threads/callback', `/${'A'.repeat(64)}`]) {
    const t = Date.now(), r = await fetch(S + p, { redirect: 'manual', headers: { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' }, signal: AbortSignal.timeout(20_000) }).catch((e) => ({ status: e.name, headers: new Headers() })), n = r.text ? (await r.text()).length : 0;
    console.log(`${r.status} ${p.slice(0, 40)}  cdn=${r.headers.get('cf-cache-status')} umur=${r.headers.get('age')} simpan="${r.headers.get('cache-control')}" ${(n / 1024).toFixed(0)} KB ${Date.now() - t} ms ${r.headers.get('location') || ''}`);
  }
}
/** Telusuri semua tautan di dalam situs, paling banyak 900 alamat, dan sebutkan yang buntu beserta halaman asalnya. */
async function rayap() {
  const antre = ['/', '/en', '/es', '/ar', '/zh', '/hi'], lihat = new Set(antre), dari = {}, buntu = [], aneh = []; let n = 0;
  const kenal = (j, p) => { if (lihat.has(j)) return; lihat.add(j); dari[j] = p; if (!/^\/media\//.test(j) || Math.random() < 0.2) antre.push(j); };
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let kosong = 0; kosong < 40 && n < 900;) {
      const p = antre.shift(); if (!p) { kosong += 1; await new Promise((s) => setTimeout(s, 250)); continue; } kosong = 0; n += 1;
      const r = await fetch(S + p, { redirect: 'manual', headers: { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' }, signal: AbortSignal.timeout(25_000) }).catch((e) => ({ status: e.name, headers: new Headers() }));
      if (r.status === 404 || r.status === 410) { buntu.push(`${p}  <-  ${dari[p]}`); continue; }
      if (r.status >= 300 && r.status < 400) { const k = new URL(r.headers.get('location'), S); if (k.origin === S) kenal(k.pathname, p); aneh.push(`${r.status} ${p} -> ${k.pathname}  <-  ${dari[p]}`); continue; }
      if (r.status !== 200) { aneh.push(`${r.status} ${p}  <-  ${dari[p]}`); continue; } if (!/html/.test(r.headers.get('content-type') || '')) continue;
      for (const [, h] of (await r.text()).matchAll(/(?:href|src)="([^"]+)"/g)) { let k; try { k = new URL(h.replace(/&amp;/g, '&'), S + p); } catch { continue; } if (k.origin === S && !/^\/(?:aset|cdn-cgi|sponsor)\//.test(k.pathname)) kenal(k.pathname, p); }
    }
  }));
  console.log(`ditelusuri ${n} alamat, ${lihat.size} dikenal; buntu ${buntu.length}, dialihkan atau galat ${aneh.length}`); for (const b of buntu.slice(0, 60)) console.log('  404', decodeURI(b)); for (const b of aneh.slice(0, 40)) console.log('  ', decodeURI(b));
}
/** Contoh posting setiap Halaman topik Facebook dari berita yang sudah tayang, dan banyaknya berita yang cocok. Tidak mengirim apa pun. */
async function contoh() {
  const r = await fetch('https://media-bahari.pages.dev/api/mesin', { method: 'POST', headers: { authorization: `Bearer ${process.env.TANDA_PINTU || ''}`, 'content-type': 'application/json' }, body: JSON.stringify({ act: 'contoh-halaman' }), signal: AbortSignal.timeout(60_000) }), j = await r.json().catch(() => ({})); if (!j.halaman) { console.log('contoh: HTTP', r.status); return; }
  console.log(`${j.berita} berita dalam ${j.umur} hari terakhir`); for (const x of j.halaman) console.log(`\n--- ${x.topik}: ${x.sehari} cocok dalam sehari, ${x.tigaHari} dalam tiga hari, paling banyak ${x.maks} posting sehari\n${(x.lain || []).map((t) => `  * ${t}`).join('\n')}\ngambar: ${x.gambar || '-'}\n${x.teks || 'belum ada berita yang cocok'}\n[komentar] ${x.komentar || '-'}`);
}
if (process.argv[1]?.endsWith('/ops/ukur.mjs')) for (const [k, f] of [['beban', beban], ['siapa', siapa], ['kepala', periksaKepala], ['rayap', rayap], ['contoh', contoh]]) if (APA.includes(k)) { console.log(`\n== ${k}`); await f().catch((e) => console.log(`${k}: ${e.message}`)); }
