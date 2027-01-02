/**
 * Direct link (pemilik, 31 Des 2026): satu tempat untuk menyalakan dan mematikan website-website pemilik, satu per satu atau sekaligus.
 * Tombolnya di portal redaksi, menu Direct link (Owner dan admin utama saja).
 *
 * Artinya sama di seluruh menu (pemilik, 2 Jan 2027: „klo kalimatnya nyalakan, berarti normal semua, klo di matikan berarti web ga
 * normal dan tampil sesuai arahan“): Nyalakan = website normal. Matikan = pengunjung dibuka ke tujuan yang ditulis, atau melihat
 * tulisan maintenance bila tujuannya kosong. Lampu di tiap baris adalah hasil membuka websitenya saat itu juga (lampuArah).
 *
 *   arah.json (R2)     { at, s: { "mi.yapida.sch.id": { on, ke, kosong, at } }, x: [alamat Alhuda tambahan] }; on = dialihkan ke `ke`,
 *                      kosong = maintenance, keduanya tidak = normal
 *   GET /arah.json     { at, a: { alamat: tujuan }, m: [alamat maintenance], mt: { j, t }, kunci, kelas }. Dibaca Worker yapida.sch.id
 *                      dan rubiy.de serta skrip kecil di website artikel (repo ulyah.com, sites/_engine/assets/engine-arah.js).
 *
 * Kunci login yapida.sch.id (pemilik: „1 tombol … untuk matiin semua username dan password“, „defoultnya matiin semua nya, sebelum sy
 * nyalain“): arah.json { kunci: { on, at } }. Belum pernah disentuh berarti terkunci. Link kelas (1mi sampai 9mts) punya sakelar
 * sendiri dan tidak ikut kunci itu (pemilik: „pisahin pengaturan yang dengan matiin login pusat“).
 *
 * Judul dan kalimat maintenance dari arah.json { tulisan: { j, t } }, dikirim sebagai mt (pemilik, 1 Jan 2027).
 */
import { esc, ikon, json, waktu } from './alat.js';
import { baca, lupakan, match } from './data.js';

