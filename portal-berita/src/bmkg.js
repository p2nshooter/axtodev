/** Data terbuka BMKG (gempa, peringatan dini, cuaca pelabuhan) dan padanannya dalam bahasa lain. bs = kode bahasa halaman. */
import { pl } from './bahasa.js';
import { tgl } from './alat.js';
import { namaTempat } from './tempat.js';

export const ARAH = { N: 'utara', NE: 'timur laut', E: 'timur', SE: 'tenggara', S: 'selatan', SW: 'barat daya', W: 'barat', NW: 'barat laut', VARIABLE: 'berubah-ubah' };
const ARAH_EN = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west', VARIABLE: 'variable' };
export const arah = (k, bs) => (ARAH[k] ? pl(bs)(ARAH[k], ARAH_EN[k]) : k);
const CUACA = { cerah: 'Clear', 'cerah berawan': 'Partly cloudy', berawan: 'Cloudy', 'berawan tebal': 'Overcast', 'udara kabur': 'Haze', asap: 'Smoke', kabut: 'Fog', petir: 'Thunder', 'hujan ringan': 'Light rain', 'hujan sedang': 'Rain', 'hujan lebat': 'Heavy rain', 'hujan lokal': 'Local showers', 'hujan petir': 'Thunderstorm', 'hujan disertai petir': 'Thunderstorm' };
export const cuaca = (t, bs) => { const e = CUACA[String(t).toLowerCase().trim()]; return e ? pl(bs)(t, e) : bs ? '' : t; };
const MATA = [['barat daya', 'SW'], ['barat laut', 'NW'], ['timur laut', 'NE'], ['tenggara', 'SE'], ['utara', 'N'], ['selatan', 'S'], ['timur', 'E'], ['barat', 'W']];
/** „Laut 77 km barat daya Kabupaten Buru“ → „At sea, 77 km south-west of Buru“ dan padanannya. */
export function tempat(w, bs) {
  const t = String(w || '').replace(/^Pusat gempa berada (di\s+)?/i, ''); if (!bs) return t;
  const m = /^(?:di\s+)?(laut|darat)?\s*([\d.,]+)\s*km\s+(barat\s*daya|barat\s*laut|timur\s*laut|tenggara|utara|selatan|timur|barat)\s+(.+)$/i.exec(t.trim()); if (!m) return namaTempat(t.replace(/\b(Kabupaten|Kab\.|Kota)\s+/g, '').trim(), bs);
  const k = MATA.find(([a]) => a.replace(' ', '') === m[3].toLowerCase().replace(/\s+/g, ''))[1], isi = { km: m[2], a: arah(k, bs), t: namaTempat(m[4].replace(/\b(Kabupaten|Kab\.|Kota)\s+/g, '').trim(), bs) };
  return !m[1] ? pl(bs)('', '{km} km {a} of {t}', isi) : m[1].toLowerCase() === 'laut' ? pl(bs)('', 'At sea, {km} km {a} of {t}', isi) : pl(bs)('', 'On land, {km} km {a} of {t}', isi);
}
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** „29 Des 2026 05.12 WIB“ dari BMKG dalam bahasa halaman. */
export function kapan(t, bs) {
  if (!bs) return t; const m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(.*)/.exec(String(t)); if (!m) return t;
  const b = BLN.findIndex((x) => x === m[2]) + 1 || { Agt: 8, Ags: 8, May: 5, Aug: 8, Oct: 10, Dec: 12 }[m[2]]; if (!b) return t;
  return `${tgl(`${m[3]}-${String(b).padStart(2, '0')}-${m[1].padStart(2, '0')}T05:00:00Z`, 'pendek', bs)}${m[4].replace(/(\d\d)\.(\d\d)/, '$1:$2')}`;
}
export const angka = (m, bs) => (bs ? String(m).replace(',', '.') : m);
export const potensi = (p, bs) => (!bs ? p : /tidak berpotensi tsunami/i.test(p) ? pl(bs)('', 'No tsunami potential') : /berpotensi tsunami/i.test(p) ? pl(bs)('', 'Tsunami potential: follow official BMKG guidance') : /dirasakan/i.test(p) ? pl(bs)('', 'Felt by residents') : '');

const AGEN = { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' };
export async function gempa() {
  try {
    const r = await fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { headers: AGEN, signal: AbortSignal.timeout(1500), cf: { cacheTtl: 300, cacheEverything: true } });
    const g = (await r.json()).Infogempa.gempa; return { m: String(g.Magnitude).replace('.', ','), w: g.Wilayah, t: g.Tanggal, j: g.Jam, k: g.Kedalaman, p: g.Potensi, r: g.Dirasakan };
  } catch { return null; }
}
const BULAN = 'January February March April May June July August September October November December'.split(' '), ZONA = { WIB: 7, WITA: 8, WIT: 9 };
/** Peringatan dini cuaca yang masih berlaku, langsung dari umpan BMKG (Indonesia dan Inggris): [{ w: wilayah, t: judul, u: uraian }]. */
export async function awas(bs) {
  const en = Boolean(bs), lain = bs && bs !== 'en';
  try {
    const r = await fetch(`https://www.bmkg.go.id/alerts/nowcast/${en ? 'en' : 'id'}`, { headers: AGEN, signal: AbortSignal.timeout(1500), cf: { cacheTtl: 600, cacheEverything: true } }), x = await r.text(), out = [];
    for (const [, i] of x.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const t = /<title>([^<]+)/.exec(i)?.[1].trim(), d = /<description>([^<]+)/.exec(i)?.[1] || '', w = [...d.matchAll(/(\d\d?) ([A-Z][a-z]+) (\d{4}), (\d\d):(\d\d) (WITA|WIB|WIT)/g)]; if (!t || w.length < 2) continue;
      const [a, b] = [w[0], w.at(-1)], isi = (d2) => ({ a: `${a[4]}:${a[5]}`, b: `${b[4]}:${b[5]} ${b[6]}`, d: d2 }), habis = Date.UTC(+b[3], BULAN.indexOf(b[2]), +b[1], b[4] - ZONA[b[6]], +b[5]); if (!(habis > Date.now())) continue;
      const di = ((en ? /especially in:?\s*([^\n]+?)\.?\s*(?:\n|$)/ : /khususnya di ([^\n]+?)\.?\s*(?:\n|$)/).exec(d)?.[1] || '').split(', ').map((k) => k.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase())).filter(Boolean), sisa = di.length - 9;
      const nm = namaTempat(t.split(en ? / in / : / di /).pop(), bs), tmp = di.slice(0, 9).join(', ') + (sisa > 0 ? ' …' : '');
      out.push(lain ? { w: nm, t: pl(bs)('', 'Weather warning: {w}', { w: nm }), u: di.length && bs === 'es' ? pl(bs)('', 'In force from {a} to {b} in {d}.', isi(tmp)) : pl(bs)('', 'In force from {a} to {b}.', isi('')) } : { w: nm, t, u: en ? `In force from ${a[4]}:${a[5]} to ${b[4]}:${b[5]} ${b[6]}${di.length ? ` in ${di.slice(0, 9).join(', ')}${sisa > 0 ? `, and ${sisa} more districts` : ''}` : ''}.` : `Berlaku pukul ${a[4]}.${a[5]} sampai ${b[4]}.${b[5]} ${b[6]}${di.length ? ` di ${di.slice(0, 9).join(', ')}${sisa > 0 ? `, dan ${sisa} kecamatan lain` : ''}` : ''}.` });
    }
    return out;
  } catch { return []; }
}
