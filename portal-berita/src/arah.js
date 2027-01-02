/**
 * Direct link (pemilik, 31 Des 2026): satu tempat untuk membuka alamat situs-situs pemilik ke alamat lain, bisa dinyalakan dan dimatikan
 * satu per satu atau sekaligus. Tombolnya di portal redaksi, menu Direct link (Owner dan admin utama saja).
 *
 *   arah.json (R2)     { at, s: { "mi.yapida.sch.id": { on, ke, at } }, x: [alamat Alhuda tambahan] }
 *   GET /arah.json     { at, a: { alamat: tujuan } }, hanya yang menyala. Dibaca Worker yapida.sch.id dan rubiy.de serta skrip kecil
 *                      di halaman website artikel; masing-masing yang mengalihkan, dan kembali biasa begitu dimatikan.
 *
 * Di halaman yang sama ada kunci login yapida.sch.id (pemilik: „1 tombol … untuk matiin semua username dan password“, „defoultnya
 * matiin semua nya, sebelum sy nyalain“): arah.json { kunci: { on, at } }, dan daftar publiknya membawa kunci: true/false. Belum
 * pernah disentuh berarti terkunci. Worker yapida yang menutup semua halaman masuk dan sesi yang sedang berjalan. Link kelas
 * (1mi sampai 9mts) punya sakelar sendiri dan tidak ikut kunci itu (pemilik: „pisahin pengaturan yang dengan matiin login pusat“).
 *
 * Direct link yang dihapus menampilkan halaman maintenance; judul dan kalimatnya dari arah.json { tulisan: { j, t } }, dikirim
 * sebagai mt di daftar publik (pemilik, 1 Jan 2027: „klo ini di kosongin tolong bikinin 1 form tulisan maintanance“).
 */
import { esc, ikon, json, waktu } from './alat.js';
import { baca, lupakan, match } from './data.js';

