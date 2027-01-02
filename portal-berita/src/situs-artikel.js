/**
 * Website artikel (pemilik, 1 dan 2 Jan 2027): satu tempat untuk membuka dasbor admin ke-36 website artikel, memasang satu kata sandi
 * untuk semuanya, dan memilih Demo atau Live per website. Menunya di portal redaksi, Owner dan admin utama saja.
 *
 * Portalnya sendiri ada di repo ulyah.com (sites/_portal). Datanya di akun Cloudflare lain, jadi menu ini memintanya lewat
 * POST https://byodd.de/portal/api/pusat { a: 'angka' | 'jual' | 'sandi' | 'tiket', … }. Tiap panggilan ditandatangani Ed25519 dan berlaku
 * satu menit. Kunci umumnya di /kunci-portal.json; kunci rahasianya dibuat sekali dan disegel di R2 seperti kunci lain (kunci/portal.json).
 * Kata sandi tidak pernah sampai ke server ini: peramban meregangkannya per website (PBKDF2, 310.000 putaran, garam situs|situs).
 */
import { esc, ikon, json } from './alat.js';
import { ARTIKEL } from './arah.js';
import { tutup, buka } from './pena.js';

const SITUS = ARTIKEL.map(([h]) => h), PUSAT = 'https://byodd.de/portal/api/pusat', KUNCI = 'kunci/portal.json', enc = new TextEncoder();
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dari = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hex = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const jam = (v) => new Date(v).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** { k: kunci umum, r: kunci rahasia yang disegel }; dibuat sekali. */
async function pasangan(env) {
  let o = await env.DATA.get(KUNCI);
  if (!o) {
    const p = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']), isi = { k: b64u(await crypto.subtle.exportKey('raw', p.publicKey)), r: await tutup(env, b64u(await crypto.subtle.exportKey('pkcs8', p.privateKey))) };
    await env.DATA.put(KUNCI, JSON.stringify(isi), { onlyIf: new Headers({ 'if-none-match': '*' }) }); o = await env.DATA.get(KUNCI);
  }
  return o.json();
}
export const kunciPortal = async (env) => json({ k: (await pasangan(env)).k }, 200, { 'cache-control': 'public, max-age=60' });

