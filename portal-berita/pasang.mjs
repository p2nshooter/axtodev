/**
 * Memasang domain Media Bahari di Cloudflare. Boleh dijalankan berulang: yang sudah benar tidak diubah.
 * Pemilik, 28 Des 2026: „Media bahari make domain mediabahari.id ya, sudah ada CF nya di repo axtodev, pastikan anti down
 * walaupun di kunjungi ribuan orang“.
 *
 *   domain   mediabahari.id → Pages `media-bahari`; www dialihkan ke alamat utama
 *   cache    halaman publik disimpan di CDN Cloudflare menurut header situsnya. Halaman yang tersimpan tidak menyentuh jatah
 *            100.000 permintaan Functions sehari, jadi ribuan pembaca tetap gratis. Ruang redaksi (no-store) dan /api tidak pernah disimpan.
 *   cadangan bila jatah hariannya tetap habis, Pages menyajikan salinan statis dari unggahan terakhir (fail open)
 *
 * Repository publik: yang dicetak hanya status. Hasil akhirnya ditulis ke GITHUB_OUTPUT sebagai aktif=ya|belum.
 */
import { appendFileSync } from 'node:fs';

const { CLOUDFLARE_ACCOUNT_ID: AKUN, CLOUDFLARE_EMAIL: EMAIL, CLOUDFLARE_API_KEY: KUNCI } = process.env;
const DOMAIN = 'mediabahari.id', PROYEK = 'media-bahari', TANDA = 'media-bahari:';
const API = 'https://api.cloudflare.com/client/v4';

async function cf(jalur, method = 'GET', isi, boleh = []) {
  for (let i = 0; ; i += 1) {
    const r = await fetch(API + jalur, { method, headers: { 'X-Auth-Email': EMAIL, 'X-Auth-Key': KUNCI, 'content-type': 'application/json' }, body: isi ? JSON.stringify(isi) : undefined, signal: AbortSignal.timeout(30_000) }).catch((e) => e);
    if (r instanceof Response && r.status !== 429 && r.status < 500) {
      const j = await r.json().catch(() => ({}));
      if (r.ok || boleh.includes(r.status)) return { status: r.status, hasil: j.result ?? null };
      throw new Error(`${method} ${jalur.replace(/[0-9a-f]{32}/g, '…')}: ${r.status} ${(j.errors ?? []).map((e) => `${e.code} ${e.message}`).join('; ').slice(0, 200)}`);
    }
    if (i >= 3) throw new Error(`${method} ${jalur.replace(/[0-9a-f]{32}/g, '…')}: tidak menjawab`);
    await new Promise((s) => setTimeout(s, 1500 * 2 ** i));
  }
}

const zona = (await cf(`/zones?name=${DOMAIN}&account.id=${AKUN}`)).hasil?.[0];
if (!zona) { console.log(`zona ${DOMAIN} tidak ada di akun ini`); process.exit(1); }
console.log(`zona: ${zona.status}`);
const Z = `/zones/${zona.id}`;

/* ── domain di Pages dan DNS ── */
const P = `/accounts/${AKUN}/pages/projects/${PROYEK}`;
const punya = (await cf(`${P}/domains`)).hasil ?? [];
if (!punya.some((d) => d.name === DOMAIN)) { await cf(`${P}/domains`, 'POST', { name: DOMAIN }); console.log('domain dipasang ke Pages'); }
const dns = (await cf(`${Z}/dns_records?per_page=500`)).hasil ?? [];
for (const [nama, tujuan] of [[DOMAIN, `${PROYEK}.pages.dev`], [`www.${DOMAIN}`, DOMAIN]]) {
  const lama = dns.filter((r) => r.name === nama && ['A', 'AAAA', 'CNAME'].includes(r.type));
  if (lama.some((r) => r.type === 'CNAME' && r.content === tujuan && r.proxied)) { console.log(`dns ${nama}: sudah benar`); continue; }
  // catatan lama yang mengarah ke tempat lain tidak dihapus diam-diam: berhenti dan laporkan jenisnya saja
  if (lama.length) { console.log(`dns ${nama}: sudah dipakai catatan lain (${lama.map((r) => r.type).join(', ')}), tidak diubah`); process.exitCode = 1; continue; }
  await cf(`${Z}/dns_records`, 'POST', { type: 'CNAME', name: nama, content: tujuan, proxied: true, ttl: 1 });
  console.log(`dns ${nama}: dibuat`);
}

