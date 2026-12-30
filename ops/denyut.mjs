/**
 * Denyut situs Media Bahari, dijalankan jam.yml setiap seperempat jam. Dua pekerjaan yang tidak boleh menyentuh jatah harian Functions:
 *   1. hitungan pembaca: kunjungan, berita yang dibaca, dan iklan yang terlihat dihitung dari catatan permintaan Cloudflare ke /h/…
 *      (portal-berita/src/pengunjung.js), lalu ditulis ke idx/hitung.json, idx/iklan.json, dan idx/pengunjung.json;
 *   2. penyegaran CDN: salinan berita yang baru berubah dihapus menurut tandanya, jadi suntingan, koreksi, dan komentar segera terlihat walau
 *      salinan berita lama boleh tinggal sehari penuh. Bila pengaturan situs berubah, semua halaman disegarkan.
 * Log repositori ini umum: yang dicetak hanya keadaannya, tanpa angka pembaca.
 */
import { cap, dariJam, sumberJalur, susun } from '../portal-berita/src/pengunjung.js';
import { tgl } from '../portal-berita/src/alat.js';

const { CLOUDFLARE_EMAIL: EMAIL, CLOUDFLARE_API_KEY: KUNCI, TANDA_PINTU = '' } = process.env, JAM = 36e5, HITUNG = 'idx/hitung.json';
const PINTU = 'https://media-bahari.pages.dev/api/mesin', kepala = { 'X-Auth-Email': EMAIL, 'X-Auth-Key': KUNCI, 'content-type': 'application/json' }, tanda = { authorization: `Bearer ${TANDA_PINTU}`, 'content-type': 'application/json' };

/** Olah baris catatan Cloudflare menjadi { <jam WIB>: { k: { negara: { sumber: n } }, b: { slug: n }, i: { iklan: n } } }. */
export function olah(baris) {
  const j = {};
  for (const { count: n, dimensions: d } of baris) {
    const m = /^\/h\/([kbi])\/([a-z0-9.\/-]{1,200})$/i.exec(d.clientRequestPath || ''); if (!m || !n) continue; const x = (j[cap(Date.parse(d.datetimeHour))] ||= { k: {}, b: {}, i: {} });
    if (m[1] === 'k') { const [t, h, a] = m[2].toLowerCase().split('/'), c = /^[A-Z]{2}$/.test(d.clientCountryName || '') ? d.clientCountryName : 'XX', s = sumberJalur(t || '-', h || '-', a || '-'); (x.k[c] ||= {})[s] = (x.k[c][s] || 0) + n; }
    else if (/^[a-z0-9-]{1,120}$/.test(m[2])) x[m[1]][m[2]] = (x[m[1]][m[2]] || 0) + n;
  }
  return j;
}
/** Gabungkan jam yang baru dihitung; jam yang lebih tua dari tiga hari masuk ke jumlah tetap. */
export function lipat(lama, baru, kini = Date.now()) {
  const jam = { ...(lama.jam || {}), ...baru }, b = { ...(lama.b || {}) }, i = structuredClone(lama.i || {}), batas = cap(kini - 72 * JAM);
  for (const [w, x] of Object.entries(jam)) if (w < batas) {
    for (const [s, n] of Object.entries(x.b || {})) b[s] = (b[s] || 0) + n;
    const hari = `${w.slice(0, 4)}-${w.slice(4, 6)}-${w.slice(6, 8)}`; for (const [k, n] of Object.entries(x.i || {})) (i[k] ||= {})[hari] = (i[k][hari] || 0) + n;
    delete jam[w];
  }
  const urut = Object.entries(b); return { at: kini, jam, b: urut.length > 20000 ? Object.fromEntries(urut.sort((x, y) => y[1] - x[1]).slice(0, 20000)) : b, i };
}
/** Tampilan iklan per hari: { kode: { hari: n } }. */
export function iklanHari({ i, jam }) { const h = structuredClone(i || {}); for (const [w, x] of Object.entries(jam)) for (const [k, n] of Object.entries(x.i || {})) { const d = `${w.slice(0, 4)}-${w.slice(4, 6)}-${w.slice(6, 8)}`; (h[k] ||= {})[d] = (h[k][d] || 0) + n; } return h; }
/** Tanda CDN yang harus dihapus sejak penyegaran terakhir; null = semua halaman. */
export function tandaBasi(u, dulu) { if (dulu?.c && dulu.c !== u.c) return null; const sejak = dulu?.at || Date.now() - JAM; return Object.entries(u.k || {}).filter(([, t]) => t >= sejak - 9e4).map(([s]) => `b-${s}`); }

