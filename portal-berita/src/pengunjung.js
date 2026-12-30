/**
 * Statistik pembaca di beranda. Kunjungan dicatat tanpa kuki: satu permintaan kecil per sesi peramban (robot tidak dihitung) ke alamat statis
 * /h/k/<tanda>/<asal>/<aplikasi>, dan satu per berita yang dibaca ke /h/b/<slug>. Alamat itu tidak menyentuh Functions maupun R2, jadi
 * keramaian sebesar apa pun tidak menghabiskan jatah harian. ops/denyut.mjs menghitungnya dari catatan Cloudflare setiap seperempat jam ke
 * idx/hitung.json (per jam WIB) dan idx/pengunjung.json (rangkuman); beranda hanya membaca rangkumannya. Halaman yang masih tersimpan di
 * peramban pembaca memakai cara lama (POST /lihat → vn/<yyyymmddhh>/<CC>/<sumber>); keduanya dijumlahkan.
 */
import { esc, tgl } from './alat.js';
import { pl, BAHASA } from './bahasa.js';
import { baca, match, lupakan } from './data.js';

const JAM = 36e5, RINGKAS = 'idx/pengunjung.json';
export const cap = (t) => new Date(t + 7 * JAM).toISOString().slice(0, 13).replace(/\D/g, ''); // yyyymmddhh WIB
const hariLalu = (n) => cap(Date.now() - n * 24 * JAM).slice(0, 8);
const tambah = (l) => l.reduce((s, n) => s + n, 0);