/* ── pengaturan zona ── */
for (const [k, v] of [['always_use_https', 'on'], ['automatic_https_rewrites', 'on'], ['min_tls_version', '1.2'], ['http3', 'on'], ['0rtt', 'on'], ['early_hints', 'on']]) {
  const r = await cf(`${Z}/settings/${k}`, 'PATCH', { value: v }, [400, 403]).catch((e) => ({ status: e.message.slice(0, 80) }));
  if (r.status !== 200) console.log(`pengaturan ${k}: ${r.status}`);
}
await cf(`${Z}/cache/tiered_cache_smart_topology_enable`, 'PATCH', { value: 'on' }, [400, 403]).catch(() => {});

/** Aturan milik situs ini ditulis ulang; aturan lain di fase yang sama tetap ada. */
async function aturan(fase, milik) {
  const ada = (await cf(`${Z}/rulesets/phases/${fase}/entrypoint`, 'GET', null, [404])).hasil?.rules ?? [];
  const lain = ada.filter((r) => !String(r.description ?? '').startsWith(TANDA)).map(({ id, version, last_updated, ref, ...r }) => r);
  await cf(`${Z}/rulesets/phases/${fase}/entrypoint`, 'PUT', { rules: [...lain, ...milik.map((r) => ({ ...r, description: `${TANDA} ${r.description}`, enabled: true }))] });
  console.log(`${fase}: ${milik.length} aturan${lain.length ? `, ${lain.length} aturan lain dibiarkan` : ''}`);
}
const utama = `(http.host eq "${DOMAIN}")`;
await aturan('http_request_cache_settings', [
  { description: 'halaman publik disimpan di CDN', expression: utama, action: 'set_cache_settings', action_parameters: { cache: true, edge_ttl: { mode: 'respect_origin' }, browser_ttl: { mode: 'respect_origin' }, serve_stale: { disable_stale_while_updating: false } } },
  { description: 'API tidak disimpan', expression: `${utama} and (starts_with(http.request.uri.path, "/api/") or not http.request.method in {"GET" "HEAD"})`, action: 'set_cache_settings', action_parameters: { cache: false } },
]);
await aturan('http_request_dynamic_redirect', [
  { description: 'www ke alamat utama', expression: `(http.host eq "www.${DOMAIN}")`, action: 'redirect', action_parameters: { from_value: { status_code: 301, target_url: { expression: `concat("https://${DOMAIN}", http.request.uri.path)` }, preserve_query_string: true } } },
]);

/**
 * Tanda pelacak di belakang alamat (fbclid, utm_…, dan sebagainya) membuat setiap ketukan dari media sosial tampak seperti halaman baru bagi CDN.
 * Dibuang sebelum CDN mencari salinannya; peramban pembaca tetap memegang alamat lengkapnya, jadi asal kunjungan masih bisa dihitung.
 */