const BERKAS = 'arah.json', AWAL = 'https://mediabahari.id/', PUSAT = 'yapida.sch.id';
const ALHUDA = [[PUSAT, 'Pusat yayasan'], ...Object.entries({ ra: 'RA Al-Huda', mi: 'MI Al-Huda', mts: 'MTs Al-Huda', ponpes: 'Pondok Pesantren', tpq: 'TPQ', majlis: 'Majelis Taklim', masjid: 'Masjid Jami Al-Huda', musholla: 'Musholla', blkk: 'BLKK', lksa: 'LKSA', santunan: 'Santunan', upz: 'UPZ', bmt: 'BMT', koperasi: 'Koperasi', mart: 'Al-Huda Mart' }).map(([k, n]) => [`${k}.${PUSAT}`, n])];
const ARTIKEL = 'byodd.de byoxy.de byoy.de nexvilo.de qarf.de qulen.de qurm.de velnixo.de zavik.de zevok.de zoevian.de zolun.de zufiq.de zuvik.de dai.lat dawo.es pab.lat qkb.es rough.es rough.lat xko.es crone.skin odaily.xyz saved.lat xdaily.xyz auctions.my.id v-deo.my.id 1th.my.id 2th.my.id 3th.my.id 4th.my.id 5th.my.id 6th.my.id 7th.my.id 8th.my.id 9th.my.id'.split(' ').map((h) => [h, '']);
const KELAS = [...[1, 2, 3, 4, 5, 6].map((n) => [`${n}mi`, `Kelas ${n} MI`]), ...[7, 8, 9].map((n) => [`${n}mts`, `Kelas ${n} MTs`])];
/** Sakelar login link kelas (pemilik, 31 Des 2026): terpisah dari direct link dan kunci umum; belum disentuh = hanya 4mi. */
/** Sampai 2 Jan 2027 tombol „Matikan semua login“ ikut mematikan semua kelas; catatan itu (jamnya sama dengan kunci) bukan pilihan per kelas. */
const ikutKunci = (x, d) => !!x && !x.on && !!d.kunci?.on && x.at === d.kunci.at;
const kelasNyala = (d) => KELAS.map(([k]) => k).filter((k) => { const x = d.kelas?.[k]; return ikutKunci(x, d) ? k === '4mi' : x?.on ?? k === '4mi'; });
const TULISAN = { j: 'Sedang dalam perbaikan', t: 'Halaman ini sedang kami rapikan dan akan segera dibuka kembali. Terima kasih atas kesabaran Anda.' };
const tulisan = (d) => ({ j: d.tulisan?.j || TULISAN.j, t: d.tulisan?.t || TULISAN.t });
function kartuTulisan(d, P) {
  const x = tulisan(d);
  return `<section class="kartu" id="tulisan"><header><h2>Tulisan maintenance</h2></header><p class="redup">Tampil di alamat yang direct link-nya dihapus. Kosongkan keduanya untuk kembali ke tulisan bawaan.</p><form class="tulisan" method="post" action="${P}/arah"><label>Judul<input name="j" type="text" maxlength="80" value="${esc(x.j)}"></label><label>Kalimat<textarea name="t" rows="3" maxlength="400">${esc(x.t)}</textarea></label><div><button class="t" name="act" value="tulisan">Simpan tulisan</button></div></form></section>`;
}
function kartuKelas(d, P) {
  const nyala = kelasNyala(d);
  const baris = ([k, n]) => { const on = nyala.includes(k), h = `${k}.${PUSAT}`; return `<li id="kls-${k}"><form method="post" action="${P}/arah"><input type="hidden" name="h" value="${k}"><p><a href="https://${h}/" target="_blank" rel="noopener"><b>${h}</b></a><span class="lb ${on ? 'published' : ''}">${on ? 'Menyala' : 'Mati'}</span><small>${n}</small></p><div>${on ? '<button class="t bahaya" name="act" value="kelas-mati">Matikan</button>' : '<button class="t" name="act" value="kelas-nyala">Nyalakan</button>'}</div></form></li>`; };
  return `<section class="kartu" id="kelas"><header><h2>Login link kelas</h2><span class="lb ${nyala.length ? 'published' : ''}">${nyala.length} dari ${KELAS.length} menyala</span></header><p class="redup">Tiap kelas punya sakelar sendiri dan tidak ikut tombol login umum di atas. Mati: pengunjung melihat „Kelas ini belum dibuka“. Menyala: halaman masuk kelas muncul (guru PIN, siswa NISN dan password).</p><form class="arah-g" method="post" action="${P}/arah"><b>Semua kelas sekaligus</b><div><button class="t" name="act" value="kelas-semua" data-yakin="Nyalakan login semua ${KELAS.length} kelas?">Nyalakan semua</button><button class="t garis" name="act" value="kelas-awal">Hanya 4mi</button><button class="t bahaya" name="act" value="kelas-tutup" data-yakin="Matikan login semua kelas? Siswa dan guru yang sedang masuk langsung berhenti.">Matikan semua</button></div></form><ul class="arah">${KELAS.map(baris).join('')}</ul></section>`;
}
const GRUP = [
  ['alhuda', 'Alhuda', ALHUDA, 'Portal pengurus, guru, dan siswa, formulir pendaftaran, serta pemeriksaan sertifikat tetap terbuka walaupun alamatnya dinyalakan. Meja panitia pmbm.yapida.sch.id tidak ikut.'],
  ['rubiy', 'Rubiy', [['rubiy.de', 'Toko karya']], 'Akun pembeli, status pesanan, pembayaran, portal mitra, dan portal admin tetap terbuka.'],
  ['artikel', 'Website artikel', ARTIKEL, 'Situs yang sedang ditinjau AdSense sebaiknya dibiarkan mati, karena peninjau harus bisa membaca isinya.'],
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

/** Grup yang situsnya mengenal MAINTENANCE: direct link yang dihapus menampilkan halaman itu (pemilik, 31 Des 2026). */
const HAPUS = ['alhuda', 'rubiy'];
const hapus = (h, k, x) => !HAPUS.includes(k) ? '' : x.kosong && !x.on ? '<button class="t garis" name="act" value="mati" formnovalidate>Buka normal</button>' : `<button class="t bahaya" name="act" value="kosong" formnovalidate data-yakin="Hapus direct link ${esc(h)}? Alamatnya menampilkan MAINTENANCE.">Hapus link</button>`;
const tertutup = (d) => d.kunci?.on !== false;

export async function arahJson(env) {
  const d = await baca(env, BERKAS, 10) || {}, a = {};
  for (const [h, x] of Object.entries(d.s || {})) if (x.on) a[h] = x.ke;
  const m = Object.entries(d.s || {}).filter(([, x]) => x.kosong && !x.on).map(([h]) => h);
  return json({ at: d.at || 0, a, m, mt: tulisan(d), kunci: tertutup(d), kelas: kelasNyala(d) }, 200, { 'cache-control': 'public, max-age=30', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
}

export async function isiArah(env, P) {
  lupakan(BERKAS); const d = await baca(env, BERKAS) || {}, s = d.s || {}, g = daftar(d), nyala = Object.values(s).filter((x) => x.on).length;
  const kolom = (v, l) => `<input name="ke" type="text" inputmode="url" list="tujuan" autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(v)}" aria-label="${esc(l)}" required>`;
  const baris = ([h, n], k) => { const x = s[h] || {}, on = !!x.on; return `<li id="a-${esc(h)}"><form method="post" action="${P}/arah"><input type="hidden" name="h" value="${esc(h)}"><p><a href="https://${esc(h)}/" target="_blank" rel="noopener"><b>${esc(h)}</b></a><span class="lb ${on ? 'published' : ''}">${on ? 'Menyala' : x.kosong ? 'Maintenance' : 'Mati'}</span>${n ? `<small>${esc(n)}</small>` : ''}</p><div>${kolom(x.ke || AWAL, `Tujuan ${h}`)}${hapus(h, k, x)}${on ? '<button class="t garis" name="act" value="nyala">Ganti tujuan</button><button class="t bahaya" name="act" value="mati" formnovalidate>Matikan</button>' : '<button class="t" name="act" value="nyala">Nyalakan</button>'}${k === 'alhuda' && (d.x || []).includes(h) && !on ? '<button class="t garis" name="act" value="hapus" formnovalidate>Hapus baris</button>' : ''}</div></form></li>`; };
  const saran = [...new Set([AWAL, 'https://rubiy.de/', `https://${PUSAT}/`, ...Object.values(s).map((x) => x.ke)])].map((v) => `<option value="${esc(v)}"></option>`).join('');
  const t = tertutup(d), kunci = `<section class="kartu" id="kunci"><header><h2>Login yapida.sch.id</h2><span class="lb ${t ? '' : 'published'}">${t ? 'Mati' : 'Menyala'}</span></header><p class="redup">${t ? 'Login umum yapida.sch.id mati: pengurus, panitia, guru, siswa, dan super admin tidak bisa masuk, dan klik logo 3x tidak membuka apa pun. Link Pendaftaran siswa baru tetap terbuka. Link kelas punya sakelar sendiri di bawah.' : 'Semua akun yapida bisa masuk seperti biasa. Bila dimatikan, yang sedang masuk pun langsung berhenti. Link kelas tidak ikut berubah.'}</p>${d.kunci?.at ? `<p class="redup">Terakhir diubah ${waktu(d.kunci.at, 'lengkap')}.</p>` : ''}<form method="post" action="${P}/arah">${t ? '<button class="t" name="act" value="buka" data-yakin="Nyalakan login untuk semua akun yapida?">Nyalakan login</button>' : '<button class="t bahaya" name="act" value="kunci" data-yakin="Matikan login umum yapida sekarang? Link kelas tidak ikut berubah.">Matikan login umum</button>'}</form></section>`;
  return `${kunci}${kartuKelas(d, P)}${kartuTulisan(d, P)}<section class="kartu"><header><h2>Direct link</h2><span class="lb ${nyala ? 'published' : ''}">${nyala ? `${nyala} alamat menyala` : 'Semua mati'}</span></header><p class="redup">Nyalakan satu alamat, dan pengunjungnya langsung dibuka ke tujuan yang Anda tulis. Matikan, dan alamat itu kembali seperti biasa. Alamat lain tidak ikut berubah. Perubahan terasa paling lambat dua menit.</p>${d.at ? `<p class="redup">Terakhir diubah ${waktu(d.at, 'lengkap')}.</p>` : ''}</section><datalist id="tujuan">${saran}</datalist>
${g.map(([k, n, l, ket]) => { const on = l.filter(([h]) => s[h]?.on).length; return `<section class="kartu" id="g-${k}"><header><h2>${esc(n)}</h2><span class="lb ${on ? 'published' : ''}">${on} dari ${l.length} menyala</span></header><p class="redup">${ket}</p>${l.length > 1 ? `<form class="arah-g" method="post" action="${P}/arah"><input type="hidden" name="g" value="${k}"><b>Semua sekaligus</b><div>${kolom(AWAL, `Tujuan semua ${n}`)}<button class="t" name="act" value="nyala" data-yakin="Nyalakan direct link untuk ${l.length} alamat ${esc(n)}?">Nyalakan semua</button><button class="t garis" name="act" value="mati" formnovalidate>Matikan semua</button>${HAPUS.includes(k) ? `<button class="t bahaya" name="act" value="kosong" formnovalidate data-yakin="Hapus semua direct link ${esc(n)}? Semua alamatnya menampilkan MAINTENANCE.">Hapus semua</button>` : ''}</div></form>` : ''}${k === 'artikel' ? `<details class="atur"${on ? ' open' : ''}><summary>Atur satu per satu</summary>` : ''}<ul class="arah">${l.map((x) => baris(x, k)).join('')}</ul>${k === 'artikel' ? '</details>' : ''}${k === 'alhuda' ? `<details class="atur"><summary>Tambah alamat Alhuda lain</summary><form class="arah-g" method="post" action="${P}/arah"><div><input name="h" type="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="nama.${PUSAT}" aria-label="Alamat baru" required><button class="t garis" name="act" value="tambah">${ikon('tambah')}Tambah</button></div></form></details>` : ''}</section>`; }).join('\n')}`;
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
    } else if (act === 'kelas-semua' || act === 'kelas-tutup' || act === 'kelas-awal') {
      d.kelas = Object.fromEntries(KELAS.map(([k]) => [k, { on: act === 'kelas-semua' || (act === 'kelas-awal' && k === '4mi'), at: `${kini}k` }]));
      r = await simpan([act === 'kelas-semua' ? 'menyalakan login semua kelas' : act === 'kelas-awal' ? 'menyalakan hanya kelas 4mi' : 'mematikan login semua kelas', PUSAT], '#kelas');
    } else if (act === 'tulisan') {
      const j = f('j', 80).trim(), t = f('t', 400).trim(); d.tulisan = { j, t };
      r = await simpan(['mengubah tulisan maintenance', j || 'bawaan'], '#tulisan');
    } else if (act === 'kelas-nyala' || act === 'kelas-mati') {
      if (!KELAS.some(([k]) => k === h)) return { kabar: 'Kelasnya tidak dikenal.' };
      const on = act === 'kelas-nyala'; d.kelas = { ...d.kelas, [h]: { on, at: kini } };
      r = await simpan([on ? 'menyalakan login kelas' : 'mematikan login kelas', `${h}.${PUSAT}`], `#kls-${h}`);
    } else if (act === 'tambah') {
      if (KELAS.some(([k]) => h === `${k}.${PUSAT}`)) return { kabar: 'Alamat kelas diatur di bagian Login link kelas.' };
      if (!new RegExp(`^[a-z0-9-]{1,40}\\.${PUSAT.replace(/\./g, '\\.')}$`).test(h) || h.startsWith('pmbm.')) return { kabar: `Tulis alamat lengkapnya, misalnya nama.${PUSAT}.` };
      if (l[0][2].some(([y]) => y === h)) return { kabar: 'Alamat itu sudah ada di daftar.' };
      d.x = [...(d.x || []), h].slice(0, 40); r = await simpan(['menambah alamat direct link', h], `#a-${h}`);
    } else if (act === 'hapus') {
      if (!d.x?.includes(h)) return { kabar: 'Baris itu tidak bisa dihapus.' };
      d.x = d.x.filter((y) => y !== h); delete d.s[h]; r = await simpan(['menghapus alamat direct link', h], '#g-alhuda');
    } else {
      const grup = g && l.find(([k]) => k === g), kena = grup ? grup[2].map(([y]) => y) : l.flatMap((x) => x[2].map(([y]) => y)).filter((y) => y === h); if (!kena.length) return { kabar: 'Alamatnya tidak dikenal.' };
      const nama = grup ? `semua ${grup[1]}` : h, balik = grup ? `#g-${g}` : `#a-${h}`;
      if (act === 'kosong') {
        if (!l.some(([k, , x]) => HAPUS.includes(k) && (grup ? k === g : x.some(([y]) => y === h)))) return { kabar: 'Direct link itu tidak bisa dihapus.' };
        for (const y of kena) d.s[y] = { on: false, kosong: true, at: kini };
        r = await simpan(['menghapus direct link', nama], balik);
      }
      else if (act === 'mati') { for (const y of kena) if (d.s[y]) d.s[y] = { ...d.s[y], on: false, kosong: false, at: kini }; r = await simpan(['mematikan direct link', nama], balik); }
      else if (act === 'nyala') {
        const ke = rapikan(f('ke', 400)); if (!ke) return { kabar: 'Tujuannya belum benar. Tulis alamat situs, misalnya mediabahari.id atau https://rubiy.de/.' };
        const t = hostDari(ke), pakai = grup ? kena.filter((y) => y !== t) : kena; if (!grup && t === h) return { kabar: 'Tujuannya sama dengan alamatnya sendiri. Pilih alamat lain.' };
        for (const y of pakai) d.s[y] = { on: true, ke, at: kini };
        if (pakai.some((y) => berputar(d.s, y))) return { kabar: `Tujuannya berputar: ${t} sendiri sedang dibuka kembali ke alamat ini. Matikan dulu direct link ${t}, atau pilih tujuan lain.` };
        r = await simpan(['menyalakan direct link', `${nama} ke ${t}`], balik);
      } else return { kabar: 'Tindakan tidak dikenal.' };
    }
    if (r) return r;
    await new Promise((s) => setTimeout(s, 30 * 2 ** i));
  }
  return { kabar: 'Daftarnya baru saja diubah dari tempat lain. Muat ulang, lalu coba lagi.' };
}
