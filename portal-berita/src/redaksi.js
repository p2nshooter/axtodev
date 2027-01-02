/**
 * Ruang redaksi: Owner, Admin, dan Penulis. Alamatnya terenkripsi dan berganti (kunci.js), penjaganya PIN dan kata sandi di sini.
 * Penulis hanya menulis dan menyunting tulisannya sendiri; Admin menerbitkan dan mengatur situs; Owner juga mengelola akun.
 */
import { kawasan } from './kawasan.js';
import { esc, slugify, cut, ikon, tgl, waktu, varian, topik, topikDari, json } from './alat.js';
import { CATS, depan, daftarSemua, baca, lupakan, satu, simpan, buang, pisah, match, catat, tayang, terbaru, pengaturan, halTambahan, targetMenu, koreksi } from './data.js';
import { ASET, keamanan, buatNonce, tema } from './tata.js';
import { kanalEn, uraianKanal } from './kanal.js';
import { SPRITE, MB } from './ikon.js';
import { TETAP } from './tetap.js';
import { TETAP_EN } from './tetap-en.js';
import { tandaTetap, sandiUtama, pintu, kunciIndeks, sama } from './kunci.js';
import { izinMasuk } from './masuk.js';
import { kabari } from './umpan.js';
import { blok } from './halaman.js';
import { PERIODE, SUMBER, angkaStatistik, namaNegara } from './pengunjung.js';
import { JADWAL, berikutnya, isiTim } from './tim.js';

const PERAN = { owner: 'Owner', admin: 'Admin', writer: 'Penulis' };
const STATUS = { draft: 'Draf', review: 'Menunggu review', published: 'Tayang' };
const PRESET = [['Samudra', '#0b2a5b', '#1f8fd1'], ['Merah Putih', '#a8000d', '#e60a18'], ['Delima', '#6d0a2c', '#e8466a'], ['Senja', '#8e1b3a', '#ff8a5b'], ['Zamrud', '#0a5443', '#27a879'], ['Ungu Raja', '#3b1470', '#9159e8'], ['Emas Malam', '#17120a', '#9a7624']];
/** Kalimat situs: Indonesia dan Inggris. Empat bahasa lain memakai padanan kalimat Inggrisnya. */
const TEKS = [['name', 'Nama media', 80], ['tagline', 'Slogan di kepala dan kaki situs', 200], ['tagline_en', 'Slogan (Inggris)', 200], ['kaki', 'Uraian di kaki situs', 200], ['kaki_en', 'Uraian di kaki situs (Inggris)', 200], ['brand', 'Kalimat besar di pita laut', 80], ['brand_en', 'Kalimat besar di pita laut (Inggris)', 80], ['motto', 'Kalimat kecil di pita laut', 80], ['motto_en', 'Kalimat kecil di pita laut (Inggris)', 80], ['tick', 'Label berita berjalan', 40], ['tick_en', 'Label berita berjalan (Inggris)', 40], ['find', 'Teks kolom pencarian', 60], ['find_en', 'Teks kolom pencarian (Inggris)', 60]];
const SOSIAL = [['fb', 'Facebook'], ['yt', 'YouTube'], ['ig', 'Instagram'], ['tt', 'TikTok'], ['ex', 'X'], ['th', 'Threads']];
const BAGIAN = [['topik', 'Topik hangat'], ['statistik', 'Media Bahari dalam angka'], ['laut', 'Info Bahari: cuaca pelabuhan dan gempa'], ['sorot', 'Sorotan kanal Bahari'], ['video', 'Video terbaru'], ['karya', 'Etalase Karya NFT'], ['ajak', 'Ajakan kirim berita'], ['populer', 'Terpopuler']];

const KUKI = '__Host-mb';
const kuki = (v) => `${KUKI}=${v}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${v ? 43200 : 0}`;
const ke = (l, h = {}) => new Response(null, { status: 303, headers: { location: l, 'cache-control': 'no-store', ...h } });
const jenisGambar = (b) => b[0] === 255 && b[1] === 216 ? 'jpeg' : b[0] === 137 && b[1] === 80 ? 'png' : b[8] === 87 && b[9] === 69 ? 'webp' : '';
const lencana = (a) => { const j = a.s === 'published' && Date.parse(a.d) > Date.now(); return `<span class="lb ${j ? 'jadwal' : a.s}">${j ? 'Terjadwal' : STATUS[a.s] || 'Draf'}</span>`; };
const kecil = (a) => a.i ? `<img src="${esc(varian(a.i, '-k.webp'))}" alt="" loading="lazy" width="96" height="54">` : `<span class="ph">${ikon('jangkar')}</span>`;
const pilihan = (isi, kini) => isi.map(([k, l]) => `<option value="${esc(k)}"${k === kini ? ' selected' : ''}>${esc(l)}</option>`).join('');
const angka = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, '.');

async function simpanGambar(env, b) {
  const e = jenisGambar(new Uint8Array(b.slice(0, 12))); if (!e || b.byteLength > 5e6) return '';
  const n = `${crypto.randomUUID()}.${e}`; await env.DATA.put(`m/${n}`, b, { httpMetadata: { contentType: `image/${e}` } });
  return `/media/${n}`;
}
/** Catatan kerja redaksi: kunci terbalik, sehingga list() selalu mulai dari yang terbaru. */
const jejak = (env, ctx, n, a, t) => ctx.waitUntil(env.DATA.put(`log/${1e13 - Date.now()}-${crypto.randomUUID().slice(0, 6)}`, '', { customMetadata: { m: JSON.stringify({ n, a, t: cut(t, 120), d: new Date().toISOString() }) } }).catch(() => null));