/** Satu panggilan bertanda tangan ke portal website artikel; null bila tidak menjawab. */
async function panggil(env, isi) {
  const teks = JSON.stringify(isi), p = await pasangan(env), k = await crypto.subtle.importKey('pkcs8', dari(await buka(env, p.r)), { name: 'Ed25519' }, false, ['sign']), d = b64u(enc.encode(JSON.stringify({ t: Date.now(), h: await hex(teks) })));
  const r = await fetch(PUSAT, { method: 'POST', body: teks, signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/json', 'x-portal-pusat': `${d}.${b64u(await crypto.subtle.sign('Ed25519', k, enc.encode(d)))}` } }).catch(() => null);
  return r?.ok ? r.json().catch(() => null) : null;
}

/** Sambungannya bekerja? Jumlah website yang menjawab, tanpa isinya; dipakai pemeriksaan sesudah pemasangan. */
export const cekSitus = async (env) => Object.keys((await panggil(env, { a: 'angka' }).catch(() => null))?.situs || {}).length;

export async function isiSitus(env, P) {
  const j = await panggil(env, { a: 'angka' }).catch(() => null);
  if (!j) return `<section class="kartu kosong">${ikon('awas')}<p>Portal website artikel sedang tidak menjawab. Muat ulang halaman ini sebentar lagi.</p></section>`;
  const s = j.jual || {}, angka = SITUS.map((h) => j.situs?.[h] || { t: 0, n: 0, p: 0 }), awal = { d: { v: j.sandi } };
  const demo = SITUS.filter((h) => s[h]?.m === 'demo').length, tunggu = angka.reduce((n, x) => n + x.t, 0), orang = angka.reduce((n, x) => n + x.p, 0);
  const urut = SITUS.map((h, i) => ({ h, x: angka[i], demo: s[h]?.m === 'demo' })).sort((a, b) => b.x.t - a.x.t);
  const baris = ({ h, x, demo: d }) => `<li id="s-${esc(h)}"><div class="arah-n"><a href="https://${esc(h)}/" target="_blank" rel="noopener"><b>${esc(h)}</b></a><span class="lb ${d ? 'review' : 'published'} situs-m">${d ? 'Demo' : 'Live'}</span><small class="arah-k">${x.t ? `<b>${x.t} komentar menunggu</b>, ` : ''}${x.n} komentar tayang, ${x.p} pembaca</small></div><div class="arah-t"><a class="t" href="${P}/situs?h=${esc(h)}" target="_blank" rel="noopener">${ikon('kunci')}Buka admin</a><a class="t garis" href="https://${esc(h)}/portal/" target="_blank" rel="noopener">Portal pembaca</a><form method="post" action="${P}/situs"><input type="hidden" name="h" value="${esc(h)}">${d ? '<button class="t garis" name="act" value="live">Jadikan live</button>' : '<button class="t garis" name="act" value="demo">Jadikan demo</button>'}</form></div></li>`;
  return `<section class="kartu"><header><h2>Website artikel</h2><span class="lb published">${SITUS.length} website</span></header><p class="situs-r"><b>${tunggu}</b> komentar menunggu <b>${orang}</b> akun pembaca <b>${demo}</b> dalam mode demo</p><p class="redup"><b>Buka admin</b> langsung masuk ke dasbor website itu tanpa mengetik kata sandi. Tautannya sekali pakai dan berlaku dua menit.</p></section>
<section class="kartu" id="sandi"><header><h2>Kata sandi untuk semua website</h2><span class="lb ${awal.d.v ? 'published' : ''}">${awal.d.v ? 'Terpasang' : 'Belum dipasang'}</span></header><p class="redup">Nama penggunanya adalah nama website itu sendiri, misalnya <b>byodd.de</b>, dan halaman masuknya ada di <b>/portal/admin/</b>. Ketik satu kata sandi di sini, lalu berlaku di semua website. Kata sandi yang lama langsung tidak berlaku, dan yang sedang masuk harus masuk lagi.</p>${awal.d.v ? `<p class="redup">Terakhir dipasang ${jam(awal.d.v)}.</p>` : ''}<form class="tulisan" method="post" action="${P}/situs" data-sandi-situs="${SITUS.join(' ')}"><label>Kata sandi baru<input type="password" data-a minlength="8" maxlength="200" autocomplete="new-password" required></label><label>Ulangi kata sandi<input type="password" data-b minlength="8" maxlength="200" autocomplete="new-password" required></label><input type="hidden" name="act" value="sandi"><input type="hidden" name="k"><p class="redup" data-kabar role="status">Paling sedikit 8 huruf atau angka. Yang panjang lebih aman.</p><div><button class="t">Pasang di semua website</button></div></form></section>
<section class="kartu" id="daftar"><header><h2>Demo atau live</h2><span class="lb">${demo} demo, ${SITUS.length - demo} live</span></header><p class="redup"><b>Demo</b>: calon pembeli bisa masuk ke dasbor admin tanpa kata sandi dan melihat semuanya, tetapi tidak bisa mengubah apa pun, dan nama pembaca disamarkan. <b>Live</b>: dasbor hanya terbuka dengan kata sandi.</p><form class="arah-g" method="post" action="${P}/situs"><input type="hidden" name="h" value="semua"><b>Semua sekaligus</b><div><button class="t garis" name="act" value="demo" data-yakin="Buka mode demo di semua ${SITUS.length} website?">Semua demo</button><button class="t garis" name="act" value="live" data-yakin="Tutup mode demo di semua ${SITUS.length} website?">Semua live</button></div></form><ul class="arah situs">${urut.map(baris).join('')}</ul></section>`;
}

/** Tiket sekali pakai ke dasbor satu website; kosong bila alamatnya tidak dikenal. */
export async function bukaSitus(env, h) {
  const u = SITUS.includes(h) ? (await panggil(env, { a: 'tiket', h }))?.u || '' : '';
  return u.startsWith(`https://${h}/portal/api/admin/tiket?t=`) ? u : '';
}

/** → {kabar} bila ditolak, {catat, ke} bila berhasil. */
export async function aksiSitus(env, f) {
  const act = f('act', 10), h = f('h', 80).toLowerCase(), sibuk = { kabar: 'Portal website artikel belum menjawab, jadi belum ada yang berubah. Coba lagi sebentar lagi.' };
  if (act === 'sandi') {
    const k = f('k', 4000).split(' '); if (k.length !== SITUS.length || !k.every((x) => /^[\w-]{43}$/.test(x))) return { kabar: 'Kata sandinya belum terkirim lengkap. Muat ulang halaman ini, lalu coba lagi.' };
    const s = Object.fromEntries(await Promise.all(SITUS.map(async (y, i) => [y, await hex(`awal|${k[i]}`)])));
    return (await panggil(env, { a: 'sandi', s }))?.ok ? { catat: ['memasang kata sandi admin', 'semua website artikel'], ke: '#sandi' } : sibuk;
  }
  if (act === 'demo' || act === 'live') {
    const kena = h === 'semua' ? SITUS : SITUS.filter((y) => y === h); if (!kena.length) return { kabar: 'Alamatnya tidak dikenal.' };
    return (await panggil(env, { a: 'jual', h: kena, m: act }))?.ok ? { catat: [act === 'demo' ? 'membuka mode demo' : 'menutup mode demo', h === 'semua' ? 'semua website artikel' : h], ke: h === 'semua' ? '#daftar' : `#s-${h}` } : sibuk;
  }
  return { kabar: 'Halaman ini baru saja diperbarui. Muat ulang, lalu tekan tombolnya lagi.' };
}
