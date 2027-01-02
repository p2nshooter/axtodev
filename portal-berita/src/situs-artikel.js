/**
 * Website artikel (pemilik, 1 dan 2 Jan 2027): satu tempat untuk membuka dasbor admin ke-36 website artikel, memasang satu kata sandi
 * untuk semuanya, dan memilih Demo atau Live per website. Menunya di portal redaksi, Owner dan admin utama saja.
 *
 * Portalnya sendiri ada di repo ulyah.com (sites/_portal). Yang dipakai bersama hanya bucket R2 artikel-portal, lewat ikatan PORTAL:
 *   _umum/awal.json         { s: { <situs>: sha256 dari kata sandi yang sudah diregangkan di peramban pemilik }, v: kapan }
 *   _umum/jual.json         { s: { <situs>: { m: 'demo' | 'live' } } }; demo = pengunjung boleh melihat-lihat dasbor tanpa mengubah apa pun
 *   _umum/tiket/<acak>      { s: situs, a: habis }; sekali pakai, dihapus portal begitu dibuka
 *   <situs>/k/*.json        komentar per artikel; metadata t = menunggu, n = tayang. <situs>/p/*.json = akun pembaca
 * Kata sandi tidak pernah sampai ke server ini: peramban meregangkannya per website (PBKDF2, 310.000 putaran, garam situs|situs).
 */
import { esc, ikon } from './alat.js';
import { match } from './data.js';
import { ARTIKEL } from './arah.js';

const SITUS = ARTIKEL.map(([h]) => h), AWAL = '_umum/awal.json', JUAL = '_umum/jual.json', enc = new TextEncoder();
const baca = async (env, k) => { const o = await env.PORTAL.get(k); return { d: o ? await o.json() : {}, e: o?.etag }; };
const hex = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const acak = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jam = (v) => new Date(v).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function hitung(env, h) {
  const isi = async (p) => { const l = []; let cursor; do { const r = await env.PORTAL.list({ prefix: p, cursor, include: ['customMetadata'] }); l.push(...r.objects); cursor = r.truncated ? r.cursor : undefined; } while (cursor && l.length < 3000); return l; };
  const [k, p] = await Promise.all([isi(`${h}/k/`), isi(`${h}/p/`)]), n = (x) => k.reduce((j, o) => j + +(o.customMetadata?.[x] || 0), 0);
  return { t: n('t'), n: n('n'), p: p.length };
}

export async function isiSitus(env, P) {
  if (!env.PORTAL) return `<section class="kartu kosong">${ikon('awas')}<p>Penyimpanan portal website artikel belum tersambung.</p></section>`;
  const [awal, jual, angka] = await Promise.all([baca(env, AWAL), baca(env, JUAL), Promise.all(SITUS.map((h) => hitung(env, h).catch(() => ({ t: 0, n: 0, p: 0 }))))]);
  const s = jual.d.s || {}, demo = SITUS.filter((h) => s[h]?.m === 'demo').length, tunggu = angka.reduce((n, x) => n + x.t, 0), orang = angka.reduce((n, x) => n + x.p, 0);
  const urut = SITUS.map((h, i) => ({ h, x: angka[i], demo: s[h]?.m === 'demo' })).sort((a, b) => b.x.t - a.x.t);
  const baris = ({ h, x, demo: d }) => `<li id="s-${esc(h)}"><div class="arah-n"><a href="https://${esc(h)}/" target="_blank" rel="noopener"><b>${esc(h)}</b></a><span class="lb ${d ? 'review' : 'published'} situs-m">${d ? 'Demo' : 'Live'}</span><small class="arah-k">${x.t ? `<b>${x.t} komentar menunggu</b>, ` : ''}${x.n} komentar tayang, ${x.p} pembaca</small></div><div class="arah-t"><a class="t" href="${P}/situs?h=${esc(h)}" target="_blank" rel="noopener">${ikon('kunci')}Buka admin</a><a class="t garis" href="https://${esc(h)}/portal/" target="_blank" rel="noopener">Portal pembaca</a><form method="post" action="${P}/situs"><input type="hidden" name="h" value="${esc(h)}">${d ? '<button class="t garis" name="act" value="live">Jadikan live</button>' : '<button class="t garis" name="act" value="demo">Jadikan demo</button>'}</form></div></li>`;
  return `<section class="kartu"><header><h2>Website artikel</h2><span class="lb published">${SITUS.length} website</span></header><p class="situs-r"><b>${tunggu}</b> komentar menunggu <b>${orang}</b> akun pembaca <b>${demo}</b> dalam mode demo</p><p class="redup"><b>Buka admin</b> langsung masuk ke dasbor website itu tanpa mengetik kata sandi. Tautannya sekali pakai dan berlaku dua menit.</p></section>
<section class="kartu" id="sandi"><header><h2>Kata sandi untuk semua website</h2><span class="lb ${awal.d.v ? 'published' : ''}">${awal.d.v ? 'Terpasang' : 'Belum dipasang'}</span></header><p class="redup">Nama penggunanya adalah nama website itu sendiri, misalnya <b>byodd.de</b>, dan halaman masuknya ada di <b>/portal/admin/</b>. Ketik satu kata sandi di sini, lalu berlaku di semua website. Kata sandi yang lama langsung tidak berlaku, dan yang sedang masuk harus masuk lagi.</p>${awal.d.v ? `<p class="redup">Terakhir dipasang ${jam(awal.d.v)}.</p>` : ''}<form class="tulisan" method="post" action="${P}/situs" data-sandi-situs="${SITUS.join(' ')}"><label>Kata sandi baru<input type="password" data-a minlength="8" maxlength="200" autocomplete="new-password" required></label><label>Ulangi kata sandi<input type="password" data-b minlength="8" maxlength="200" autocomplete="new-password" required></label><input type="hidden" name="act" value="sandi"><input type="hidden" name="k"><p class="redup" data-kabar role="status">Paling sedikit 8 huruf atau angka. Yang panjang lebih aman.</p><div><button class="t">Pasang di semua website</button></div></form></section>
<section class="kartu" id="daftar"><header><h2>Demo atau live</h2><span class="lb">${demo} demo, ${SITUS.length - demo} live</span></header><p class="redup"><b>Demo</b>: calon pembeli bisa masuk ke dasbor admin tanpa kata sandi dan melihat semuanya, tetapi tidak bisa mengubah apa pun, dan nama pembaca disamarkan. <b>Live</b>: dasbor hanya terbuka dengan kata sandi.</p><form class="arah-g" method="post" action="${P}/situs"><input type="hidden" name="h" value="semua"><b>Semua sekaligus</b><div><button class="t garis" name="act" value="demo" data-yakin="Buka mode demo di semua ${SITUS.length} website?">Semua demo</button><button class="t garis" name="act" value="live" data-yakin="Tutup mode demo di semua ${SITUS.length} website?">Semua live</button></div></form><ul class="arah situs">${urut.map(baris).join('')}</ul></section>`;
}