const hashPin = (env, k, pin) => tandaTetap(env, `pw|${k}|${pin}`);
/** Ganti nama akun. Kuncinya ikut berganti; tulisan lamanya tetap dikenali lewat ku (kunci lama) dan lama (nama lama). Hasil: kunci baru, atau kosong bila namanya tidak bisa dipakai. */
export async function gantiNama(env, akun, k, n) {
  const x = akun[k], b = slugify(n); if (!x || !b || (b !== k && Object.hasOwn(akun, b))) return '';
  if (n !== x.n) x.lama = [...new Set([...(x.lama || []), x.n])].filter((y) => y !== n).slice(-10);
  x.n = n; if (b === k || !x.p) return k;
  x.ku = [...new Set([...(x.ku || []), k])].filter((y) => y !== b).slice(-10); x.h = await hashPin(env, b, x.p); delete akun[k]; akun[b] = x;
  return b;
}
const UTAMA = 'kunci/utama.json';
/** Alamat surel perorangan: hanya di R2 dan hanya dibaca halaman Owner. Repo ini publik, jadi tidak pernah ditulis di kode. */
const SUREL_OWNER = 'pemilik/surel.json';
/** Syarat mutu dan SEO satu berita: [terpenuhi, keterangan]. */
export function periksa(a) {
  const kata = String(a.body || '').split(/\s+/).filter(Boolean).length, t = String(a.t || '').length, e = String(a.e || '').length;
  return [[t >= 40 && t <= 110, `Judul ${t} huruf (baiknya 40 sampai 110)`], [e >= 90 && e <= 200, `Ringkasan ${e} huruf (baiknya 90 sampai 200)`], [!!a.i, 'Foto utama'], [kata >= 250, `Isi ${kata} kata (minimal 250)`], [kata < 400 || /^## /m.test(a.body || ''), 'Subjudul untuk tulisan panjang'], [!!a.refs?.length, 'Sumber dicantumkan'], [!!a.body_en, 'Versi bahasa Inggris']];
}

function bingkai(env, { judul, isi, status = 200, aku, aktif, aksi = '', kelas = '' }) {
  const { P, cfg } = env, bos = aku && aku.r !== 'writer', n = esc(cfg.name), nonce = buatNonce();
  const menu = aku ? [['', 'rumah', 'Dasbor'], ['berita', 'indeks', 'Berita'], ...(bos ? [['tim', 'orang', 'Tim berita'], ['kiriman', 'lonceng', 'Kiriman', env.kiriman], ['statistik', 'grafik', 'Statistik'], ['iklan', 'spanduk', 'Iklan'], ['halaman', 'berkas', 'Halaman'], ['tampilan', 'kuas', 'Tampilan'], ['pengaturan', 'gir', 'Pengaturan']] : []), ...(aku.r === 'owner' || aku.master ? [['arah', 'panah', 'Direct link'], ['situs', 'bola', 'Website artikel'], ['pos', 'bagikan', 'Autopost'], ['karya', 'bingkai', 'Karya NFT'], ['kunci', 'kilat', 'Kunci AI'], ['akun', 'kunci', 'Akun']] : []), ...(aku.master ? [] : [['pin', 'kunci', 'PIN saya']])] : [];
  const tautan = ([k, i, l, jml]) => `<a href="${P}${k && `?t=${k}`}"${k === aktif ? ' aria-current="page"' : ''}>${ikon(i)}<span>${l}</span>${jml ? `<b class="jml">${jml}</b>` : ''}</a>`;
  const kepala = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(judul)} - Ruang Redaksi ${n}</title><meta name="robots" content="noindex, nofollow, noarchive"><link rel="icon" href="/aset/ikon-48.png"><meta name="theme-color" content="${cfg.c1}"><link rel="stylesheet" href="${ASET.rcss}"><style>${tema(cfg)}</style><script nonce="${nonce}">${ASET.gelap}</script><script nonce="${nonce}" src="${ASET.rjs}" defer></script></head>`;
  const badan = aku ? `<body data-p="${P}">${SPRITE}<a class="lewat" href="#isi">Langsung ke isi</a><aside class="sisi" id="sisi"><a class="merek" href="${P}">${MB}<span><b>${n}</b><small>Ruang redaksi</small></span></a><nav aria-label="Menu redaksi">${menu.map(tautan).join('')}</nav><div class="aku"><span class="av">${esc(aku.n.slice(0, 1).toUpperCase())}</span><p><b>${esc(aku.n)}</b><small>${aku.master ? 'Admin utama' : PERAN[aku.r]}</small></p><form method="post" action="${P}/keluar"><button class="tk" aria-label="Keluar" title="Keluar">${ikon('keluar')}</button></form></div></aside><div class="tirai" data-sisi hidden></div>
<div class="kerja"><header class="bilah"><button class="tk" type="button" data-sisi aria-label="Menu">${ikon('menu')}</button><h1>${esc(judul)}</h1><div class="aksi"><a class="t garis situs" href="/" target="_blank" rel="noopener">${ikon('bola')}<span>Lihat situs</span></a>${aksi || `<a class="t" href="${P}?e=baru">${ikon('pena')}<span>Tulis berita</span></a>`}</div></header><main id="isi" class="${kelas}">${isi}</main></div>
<nav class="bawah" aria-label="Menu cepat">${[menu[0], menu[1], ['?e=baru'], bos ? menu.find((m) => m[0] === 'kiriman') : menu.at(-1)].map((m) => m[0] === '?e=baru' ? `<a class="tulis" href="${P}?e=baru" aria-label="Tulis berita">${ikon('pena')}</a>` : tautan(m)).join('')}<button type="button" data-sisi>${ikon('menu')}<span>Menu</span></button></nav></body></html>`
    : `<body class="masuk">${SPRITE}<main id="isi">${isi}</main></body></html>`;
  return new Response(kepala + badan, { status, headers: { ...keamanan(nonce), 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow, noarchive', 'referrer-policy': 'same-origin' } });
}

export async function redaksi(req, env, ctx, u, P, jalan, asal) {
  env = { ...env, cfg: await pengaturan(env, true), P };
  env.cfgEtag = (await env.DATA.head('cfg.json'))?.etag || '';
  const kirim = req.method === 'POST', form = kirim && jalan !== '/unggah' ? await req.formData() : null, f = (k, n = 1e5) => cut(form?.get(k), n), q = u.searchParams;
  const U = await env.DATA.get('users.json'), akun = U ? await U.json() : {}, punya = (k) => Object.hasOwn(akun, k) && akun[k];
  const hash = (k, pw) => hashPin(env, k, pw), simpanAkun = () => env.DATA.put('users.json', JSON.stringify(akun), { onlyIf: match(U?.etag) }).catch(() => null);

  /* ── masuk ── */
  const sandi2 = async () => (await (await env.DATA.get(UTAMA))?.json())?.h || '', kunciUtama = async (h2) => (await tandaTetap(env, `sesi utama|${sandiUtama(env)}|${h2}`)).slice(0, 32); let tunggu = 0, sisa = null;
  if (form && jalan === '/masuk') { // penjagaannya di masuk.js
    const pin = form.has('peran'), k = pin ? f(`nama_${f('peran')}`, 80) : '', x = punya(k), sandi = f('sandi'), izin = (pin ? x && !x.off : true) ? await izinMasuk(env, req, k, x, simpanAkun) : null; let h = '';
    if (izin && !izin.tunggu) {
      if (x) { const h1 = await hash(k, sandi), ubah = x.h !== h1 || (!izin.kenal && (x.tk || x.lock)); if (sama(x.h, h1) || (!!x.p && sama(x.p, sandi))) { x.h = h1; if (!izin.kenal) { x.tk = 0; x.lock = 0; } if (!ubah || await simpanAkun()) h = h1; } } // PIN lama disegel ulang dengan kunci tetap
      else { const h2 = await sandi2(), s = await tandaTetap(env, `utama|${sandi}`); if (sama(s, await tandaTetap(env, `utama|${sandiUtama(env)}`)) || (h2 && sama(s, h2))) h = await kunciUtama(h2); }
    }
    if (h) {
      const sampai = Date.now() + 432e5, baru = await pintu(env, 730); jejak(env, ctx, x ? x.n : 'Admin utama', izin.kenal ? 'masuk' : 'masuk dari peramban baru', '');
      const balik = f('balik', 200), r = ke(baru + (!Object.keys(akun).length ? '?t=akun' : /^\?[\w=&%.-]+$/.test(balik) ? balik : ''), { 'set-cookie': kuki(`${k}.${sampai}.${await tandaTetap(env, `sesi|${k}|${sampai}|${h}`)}`) }); r.headers.append('set-cookie', await izin.benar()); return r;
    }
    if (izin) { tunggu = izin.tunggu || await izin.salah(); sisa = izin.sisa; }
  }
  const [, id, exp, sig] = /(?:^|; )__Host-mb=([a-z0-9-]*)\.(\d+)\.([^;]+)/.exec(req.headers.get('cookie') || '') || [];
  const aku = id ? punya(id) : { n: 'Redaksi', r: 'admin', h: sig ? await kunciUtama(await sandi2()) : '', master: true };
  if (!(exp > Date.now() && aku && !aku.off && sama(sig, await tandaTetap(env, `sesi|${id}|${exp}|${aku.h}`)))) return halMasuk(env, { form, q, akun, tunggu, sisa });

  const bos = aku.r !== 'writer', kelola = aku.r === 'owner' || aku.master, milik = (a) => a.u ? a.u === id || !!aku.ku?.includes(a.u) : a.by === aku.n || !!aku.lama?.includes(a.by);
  if (bos) env.kiriman = await (await import('./meja.js')).menungguRedaksi(env);
  const lihat = (o) => bingkai(env, { aku, ...o }), kabar = (teks, status = 400, aktif) => lihat({ judul: 'Belum tersimpan', status, aktif, isi: `<div class="kartu kosong">${ikon('awas')}<p>${teks}</p><p><button class="t" type="button" data-kembali>Kembali</button></p></div>` });
  const bentrok = () => kabar('Datanya baru saja diubah dari tempat lain. Kembali, muat ulang, lalu coba lagi.', 409), tidak = () => ke(P);
  const terbitkan = (a) => ctx.waitUntil(kunciIndeks(env).then((k) => kabari(env, asal, k, a)));

  /* ── tindakan ── */
  if (kirim) {
    if (jalan === '/keluar') return ke('/', { 'set-cookie': kuki('') });
    if (jalan === '/unggah') { // gambar dari editor, sudah dikecilkan di perangkat penulis
      const b = await req.arrayBuffer(), untuk = q.get('untuk');
      if (untuk) { if (!/^\/media\/[0-9a-f-]{36}\.jpeg$/.test(untuk) || jenisGambar(new Uint8Array(b.slice(0, 12))) !== 'webp' || b.byteLength > 3e5) return json({ error: 'varian' }, 400); await env.DATA.put(`m/${varian(untuk, '-k.webp').slice(7)}`, b, { httpMetadata: { contentType: 'image/webp' } }); return json({ ok: true }); }
      const url = await simpanGambar(env, b); return url ? json({ url }) : json({ error: 'Gambar harus JPG, PNG, atau WebP, paling besar 5 MB.' }, 400);
    }
    if (jalan === '/simpan') return simpanBerita();
    if (jalan === '/karya' && kelola) { const r = await (await import('./karya-red.js')).aksiKarya(env, f); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.json ? json(r.json, r.json.error ? 400 : 200) : r.kabar ? kabar(r.kabar, 400, 'karya') : ke(`${P}?t=karya${r.ke || ''}`); }
    if ((jalan === '/pos' || jalan === '/kunci') && kelola) { const m = await import('./pos-red.js'), t = jalan.slice(1), r = t === 'pos' ? await m.aksiPos(env, f) : await m.aksiKunci(env, f, form); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.kabar ? kabar(r.kabar, 400, t) : ke(`${P}?t=${t}${r.ke || ''}`); }
    if (jalan === '/arah' && kelola) { const r = await (await import('./arah.js')).aksiArah(env, f); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.kabar ? kabar(esc(r.kabar), 400, 'arah') : ke(`${P}?t=arah${r.ke || ''}`); }
    if (jalan === '/situs' && kelola) { const r = await (await import('./situs-artikel.js')).aksiSitus(env, f); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.kabar ? kabar(esc(r.kabar), 400, 'situs') : ke(`${P}?t=situs${r.ke || ''}`); }
    if (jalan === '/hapus') {
      const a = await satu(env, f('slug', 90)); if (!a || (!bos && (!milik(a) || a.s === 'published'))) return tidak();
      await env.DATA.put(`backup/${tgl(0, 'iso')}/a/${a.slug}.json`, JSON.stringify(a)); await buang(env, a.slug); jejak(env, ctx, aku.n, 'menghapus', a.t);
      return ke(`${P}?t=berita`);
    }
    if (jalan === '/pin' && !aku.master) {
      if (!/^\d{5}$/.test(f('pin'))) return kabar('PIN harus 5 angka.'); Object.assign(aku, { p: f('pin'), h: await hash(id, f('pin')), fail: 0, lock: 0 });
      return await simpanAkun() ? ke(P, { 'set-cookie': kuki('') }) : bentrok();
    }
    if (!bos) return tidak();
    if (jalan === '/massal') { // terbitkan, tarik, atau pindahkan beberapa berita sekaligus
      const act = f('act', 60), c = act.startsWith('kanal:') ? act.slice(6) : '', ubah = [];
      for (const s of [...new Set(form.getAll('slug'))].slice(0, 20)) {
        const a = await satu(env, s); if (!a) continue; const [m, isi] = pisah(a), dulu = m.s;
        if (c) m.c = env.cfg.cats.includes(c) ? c : m.c; else if (act === 'terbit') { m.s = 'published'; if (dulu !== 'published') m.d = new Date().toISOString(); } else if (act === 'tarik') m.s = 'draft'; else if (act === 'utama') m.h = !m.h; else if (act === 'tinjau') { if (m.tj) delete m.tj; else m.tj = new Date().toISOString(); }
        const r = await simpan(env, a.slug, m, isi, { etagMatches: a.etag }, true); if (r) { ubah.push([a.slug, r]); if (dulu !== 'published' && m.s === 'published') terbitkan({ ...m, slug: a.slug }); }
      }
      if (ubah.length) { await catat(env, ubah); jejak(env, ctx, aku.n, c ? `memindahkan ke ${c}` : { terbit: 'menerbitkan', tarik: 'menarik', utama: 'mengatur berita utama', tinjau: 'memeriksa' }[act] || 'mengubah', ubah.length > 1 ? `${ubah.length} berita` : ubah[0][1].t); }
      const balik = f('balik', 300); return ke(balik.startsWith(`${P}?`) ? balik : `${P}?t=berita`);
    }
    if (jalan === '/kiriman') { const r = await (await import('./meja-red.js')).aksiKiriman(env, f, aku.n); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.gagal ? kabar(r.gagal, 409, 'kiriman') : ke(`${P}?t=kiriman`); }
    if (jalan === '/komentar') { const a = await satu(env, f('slug', 90)); if (!a) return tidak(); const [m, isi] = pisah(a); isi.kom = (a.kom || []).filter((k) => `${k.d}|${k.name}` !== f('kom')); return await simpan(env, a.slug, m, isi, { etagMatches: a.etag }) ? ke(`${P}?v=${a.slug}`) : bentrok(); }
    if (jalan === '/iklan') { const r = await (await import('./iklan-red.js')).aksiIklan(env, form, simpanGambar); if (r.catat) jejak(env, ctx, aku.n, ...r.catat); return r.kabar ? kabar(r.kabar, 400, 'iklan') : ke(`${P}?t=iklan${r.ke || ''}`); }
    if (jalan === '/kabar') { const s = f('slug', 90), ok = await (await import('./kabar.js')).mulaiKabar(env, s, aku.n); if (!ok) return kabar('Berita ini belum tayang atau sudah pernah dikirim sebagai notifikasi.'); await (await import('./kabar.js')).lanjutKabar(env, asal); jejak(env, ctx, aku.n, 'mengirim notifikasi', s); return ke(`${P}?v=${s}&kabar=1`); }
    if (jalan === '/halaman') return simpanHalaman();
    if (jalan === '/tampilan' || jalan === '/pengaturan') return simpanPengaturan();
    if (jalan === '/akun' && kelola) return simpanAkunBaru();
    return tidak();
  }

  /* ── halaman ── */
  if (jalan === '/foto') { const k = q.get('k') || '', o = bos && /^kf\/[\w-]+\.\w+$/.test(k) && await env.DATA.get(k); return o ? new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } }) : tidak(); }
  if (jalan === '/sambung' && kelola) { const l = await (await import('./sosial.js')).mulaiSambung(env, q.get('k') || '', `${P}?t=pos`, q.get('j') === '2' ? 1 : 0, q.get('j') === '3'); return l ? ke(l) : tidak(); }
  if (jalan === '/situs' && kelola) { const h = (q.get('h') || '').slice(0, 80), l = await (await import('./situs-artikel.js')).bukaSitus(env, h); if (l) jejak(env, ctx, aku.n, 'membuka admin', h); return l ? ke(l) : tidak(); }
  if (jalan === '/lampu' && kelola) return (await import('./arah.js')).lampuArah(env, (q.get('h') || '').split(','));
  if (jalan) return tidak();
  if (q.get('v')) return pratinjau(q.get('v'));
  if (q.get('e')) return editor(q.get('e'));
  const t = q.get('t') || '';
  if (!bos && !['', 'berita', 'pin'].includes(t)) return tidak();
  if (t === 'berita') return daftarBerita();
  if (t === 'tim') return lihat({ judul: 'Tim berita', aktif: 'tim', isi: await isiTim(env, P) });
  if (t === 'kiriman') return lihat({ judul: 'Kiriman', aktif: 'kiriman', isi: await (await import('./meja-red.js')).halKiriman(env, P) });
  if (t === 'statistik') return q.get('csv') ? csv(await csvStatistik(), 'statistik-media-bahari') : statistik();
  if (t === 'iklan') { const m = await import('./iklan-red.js'), c = q.get('csv') && await m.csvIklan(env, q.get('i')); return c ? csv(c, `iklan-${q.get('i')}`) : lihat({ judul: 'Iklan', aktif: 'iklan', isi: await m.isiIklan(env, P, q) }); }
  if (t === 'halaman') return halamanTetap();
  if (t === 'tampilan') return tampilan();
  if (t === 'pengaturan') return halPengaturan();
  if (t === 'karya' && kelola) return lihat({ judul: 'Karya NFT', aktif: 'karya', isi: await (await import('./karya-red.js')).isiKarya(env, P, q) });
  if (t === 'arah' && kelola) return lihat({ judul: 'Direct link', aktif: 'arah', isi: await (await import('./arah.js')).isiArah(env, P) });
  if (t === 'situs' && kelola) return lihat({ judul: 'Website artikel', aktif: 'situs', isi: await (await import('./situs-artikel.js')).isiSitus(env, P) });
  if (t === 'pos' && kelola) return lihat({ judul: 'Autopost', aktif: 'pos', isi: await (await import('./pos-red.js')).isiPos(env, P, { contoh: q.get('contoh') === '1', asal }) });
  if (t === 'kunci' && kelola) return lihat({ judul: 'Kunci AI', aktif: 'kunci', isi: await (await import('./pos-red.js')).isiKunci(env, P) });
  if (t === 'akun' && kelola) return halAkun();
  if (t === 'pin' && !aku.master) return lihat({ judul: 'PIN saya', aktif: 'pin', isi: `<form class="kartu borang sempit" method="post" action="${P}/pin"><label>PIN baru, 5 angka<input name="pin" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off" required></label><p class="redup">Setelah disimpan, masuk lagi dengan PIN baru.</p><button class="t">Simpan PIN</button></form>` });
  return dasbor();

  /* ── dasbor ── */
  async function dasbor() {
    const [d, pop, log] = await Promise.all([depan(env, 0), baca(env, 'populer.json', 60), bos ? env.DATA.list({ prefix: 'log/', limit: 8, include: ['customMetadata'] }) : { objects: [] }]), hari = tgl(0, 'iso'), semua = bos ? d.a : d.a.filter(milik), live = semua.filter(tayang), kini = live.filter((a) => tgl(a.d, 'iso') === hari), nanti = semua.filter((a) => a.s === 'review'), jam = tgl(0, 'jam');
    const per = env.cfg.cats.map((c) => [c, d.a.filter((a) => a.c === c && tayang(a) && tgl(a.d, 'iso') === hari).length]), sasar = targetMenu(env.cfg), sasaran = env.cfg.target_hari, sapa = +jam.slice(0, 2) < 11 ? 'Selamat pagi' : +jam.slice(0, 2) < 15 ? 'Selamat siang' : +jam.slice(0, 2) < 19 ? 'Selamat sore' : 'Selamat malam';
    const kotak = (i, n, l, h) => `<a class="angka" href="${P}${h}">${ikon(i)}<b>${n}</b><span>${l}</span></a>`, baris = (a) => `<li><a href="${P}?v=${a.slug}">${kecil(a)}<span><b>${esc(a.t)}</b><small>${esc(a.c)}, ${waktu(a.d, 'lengkap')}</small></span></a>${lencana(a)}</li>`;
    return lihat({ judul: 'Dasbor', aktif: '', isi: `<p class="sapa">${sapa}, <b>${esc(aku.n)}</b>. ${tgl(0, 'penuh')}, ${jam} WIB</p>
<div class="angka4">${kotak('pena', kini.length, 'Tayang hari ini', '?t=berita&s=published')}${kotak('jam', nanti.length, 'Menunggu review', '?t=berita&s=review')}${bos ? kotak('lonceng', env.kiriman, 'Kiriman menunggu Anda', '?t=kiriman') + kotak('grafik', angka(pop?.jumlah?.hari), 'Dibaca 24 jam', '?t=statistik') : kotak('indeks', semua.length, 'Tulisan saya', '?t=berita')}</div>
${bos ? `<section class="kartu"><header><h2>Target hari ini</h2><span class="lb ${kini.length >= sasaran ? 'published' : 'review'}">${kini.length} dari ${sasaran} berita</span></header><p class="redup">Target ${sasaran} berita setiap hari, ${sasar} per menu. Tim berita bekerja ${JADWAL.length} giliran sehari, berikutnya pukul ${berikutnya(jam)} WIB. <a href="${P}?t=tim">Lihat tim bekerja</a></p><div class="target">${per.map(([c, n]) => `<a href="${P}?t=berita&c=${encodeURIComponent(c)}" class="${n >= sasar ? 'ok' : ''}"><span>${esc(c)}</span><b>${n}/${sasar}</b><i style="--p:${Math.min(100, n * 100 / sasar)}%"></i></a>`).join('')}</div></section>` : ''}
<div class="kolom2"><section class="kartu"><header><h2>${nanti.length ? 'Menunggu review' : 'Terbaru'}</h2><a href="${P}?t=berita${nanti.length ? '&s=review' : ''}">Semua</a></header><ul class="daftar">${(nanti.length ? nanti : semua).slice(0, 6).map(baris).join('') || '<li class="redup">Belum ada berita. Mulai dari tombol Tulis berita.</li>'}</ul></section>
${bos ? `<section class="kartu"><header><h2>Terpopuler sepekan</h2><a href="${P}?t=statistik">Statistik</a></header><ol class="top">${(pop?.pekan || []).slice(0, 6).map((a) => `<li><a href="${P}?v=${a.slug}">${esc(a.t)}</a><small>${angka(a.n)} kali dibaca</small></li>`).join('') || '<li class="redup">Hitungan pembaca sedang dikumpulkan.</li>'}</ol></section>` : ''}</div>
${log.objects.length ? `<section class="kartu"><header><h2>Aktivitas terakhir</h2></header><ul class="jejak">${log.objects.map((o) => JSON.parse(o.customMetadata?.m || '{}')).map((x) => `<li><b>${esc(x.n)}</b> ${esc(x.a)}${x.t ? ` <span>${esc(x.t)}</span>` : ''} ${waktu(x.d, 'lengkap')}</li>`).join('')}</ul></section>` : ''}` });
  }

  /* ── daftar berita ── */
  async function daftarBerita() {
    const d = await depan(env, 0), s = q.get('s') || '', c = q.get('c') || '', b = /^\d{4}-\d\d-\d\d$/.test(q.get('b') || '') ? q.get('b') : '', cari = cut(q.get('q'), 80).toLowerCase(), h = Math.max(1, parseInt(q.get('hal'), 10) || 1), PER = 25;
    let l = b ? await daftarSemua(env, b) : [...d.a, ...Object.values(d.u)].sort(terbaru);
    if (!bos) l = l.filter(milik); if (s) l = l.filter((a) => (s === 'jadwal' ? a.s === 'published' && !tayang(a) : a.s === s)); if (c) l = l.filter((a) => a.c === c); if (cari) l = l.filter((a) => cari.split(/\s+/).every((w) => `${a.t} ${a.e} ${a.by} ${a.c}`.toLowerCase().includes(w)));
    const n = Math.ceil(l.length / PER), link = (x) => { const p = new URLSearchParams(q); p.set('hal', x); return `${P}?${p}`; }, kini = `${P}?${q}`;
    return lihat({ judul: 'Berita', aktif: 'berita', isi: `<form class="saring" method="get" action="${P}"><input type="hidden" name="t" value="berita"><label class="cr">${ikon('cari')}<input type="search" name="q" value="${esc(q.get('q'))}" placeholder="Cari judul, menu, atau penulis" aria-label="Cari"></label><select name="s" aria-label="Status" data-kirim>${pilihan([['', 'Semua status'], ...Object.entries(STATUS), ['jadwal', 'Terjadwal']], s)}</select><select name="c" aria-label="Menu" data-kirim>${pilihan([['', 'Semua menu'], ...env.cfg.cats.map((x) => [x, x])], c)}</select><input type="date" name="b" aria-label="Tanggal tayang" value="${b}" max="${tgl(0, 'iso')}" data-kirim><button class="t garis">Cari</button></form>
<form method="post" action="${P}/massal" class="kartu rapat"><input type="hidden" name="balik" value="${esc(kini)}"><header><h2>${angka(l.length)} berita</h2>${bos ? `<div class="massal"><select name="act" aria-label="Tindakan">${pilihan([['', 'Tindakan untuk yang dipilih'], ['terbit', 'Terbitkan'], ['tarik', 'Tarik dari tayang'], ...env.cfg.cats.map((x) => [`kanal:${x}`, `Pindahkan ke ${x}`])], '')}</select><button class="t garis">Jalankan</button></div>` : ''}</header><ul class="daftar">${l.slice((h - 1) * PER, h * PER).map((a) => `<li>${bos ? `<input type="checkbox" name="slug" value="${a.slug}" aria-label="Pilih">` : ''}<a href="${P}?v=${a.slug}">${kecil(a)}<span><b>${esc(a.t)}</b><small>${esc(a.c)}, ${esc(a.by || 'Redaksi')}, ${waktu(a.d, 'lengkap')}</small></span></a>${lencana(a)}<a class="tk" href="${P}?e=${a.slug}" aria-label="Sunting">${ikon('pena')}</a></li>`).join('') || '<li class="redup">Tidak ada yang cocok.</li>'}</ul></form>
${n > 1 ? `<nav class="lembar" aria-label="Halaman">${h > 1 ? `<a class="t garis" href="${esc(link(h - 1))}">Lebih baru</a>` : '<span></span>'}<span>${h} dari ${n}</span>${h < n ? `<a class="t garis" href="${esc(link(h + 1))}">Lebih lama</a>` : '<span></span>'}</nav>` : ''}` });
  }

  /* ── pratinjau dan tindakan satu berita ── */
  async function pratinjau(s) {
    const a = await satu(env, s); if (!a || (!bos && !milik(a) && !tayang(a))) return ke(`${P}?t=berita`);
    const live = tayang(a), cek = periksa(a), oke = cek.filter(([x]) => x).length, tombol = (act, l, kelas = '') => `<form method="post" action="${P}/massal"><input type="hidden" name="slug" value="${a.slug}"><input type="hidden" name="balik" value="${P}?v=${a.slug}"><button class="t ${kelas}" name="act" value="${act}">${l}</button></form>`;
    return lihat({ judul: 'Pratinjau', aktif: 'berita', isi: `<div class="dua-p"><article class="kartu baca" data-tersimpan="${a.slug}"><p class="info">${lencana(a)}<span>${esc(a.c)}</span>${a.h ? '<span class="lb jadwal">Berita utama</span>' : ''}</p><h2 class="jb">${esc(a.t)}</h2><p class="teras">${esc(a.e)}</p><p class="redup">${esc(a.by || 'Redaksi')}, ${tgl(a.d, 'lengkap')}${a.up ? `, diperbarui ${tgl(a.up, 'lengkap')}` : ''}</p>${a.i ? `<img class="besar" src="${esc(a.i)}" alt="">` : ''}<div class="badan">${blok(a.body).join('')}</div>${a.body_en ? `<details><summary>Versi Inggris: ${esc(a.t_en)}</summary><div class="badan"><p><b>${esc(a.e_en)}</b></p>${blok(a.body_en).join('')}</div></details>` : ''}</article>
<aside><section class="kartu tindak"><h2>Tindakan</h2>${bos ? (a.s === 'published' ? '' : tombol('terbit', 'Terbitkan sekarang')) : ''}<a class="t garis" href="${P}?e=${a.slug}">${ikon('pena')}Sunting</a>${live ? `<a class="t garis" href="/berita/${a.slug}" target="_blank" rel="noopener">${ikon('bola')}Buka di situs</a><button class="t garis" type="button" data-salin="${asal}/berita/${a.slug}">${ikon('salin')}Salin tautan</button>` : ''}${bos ? tombol('utama', a.h ? 'Lepas dari berita utama' : 'Jadikan berita utama', 'garis') : ''}${bos && a.ai && a.s === 'published' ? tombol('tinjau', a.tj ? 'Hapus tanda ditinjau redaksi' : 'Saya sudah membaca dan memeriksanya', 'garis') : ''}${bos && live ? `<form method="post" action="${P}/kabar" data-yakin="Kirim berita ini sebagai notifikasi ke semua pembaca yang menyalakannya?"><input type="hidden" name="slug" value="${a.slug}"><button class="t garis">${ikon('lonceng')}Kirim notifikasi</button></form>` : ''}${bos && a.s === 'published' ? tombol('tarik', 'Tarik dari tayang', 'garis') : ''}${bos || a.s !== 'published' ? `<form method="post" action="${P}/hapus" data-yakin="Hapus berita ini? Salinannya tetap disimpan di cadangan."><input type="hidden" name="slug" value="${a.slug}"><button class="t bahaya">Hapus</button></form>` : ''}</section>
<section class="kartu"><header><h2>Mutu dan SEO</h2><span class="lb ${oke > 5 ? 'published' : 'review'}">${oke} dari ${cek.length}</span></header><ul class="cek">${cek.map(([x, k]) => `<li class="${x ? 'ok' : ''}">${k}</li>`).join('')}</ul>${topikDari(a).length ? `<p class="redup">Topik: ${topikDari(a).map(esc).join(', ')}</p>` : ''}</section>
${a.refs?.length ? `<section class="kartu"><h2>Sumber</h2><ul class="cek polos">${a.refs.map((r) => `<li>${/^https:\/\//.test(r.u) ? `<a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.n)}</a>` : esc(r.n)}</li>`).join('')}</ul></section>` : ''}
${bos && a.kom?.length ? `<section class="kartu"><h2>Komentar tayang</h2>${a.kom.map((k) => `<form class="kom" method="post" action="${P}/komentar"><input type="hidden" name="slug" value="${a.slug}"><p><b>${esc(k.name)}</b> ${esc(k.text)}</p><button class="tautan" name="kom" value="${esc(`${k.d}|${k.name}`)}">Hapus</button></form>`).join('')}</section>` : ''}</aside></div>` });
  }

  /* ── tulis dan sunting ── */
  async function editor(s) {
    const lama = s === 'baru' ? null : await satu(env, s); if (s !== 'baru' && (!lama || (!bos && !milik(lama)))) return ke(`${P}?t=berita`);
    const dk = q.get('dari') || '', o = !lama && bos && /^es\/[\w-]+\.json$/.test(dk) && await env.DATA.get(dk), x = o ? await o.json() : null, a = lama || { by: aku.master ? 'Redaksi' : aku.n, ...(x ? { t: x.ai?.t, e: x.ai?.e, body: x.text, by: x.name, c: x.ai?.c || 'Suara Warga' } : {}) }, nanti = lama && Date.parse(a.d) > Date.now();
    return lihat({ judul: lama ? 'Sunting berita' : 'Tulis berita', aktif: 'berita', kelas: 'penuh', aksi: `<button class="t" form="tulis">${ikon('simpan')}<span>Simpan</span></button>`, isi: `<form id="tulis" class="borang editor" method="post" action="${P}/simpan" enctype="multipart/form-data" data-draf="${lama ? a.slug : 'baru'}"><input type="hidden" name="slug" value="${lama ? a.slug : ''}"><input type="hidden" name="etag" value="${esc(lama?.etag)}">${x ? `<input type="hidden" name="dari" value="${esc(dk)}">` : ''}${x?.foto ? `<input type="hidden" name="foto_kiriman" value="${esc(x.foto)}">` : ''}
<div class="kiri"><div class="kartu"><p class="pulih" hidden>Ada ketikan yang belum tersimpan. <button type="button" class="tautan" data-pulih>Pulihkan</button></p><label>Judul<textarea name="title" rows="2" maxlength="150" class="judul" required>${esc(a.t)}</textarea><small data-hitung="title"></small></label><label>Ringkasan<textarea name="excerpt" rows="3" maxlength="250" required>${esc(a.e)}</textarea><small data-hitung="excerpt"></small></label>
<div class="isi"><div class="alatt" role="toolbar" aria-label="Format">${[['h2', 'Subjudul'], ['b', 'Tebal'], ['ul', 'Daftar'], ['ol', 'Daftar angka'], ['q', 'Kutipan'], ['a', 'Tautan'], ['img', 'Gambar'], ['yt', 'YouTube']].map(([k, l]) => `<button type="button" data-f="${k}">${l}</button>`).join('')}</div><label class="tanpa">Isi berita<textarea name="body" rows="22" required>${esc(a.body)}</textarea></label><small data-hitung="body"></small></div><input type="file" id="gbr" accept="image/jpeg,image/png,image/webp" hidden></div>
<details class="kartu"${a.body_en ? ' open' : ''}><summary>Versi bahasa Inggris</summary><label>Judul<input name="t_en" maxlength="150" value="${esc(a.t_en)}"></label><label>Ringkasan<textarea name="e_en" rows="2" maxlength="250">${esc(a.e_en)}</textarea></label><label>Isi<textarea name="body_en" rows="12">${esc(a.body_en)}</textarea></label></details></div>
<div class="kanan"><section class="kartu"><h2>Terbit</h2><label>Status<select name="status">${pilihan(Object.entries(STATUS).filter(([k]) => bos || k !== 'published'), !bos && a.s === 'published' ? 'review' : a.s || (bos ? 'published' : 'review'))}</select></label><label>Menu<select name="category" required>${pilihan([...new Set([...env.cfg.cats, ...(a.c ? [a.c] : [])])].map((c) => [c, c]), a.c || env.cfg.cats[0])}</select></label><label>Nama penulis<input name="by" maxlength="60" value="${esc(a.by || 'Redaksi')}" required></label><label>Jadwal tayang WIB (kosong berarti langsung)<input type="datetime-local" name="at" value="${nanti ? new Date(Date.parse(a.d) + 252e5).toISOString().slice(0, 16) : ''}"></label>${bos ? `<label class="centang"><input type="checkbox" name="head"${a.h ? ' checked' : ''}><span>Jadikan berita utama</span></label>` : ''}<button class="t lebar">${ikon('simpan')}Simpan</button></section>
<section class="kartu"><h2>Foto utama</h2><div class="foto" data-foto><img ${x?.foto ? `src="${P}/foto?k=${encodeURIComponent(x.foto)}"` : a.i ? `src="${esc(a.i)}"` : 'hidden'} alt=""><label class="t garis">${ikon('kamera')}<span>Pilih foto</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p class="redup" data-unggah></p></div><input type="hidden" name="image" value="${esc(a.i)}"><label>Keterangan foto dan sumbernya<input name="cap" maxlength="200" value="${esc(a.cap)}"></label></section>
<section class="kartu"><h2>Topik dan sumber</h2><label>Topik, pisahkan dengan koma (kosong berarti otomatis)<input name="tags" maxlength="200" value="${esc((a.tg || []).join(', '))}"></label><label>Sumber, satu per baris: Nama | https://alamat<textarea name="refs" rows="3">${esc((a.refs || []).map((r) => r.u ? `${r.n} | ${r.u}` : r.n).join('\n'))}</textarea></label></section>
${lama?.s === 'published' ? `<section class="kartu"><h2>Catatan koreksi</h2><p class="redup">Isi bila perubahan ini memperbaiki kekeliruan. Tampil di bawah berita dan di halaman Koreksi, lengkap dengan waktunya.</p><label>Yang diperbaiki<textarea name="kor" rows="2" maxlength="400"></textarea></label><label>Dalam bahasa Inggris (boleh kosong)<textarea name="kor_en" rows="2" maxlength="400"></textarea></label>${a.kor?.length ? `<p class="redup">${a.kor.length} catatan sudah tersimpan.</p>` : ''}</section>` : ''}
<section class="kartu"><header><h2>Mutu dan SEO</h2><span class="lb review" data-nilai></span></header><ul class="cek" data-cek></ul></section></div></form>` });
  }
  async function simpanBerita() {
    const lama = f('slug') ? await satu(env, f('slug', 90)) : null; if (f('slug') && !lama) return bentrok(); if (!bos && lama && !milik(lama)) return kabar('Penulis hanya bisa menyunting tulisannya sendiri.', 403);
    let i = f('image', 500); const berkas = form.get('photo'), kf = f('foto_kiriman', 80);
    if (berkas?.size) { i = await simpanGambar(env, await berkas.arrayBuffer()); if (!i) return kabar('Foto harus JPG, PNG, atau WebP, paling besar 5 MB.'); } else if (!i && bos && /^kf\/[\w-]+\.\w+$/.test(kf)) { const o = await env.DATA.get(kf); if (o) i = await simpanGambar(env, await o.arrayBuffer()); }
    if (!/^(?:https:\/\/|\/media\/)/.test(i)) i = '';
    const kini = new Date().toISOString(), at = f('at', 20), s = Object.hasOwn(STATUS, f('status')) && (bos || f('status') !== 'published') ? f('status') : 'review', [m0, isi0] = lama ? pisah(lama) : [{ u: id }, {}], body = f('body', 6e4);
    const m = { ...m0, t: f('title', 150).replace(/\s+/g, ' '), c: f('category', 40) || CATS[0], e: f('excerpt', 250).replace(/\s+/g, ' '), i, s, by: f('by', 60) || aku.n, h: bos ? form.has('head') : !!lama?.h, t_en: f('t_en', 150), e_en: f('e_en', 250), cap: f('cap', 200) };
    m.d = at ? new Date(`${at}+07:00`).toISOString() : s === 'published' && lama?.s !== 'published' ? kini : lama?.d && lama.d <= kini ? lama.d : kini;
    if (lama && i !== lama.i) m.fo = 1; // gambarnya diganti orang: bukan ilustrasi AI lagi
    const tg = f('tags', 200).split(',').map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 4); m.tg = tg.length ? tg : topik(m, body); m.kw = kawasan(m);
    if (lama?.s === 'published' && s === 'published' && (lama.t !== m.t || lama.e !== m.e || lama.body !== body)) m.up = kini;
    for (const k of ['cap', 't_en', 'e_en', 'h']) if (!m[k]) delete m[k];
    const isi = { ...isi0, body, body_en: f('body_en', 6e4), refs: f('refs', 4000).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => { const [n, l] = x.split('|').map((y) => y.trim()); return /^https:\/\//.test(n) ? { n: n.split('/')[2].replace(/^www\./, ''), u: n } : { n: n.slice(0, 120), u: /^https:\/\//.test(l || '') ? l.slice(0, 500) : '' }; }) };
    const kor = lama?.s === 'published' && f('kor', 400) ? { d: kini, j: 'teks', t: f('kor', 400), ...(f('kor_en', 400) ? { t_en: f('kor_en', 400) } : {}) } : null; if (kor) { isi.kor = [kor, ...(isi0.kor || [])].slice(0, 12); m.up = kini; }
    const slug = lama ? lama.slug : slugify(m.t).slice(0, 76).replace(/-$/, ''); if (!slug || !body) return kabar('Judul dan isi wajib diisi.');
    if (!await simpan(env, slug, m, isi, lama ? { etagMatches: f('etag') } : new Headers({ 'if-none-match': '*' }))) return lama ? bentrok() : kabar('Judul ini sudah dipakai. Kembali lalu ubah sedikit judulnya.', 409);
    if (kf && bos) ctx.waitUntil(env.DATA.delete(kf)); if (bos && !lama && f('dari')) await (await import('./meja.js')).terpakai(env, f('dari', 80), s === 'published' ? slug : ''); if (kor) ctx.waitUntil(koreksi(env, slug, kor, true)); jejak(env, ctx, aku.n, lama ? 'menyunting' : 'menulis', m.t); if (s === 'published') terbitkan({ ...m, slug });
    return ke(`${P}?v=${slug}`);
  }

  /* ── statistik ── */
  function csv(isi, nama) { return new Response(`\ufeff${isi}`, { headers: { 'content-type': 'text/csv;charset=utf-8', 'content-disposition': `attachment; filename="${nama}-${tgl(0, 'iso')}.csv"`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } }); }
  async function csvStatistik() {
    const { st, pop, baris, negara, sumber } = await angkaStatistik(env), nama = namaNegara('id'), k = (x) => `"${String(x ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&")}"`;
    return ['Hari,Berita tayang,Dibaca', ...(st?.hari || []).map((x) => `${x.d},${x.n},${x.v}`), '', 'Periode,Kunjungan,Dibaca', ...baris.map(([v, b], i) => `${PERIODE[i]},${v || 0},${b || 0}`), '', 'Sumber,24 jam,7 hari,30 hari', ...sumber.map(([a, ...v]) => `${SUMBER[a] || a},${v.join(',')}`), '', 'Negara (30 hari),Kunjungan', ...negara.map(([c, n]) => `${k(nama(c) || 'Lainnya')},${n}`), '', 'Menu,Berita,Dibaca', ...env.cfg.cats.map((c) => `${k(c)},${st?.kanal?.[c]?.n || 0},${st?.kanal?.[c]?.v || 0}`), '', 'Terpopuler sepekan,Menu,Dibaca', ...(pop?.pekan || []).map((x) => `${k(x.t)},${k(x.c)},${x.n}`)].join('\r\n');
  }
  async function statistik() {
    const [{ st, pg, pop, s, baris, negara, awal, luar, sumber }, d] = await Promise.all([angkaStatistik(env), depan(env)]), nama = namaNegara('id'), hari = (st?.hari || []).slice(-14), maks = (k) => Math.max(1, ...hari.map((x) => x[k])), kan = env.cfg.cats.map((c) => ({ c, ...(st?.kanal?.[c] || { n: 0, v: 0 }) })), mk = Math.max(1, ...kan.map((x) => x.v)), orang = [...d.a.filter(tayang).reduce((m, a) => m.set(a.by || 'Redaksi', (m.get(a.by || 'Redaksi') || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]).slice(0, 8);
    const batang = (k, l) => `<section class="kartu"><h2>${l}</h2><div class="batang">${hari.map((x) => `<div title="${tgl(`${x.d}T05:00:00Z`)}: ${angka(x[k])}"><b>${angka(x[k])}</b><i style="--p:${Math.round(100 * x[k] / maks(k))}%"></i><small>${+x.d.slice(8)}</small></div>`).join('') || '<p class="redup">Sedang dikumpulkan.</p>'}</div></section>`;
    const top = (l, j) => `<section class="kartu"><h2>${j}</h2><ol class="top">${(l || []).slice(0, 10).map((a) => `<li><a href="${P}?v=${a.slug}">${esc(a.t)}</a><small>${angka(a.n)} kali dibaca, ${esc(a.c)}</small></li>`).join('') || '<li class="redup">Belum ada data.</li>'}</ol></section>`;
    const periode = `<section class="kartu"><h2>Kunjungan dan dibaca</h2><div class="gulir"><table><thead><tr><th>Periode</th><th>Kunjungan</th><th>Dibaca</th></tr></thead><tbody>${baris.map(([v, b], i) => `<tr><td>${PERIODE[i]}</td><td>${angka(v)}</td><td>${angka(b)}</td></tr>`).join('')}</tbody></table></div></section>`;
    const asal = `<section class="kartu"><h2>Asal pembaca, 30 hari${pg?.jn ? ` (${pg.jn} negara)` : ''}</h2><div class="gulir"><table><thead><tr><th>Negara</th><th>Kunjungan</th><th>Porsi</th><th></th></tr></thead><tbody>${negara.map(([c, n]) => { const p = Math.round(100 * n / (s.h30 || 1)); return `<tr><td>${esc(nama(c) || '🌐 Lainnya')}</td><td>${angka(n)}</td><td>${p}%</td><td class="pj"><i style="--p:${p}%"></i></td></tr>`; }).join('') || '<tr><td colspan="4" class="redup">Belum ada kunjungan tercatat.</td></tr>'}</tbody></table></div></section>`;
    const sb = new Map([...['yt', 'fb', 'th', 'x', 'tg'].map((a) => [a, [0, 0, 0]]), ...sumber.map(([a, ...v]) => [a, v])]);
    const dariMana = `<section class="kartu"><h2>Sumber kunjungan</h2><div class="gulir"><table><thead><tr><th>Dari</th><th>24 jam</th><th>7 hari</th><th>30 hari</th></tr></thead><tbody>${[...sb].sort((a, b) => b[1][2] - a[1][2]).map(([a, v]) => `<tr><td>${esc(SUMBER[a] || a)}</td>${v.map((n) => `<td>${angka(n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="redup">Sebagian aplikasi menyembunyikan asal pembaca. Agar pasti terbaca, tambahkan di ujung link yang ditempel manual: ?dari=yt, ?dari=fb, ?dari=th, ?dari=x, atau ?dari=tg.</p></section>`;
    return lihat({ judul: 'Statistik', aktif: 'statistik', aksi: `<a class="t garis" href="${P}?t=statistik&csv=1" download>${ikon('unduh')}<span>Unduh CSV</span></a>`, isi: `<div class="angka4">${[['pena', st?.total, 'Berita tayang'], ['orang', s.j24, 'Kunjungan 24 jam'], ['grafik', pop?.jumlah?.hari, 'Dibaca 24 jam'], ['bola', pop?.jumlah?.semua, 'Dibaca seluruhnya']].map(([i, n, l]) => `<div class="angka">${ikon(i)}<b>${angka(n)}</b><span>${l}</span></div>`).join('')}</div>${dariMana}<div class="kolom2">${periode}${asal}</div><div class="kolom2">${batang('n', 'Berita tayang per hari')}${batang('v', 'Dibaca per hari')}</div><section class="kartu"><h2>Per menu</h2><div class="gulir"><table><thead><tr><th>Menu</th><th>Berita</th><th>Dibaca</th><th></th></tr></thead><tbody>${kan.map((x) => `<tr><td>${esc(x.c)}</td><td>${angka(x.n)}</td><td>${angka(x.v)}</td><td class="pj"><i style="--p:${Math.round(100 * x.v / mk)}%"></i></td></tr>`).join('')}</tbody></table></div></section><div class="kolom2">${top(pop?.hari, 'Terpopuler hari ini')}${top(pop?.pekan, 'Terpopuler sepekan')}</div><section class="kartu"><h2>Penulis teraktif</h2><ul class="cek polos">${orang.map(([n, v]) => `<li>${esc(n)}: ${v} berita</li>`).join('')}</ul></section><p class="redup">Angkanya sama dengan blok statistik di beranda. ${awal ? `Kunjungan baru dihitung sejak ${tgl(awal)}. ` : ''}${luar ? `${angka(luar)} bacaan terjadi sebelum pencatatan per hari dimulai, jadi masuk angka total tetapi tidak masuk grafik harian. ` : ''}Kunjungan dan negara diperbarui tiap lima menit. Hitungan pembaca diperbarui beberapa kali sehari${pop?.at ? `, terakhir ${tgl(new Date(pop.at).toISOString(), 'lengkap')}` : ''}. Tidak memakai kuki pelacak.</p>` });
  }

  /* ── halaman: bawaan (bisa diganti isinya) dan buatan redaksi (bisa ditambah dan dihapus) ── */
  async function halamanTetap() {
    const k = q.get('h'), tambahan = halTambahan(env.cfg), buatan = tambahan.find((x) => x[0] === k);
    if (k && (Object.hasOwn(TETAP, k) || buatan || k === 'baru')) {
      const s = k === 'baru' ? null : await baca(env, `p/${k}.json`, 0), [n, j, , isi] = TETAP[k] || (buatan ? [buatan[1], buatan[1], '', ''] : ['Halaman baru', '', '', '']);
      return lihat({ judul: n, aktif: 'halaman', isi: `<form class="kartu borang" method="post" action="${P}/halaman"><input type="hidden" name="slug" value="${k}">${TETAP[k] ? '' : `<label>Nama di menu<input name="menu" maxlength="40" value="${esc(buatan?.[1])}" required></label>`}<label>Judul<input name="title" maxlength="150" value="${esc(s?.t || j)}" required></label><label>Isi<textarea name="body" rows="24" required>${esc(s?.body || isi)}</textarea></label><label>Judul (Inggris)<input name="title_en" maxlength="150" value="${esc(s?.t_en || TETAP_EN[k]?.[1])}"></label><label>Isi (Inggris)<textarea name="body_en" rows="16">${esc(s?.body_en || TETAP_EN[k]?.[3])}</textarea></label><p class="redup">Baris kosong memisahkan paragraf. ## untuk subjudul, - untuk daftar, [teks](/alamat) untuk tautan.</p><div class="deret"><button class="t">Simpan halaman</button>${k === 'baru' ? '' : `<a class="t garis" href="/${k}" target="_blank" rel="noopener">Lihat halaman</a>`}${TETAP[k] && s ? '<button class="t garis" name="act" value="bawaan" formnovalidate data-yakin="Kembalikan ke isi bawaan?">Kembalikan ke bawaan</button>' : ''}${buatan ? '<button class="t bahaya" name="act" value="hapus" formnovalidate data-yakin="Hapus halaman ini?">Hapus halaman</button>' : ''}</div></form>` });
    }
    const ada = new Set((await env.DATA.list({ prefix: 'p/' })).objects.map((o) => o.key.slice(2, -5))), baris = (x, n, d, l, kelas) => `<li><a href="${P}?t=halaman&h=${x}"><span><b>${esc(n)}</b><small>${esc(d)}</small></span></a><span class="lb ${kelas}">${l}</span></li>`;
    return lihat({ judul: 'Halaman', aktif: 'halaman', isi: `<section class="kartu rapat"><header><h2>${Object.keys(TETAP).length + tambahan.length} halaman</h2><a class="t garis" href="${P}?t=halaman&h=baru">Tambah halaman</a></header><ul class="daftar">${tambahan.map(([x, n]) => baris(x, n, `/${x}`, 'Buatan redaksi', 'jadwal')).join('')}${Object.entries(TETAP).map(([x, [n, , d]]) => baris(x, n, d, ada.has(x) ? 'Diubah' : 'Bawaan', ada.has(x) ? 'published' : '')).join('')}</ul></section>` });
  }
  async function simpanHalaman() {
    const o = await env.DATA.get('cfg.json'), c = o ? await o.json() : {}, hal = halTambahan(c); let k = f('slug', 60); const baru = k === 'baru', buatan = hal.find((x) => x[0] === k), act = f('act');
    if (baru) { k = slugify(f('menu', 40)); if (!k || TETAP[k] || hal.some((x) => x[0] === k) || env.cfg.cats.some((x) => slugify(x) === k) || /^(?:en|zh|es|ar|hi|berita|penulis|video|topik|indeks|cari|lapor|galeri|terpopuler|info-bahari|info-harian|rangkuman|polling|tersimpan|offline|dunia|sponsor|karya|aset|media|api|lihat|search|unduh|aplikasi|feed|isi)$/.test(k)) return kabar('Nama halaman ini sudah dipakai. Pilih nama lain.'); }
    if (!baru && !buatan && !Object.hasOwn(TETAP, k)) return tidak();
    if (act === 'bawaan' || (act === 'hapus' && buatan)) await env.DATA.delete(`p/${k}.json`); else await env.DATA.put(`p/${k}.json`, JSON.stringify({ t: f('title', 150), body: f('body', 6e4), ...(f('body_en', 6e4) ? { t_en: f('title_en', 150), body_en: f('body_en', 6e4) } : {}) }));
    if (baru || buatan) { c.hal = act === 'hapus' ? hal.filter((x) => x[0] !== k) : [...hal.filter((x) => x[0] !== k), [k, f('menu', 40), ...(f('title_en', 150) && f('body_en', 6e4) ? [cut(f('title_en', 150), 40)] : [])]].slice(0, 30); if (!await env.DATA.put('cfg.json', JSON.stringify(c), { onlyIf: match(o?.etag) })) return bentrok(); lupakan('cfg.json'); }
    lupakan(`p/${k}.json`); jejak(env, ctx, aku.n, act === 'hapus' ? 'menghapus halaman' : 'mengubah halaman', TETAP[k]?.[0] || f('menu', 40)); return ke(`${P}?t=halaman`);
  }

  /* ── tampilan dan pengaturan ── */
  function tampilan() {
    const c = env.cfg, mati = c.mati || [], gambar = (k, l) => `<label>${l}<input type="file" name="${k}" accept="image/jpeg,image/png,image/webp"></label>${c[k] ? `<label class="centang"><input type="checkbox" name="no${k}" value="1"><span>Hapus yang sekarang</span></label>` : ''}`;
    return lihat({ judul: 'Tampilan', aktif: 'tampilan', isi: `<form class="borang" method="post" action="${P}/tampilan" enctype="multipart/form-data"><input type="hidden" name="etag" value="${esc(env.cfgEtag)}"><section class="kartu"><h2>Warna</h2><div class="warna">${PRESET.map(([n, a, b]) => `<label style="--a:${a};--b:${b}"><input type="radio" name="preset" value="${a},${b}"${a === c.c1 && b === c.c2 ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div><div class="deret"><label>Warna utama<input type="color" name="c1" value="${c.c1}"></label><label>Warna kedua<input type="color" name="c2" value="${c.c2}"></label></div><div class="contoh" style="--a:${c.c1};--b:${c.c2}">${MB}<b>${esc(c.name)}</b></div><label class="centang"><input type="checkbox" name="anim" value="1"${c.anim === false ? '' : ' checked'}><span>Animasi halus aktif</span></label></section>
<section class="kartu"><h2>Bagian beranda</h2>${BAGIAN.map(([k, l]) => `<label class="centang"><input type="checkbox" name="ada" value="${k}"${mati.includes(k) ? '' : ' checked'}><span>${l}</span></label>`).join('')}</section>
<section class="kartu"><h2>Spanduk beranda</h2>${gambar('banner', 'Gambar mendatar')}</section><section class="kartu"><h2>Iklan</h2>${gambar('ad', 'Gambar iklan')}<label>Tautan iklan (https://)<input name="ad_url" maxlength="300" value="${esc(c.ad_url)}"></label></section><section class="kartu"><h2>Jajak pendapat</h2><label>Pertanyaan<input name="poll_q" maxlength="150" value="${esc(c.poll_q)}"></label><label>Pilihan, pisahkan dengan titik koma<input name="poll_o" maxlength="300" value="${esc(c.poll_o)}"></label><label>Pertanyaan (Inggris)<input name="poll_q_en" maxlength="150" value="${esc(c.poll_q_en)}"></label><label>Pilihan (Inggris), urutannya sama<input name="poll_o_en" maxlength="300" value="${esc(c.poll_o_en)}"></label></section><p class="simpan-l"><button class="t">Terapkan ke situs</button></p></form>` });
  }
  async function halPengaturan() {
    const nk = await (await import('./kabar.js')).keadaanKabar(env), c = env.cfg, kunci = kelola ? '' : ' disabled', baris = [...c.cats, '', ''], pemilik = kelola ? await (await env.DATA.get(SUREL_OWNER))?.json() || [] : null;
    return lihat({ judul: 'Pengaturan', aktif: 'pengaturan', isi: `<form class="borang" method="post" action="${P}/pengaturan"><input type="hidden" name="etag" value="${esc(env.cfgEtag)}"><section class="kartu"><h2>Identitas</h2>${TEKS.map(([k, l, n]) => `<label>${l}<input name="${k}" maxlength="${n}" value="${esc(c[k])}"></label>`).join('')}</section>
<section class="kartu"><h2>Menu berita</h2><p class="redup">Mesin artikel otomatis mengikuti daftar ini. Kosongkan nama untuk menghapus menu. Bila namanya diganti, berita lamanya ikut pindah dalam beberapa jam.</p><label>Target berita setiap hari, semua menu<input name="target_hari" type="number" min="1" max="600" value="${c.target_hari}"></label>${baris.map((x, i) => { const s = slugify(x); return `<fieldset class="mn"><legend>${x ? esc(x) : 'Menu baru'}</legend><input type="hidden" name="kl" value="${esc(x)}"><label>Nama<input name="kn" maxlength="40" value="${esc(x)}"></label><label>Nama Inggris<input name="ke" maxlength="40" value="${x ? esc(kanalEn(s, x)) : ''}"></label><label>Uraian untuk pembaca dan mesin pencari<input name="kd" maxlength="200" value="${x ? esc(uraianKanal(s, x)) : ''}"></label></fieldset>`; }).join('')}</section>
<section class="kartu"><h2>Media sosial</h2>${SOSIAL.map(([k, l]) => `<label>${l}<input name="${k}" maxlength="200" inputmode="url" placeholder="https://" value="${esc(c[k])}"></label>`).join('')}</section>
<section class="kartu"><h2>Notifikasi pembaca</h2><p class="redup">${angka(nk.n)} pembaca menyalakan notifikasi. Berita terpenting dipilih dan dikirim sendiri antara pukul 6 dan 21 WIB. Berita lain bisa dikirim dari halaman pratinjaunya.</p><label>Paling banyak sehari, otomatis<select name="kabar_hari">${pilihan([['0', 'Tidak otomatis'], ['1', '1 kali'], ['2', '2 kali'], ['3', '3 kali']], String(c.kabar_hari ?? 3))}</select></label>${nk.l.length ? `<ul class="jejak">${nk.l.slice(0, 5).map((x) => `<li><a href="${P}?v=${x.slug}">${esc(x.slug.replace(/-/g, ' '))}</a> <span>${angka(x.n)} terkirim</span> ${waktu(new Date(x.at).toISOString(), 'lengkap')}</li>`).join('')}</ul>` : ''}</section>
<section class="kartu"><h2>Iklan AdSense</h2>${kelola ? '' : '<p class="redup">Hanya Owner yang dapat mengubah bagian ini.</p>'}<label>Kode penayang<input name="adsense" maxlength="24" value="${esc(c.adsense)}" placeholder="pub-1234567890123456"${kunci}></label><p class="redup">Dipakai di ads.txt, tag meta, dan cuplikan kode setiap halaman. Kolom yang dikosongkan tidak menghapus kode yang terpasang.</p><label>Baris ads.txt tambahan, satu per baris<textarea name="adstxt" rows="3"${kunci}>${esc(c.adstxt)}</textarea></label></section>
<section class="kartu"><h2>Mesin pencari</h2><label>Judul beranda<input name="seo_t" maxlength="90" value="${esc(c.seo_t)}" placeholder="${esc(`${c.name}: Berita Bahari, Nasional, dan Daerah Terkini`)}"></label><label>Uraian beranda<textarea name="seo_d" rows="3" maxlength="200">${esc(c.seo_d)}</textarea></label><label>Judul beranda (Inggris)<input name="seo_t_en" maxlength="90" value="${esc(c.seo_t_en)}"></label><label>Uraian beranda (Inggris)<textarea name="seo_d_en" rows="3" maxlength="200">${esc(c.seo_d_en)}</textarea></label></section>
<section class="kartu"><h2>Kontak redaksi</h2><label>Email redaksi<input name="email" type="email" maxlength="80" value="${esc(c.email)}"></label><label>Email info<input name="email_info" type="email" maxlength="80" value="${esc(c.email_info)}"></label><label>Email bisnis<input name="email_bisnis" type="email" maxlength="80" value="${esc(c.email_bisnis)}"></label><label>WhatsApp redaksi (awali 62)<input name="wa" inputmode="numeric" maxlength="16" value="${esc(c.wa)}"></label><label>Alamat kantor<textarea name="alamat" rows="2" maxlength="200">${esc(c.alamat)}</textarea></label><p class="redup">Yang diisi tampil di halaman Kontak dan dikenali Google.</p></section>
${pemilik ? `<section class="kartu"><h2>Email khusus Owner</h2><label>Satu alamat per baris<textarea name="surel_owner" rows="3" maxlength="600">${esc(pemilik.join('\n'))}</textarea></label><p class="redup">Hanya terlihat oleh Owner, tidak tampil di situs.</p></section>` : ''}
<section class="kartu"><h2>Pelabuhan di Info Bahari</h2><label>Satu per baris: Nama | Kota | kode wilayah BMKG<textarea name="pelabuhan" rows="6" placeholder="Tanjung Priok | Jakarta | 31.72.02.1001">${esc((c.pelabuhan || []).map((x) => x.join(' | ')).join('\n'))}</textarea></label><p class="redup">Dikosongkan berarti 18 pelabuhan utama bawaan.</p></section><p class="simpan-l"><button class="t">Simpan pengaturan</button></p></form>` });
  }
  async function simpanPengaturan() {
    const o = await env.DATA.get('cfg.json'), c = o ? await o.json() : {};
    if (jalan === '/tampilan') {
      for (const k of ['c1', 'c2']) if (/^#[0-9a-f]{6}$/i.test(f(k))) c[k] = f(k);
      c.anim = f('anim') === '1'; const ada = form.getAll('ada'); c.mati = BAGIAN.map(([k]) => k).filter((k) => !ada.includes(k));
      for (const k of ['banner', 'ad']) { if (f(`no${k}`)) delete c[k]; const b = form.get(k); if (b?.size) { c[k] = await simpanGambar(env, await b.arrayBuffer()); if (!c[k]) return kabar('Gambar harus JPG, PNG, atau WebP, paling besar 5 MB.'); } }
      c.ad_url = f('ad_url', 300); c.poll_q = f('poll_q', 150); c.poll_o = f('poll_o', 300); c.poll_q_en = f('poll_q_en', 150); c.poll_o_en = f('poll_o_en', 300);
    } else {
      for (const [k, , n] of TEKS) c[k] = f(k, n); c.name ||= env.SITE_NAME;
      const kn = form.getAll('kn'), kl = form.getAll('kl'), en = form.getAll('ke'), kd = form.getAll('kd'), info = {}, cats = []; c.ganti ||= {};
      kn.forEach((x, i) => { const n = cut(x, 40), s = slugify(n); if (!s || cats.some((y) => slugify(y) === s)) return; cats.push(n); info[s] = { en: cut(en[i], 40), d: cut(kd[i], 200) }; delete c.ganti[n]; if (kl[i] && kl[i] !== n) c.ganti[cut(kl[i], 40)] = n; });
      c.cats = cats.length ? cats.slice(0, 16) : CATS; c.kanal_info = info; if (form.has('kabar_hari')) c.kabar_hari = Math.min(3, Math.max(0, parseInt(f('kabar_hari'), 10) || 0)); c.target_hari = Math.min(600, Math.max(1, parseInt(f('target_hari'), 10) || 100)); delete c.target;
      for (const [k] of SOSIAL) c[k] = /^https:\/\/[\w.-]+\/\S*$/.test(f(k, 200)) ? f(k, 200) : '';
      if (kelola) { const p = /^(?:ca-)?(pub-\d{16})$/.exec(f('adsense', 24)); if (p) c.adsense = p[1]; delete c.iklan_tinjau; c.adstxt = f('adstxt', 2000).split('\n').map((x) => x.trim()).filter((x) => /^[\w.-]+,\s*[\w-]+,\s*(?:DIRECT|RESELLER)(?:,\s*\w+)?$/i.test(x)).join('\n'); }
      const pel = f('pelabuhan', 4000).split('\n').map((x) => x.split('|').map((y) => y.trim())).filter((x) => x.length === 3 && x[0] && /^\d\d\.\d\d\.\d\d\.\d{4}$/.test(x[2])).slice(0, 24); if (pel.length) c.pelabuhan = pel; else delete c.pelabuhan;
      c.seo_t = f('seo_t', 90); c.seo_d = f('seo_d', 200); c.seo_t_en = f('seo_t_en', 90); c.seo_d_en = f('seo_d_en', 200); for (const k of ['email', 'email_info', 'email_bisnis']) c[k] = /^\S+@\S+\.\S+$/.test(f(k)) ? f(k, 80) : ''; c.wa = f('wa').replace(/\D/g, '').replace(/^0/, '62').slice(0, 16); c.alamat = f('alamat', 200);
    }
    if (!await env.DATA.put('cfg.json', JSON.stringify(c), { onlyIf: match(f('etag') || undefined) })) return bentrok();
    if (jalan === '/pengaturan' && kelola && form.has('surel_owner')) await env.DATA.put(SUREL_OWNER, JSON.stringify(f('surel_owner', 600).split(/[\s,;]+/).filter((x) => /^\S+@\S+\.\S+$/.test(x)).slice(0, 10)));
    lupakan('cfg.json'); jejak(env, ctx, aku.n, jalan === '/tampilan' ? 'mengubah tampilan' : 'mengubah pengaturan', ''); return ke(`${P}?t=${jalan.slice(1)}`);
  }

  /* ── akun ── */
  async function halAkun() {
    const kini = await (await env.DATA.get(UTAMA))?.json(), bisa = [...(aku.master && !Object.values(akun).some((x) => x.r === 'owner') ? [['owner', 'Owner']] : []), ['writer', 'Penulis'], ['admin', 'Admin']], lima = 'inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off"';
    return lihat({ judul: 'Akun', aktif: 'akun', isi: `<form class="kartu borang" method="post" action="${P}/akun"><h2>Tambah akun</h2><div class="deret"><label>Nama<input name="name" maxlength="60" required></label><label>Peran<select name="role">${pilihan(bisa, 'writer')}</select></label><label>PIN 5 angka<input name="pin" value="${acakPin()}" ${lima} required></label></div><button class="t" name="act" value="baru">Buat akun</button></form>${Object.entries(akun).map(([k, x]) => `<form class="kartu borang orang" method="post" action="${P}/akun"><header><span class="av">${esc(x.n.slice(0, 1).toUpperCase())}</span><h2>${esc(x.n)}</h2><span class="lb ${x.off ? 'bahaya' : 'published'}">${PERAN[x.r]}${x.off ? ', diblokir' : ''}</span></header><input type="hidden" name="id" value="${k}">${x.lock > Date.now() ? '<p class="redup">Terkunci karena salah PIN. Simpan atau acak PIN untuk membukanya.</p>' : ''}<label>Nama<input name="nama" maxlength="60" value="${esc(x.n)}" autocomplete="off" required></label><label>PIN<span class="pw"><input type="password" name="pin" value="${esc(x.p)}" ${lima}><button type="button" data-lihat>Lihat</button></span></label><div class="deret"><button class="t" name="act" value="simpan">Simpan</button><button class="t garis" name="act" value="acak">Acak PIN</button>${aku.master || x.r !== 'owner' ? `<button class="t garis" name="act" value="blokir">${x.off ? 'Aktifkan' : 'Blokir'}</button><button class="t bahaya" name="act" value="hapus" data-yakin="Hapus akun ${esc(x.n)}?">Hapus</button>` : ''}</div></form>`).join('')}<form class="kartu borang" method="post" action="${P}/akun"><h2>Kata sandi admin utama</h2><p class="redup">Untuk tautan Masuk sebagai admin utama di halaman masuk. ${kini?.d ? `Terakhir diganti di sini ${tgl(kini.d, 'lengkap')}.` : 'Belum pernah diganti dari portal.'} Lupa kata sandinya? Buat yang baru di sini. Kata sandi yang tersimpan di GitHub tetap berlaku sebagai cadangan.</p><label>Kata sandi baru, sedikitnya 10 huruf atau angka<span class="pw"><input type="password" name="sandi" minlength="10" maxlength="100" autocomplete="new-password" required><button type="button" data-lihat>Lihat</button></span></label><button class="t" name="act" value="utama">Simpan kata sandi</button></form>` });
  }
  async function simpanAkunBaru() {
    const act = f('act'); if (act === 'utama') {
      const s = f('sandi', 100); if (s.length < 10) return kabar('Kata sandi admin utama sedikitnya 10 huruf atau angka.');
      await env.DATA.put(UTAMA, JSON.stringify({ h: await tandaTetap(env, `utama|${s}`), d: new Date().toISOString() })); jejak(env, ctx, aku.n, 'mengganti kata sandi admin utama', ''); return ke(`${P}?t=akun`);
    }
    if (act === 'baru') {
      const n = f('name', 60), k = slugify(n), r = f('role'); if (!k || punya(k) || !/^\d{5}$/.test(f('pin')) || !['writer', 'admin', ...(aku.master ? ['owner'] : [])].includes(r)) return kabar('Nama sudah dipakai atau PIN bukan 5 angka.');
      akun[k] = { n, r, p: f('pin'), h: await hash(k, f('pin')) }; jejak(env, ctx, aku.n, 'membuat akun', n); return await simpanAkun() ? ke(`${P}?t=akun`) : bentrok();
    }
    const k = f('id', 80), x = punya(k); if (!x || !(aku.master || x.r !== 'owner' || (k === id && ['simpan', 'pin', 'acak'].includes(act)))) return ke(`${P}?t=akun`);
    const p = act === 'acak' ? acakPin() : f('pin'); if (['simpan', 'pin', 'acak'].includes(act)) { if (!/^\d{5}$/.test(p)) return kabar('PIN harus 5 angka.'); Object.assign(x, { p, h: await hash(k, p), lock: 0, tk: 0, g: Date.now() }); }
    if (act === 'blokir') x.off = !x.off; if (act === 'hapus') delete akun[k]; const kb = act === 'simpan' ? await gantiNama(env, akun, k, f('nama', 60)) : k; if (!kb) return kabar('Nama kosong atau sudah dipakai akun lain.');
    jejak(env, ctx, aku.n, { simpan: 'memperbarui akun', pin: 'mengganti PIN', acak: 'mengacak PIN', blokir: x.off ? 'memblokir' : 'mengaktifkan', hapus: 'menghapus akun' }[act] || 'mengubah akun', x.n);
    if (!await simpanAkun()) return bentrok();
    if (k !== id || !akun[kb]) return ke(`${P}?t=akun`); // akun sendiri: sesinya mengikuti kunci dan PIN yang baru
    const sampai = Date.now() + 432e5; return ke(`${P}?t=akun`, { 'set-cookie': kuki(`${kb}.${sampai}.${await tandaTetap(env, `sesi|${kb}|${sampai}|${x.h}`)}`) });
  }
}
const acakPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e5).padStart(5, '0');

/** Halaman masuk: pilih peran, ketuk PIN dengan angka yang selalu diacak. Nama akun disamarkan bila lebih dari satu. */
function halMasuk(env, { form, q, akun, tunggu, sisa }) {
  const { P, cfg } = env, utama = q.has('sandi') || (form && !form.has('peran')), sisaQ = new URLSearchParams(q); sisaQ.delete('sandi');
  const minta = form ? cut(form.get('balik'), 200).replace(/^\?/, '') : String(sisaQ), balik = /^[\w=&%.-]{1,199}$/.test(minta) ? `<input type="hidden" name="balik" value="?${esc(minta)}">` : ''; // sesudah masuk kembali ke tab yang tadi dibuka
  const salah = !form ? '' : tunggu ? `Terlalu banyak percobaan. Tunggu ${tunggu < 120 ? `${tunggu} menit` : `${Math.ceil(tunggu / 60)} jam`}.` : utama ? 'Kata sandi salah.' : sisa > 0 ? `PIN salah, sisa ${sisa} percobaan.` : 'PIN salah, atau akun diblokir.';
  const kabar = salah ? `<p class="kabar" role="alert">${salah}</p>` : '', samar = (n) => n.split(/\s+/).map((w) => w.slice(0, 2) + '•'.repeat(Math.min(5, Math.max(0, w.length - 2)))).join(' '), kini = form?.get('peran') || 'owner';
  const tuts = [...'0123456789'].sort(() => Math.random() - 0.5); tuts.splice(9, 0, 'b'); tuts.push('x');
  const nama = Object.entries(PERAN).map(([r, l]) => { const d = Object.entries(akun).filter(([, a]) => a.r === r && !a.off); return `<div class="nm nm-${r}">${d.length === 1 ? `<input type="hidden" name="nama_${r}" value="${d[0][0]}">` : d.length ? `<label>Akun ${l}<select name="nama_${r}"><option value="">Pilih akun</option>${d.map(([k, a]) => `<option value="${k}">${esc(samar(a.n))}</option>`).join('')}</select></label>` : `<input type="hidden" name="nama_${r}" value=""><p class="redup">Belum ada akun ${l}.</p>`}</div>`; }).join('');
  const isi = utama ? `<form method="post" action="${P}/masuk"><h1>Admin utama</h1>${kabar}${balik}<label>Kata sandi<span class="pw"><input type="password" name="sandi" autocomplete="current-password" required autofocus><button type="button" data-lihat>Lihat</button></span></label><button class="t lebar">Masuk</button><p><a href="${P}">Kembali ke papan PIN</a></p></form>`
    : `<form method="post" action="${P}/masuk" class="papan"><h1>Ruang redaksi</h1>${kabar}${balik}${Object.keys(akun).length ? '' : '<p class="kabar">Belum ada akun. Masuk sebagai admin utama untuk membuatnya.</p>'}<div class="ruas">${Object.entries(PERAN).map(([r, l]) => `<label><input type="radio" name="peran" value="${r}"${r === kini ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>${nama}<p class="pin-j" data-petunjuk>Ketuk PIN 5 angka</p><div class="titik" aria-hidden="true">${'<i></i>'.repeat(5)}</div><input type="hidden" name="sandi"><div class="tuts">${tuts.map((k) => `<button type="button" data-k="${k}"${k === 'b' ? ' aria-label="Hapus satu"' : k === 'x' ? ' aria-label="Kosongkan"' : ''}>${k === 'b' ? ikon('kiri') : k === 'x' ? ikon('tutup') : k}</button>`).join('')}</div><p><a href="${P}?sandi=1${minta && balik ? `&${esc(minta)}` : ''}">Masuk sebagai admin utama</a></p></form>`;
  return bingkai(env, { judul: 'Masuk', status: 401, isi: `<div class="muka"><div class="merek">${MB}<b>${esc(cfg.name)}</b><small>${esc(cfg.tagline)}</small></div>${isi}<a class="pulang" href="/">Kembali ke situs</a></div>` });
}