/* Dari mana pembaca datang: halaman asal, tanda ?dari= pada link kita, atau peramban di dalam aplikasi. Hanya untuk ruang redaksi. */
export const SUMBER = { yt: 'YouTube', fb: 'Facebook', th: 'Threads', x: 'X (Twitter)', tg: 'Telegram', wa: 'WhatsApp', ig: 'Instagram', tt: 'TikTok', li: 'LinkedIn', pin: 'Pinterest', aplikasi: 'Aplikasi Media Bahari', cari: 'Google & mesin cari', lain: 'Situs lain', langsung: 'Langsung / tak terbaca', tak: 'Sebelum dilacak' };
const INANG = [['yt', /(^|\.)(youtube\.com|youtu\.be)$|com\.google\.android\.youtube/], ['fb', /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$|^com\.facebook\./], ['th', /(^|\.)threads\.(net|com)$|^com\.instagram\.barcelona/], ['ig', /(^|\.)instagram\.com$|^com\.instagram\./], ['x', /^t\.co$|(^|\.)(x|twitter)\.com$|^com\.twitter\./], ['tg', /^t\.me$|(^|\.)telegram\.(org|me)$|^org\.telegram\.|^org\.thunderdog\./], ['wa', /(^|\.)whatsapp\.(com|net)$|^com\.whatsapp/], ['tt', /(^|\.)tiktok\.com$|^com\.zhiliaoapp\.|^com\.ss\.android\.ugc/], ['li', /(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\./], ['pin', /(^|\.)(pinterest\.[a-z.]+|pin\.it)$|^com\.pinterest/], ['cari', /(^|\.)(google|bing|yahoo|duckduckgo|yandex|baidu|ecosia)\.[a-z.]+$|^com\.google\.android\.(gms|googlequicksearchbox)/]];
const DALAM = [['th', /Barcelona/], ['fb', /FBAN|FBAV|FB_IAB/], ['ig', /Instagram/], ['tg', /Telegram/], ['wa', /WhatsApp/], ['tt', /TikTok|musical_ly|trill_/], ['li', /LinkedInApp/], ['x', /Twitter/]];
export function sumberDari(pesan, ua = '', sendiri = '') {
  const [tanda = '', inang = '', fbclid = ''] = String(pesan || '').toLowerCase().split('|'), luar = inang && inang !== sendiri && !inang.endsWith('media-bahari.pages.dev');
  const t = { youtube: 'yt', facebook: 'fb', threads: 'th', twitter: 'x', telegram: 'tg', whatsapp: 'wa', instagram: 'ig', tiktok: 'tt', linkedin: 'li', pinterest: 'pin' }[tanda] || tanda;
  return (luar && INANG.find(([, r]) => r.test(inang))?.[0]) || (t !== 'tak' && Object.keys(SUMBER).includes(t) && t) || DALAM.find(([, r]) => r.test(ua))?.[0] || (fbclid ? 'fb' : luar ? 'lain' : 'langsung');
}

export async function catat(env, negara, sumber = 'tak') {
  const k = `vn/${cap(Date.now())}/${/^[A-Z]{2}$/.test(negara || '') ? negara : 'XX'}/${sumber}`;
  for (let i = 0; i < 5; i += 1) {
    const o = await env.DATA.head(k), n = String(1 + (+o?.customMetadata?.n || 0));
    if (await env.DATA.put(k, '', { customMetadata: { n }, onlyIf: match(o?.etag) }).catch(() => null)) return;
  }
}

/** Alamat hitungan kunjungan → kode sumbernya. */
export const sumberJalur = (tanda, inang, app) => sumberDari(`${tanda === '-' ? '' : tanda}|${inang === '-' ? '' : inang}|${/f/.test(app) ? 1 : ''}`, { t: 'Barcelona', b: 'FBAN', i: 'Instagram', g: 'Telegram', w: 'WhatsApp', k: 'TikTok', l: 'LinkedInApp', x: 'Twitter' }[app.replace(/[f-]/g, '')] || '', 'mediabahari.id');
/** Rangkuman yang lebih tua dari 45 menit berarti penghitung di GitHub sedang berhenti. */
export const basi = async (env) => Date.now() - ((await baca(env, RINGKAS, 0))?.at || 0) > 27e5;
export async function rangkum(env) {
  const mentah = []; let cursor;
  do {
    const r = await env.DATA.list({ prefix: 'vn/', cursor, include: ['customMetadata'] });
    mentah.push(...r.objects.map((x) => { const [, w, c, a = 'tak'] = x.key.split('/'); return [w, c, a, +x.customMetadata?.n || 0]; }));
    cursor = r.truncated ? r.cursor : null;
  } while (cursor);
  const o = await env.DATA.get(RINGKAS), jam = (await baca(env, 'idx/hitung.json', 0))?.jam;
  await env.DATA.put(RINGKAS, JSON.stringify(susun(o ? await o.json() : {}, [...mentah, ...dariJam(jam)])));
  lupakan(RINGKAS);
}
/** Buang catatan cara lama yang sudah masuk rangkuman (kuncinya urut menurut waktu, jadi yang tertua ada di depan). */
export async function buangLama(env) {
  const batas = cap(Date.now() - 73 * JAM), l = (await env.DATA.list({ prefix: 'vn/', limit: 1000 })).objects.map((x) => x.key).filter((k) => k.split('/')[1] < batas); if (l.length) await env.DATA.delete(l);
}
export const dariJam = (jam) => Object.entries(jam || {}).flatMap(([w, x]) => Object.entries(x.k || {}).flatMap(([c, m]) => Object.entries(m).map(([a, n]) => [w, c, a, n])));
/** Rangkuman baru dari yang lama dan catatan tiga hari terakhir: [[jam WIB, negara, sumber, jumlah], …]. */
export function susun(lama, mentah, kini = Date.now()) {
  const h = lama.h || {}, hs = lama.hs || {};
  const jam = {}, per = {}, jamS = {}, perS = {};
  for (const [w, c, a, n] of mentah) { const d = w.slice(0, 8); (jamS[w] ||= {})[a] = (jamS[w][a] || 0) + n; (perS[d] ||= {})[a] = (perS[d][a] || 0) + n; jam[w] = (jam[w] || 0) + n; (per[d] ||= {})[c] = (per[d][c] || 0) + n; }
  // angka hanya naik, jadi nilai terbesar aman walau catatan mentah hari itu sudah sebagian dibuang
  for (const [baru, simpanan] of [[per, h], [perS, hs]]) for (const [d, m] of Object.entries(baru)) if (d >= hariLalu(3)) for (const [c, n] of Object.entries(m)) (simpanan[d] ||= {})[c] = Math.max(simpanan[d][c] || 0, n);
  for (const d of Object.keys(hs)) if (d < hariLalu(31)) delete hs[d];
  for (const d of Object.keys(h)) if (d < hariLalu(31) && !('ZZ' in h[d])) h[d] = { ZZ: tambah(Object.values(h[d])) };
  const sejak = (n) => Object.keys(h).filter((d) => d >= hariLalu(n - 1)), total = (n) => tambah(sejak(n).map((d) => tambah(Object.values(h[d]))));
  const nilai = (i) => jam[cap(kini - i * JAM)] || 0, j = Array.from({ length: 24 }, (_, i) => nilai(23 - i)), neg = {};
  for (const d of sejak(30)) for (const [c, n] of Object.entries(h[d])) if (c !== 'ZZ') neg[c] = (neg[c] || 0) + n;
  const s = { j24: tambah(j), lalu: tambah(j.map((_, i) => nilai(24 + i))), h7: total(7), h30: total(30), t1: total(365), semua: total(36500) };
  const sb = {}, isi = (a) => (sb[a] ||= [0, 0, 0]); // per sumber: 24 jam, 7 hari, 30 hari
  for (let i = 0; i < 24; i += 1) for (const [a, n] of Object.entries(jamS[cap(kini - i * JAM)] || {})) isi(a)[0] += n;
  for (const [d, m] of Object.entries(hs)) if (d >= hariLalu(29)) for (const [a, n] of Object.entries(m)) { isi(a)[2] += n; if (d >= hariLalu(6)) isi(a)[1] += n; }
  return { at: kini, awal: Object.keys(h).sort()[0] || null, h, hs, sb: Object.entries(sb).map(([a, v]) => [a, ...v]), j, s, jn: Object.keys(neg).filter((c) => c !== 'XX').length, negara: Object.entries(neg).filter(([c]) => c !== 'XX').sort((a, b) => b[1] - a[1]).slice(0, 6) };
}

/** Satu sumber angka statistik: beranda, ruang redaksi, dan CSV membaca dari sini, supaya tidak pernah berbeda. */
export const PERIODE = ['24 jam', '7 hari', '30 hari', '1 tahun', 'Seluruhnya'];
export async function angkaStatistik(env) {
  const [st, pg, pop] = await Promise.all([baca(env, 'idx/statistik.json', 60), baca(env, RINGKAS, 60), baca(env, 'populer.json', 60)]);
  const s = pg?.s || {}, hr = st?.hari || [], jm = pop?.jumlah || {}, semua = jm.semua || 0, mulai = hr.find((x) => x.v > 0)?.d;
  // hitungan baca per periode: bila pencatatan lebih muda dari periodenya, seluruh hitungan masuk periode itu
  const dibaca = (n, min) => { const b = tgl(new Date(Date.now() - (n - 1) * 24 * JAM), 'iso'); return !mulai || mulai >= b ? semua : Math.min(semua, Math.max(min, tambah(hr.filter((x) => x.d >= b).map((x) => x.v)))); };
  const bulan = dibaca(30, jm.pekan || 0), tahun = dibaca(365, bulan);
  const negara = [...(pg?.negara || [])], sisa = (s.h30 || 0) - tambah(negara.map((x) => x[1]));
  if (negara.length && sisa > 0) negara.push(['', sisa]);
  const baris = [[s.j24, jm.hari], [s.h7, jm.pekan], [s.h30, bulan], [s.t1, tahun], [s.semua, semua]];
  const a = pg?.awal, awal = a ? `${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6)}T05:00:00Z` : '';
  // bacaan sebelum pencatatan per hari dimulai: masuk angka total, tidak masuk grafik harian
  const luar = hr.length ? Math.max(0, semua - tambah(hr.map((x) => x.v))) : 0;
  return { st, pg, pop, s, hr, baris, negara, awal, luar, sumber: pg?.sb || [] };
}

export function namaNegara(lok) {
  let dn; try { dn = new Intl.DisplayNames([lok], { type: 'region' }); } catch { dn = null; }
  return (c) => (c ? `${String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0)))} ${dn?.of(c) || c}` : '');
}

export async function panel(env, bs) {
  const { st, pg, s, hr, baris, negara, awal: sejak } = await angkaStatistik(env);
  if (!st && !pg) return '';
  const t = pl(bs), lok = BAHASA[bs || ''][0], nf = (n) => new Intl.NumberFormat(lok).format(n || 0), ringkas = (n) => new Intl.NumberFormat(lok, { notation: n < 1e4 ? 'standard' : 'compact', maximumFractionDigits: 1 }).format(n || 0), persen = (n) => new Intl.NumberFormat(lok, { style: 'percent', maximumFractionDigits: 0 }).format(n);
  const nama = namaNegara(lok), awal = sejak ? tgl(sejak, 'pendek', bs || 'id') : '';
  const label = [t('24 jam', '24 hours'), t('7 hari', '7 days'), t('30 hari', '30 days'), t('1 tahun', '1 year'), t('Seluruhnya', 'All time')];
  const j = pg?.j || Array(24).fill(0), mx = Math.max(1, ...j), y = (n) => (66 - 60 * n / mx).toFixed(1);
  const garis = j.map((n, i) => i ? `C${i * 10 - 5} ${y(j[i - 1])} ${i * 10 - 5} ${y(n)} ${i * 10} ${y(n)}` : `M0 ${y(n)}`).join('');
  const puncak = s.j24 ? cap(pg.at - (23 - j.indexOf(mx)) * JAM).slice(8) : '', naik = s.lalu ? (s.j24 - s.lalu) / s.lalu : null;
  const d14 = hr.slice(-14), batang = (k, judul) => { const m = Math.max(1, ...d14.map((x) => x[k])); return `<figure><figcaption>${judul}</figcaption><ol class="stat-batang">${d14.map((x) => `<li title="${esc(tgl(`${x.d}T05:00:00Z`, 'pendek', bs || 'id'))}: ${nf(x[k])}"><b>${ringkas(x[k])}</b><i style="--p:${Math.round(100 * x[k] / m)}%"></i><small>${+x.d.slice(8)}</small></li>`).join('')}</ol></figure>`; };
  return `<section class="stat-blok"><div class="kb"><h2>${esc(t('{n} dalam angka', '{n} in numbers', { n: env.cfg.name }))}</h2></div><div class="stat">
<div class="stat-atas"><b class="stat-angka">${nf(s.j24)}</b><p>${t('kunjungan dalam 24 jam terakhir', 'visits in the last 24 hours')}</p>${naik === null ? '' : `<p><b>${naik < 0 ? '▼' : '▲'} ${persen(Math.abs(naik))}</b> ${t('dibanding 24 jam sebelumnya', 'compared with the previous 24 hours')}</p>`}
<svg class="stat-pasang" viewBox="0 0 230 70" preserveAspectRatio="none" aria-hidden="true" direction="ltr"><path class="isi" d="${garis}V70H0Z"/><path class="tepi" d="${garis}"/></svg>
<div class="stat-sumbu" dir="ltr"><span>${t('24 jam lalu', '24 hours ago')}</span><span>${t('Sekarang', 'Now')}</span></div>${puncak ? `<p>${t('Paling ramai pukul {j}.00 WIB', 'Busiest at {j}:00 Jakarta time', { j: puncak })}</p>` : ''}</div>
<div class="stat-badan"><table><thead><tr><th></th><th>${t('Kunjungan', 'Visits')}</th><th>${t('Dibaca', 'Reads')}</th></tr></thead><tbody>${baris.map(([k, b], i) => `<tr><th scope="row">${label[i]}</th><td>${nf(k)}</td><td>${nf(b)}</td></tr>`).join('')}<tr><th scope="row">${t('Berita tayang', 'Stories published')}</th><td colspan="2">${nf(st?.total)}</td></tr></tbody></table>
<div><figure><figcaption>${t('Asal pembaca, 30 hari', 'Where readers are, 30 days')}${pg?.jn ? ` (${t('{n} negara', 'countries: {n}', { n: nf(pg.jn) })})` : ''}</figcaption></figure>${negara.length ? `<ul class="stat-negara">${negara.map(([c, n]) => { const p = n / (s.h30 || 1); return `<li><span>${c ? esc(nama(c)) : `🌐 ${t('Lainnya', 'Other')}`}</span><b>${persen(p)}</b><i style="--p:${Math.round(100 * p)}%"></i></li>`; }).join('')}</ul>` : `<p class="stat-kaki">${t('Negara pembaca muncul setelah kunjungan tercatat.', 'Countries appear once visits are recorded.')}</p>`}</div>
${d14.length ? batang('v', t('Dibaca per hari', 'Reads per day')) + batang('n', t('Berita tayang per hari', 'Stories published per day')) : ''}
<p class="stat-kaki">${t('Dihitung tanpa kuki, robot tidak dihitung.', 'Counted without cookies; bots are excluded.')}${awal ? ` ${t('Kunjungan dihitung sejak {d}.', 'Visits counted since {d}.', { d: esc(awal) })}` : ''}</p></div></div></section>`;
}