/** Tiket sekali pakai ke dasbor satu website; kosong bila alamatnya tidak dikenal. */
export async function bukaSitus(env, h) {
  if (!env.PORTAL || !SITUS.includes(h)) return '';
  const t = acak(33); await env.PORTAL.put(`_umum/tiket/${t}`, JSON.stringify({ s: h, a: Date.now() + 12e4 }), { httpMetadata: { contentType: 'application/json' } });
  return `https://${h}/portal/api/admin/tiket?t=${t}`;
}

/** → {kabar} bila ditolak, {catat, ke} bila berhasil. */
export async function aksiSitus(env, f) {
  if (!env.PORTAL) return { kabar: 'Penyimpanan portal website artikel belum tersambung.' };
  const act = f('act', 10), h = f('h', 80).toLowerCase(), tulis = async (k, ubah) => {
    for (let i = 0; i < 5; i += 1) { const { d, e } = await baca(env, k); ubah(d); if (await env.PORTAL.put(k, JSON.stringify(d), { onlyIf: match(e), httpMetadata: { contentType: 'application/json' } })) return true; await new Promise((r) => setTimeout(r, 40 * 2 ** i)); }
    return false;
  }, sibuk = { kabar: 'Datanya baru saja diubah dari tempat lain. Muat ulang, lalu coba lagi.' };
  if (act === 'sandi') {
    const k = f('k', 4000).split(' '); if (k.length !== SITUS.length || !k.every((x) => /^[\w-]{43}$/.test(x))) return { kabar: 'Kata sandinya belum terkirim lengkap. Muat ulang halaman ini, lalu coba lagi.' };
    const s = Object.fromEntries(await Promise.all(SITUS.map(async (y, i) => [y, await hex(`awal|${k[i]}`)])));
    return await tulis(AWAL, (d) => { d.s = s; d.v = Date.now(); }) ? { catat: ['memasang kata sandi admin', 'semua website artikel'], ke: '#sandi' } : sibuk;
  }
  if (act === 'demo' || act === 'live') {
    const kena = h === 'semua' ? SITUS : SITUS.filter((y) => y === h); if (!kena.length) return { kabar: 'Alamatnya tidak dikenal.' };
    return await tulis(JUAL, (d) => { d.s ||= {}; for (const y of kena) d.s[y] = { ...d.s[y], m: act }; }) ? { catat: [act === 'demo' ? 'membuka mode demo' : 'menutup mode demo', h === 'semua' ? 'semua website artikel' : h], ke: h === 'semua' ? '#daftar' : `#s-${h}` } : sibuk;
  }
  return { kabar: 'Halaman ini baru saja diperbarui. Muat ulang, lalu tekan tombolnya lagi.' };
}