const PELACAK = ['fbclid', 'gclid', 'gbraid', 'wbraid', 'dclid', 'msclkid', 'ttclid', 'twclid', 'yclid', 'igshid', 'igsh', 'li_fat_id', 'mibextid', 'srsltid', 'rdid', 'share_url', 'sfnsn', 'xmt', 'slof', 'mc_cid', 'mc_eid', '_gl', '_ga', 'ref_src', 'ref_url', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
// ?dari= dan ?si= hanya dibuang di halaman umum yang awalannya pasti; portal redaksi memakai nama itu untuk hal lain
const umum = `(http.request.uri.path eq "/" or ${['/berita/', '/en/', '/es/', '/ar/', '/zh/', '/hi/', '/video', '/karya'].map((x) => `starts_with(http.request.uri.path, "${x}")`).join(' or ')})`;
const buangTanda = (description, syarat, l) => ({ description, expression: `${utama} and http.request.method in {"GET" "HEAD"} and http.request.uri.query ne "" and not starts_with(http.request.uri.path, "/api/") and not ends_with(http.request.uri.path, "/callback") and ${syarat}`, action: 'rewrite', action_parameters: { uri: { query: { expression: `remove_query_args(http.request.uri.query, ${l.map((x) => `"${x}"`).join(', ')})` } } } });
await aturan('http_request_transform', [buangTanda('tanda pelacak dibuang di halaman umum', umum, [...PELACAK, 'dari', 'si']), buangTanda('tanda pelacak dibuang di halaman lain', `not ${umum}`, PELACAK)]).catch((e) => console.log(`tanda pelacak: ${e.message}`));
/* ── pemindai celah: alamat yang tidak pernah ada di situs ini ditolak di tepi, tanpa menyentuh Functions ── */
await aturan('http_request_firewall_custom', [
  { description: 'pemindai celah', expression: `${utama} and (starts_with(http.request.uri.path, "/wp-") or starts_with(http.request.uri.path, "/.env") or starts_with(http.request.uri.path, "/.git") or starts_with(http.request.uri.path, "/.aws") or starts_with(http.request.uri.path, "/vendor/") or starts_with(http.request.uri.path, "/cgi-bin/") or ends_with(http.request.uri.path, ".php") or ends_with(http.request.uri.path, ".asp") or ends_with(http.request.uri.path, ".aspx") or ends_with(http.request.uri.path, "/.env"))`, action: 'block' },
]).catch((e) => console.log(`pemindai celah: ${e.message}`));

/* ── batas laju: paket gratis memberi satu aturan per alamat IP, dihitung per 10 detik. Pembaca biasa tidak pernah menyentuhnya. ── */
const laju = (syarat) => aturan('http_ratelimit', [{ description: 'kiriman dan percobaan masuk', expression: syarat, action: 'block', ratelimit: { characteristics: ['ip.src', 'cf.colo.id'], period: 10, requests_per_period: 40, mitigation_timeout: 10 } }]);
await laju('(starts_with(http.request.uri.path, "/api/") or ends_with(http.request.uri.path, "/masuk") or http.request.uri.path in {"/lihat" "/lapor" "/polling"})')
  .catch(() => laju('(starts_with(http.request.uri.path, "/api/"))')).catch((e) => console.log(`batas laju: ${e.message}`));

/* ── cadangan statis saat jatah harian habis ── */
const proyek = (await cf(P)).hasil;
if (proyek?.deployment_configs?.production && proyek.deployment_configs.production.fail_open !== true) {
  await cf(P, 'PATCH', { deployment_configs: { production: { fail_open: true } } }, [400]);
  console.log('fail open: dinyalakan');
} else console.log('fail open: sudah menyala');

/* ── tunggu sampai domainnya menjawab ── */
let aktif = false;
for (let i = 0; i < 40 && !aktif; i += 1) {
  const d = (await cf(`${P}/domains/${DOMAIN}`)).hasil;
  const r = await fetch(`https://${DOMAIN}/robots.txt`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  aktif = d?.status === 'active' && r?.status === 200;
  if (i % 6 === 0 || aktif) console.log(`domain: ${d?.status}, situs: ${r?.status ?? 'belum menjawab'}`);
  if (!aktif) { if (d?.status !== 'active' && i % 6 === 5) await cf(`${P}/domains/${DOMAIN}`, 'PATCH', {}, [400]).catch(() => {}); await new Promise((s) => setTimeout(s, 10_000)); }
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `aktif=${aktif ? 'ya' : 'belum'}\n`);
console.log(aktif ? `${DOMAIN} hidup` : `${DOMAIN} belum aktif; dicoba lagi di jalan berikutnya`);