const pintu = async (isi) => { const r = await fetch(PINTU, { method: 'POST', headers: tanda, body: JSON.stringify(isi), signal: AbortSignal.timeout(60_000) }); if (!r.ok && r.status !== 404) throw new Error(`pintu ${r.status}`); return r.ok ? r.json() : null; };
const taruh = async (k, x) => { const r = await fetch(`${PINTU}/berkas?k=${encodeURIComponent(k)}`, { method: 'PUT', headers: tanda, body: JSON.stringify(x), signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`simpan ${r.status}`); };
const cf = async (p, isi) => { const r = await fetch(`https://api.cloudflare.com/client/v4${p}`, { method: isi ? 'POST' : 'GET', headers: kepala, body: isi && JSON.stringify(isi), signal: AbortSignal.timeout(60_000) }), j = await r.json().catch(() => ({})); if (!r.ok || j.errors?.length) throw new Error(`Cloudflare ${r.status}: ${(j.errors || []).map((e) => e.message).join('; ').slice(0, 160)}`); return j; };

async function kerja() {
  const Z = (await cf('/zones?name=mediabahari.id')).result?.[0]?.id; if (!Z) throw new Error('zona tidak ditemukan');
  const kini = Date.now(), lama = await pintu({ act: 'baca', k: HITUNG }) || {}, awal = new Date(Math.max(kini - 70 * JAM, Math.min((lama.at || 0) - 2 * JAM, kini - 2 * JAM))); awal.setUTCMinutes(0, 0, 0);
  if (kini - (lama.at || 0) < 9 * 6e4) { console.log('denyut situs: baru saja dikerjakan'); return; }
  // satu pertanyaan per tiga jam, supaya jam yang ramai pun muat dalam satu halaman jawaban
  const baris = []; for (let a = awal.getTime(); a < kini; a += 3 * JAM) baris.push(...((await cf('/graphql', { query: 'query($z:string!,$a:Time!,$b:Time!){viewer{zones(filter:{zoneTag:$z}){r:httpRequestsAdaptiveGroups(limit:10000,filter:{datetime_geq:$a,datetime_lt:$b,requestSource:"eyeball",clientRequestHTTPHost:"mediabahari.id",clientRequestHTTPMethodName:"GET",clientRequestPath_like:"/h/%"},orderBy:[count_DESC]){count dimensions{datetimeHour clientRequestPath clientCountryName}}}}}', variables: { z: Z, a: new Date(a).toISOString(), b: new Date(Math.min(kini, a + 3 * JAM)).toISOString() } })).data?.viewer?.zones?.[0]?.r || []));
  const h = lipat(lama, olah(baris), kini), vn = []; let cursor = null;
  do { const r = await pintu({ act: 'indeks', prefix: 'vn/', cursor }); for (const [k, n] of r?.k || []) { const [w, c, a = 'tak'] = k.split('/'); vn.push([w, c, a, +n || 0]); } cursor = r?.cursor; } while (cursor);
  await taruh(HITUNG, { ...h, cdn: lama.cdn }); if (Object.keys(iklanHari(h)).length) await taruh('idx/iklan.json', iklanHari(h));
  await taruh('idx/pengunjung.json', susun(await pintu({ act: 'baca', k: 'idx/pengunjung.json' }) || {}, [...vn, ...dariJam(h.jam)], kini));
  console.log(`hitungan pembaca: ${baris.length ? 'tercatat' : 'belum ada permintaan baru'}, ${Object.keys(h.jam).length} jam tersimpan`);

  const u = await pintu({ act: 'ubahan' }); if (!u) return; const basi = tandaBasi(u, lama.cdn), T = basi === null || basi.length > 800 ? ['h'] : basi;
  for (let i = 0; i < T.length; i += 100) await cf(`/zones/${Z}/purge_cache`, { tags: T.slice(i, i + 100) });
  await taruh(HITUNG, { ...h, cdn: { at: kini, c: u.c } }); console.log(`CDN: ${T[0] === 'h' ? 'semua halaman disegarkan' : `${T.length} berita disegarkan`} (${tgl(0, 'iso')})`);
}
if (process.argv[1]?.endsWith('/ops/denyut.mjs')) { if (!KUNCI || !TANDA_PINTU) console.log('kunci belum terpasang'); else await kerja().catch((e) => { console.log(`::warning::denyut situs: ${e.message}`); }); }