const BERKAS = 'arah.json', AWAL = 'https://mediabahari.id/', PUSAT = 'yapida.sch.id';
const ALHUDA = [[PUSAT, 'Pusat yayasan'], ...Object.entries({ ra: 'RA Al-Huda', mi: 'MI Al-Huda', mts: 'MTs Al-Huda', ponpes: 'Pondok Pesantren', tpq: 'TPQ', majlis: 'Majelis Taklim', masjid: 'Masjid Jami Al-Huda', musholla: 'Musholla', blkk: 'BLKK', lksa: 'LKSA', santunan: 'Santunan', upz: 'UPZ', bmt: 'BMT', koperasi: 'Koperasi', mart: 'Al-Huda Mart' }).map(([k, n]) => [`${k}.${PUSAT}`, n])];
export const ARTIKEL = 'byodd.de byoxy.de byoy.de nexvilo.de qarf.de qulen.de qurm.de velnixo.de zavik.de zevok.de zoevian.de zolun.de zufiq.de zuvik.de dai.lat dawo.es pab.lat qkb.es rough.es rough.lat xko.es crone.skin odaily.xyz saved.lat xdaily.xyz auctions.my.id v-deo.my.id 1th.my.id 2th.my.id 3th.my.id 4th.my.id 5th.my.id 6th.my.id 7th.my.id 8th.my.id 9th.my.id'.split(' ').map((h) => [h, '']);
const KELAS = [...[1, 2, 3, 4, 5, 6].map((n) => [`${n}mi`, `Kelas ${n} MI`]), ...[7, 8, 9].map((n) => [`${n}mts`, `Kelas ${n} MTs`])];
/** Sakelar login link kelas (pemilik, 31 Des 2026): terpisah dari direct link dan kunci umum; belum disentuh = hanya 4mi. */
/** Sampai 2 Jan 2027 tombol „Matikan semua login“ ikut mematikan semua kelas; catatan itu (jamnya sama dengan kunci) bukan pilihan per kelas. */
const ikutKunci = (x, d) => !!x && !x.on && !!d.kunci?.on && x.at === d.kunci.at;
const kelasNyala = (d) => KELAS.map(([k]) => k).filter((k) => { const x = d.kelas?.[k]; return ikutKunci(x, d) ? k === '4mi' : x?.on ?? k === '4mi'; });
const TULISAN = { j: 'Sedang dalam perbaikan', t: 'Halaman ini sedang kami rapikan dan akan segera dibuka kembali. Terima kasih atas kesabaran Anda.' };
const tulisan = (d) => ({ j: d.tulisan?.j || TULISAN.j, t: d.tulisan?.t || TULISAN.t });
function kartuTulisan(d, P) {
  const x = tulisan(d);
  return `<section class="kartu" id="tulisan"><header><h2>Tulisan maintenance</h2></header><p class="redup">Tampil di website yang dimatikan tanpa tujuan. Kosongkan keduanya untuk kembali ke tulisan bawaan.</p><form class="tulisan" method="post" action="${P}/arah"><label>Judul<input name="j" type="text" maxlength="80" value="${esc(x.j)}"></label><label>Kalimat<textarea name="t" rows="3" maxlength="400">${esc(x.t)}</textarea></label><div><button class="t" name="act" value="tulisan">Simpan tulisan</button></div></form></section>`;
}
/** Keadaan satu alamat menurut tombolnya: '' normal, 'ke' dialihkan, 'tutup' maintenance. */
const sikap = (x = {}) => x.on ? 'ke' : x.kosong ? 'tutup' : '';
const lampu = (h, mati) => `<span class="lampu" data-lampu="${esc(h)}" data-mati="${mati ? 1 : 0}" role="status"><i></i><span>Memeriksa</span></span>`;
/** Satu baris: lampu, alamat, keadaan, kolom tujuan, dan satu tombol dengan arti yang sama di semua bagian. */
function baris(P, { h, nama, kirim, id, x = {}, nyala, tambahan = '' }) {
  const arahan = x.on ? `Dibuka ke ${esc(hostDari(x.ke))}` : 'Menampilkan tulisan maintenance';
  return `<li id="${id}"${nyala ? '' : ' class="mati"'}><form method="post" action="${P}/arah"><input type="hidden" name="h" value="${esc(kirim)}"><div class="arah-n">${lampu(h, !nyala)}<a href="https://${esc(h)}/" target="_blank" rel="noopener"><b>${esc(h)}</b></a>${nama ? `<small>${esc(nama)}</small>` : ''}<small class="arah-k">${nyala ? 'Menyala, website normal' : `Mati. ${arahan}`}</small></div><div class="arah-t">${kolom(x.ke || '', `Tujuan bila ${h} dimatikan`)}${nyala ? '<button class="t bahaya" name="act" value="tutup">Matikan</button>' : `<button class="t garis" name="act" value="tutup">Simpan tujuan</button><button class="t hidup" name="act" value="normal" formnovalidate>Nyalakan</button>`}${tambahan}</div></form></li>`;
}
const kolom = (v, l) => `<input name="ke" type="text" inputmode="url" list="tujuan" autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(v)}" placeholder="Tujuan saat mati (kosong: maintenance)" aria-label="${esc(l)}">`;
const sekaligus = (P, isi, n, apa, ket = '') => `<form class="arah-g" method="post" action="${P}/arah">${isi}<b>Semua sekaligus</b>${ket}<div>${kolom('', `Tujuan bila semua ${apa} dimatikan`)}<button class="t hidup" name="act" value="normal" formnovalidate data-yakin="Nyalakan semua ${n} ${esc(apa)}?">Nyalakan semua</button><button class="t bahaya" name="act" value="tutup" data-yakin="Matikan semua ${n} ${esc(apa)}? Pengunjung melihat arahan Anda, bukan websitenya.">Matikan semua</button></div></form>`;
function kartuKelas(d, P) {
  const nyala = kelasNyala(d), s = d.s || {};
  return `<section class="kartu" id="kelas"><header><h2>Link kelas</h2><span class="lb ${nyala.length ? 'published' : ''}">${nyala.length} dari ${KELAS.length} menyala</span></header><p class="redup">Menyala: halaman masuk kelas terbuka untuk guru dan siswa. Mati: pengunjung melihat arahan Anda, dan yang sedang masuk langsung berhenti. Kelas tidak ikut tombol login umum di atas.</p>${sekaligus(P, '<input type="hidden" name="g" value="kelas">', KELAS.length, 'kelas')}<ul class="arah">${KELAS.map(([k, n]) => baris(P, { h: `${k}.${PUSAT}`, nama: n, kirim: k, id: `kls-${k}`, x: s[`${k}.${PUSAT}`], nyala: nyala.includes(k) })).join('')}</ul></section>`;
}
const GRUP = [
  ['alhuda', 'Alhuda', ALHUDA, 'Yang dimatikan hanya halaman umumnya. Portal pengurus, guru, dan siswa, formulir pendaftaran, serta pemeriksaan sertifikat tetap terbuka. Meja panitia pmbm.yapida.sch.id tidak ikut.'],
  ['rubiy', 'Rubiy', [['rubiy.de', 'Toko karya']], 'Akun pembeli, status pesanan, pembayaran, portal mitra, dan portal admin tetap terbuka walaupun tokonya dimatikan.'],
  ['artikel', 'Website artikel', ARTIKEL, 'Website yang sedang ditinjau AdSense sebaiknya dibiarkan menyala, karena peninjau harus bisa membaca isinya.'],
];
const hostDari = (u) => new URL(u).hostname.replace(/^www\./, '');
/** Alamat yang diketik orang menjadi alamat https yang utuh; kosong bila bukan alamat situs. */
export function rapikan(v) {
  const s = String(v ?? '').trim(); if (!s || s.length > 300 || /\s/.test(s)) return '';
  try { const u = new URL(/^[a-z][\w+.-]*:/i.test(s) ? s : `https://${s}`); if (u.protocol === 'http:') u.protocol = 'https:'; return u.protocol === 'https:' && !u.username && !u.password && !u.port && /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
}
const daftar = (d) => GRUP.map(([k, n, l, ket]) => [k, n, k === 'alhuda' ? [...l, ...(d.x || []).map((h) => [h, 'Tambahan'])] : l, ket]);
/** Berputar: mengikuti tujuannya kembali ke alamat yang sudah dilewati. */
function berputar(s, h) { const lewat = new Set(); while (s[h]?.on) { if (lewat.has(h)) return true; lewat.add(h); h = hostDari(s[h].ke); } return false; }

const tertutup = (d) => d.kunci?.on !== false;

export async function arahJson(env) {
  const d = await baca(env, BERKAS, 2) || {}, a = {}, nyala = kelasNyala(d), kls = new Set(KELAS.map(([k]) => `${k}.${PUSAT}`));
  for (const [h, x] of Object.entries(d.s || {})) if (x.on && !(kls.has(h) && nyala.includes(h.split('.')[0]))) a[h] = x.ke;
  const m = Object.entries(d.s || {}).filter(([h, x]) => x.kosong && !x.on && !kls.has(h)).map(([h]) => h);
  return json({ at: d.at || 0, a, m, mt: tulisan(d), kunci: tertutup(d), kelas: nyala }, 200, { 'cache-control': 'public, max-age=5', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
}

/**
 * Lampu: tiap alamat dibuka sungguhan dari server, paling banyak sepuluh sekali jalan (jatah gratis 50 permintaan keluar per panggilan).
 * → { alamat: { w: 'hijau' | 'merah' | 'kuning', t: keterangan } }. Hijau hanya bila websitenya benar-benar terbuka normal.
 */
export async function lampuArah(env, minta) {
  lupakan(BERKAS); const d = await baca(env, BERKAS) || {}, s = d.s || {}, nyala = kelasNyala(d);
  const kenal = new Set(['login', ...KELAS.map(([k]) => `${k}.${PUSAT}`), ...daftar(d).flatMap(([, , l]) => l.map(([h]) => h))]), artikel = new Set(ARTIKEL.map(([h]) => h));
  const satu = async (h) => {
    const kelas = KELAS.some(([k]) => h === `${k}.${PUSAT}`), mati = h === 'login' ? tertutup(d) : kelas ? !nyala.includes(h.split('.')[0]) : !!sikap(s[h]), x = s[h] || {};
    const arahan = h === 'login' ? 'Login ditutup' : x.on ? `Dibuka ke ${hostDari(x.ke)}` : 'Maintenance';
    let r; try { r = await fetch(h === 'login' ? `https://${PUSAT}/masuk` : `https://${h}/`, { redirect: 'manual', signal: AbortSignal.timeout(7000), headers: { accept: 'text/html', 'user-agent': 'MediaBahari-Lampu/1' }, cf: { cacheTtl: 0 } }); } catch { return { w: 'kuning', t: 'Tidak menjawab' }; }
    r.body?.cancel().catch(() => 0);
    const ke = r.status >= 300 && r.status < 400 ? r.headers.get('location') : '', luar = ke && hostDari(new URL(ke, `https://${h === 'login' ? PUSAT : h}/`)) !== (h === 'login' ? PUSAT : h);
    // Website artikel berupa berkas tetap: arahannya dijalankan di peramban pengunjung, jadi jawabannya selalu 200.
    const normal = r.status < 400 && !luar && !(artikel.has(h) && mati);
    if (!mati) return normal ? { w: 'hijau', t: 'Normal' } : { w: 'kuning', t: r.status === 503 || luar ? 'Sebentar lagi normal' : `Ada gangguan (${r.status})` };
    return artikel.has(h) ? r.status < 400 ? { w: 'merah', t: arahan } : { w: 'kuning', t: `Ada gangguan (${r.status})` } : normal ? { w: 'kuning', t: 'Sebentar lagi berlaku' } : { w: 'merah', t: arahan };
  };
  const l = [...new Set(minta)].filter((h) => kenal.has(h)).slice(0, 10);
  return json(Object.fromEntries(await Promise.all(l.map(async (h) => [h, await satu(h)]))), 200, { 'cache-control': 'no-store' });
}

export async function isiArah(env, P) {
  lupakan(BERKAS); const d = await baca(env, BERKAS) || {}, s = d.s || {}, g = daftar(d), banyak = g.reduce((n, x) => n + x[2].length, KELAS.length);
  const saran = [...new Set([AWAL, 'https://rubiy.de/', `https://${PUSAT}/`, ...Object.values(s).map((x) => x.ke).filter(Boolean)])].map((v) => `<option value="${esc(v)}"></option>`).join('');
  const t = tertutup(d), kunci = `<section class="kartu" id="kunci"><header><h2>Login yapida.sch.id</h2>${lampu('login', t)}</header><p class="redup">${t ? 'Mati: pengurus, panitia, guru, siswa, dan super admin tidak bisa masuk, dan klik logo 3x tidak membuka apa pun. Link Pendaftaran siswa baru tetap terbuka. Link kelas punya sakelar sendiri di bawah.' : 'Menyala: semua akun yapida bisa masuk seperti biasa. Bila dimatikan, yang sedang masuk pun langsung berhenti. Link kelas tidak ikut berubah.'}</p>${d.kunci?.at ? `<p class="redup">Terakhir diubah ${waktu(d.kunci.at, 'lengkap')}.</p>` : ''}<form method="post" action="${P}/arah">${t ? '<button class="t hidup" name="act" value="buka" data-yakin="Nyalakan login untuk semua akun yapida?">Nyalakan login</button>' : '<button class="t bahaya" name="act" value="kunci" data-yakin="Matikan login umum yapida sekarang? Link kelas tidak ikut berubah.">Matikan login umum</button>'}</form></section>`;
  const ringkas = `<section class="kartu" id="lampu-semua" data-periksa="${P}/lampu"><header><h2>Keadaan website</h2><button class="t garis" type="button" data-periksa-lagi>Periksa lagi</button></header><p class="lampu-r" role="status"><span class="lampu"><i></i><span data-lampu-ringkas>Memeriksa ${banyak} website</span></span></p><ul class="lampu-arti"><li><span class="lampu hijau"><i></i></span>Normal, bisa dibuka semua orang</li><li><span class="lampu merah"><i></i></span>Mati, tampil sesuai arahan Anda</li><li><span class="lampu kuning"><i></i></span>Menyala tetapi belum menjawab normal</li></ul><p class="redup"><b>Nyalakan</b> berarti website kembali normal. <b>Matikan</b> berarti pengunjung dibuka ke tujuan yang Anda tulis, atau melihat tulisan maintenance bila tujuannya kosong. Berlaku dalam beberapa detik, dan alamat lain tidak ikut berubah.</p>${d.at ? `<p class="redup">Terakhir diubah ${waktu(d.at, 'lengkap')}.</p>` : ''}</section>`;
  return `${ringkas}${kunci}${kartuKelas(d, P)}${g.map(([k, n, l, ket]) => {
    const on = l.filter(([h]) => !sikap(s[h])).length, isi = `<ul class="arah">${l.map(([h, nama]) => baris(P, { h, nama, kirim: h, id: `a-${esc(h)}`, x: s[h], nyala: !sikap(s[h]), tambahan: k === 'alhuda' && d.x?.includes(h) ? '<button class="t garis" name="act" value="hapus" formnovalidate>Hapus baris</button>' : '' })).join('')}</ul>`;
    return `<section class="kartu" id="g-${k}"><header><h2>${esc(n)}</h2><span class="lb ${on ? 'published' : ''}">${on} dari ${l.length} menyala</span></header><p class="redup">${ket}</p>${l.length > 1 ? sekaligus(P, `<input type="hidden" name="g" value="${k}">`, l.length, k === 'artikel' ? 'website artikel' : `website ${n}`) : ''}${isi}${k === 'alhuda' ? `<details class="atur"><summary>Tambah alamat Alhuda lain</summary><form class="arah-g" method="post" action="${P}/arah"><div><input name="h" type="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="nama.${PUSAT}" aria-label="Alamat baru" required><button class="t garis" name="act" value="tambah">${ikon('tambah')}Tambah</button></div></form></details>` : ''}</section>`;
  }).join('\n')}${kartuTulisan(d, P)}<datalist id="tujuan">${saran}</datalist>`;
}

/** → {kabar} bila ditolak, {catat, ke} bila berhasil. */
export async function aksiArah(env, f) {
  const act = f('act', 20), g = f('g', 12), h = f('h', 80).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  for (let i = 0; i < 5; i += 1) {
    const o = await env.DATA.get(BERKAS), d = o ? await o.json() : {}, l = daftar(d), kini = new Date().toISOString(); d.s ||= {};
    const simpan = async (catat, ke) => { d.at = kini; const r = await env.DATA.put(BERKAS, JSON.stringify(d), { onlyIf: match(o?.etag) }); if (!r) return null; lupakan(BERKAS); return { catat, ke }; };
    let r;
    if (act === 'kunci' || act === 'buka') {
      const lama = { kunci: d.kunci, kelas: d.kelas }; d.kunci = { on: act === 'kunci', at: kini };
      // Keadaan tiap kelas ditulis apa adanya dulu: jam kunci yang baru tidak boleh mengubah arti catatan lama.
      if (d.kelas) { const nyala = kelasNyala(lama); d.kelas = Object.fromEntries(Object.entries(d.kelas).map(([k, x]) => [k, ikutKunci(x, lama) ? { on: nyala.includes(k), at: '' } : x])); }
      r = await simpan([act === 'kunci' ? 'mematikan login' : 'menyalakan login', PUSAT], '#kunci');
    } else if (act === 'tulisan') {
      const j = f('j', 80).trim(), t = f('t', 400).trim(); d.tulisan = { j, t };
      r = await simpan(['mengubah tulisan maintenance', j || 'bawaan'], '#tulisan');
    } else if (act === 'tambah') {
      if (KELAS.some(([k]) => h === `${k}.${PUSAT}`)) return { kabar: 'Alamat kelas diatur di bagian Link kelas.' };
      if (!new RegExp(`^[a-z0-9-]{1,40}\\.${PUSAT.replace(/\./g, '\\.')}$`).test(h) || h.startsWith('pmbm.')) return { kabar: `Tulis alamat lengkapnya, misalnya nama.${PUSAT}.` };
      if (l[0][2].some(([y]) => y === h)) return { kabar: 'Alamat itu sudah ada di daftar.' };
      d.x = [...(d.x || []), h].slice(0, 40); r = await simpan(['menambah alamat direct link', h], `#a-${h}`);
    } else if (act === 'hapus') {
      if (!d.x?.includes(h)) return { kabar: 'Baris itu tidak bisa dihapus.' };
      d.x = d.x.filter((y) => y !== h); delete d.s[h]; r = await simpan(['menghapus alamat direct link', h], '#g-alhuda');
    } else if (act === 'normal' || act === 'tutup') {
      const grup = g === 'kelas' ? ['kelas', 'kelas', KELAS] : g ? l.find(([k]) => k === g) : null, kls = KELAS.some(([k]) => k === h) || g === 'kelas';
      const kena = grup ? grup[2].map(([y]) => y) : kls ? [h] : l.flatMap((x) => x[2].map(([y]) => y)).filter((y) => y === h); if (!kena.length) return { kabar: 'Alamatnya tidak dikenal.' };
      const host = (y) => kls ? `${y}.${PUSAT}` : y, nama = grup ? kls ? 'semua link kelas' : `semua website ${grup[1]}` : host(h), balik = g === 'kelas' ? '#kelas' : grup ? `#g-${g}` : kls ? `#kls-${h}` : `#a-${h}`;
      const isi = f('ke', 400).trim(), ke = act === 'tutup' && isi ? rapikan(isi) : '', t = ke && hostDari(ke);
      if (act === 'tutup' && isi && !ke) return { kabar: 'Tujuannya belum benar. Tulis alamat situs, misalnya mediabahari.id atau https://rubiy.de/. Kosongkan untuk menampilkan tulisan maintenance.' };
      if (!grup && t === host(h)) return { kabar: 'Tujuannya sama dengan alamatnya sendiri. Pilih alamat lain, atau kosongkan.' };
      // Mematikan satu kelompok ke salah satu anggotanya: anggota itu sendiri tetap menyala.
      const pakai = kena.filter((y) => host(y) !== t);
      for (const y of pakai) {
        if (kls) d.kelas = { ...d.kelas, [y]: { on: act === 'normal', at: `${kini}k` } };
        const x = d.s[host(y)]; if (act === 'tutup') d.s[host(y)] = ke ? { on: true, ke, at: kini } : { on: false, kosong: true, at: kini }; else if (x) d.s[host(y)] = { ...x, on: false, kosong: false, at: kini };
      }
      if (pakai.some((y) => berputar(d.s, host(y)))) return { kabar: `Tujuannya berputar: ${t} sendiri sedang dibuka kembali ke alamat ini. Nyalakan dulu ${t}, atau pilih tujuan lain.` };
      r = await simpan([act === 'normal' ? 'menyalakan website' : ke ? `membuka ke ${t}` : 'mematikan website', nama], balik);
    } else return { kabar: 'Halaman ini baru saja diperbarui. Muat ulang, lalu tekan tombolnya lagi.' };
    if (r) return r;
    await new Promise((s) => setTimeout(s, 30 * 2 ** i));
  }
  return { kabar: 'Daftarnya baru saja diubah dari tempat lain. Muat ulang, lalu coba lagi.' };
}
