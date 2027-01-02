/**
 * Media Bahari, https://mediabahari.id: situs berita dan ruang redaksi di Cloudflare Pages, seluruhnya di paket gratis.
 * Halaman publik disimpan CDN (tata.js SIMPAN) sehingga ribuan pembaca tidak menyentuh jatah 100.000 permintaan Functions sehari.
 */
import { esc, slugify, cut, tgl, json, pindah } from './alat.js';
import { al, alBerita, indo, bakukan, jk } from './alamat.js';
import { pl } from './bahasa.js';
import { pengaturan, tayang, satu, halTambahan, bahasaSiap, dariKode, dariTopik } from './data.js';
import { SANDI, siap, pintu, sisaPintu, tandaTetap, jaringan, kunciIndeks, jaga } from './kunci.js';
import { peramban } from './masuk.js';
import { mesin } from './mesin.js';
import { diCDN } from './tata.js';
import { catat, rangkum, basi, sumberDari } from './pengunjung.js';
import { umpan } from './umpan.js';
import { redaksi } from './redaksi.js';
import { TETAP } from './tetap.js';
import * as H from './halaman.js';
import { sponsor, hitung } from './iklan.js';
import { terima, pilah, cariSlug, kataKeadaan } from './meja.js';

async function media(env, p) {
  const n = p.slice(7), kirim = (o, simpan) => new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/webp', 'cache-control': simpan, etag: o.httpEtag, 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
  if (!/^[\w.-]+$/.test(n)) return null;
  const o = await env.DATA.get(`m/${n}`); if (o) return kirim(o, 'public, max-age=31536000, immutable');
  // varian yang belum dibuat rawat.mjs: jawab gambar aslinya, disimpan sebentar saja
  const v = /^([\w-]+?)-(?:k\.webp|og\.jpg)$/.exec(n);
  if (v) for (const e of ['webp', 'jpeg', 'jpg', 'png']) { const a = await env.DATA.get(`m/${v[1]}.${e}`); if (a) return kirim(a, 'public, max-age=600'); }
  return null;
}
/** Video bertanda air yang sedang diambil media sosial (disimpan beberapa hari oleh mesin-video/). */
async function film(req, env, p) {
  const n = /^\/film\/([\w-]{11})\.mp4$/.exec(p)?.[1], o = n && await env.DATA.get(`film/${n}.mp4`, req.headers.has('range') ? { range: req.headers } : undefined); if (!o) return new Response('Tidak ada', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  const h = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', etag: o.httpEtag, 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' }, r = req.headers.has('range') && o.range ? [o.range.offset || 0, o.range.length ?? o.size] : null;
  return new Response(o.body, r ? { status: 206, headers: { ...h, 'content-range': `bytes ${r[0]}-${r[0] + r[1] - 1}/${o.size}`, 'content-length': String(r[1]) } } : { headers: { ...h, 'content-length': String(o.size) } });
}
/** Denyut lima menit dari jam situs (jam/): autopost dan meja pembaca bekerja di sini. Tandanya secret JAM, tidak pernah dari pembaca. */
async function denyut(req, env, asal) {
  if (req.method !== 'POST' || !env.JAM || req.headers.get('authorization') !== `Bearer ${env.JAM}`) return new Response('Tidak ada', { status: 404 });
  if (await basi(env).catch(() => false)) await rangkum(env).catch(() => null); // biasanya dikerjakan ops/denyut.mjs di GitHub; ini cadangannya
  const r = await (await import('./sosial.js')).tik(env, asal), kabar = await (await import('./kabar.js')).lanjutKabar(env, asal, 20).catch(() => null); // sisa notifikasi yang belum terkirim
  const meja = await (await import('./meja.js')).denyutMeja({ ...env, cfg: await pengaturan(env) }).catch(() => 0);
  return json({ ...r, ...(kabar?.n ? { kabar: kabar.n } : {}), ...(meja ? { meja } : {}) });
}
/** Kembali dari halaman izin Facebook, Threads, Pinterest, atau LinkedIn. Halamannya membuka portal lagi dari situs sendiri, supaya tanda masuknya ikut. */
async function kembaliSosial(env, p, q) {
  const r = /^(?:facebook|instagram|threads|linkedin|tiktok|mb|en|axto|xaa|msdia)$/.test(p) ? await (await import('./sosial.js')).terimaSambung(env, p, q) : { teks: 'Alamatnya tidak dikenal.' }, ke = r.balik || '/';
  return new Response(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="${r.ok ? 3 : 9};url=${esc(ke)}"><title>${r.ok ? 'Tersambung' : 'Belum tersambung'}</title><body style="font:17px/1.6 system-ui;margin:18vh auto;max-width:460px;padding:0 24px;color:#0b2a5b"><h1>${r.ok ? 'Tersambung' : 'Belum tersambung'}</h1><p>${esc(r.teks)}</p><p><a href="${esc(ke)}">Kembali ke portal</a></p></body></html>`, { status: r.ok ? 200 : 400, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
}
/** Alamat sambungan yang terdaftar di aplikasi pihak lain. Dibuka tanpa izin yang sedang berjalan, alamat ini menjelaskan gunanya dan tidak menyimpan apa pun. */
const SAMBUNG = { buffer: 'Buffer', facebook: 'Facebook', instagram: 'Instagram', threads: 'Threads', linkedin: 'LinkedIn', tiktok: 'TikTok', pinterest: 'Pinterest', x: 'X' };
const halSambungan = (nama) => new Response(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sambungan ${nama} - Media Bahari</title><body style="font:17px/1.6 system-ui;margin:18vh auto;max-width:460px;padding:0 24px;color:#0b2a5b"><h1>Sambungan ${nama}</h1><p>Alamat ini siap menerima izin ${nama} untuk Media Bahari. Tidak ada izin yang sedang ditunggu, jadi tidak ada yang berubah.</p><p>Sambungan dimulai dari portal redaksi, menu Autopost.</p><p><a href="/">Ke beranda</a></p></body></html>`, { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
/** APK terbaru dari R2 (dibangun workflow aplikasi-android.yml); alamatnya tetap, isinya mengikuti versi terakhir. */
async function unduhan(env) {
  const o = await env.DATA.get('unduh/media-bahari.apk'); if (!o) return new Response('Belum tersedia', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  return new Response(o.body, { headers: { 'content-type': 'application/vnd.android.package-archive', 'content-disposition': 'attachment; filename="media-bahari.apk"', 'content-length': String(o.size), 'cache-control': 'public, max-age=300', etag: o.httpEtag, 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
}
/** Kode bahasa di awal alamat: /es/berita/… → es; tanpa awalan = Indonesia. */
const bahasaDari = (p) => (/^\/(en|es|ar|zh|hi)(?=\/|$)/.exec(p) || [])[1] || '';
async function lapor(req, env, ctx, asal, u) {
  const bs = bahasaDari(u.pathname), t = pl(bs);
  const b = await req.formData(), f = (k, n) => cut(b.get(k), n), kom = f('type', 20) === 'Komentar' && slugify(f('slug', 90)), isian = { type: f('type', 20), name: f('name', 60), contact: f('contact', 80), text: f('text', 3000) };
  const gagal = (teks) => H.borangLapor(env, asal, u, { teks }, isian);
  if (f('web', 9)) return pindah(al(bs, '/'), 303);
  if (!isian.name || (kom ? isian.text.length < 3 : !isian.contact || isian.text.length < 20)) return gagal(t('Belum terkirim. Lengkapi nama, kontak, dan isi minimal 20 huruf.', 'Not sent yet. Please fill in your name, contact, and at least 20 characters of text.'));
  const berita = kom ? await satu(env, kom, bs) || await satu(env, kom) : null; if (kom && (!berita || !tayang(berita))) return gagal(t('Beritanya tidak ditemukan.', 'The story was not found.'));
  const jenis = kom ? 'Komentar' : H.JENIS.includes(isian.type) ? isian.type : H.JENIS[0], slug = kom || (jenis === 'Koreksi berita' || jenis === 'Hak jawab' ? await cariSlug(env, isian.text, slugify(f('slug', 90))) : '');
  const foto = b.get('foto'); let gambar;
  if (foto?.size) {
    const h = new Uint8Array(await foto.slice(0, 12).arrayBuffer()), e = h[0] === 255 && h[1] === 216 ? 'jpeg' : h[0] === 137 && h[1] === 80 ? 'png' : h[8] === 87 && h[9] === 69 ? 'webp' : '';
    if (!e || foto.size > 5e6) return gagal(t('Foto harus JPG, PNG, atau WebP, paling besar 5 MB.', 'The photo must be a JPG, PNG, or WebP of at most 5 MB.'));
    gambar = [`kf/${crypto.randomUUID()}.${e}`, e];
  }
  if (!await jaga(env, req, 'kirim', 8) || (await env.DATA.list({ prefix: 'k/', limit: 300 })).objects.length >= 300) return gagal(t('Belum terkirim. Kiriman hari ini sudah penuh, coba lagi besok.', 'Not sent yet. We cannot take more submissions today, please try again tomorrow.'));
  if (gambar) await env.DATA.put(gambar[0], await foto.arrayBuffer(), { httpMetadata: { contentType: `image/${gambar[1]}` } });
  const { k, kd } = await terima(env, { type: jenis, ...(slug ? { slug } : {}), name: isian.name, contact: isian.contact, text: isian.text, ...(bs ? { bs } : {}), ...(gambar ? { foto: gambar[0] } : {}) });
  // hasilnya biasanya ada dalam beberapa detik dan langsung ditunjukkan; yang lebih lama bisa dilihat pengirim di halamannya sendiri
  // pada hari yang luar biasa ramai kiriman antre dan dipilah denyut lima menit, supaya jatah model tidak habis untuk kiriman iseng
  const ramai = (await env.DATA.list({ prefix: `jaga/${new Date().toISOString().slice(0, 10)}/kirim-`, limit: 1000, include: ['customMetadata'] })).objects.reduce((n, o) => n + +(o.customMetadata?.n || 0), 0) > 400, kerja = ramai ? Promise.resolve('') : pilah(env, k).catch(() => '');
  ctx.waitUntil(kerja); const s = await Promise.race([kerja, new Promise((r) => setTimeout(r, 9e3, ''))]), x = s ? await (await env.DATA.get(`kh/${kd}.json`)).json() : null, [judul, uraian, alasan] = kataKeadaan(x || { s: 'terima' }, bs);
  return H.borangLapor(env, asal, u, { ok: true, baik: !x || !['tolak', 'tetap'].includes(x.s), judul, teks: `${uraian}${alasan ? ` ${alasan}` : ''}`, ke: [...(kom ? [[`${alBerita(bs, kom, berita.ada.includes(bs) ? berita.t : '')}${x?.s === 'tayang' ? `?baru=${kd.toLowerCase()}#${jk('komentar', bs)}` : ''}`, t('Kembali ke berita', 'Back to the story')]] : []), ...(x ? [] : [[al(bs, `/kiriman/${kd}`), t('Lihat hasilnya', 'See the result')]])] });
}
async function pilih(req, env, bs) {
  const v = +(await req.formData()).get('v'), q = env.cfg.poll_q, n = H.pilihanJajak(env.cfg).length;
  if (q && Number.isInteger(v) && v >= 0 && v < n) {
    const s = slugify(q), siapa = (await tandaTetap(env, `poll|${jaringan(req)}`)).replace(/\W/g, '').slice(0, 32);
    if (await env.DATA.put(`poll/${s}/${siapa}`, '', { onlyIf: new Headers({ 'if-none-match': '*' }), customMetadata: { v: String(v) } })) for (let i = 0; i < 5; i += 1) {
      const o = await env.DATA.get(`poll/${s}.json`), d = o ? await o.json() : { n: [] }; d.n = Array.from({ length: n }, (_, k) => (d.n[k] || 0) + (k === v ? 1 : 0));
      if (await env.DATA.put(`poll/${s}.json`, JSON.stringify(d), { onlyIf: o ? { etagMatches: o.etag } : new Headers({ 'if-none-match': '*' }) })) break;
    }
  }
  return pindah(`${al(bs, '/')}#jajak`, 303);
}
/** Nama lazim yang sering diketik atau ditautkan orang untuk halaman kami. */
const LAZIM = { ketentuan: 'syarat', 'syarat-dan-ketentuan': 'syarat', terms: 'syarat', tos: 'syarat', privacy: 'privasi', 'kebijakan-privasi': 'privasi', about: 'tentang', 'tentang-kami': 'tentang', contact: 'kontak', 'hubungi-kami': 'kontak', 'hak-jawab': 'koreksi', 'pedoman-siber': 'pedoman-media-siber', news: 'indeks', terbaru: 'indeks', latest: 'indeks', populer: 'terpopuler', trending: 'terpopuler', nft: 'karya' };
const mesinCari = (req) => /bot|crawl|spider|preview|monitor/i.test(req.headers.get('user-agent') || '');
async function lihat(req, env, ctx) {
  const isi = (await req.text()).slice(0, 100);
  if (isi === '~' || isi.startsWith('~ ')) { if (!mesinCari(req)) ctx.waitUntil(catat(env, req.cf?.country || req.headers.get('cf-ipcountry'), isi === '~' ? 'tak' : sumberDari(isi.slice(2), req.headers.get('user-agent') || '', new URL(req.url).hostname))); return new Response(null, { status: 204 }); }
  const [s, l] = isi.split(' '), slug = slugify(s), bobot = { 1: 1, 0.5: 2, 0.2: 5, 0.1: 10, 0.02: 50 }[l] || 1, ad = /^iklan:([a-z0-9]{6,12})$/.exec(s)?.[1];
  if (ad) { if (!mesinCari(req) && ((await pengaturan(env)).iklanku || []).some((x) => x.k === ad)) ctx.waitUntil(hitung(env, ad, 't', bobot)); return new Response(null, { status: 204 }); }
  if (slug && !mesinCari(req)) ctx.waitUntil((async () => { if (!await env.DATA.head(`a/${slug}.json`)) return; const o = await env.DATA.head(`v/${slug}`); await env.DATA.put(`v/${slug}`, '', { customMetadata: { n: String(bobot + (+o?.customMetadata?.n || 0)) } }).catch(() => null); })());
  return new Response(null, { status: 204 });
}

async function jawab(req, env, ctx) {
  const u = new URL(req.url), asal = env.SITUS || u.origin, kirim = req.method === 'POST'; let p = u.pathname;
  if (p === '/api/mesin' || p.startsWith('/api/mesin/')) return mesin(req, env, ctx, u, asal);
  if (p === '/api/jam') return denyut(req, env, asal);
  // Alamat lama pindah selamanya ke mediabahari.id; pintu mesin di atas tetap melayani.
  // Kiriman (masuk redaksi, formulir, pembelian) hanya diterima di domainnya, tempat batas laju Cloudflare berlaku.
  if (env.ALIHKAN === '1' && u.hostname !== new URL(asal).hostname) return kirim ? new Response('Tidak ada', { status: 404 }) : pindah(asal + p + u.search);
  if (!/^(?:GET|HEAD|POST)$/.test(req.method)) return new Response('Tidak didukung', { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  if (kirim && req.headers.get('origin') !== u.origin) return new Response('Ditolak', { status: 403 });
  if (siap(env)) {
    if (p === '/api/pintu' && kirim) return new Response(await pintu(env, 15), { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    const [, sandi, jalan = ''] = SANDI.exec(p) || [];
    if (sandi) {
      const sisa = await sisaPintu(env, sandi); if (sisa > 0) return redaksi(req, env, ctx, u, `/${sandi}`, jalan, asal);
      // alamat asli yang lewat waktu: sampai sehari kemudian, atau kapan saja di peramban yang pernah masuk, diteruskan ke alamat baru.
      // Yang didapat hanya papan masuk, sama seperti lima ketukan pada tanggal; selain itu tetap 404.
      if (sisa !== null && (sisa > -1440 || await peramban(env, req))) { const baru = await pintu(env, 15); return kirim ? redaksi(req, env, ctx, u, baru, jalan, asal) : pindah(baru + jalan + u.search, 303); }
    }
  }
  if (p.startsWith('/film/')) return film(req, env, p);
  if (p.startsWith('/api/sosial/kembali/') && !kirim) return kembaliSosial(env, p.slice(20), u.searchParams);
  const pihak = /^\/(\w+)\/callback\/?$/.exec(p)?.[1] || (p === '/en' ? 'en' : ''), izin = /^mb-[0-9a-f]{40,80}$/.test(u.searchParams.get('state') || '');
  if (pihak && !kirim && izin && (pihak === 'en' || (Object.hasOwn(SAMBUNG, pihak) && !/^(?:buffer|x)$/.test(pihak)))) return kembaliSosial(env, pihak === 'pinterest' ? 'mb' : pihak, u.searchParams);
  if (Object.hasOwn(SAMBUNG, pihak) && !kirim) return halSambungan(SAMBUNG[pihak]);
  // tiga aplikasi LinkedIn pemilik, masing-masing dengan alamat kembalinya sendiri (pemilik, 30 Des 2026)
  const linked = !kirim && /^\/linked\/(axto|xaa|msdia)\/callback\/?$/.exec(p)?.[1];
  if (linked) return izin ? kembaliSosial(env, linked, u.searchParams) : halSambungan(SAMBUNG.linkedin);
  if (p.startsWith('/media/')) return await media(env, p) || new Response('Tidak ada', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  if (p === '/lihat' && kirim) return lihat(req, env, ctx);
  if (p === '/kunci-portal.json' && !kirim) return (await import('./situs-artikel.js')).kunciPortal(env); // kunci umum untuk panggilan ke portal website artikel
  if (p === '/arah.json' && !kirim) return (await import('./arah.js')).arahJson(env); // direct link yang sedang menyala
  if (p === '/api/kabar') return (await import('./kabar.js')).langganan(req, env);
  if (p.startsWith('/api/karya/')) return (await import('./karya.js')).layanan(req, env, ctx, p, u);
  if (p.length > 1 && p.endsWith('/')) return pindah(p.replace(/\/+$/, '') + u.search || '/');
  env = { ...env, cfg: await pengaturan(env) };
  // p menjadi alamat Indonesianya; kata dalam bahasa pembaca, kata Indonesia (tautan lama), dan kode berita semuanya dikenali
  const bs = bahasaDari(p), minta = p, x = indo(bs, bs ? p.slice(3) || '/' : p); if (!x) return H.hilang(env, asal, '/', bs); if (bs) p = x.j;
  env.siap = await bahasaSiap(env);
  if (bs && !kirim && !/^\/(?:berita|topik)\/./.test(p) && al(bs, p) !== bakukan(minta)) return pindah(al(bs, p) + u.search);
  if (p.startsWith('/milik/') && !bs) return await (await import('./karya-hal.js')).milik(env, asal, p, u) || H.hilang(env, asal, '/', bs);
  if (p.startsWith('/nft/') && !bs) { const r = await (await import('./karya.js')).metadata(env, asal, p.slice(5).replace(/\.json$/, '')); return r || json(null, 404); }
  if (p === '/polling') return kirim ? pilih(req, env, bs) : pindah(al(bs, '/'), 303);
  if (p === '/lapor') return kirim ? lapor(req, env, ctx, asal, u) : diCDN(await H.borangLapor(env, asal, u), 3600);
  if (p.startsWith('/kiriman/') && !kirim) return await (await import('./meja.js')).halKeadaan(env, asal, p.slice(9), bs) || H.hilang(env, asal, p, bs);
  if (kirim) return new Response('Tidak ada', { status: 404 });
  if (p === '/') return diCDN(await H.beranda(env, asal, bs), 60);
  if (p === '/search') return pindah(`${al(bs, '/cari')}${u.search}`);
  const segar = { 'cache-control': 'public, max-age=120, stale-while-revalidate=600, stale-if-error=86400' };
  if (p === '/putaran.json') return json(await H.putaranJson(env, bs), 200, segar);
  if (p === '/kabar.json') { const x = await (await import('./kabar.js')).kabarKini(env, asal, bs); return json(x || {}, 200, { 'cache-control': 'public, max-age=20' }); }
  if (p.startsWith('/sponsor/') && !bs) return await sponsor(env, ctx, p.slice(9), mesinCari(req)) || H.hilang(env, asal, '/', bs);
  if (p === '/cari.json') return diCDN(json(await H.cariJson(env, bs), 200, segar), 300);
  if (p === '/unduh/media-bahari.apk' && !bs) return unduhan(env);
  const f = /\.(?:xml|json|txt|webmanifest)$/.test(p) && await umpan(env, asal, p, bs); if (f) return diCDN(f, umurUmpan(p));
  if (/^\/[0-9a-f]{32}\.txt$/.test(p) && siap(env)) { const k = await kunciIndeks(env); if (p === `/${k}.txt`) return new Response(k, { headers: { 'content-type': 'text/plain' } }); }
  let r = null;
  const kanal = env.cfg.cats.find((c) => `/${slugify(c)}` === p), [, a, s] = /^\/([a-z-]+)\/([^/]+)$/.exec(p) || [];
  if (kanal) r = await H.halKanal(env, asal, u, kanal, bs);
  else if (a === 'berita') {
    if (!x.kode && slugify(s) !== s) return pindah(al(bs, `/berita/${slugify(bs ? s : decodeURIComponent(s))}`));
    const slug = x.kode ? await dariKode(env, x.kode) : s; r = slug && await H.halBerita(env, asal, slug, bs, minta);
    if (!r && slug) {
      const y = await satu(env, slug), g = y && !tayang(y) && y.ke ? await satu(env, y.ke) : null;
      if (g && tayang(g)) return pindah(alBerita(bs, g.slug)); // salinan ganda yang ditarik: ke berita yang dipertahankan
      if (bs && y && tayang(y)) r = await H.belumAda(env, asal, y, bs); // belum diterjemahkan ke bahasa ini: bahasa halaman tidak pernah berganti sendiri, pembaca yang memilih
    }
    r ||= await H.takAda(env, asal, slug || slugify(decodeURIComponent(s)), bs);
  } else if (a === 'topik') { const t = x.topik ? await dariTopik(env, bs, x.topik) : slugify(s); r = t && await H.halTopik(env, asal, u, t, bs, minta); }
  else if (a === 'penulis') r = await H.penulis(env, asal, u, slugify(s), bs);
  else if (a === 'indeks') r = s === tgl(0, 'iso') ? pindah(al(bs, '/indeks'), 302) : await H.indeks(env, asal, s, bs);
  else if (a === 'video') r = /^[\w-]{11}$/.test(s) ? await H.halVideo(env, asal, u, s, bs) : null;
  else if (p === '/video') r = await H.halVideo(env, asal, u, '', bs);
  else if (p === '/karya') r = await (await import('./karya-hal.js')).galeriKarya(env, asal, u, bs);
  else if (a === 'karya') r = await (await import('./karya-hal.js')).halKarya(env, asal, s, bs);
  else if (Object.hasOwn(TETAP, p.slice(1)) || halTambahan(env.cfg).some((x) => `/${x[0]}` === p)) r = await H.halTetap(env, asal, p.slice(1), bs);
  else if (p === '/dunia') r = await H.dunia(env, asal, bs);
  else if (a === 'dunia') r = await H.halKawasan(env, asal, u, s, bs);
  else if (p === '/topik') r = await H.semuaTopik(env, asal, bs);
  else if (p === '/indeks') r = await H.indeks(env, asal, '', bs);
  else if (p === '/terpopuler') r = await H.terpopuler(env, asal, bs);
  else if (p === '/info-bahari') r = await H.infoBahari(env, asal, bs);
  else if (p === '/cari') r = await H.cari(env, asal, u, bs);
  else if (p === '/galeri') r = await H.galeri(env, asal, bs);
  else if (p === '/aplikasi') r = await H.aplikasi(env, asal, bs);
  else if (p === '/tersimpan') r = H.tersimpan(env, asal, bs);
  else if (p === '/rangkuman') r = await H.rangkuman(env, asal, bs);
  else if (p === '/info-harian') r = await H.infoHarian(env, asal, bs);
  else if (p === '/offline') r = H.luring(env, asal, bs);
  if (!r && Object.hasOwn(LAZIM, p.slice(1))) return pindah(al(bs, `/${LAZIM[p.slice(1)]}`));
  // umur salinan CDN menurut jenis halamannya; berita mengatur umurnya sendiri menurut tanggalnya
  if (r && r.status === 200 && a !== 'berita') diCDN(r, kanal ? (u.search ? 600 : 120) : p === '/cari' && u.search ? 300 : a === 'indeks' ? 3600 : UMUR[p] || UMUR[`/${a}`] || 3600);
  return r || diCDN(await H.hilang(env, asal, p, bs), 120);
}
/** Umpan dan peta situs: yang hari ini cepat berubah, peta hari-hari lama tidak. */
const umurUmpan = (p) => (/^\/(?:feed|news-sitemap)/.test(p) ? 300 : /^\/(?:robots|ads)\.txt$|webmanifest$|opensearch/.test(p) ? 3600 : /^\/sitemap-berita-/.test(p) && !p.includes(tgl(0, 'iso')) ? 21600 : 900);
/** Umur salinan CDN per halaman dalam detik; yang tidak disebut: sejam. */
const UMUR = { '/indeks': 60, '/terpopuler': 600, '/info-bahari': 300, '/info-harian': 600, '/video': 600, '/karya': 180, '/rangkuman': 300, '/dunia': 900, '/topik': 900, '/penulis': 900, '/galeri': 900 };

/** Halaman sebentar bila terjadi galat, dalam bahasa alamatnya. */
const MAAF = {
  '': ['Sebentar, ya', 'Halamannya sedang disegarkan dan akan terbuka lagi dalam beberapa detik.', 'Ke beranda'], en: ['One moment, please', 'The page is being refreshed and will open again in a few seconds.', 'Go to the front page'],
  zh: ['请稍候', '页面正在刷新，几秒后将重新打开。', '返回首页'], es: ['Un momento, por favor', 'La página se está actualizando y se abrirá de nuevo en unos segundos.', 'Ir a la portada'],
  ar: ['لحظة من فضلك', 'يجري تحديث الصفحة وستُفتح من جديد بعد بضع ثوانٍ.', 'إلى الصفحة الرئيسية'], hi: ['एक क्षण', 'यह पृष्ठ ताज़ा हो रहा है और कुछ सेकंड में फिर खुलेगा।', 'मुखपृष्ठ पर जाएँ'],
};

export default {
  async fetch(req, env, ctx) {
    try { return await jawab(req, env, ctx); } catch (e) {
      console.error(req.method, new URL(req.url).pathname.slice(0, 40), e?.message);
      // penyimpanan data sedang gagal: salinan statis dari pemasangan terakhir (potret.mjs), supaya beritanya tetap terbaca
      const a = new URL(req.url); if (req.method === 'GET' && env.ASSETS && !SANDI.test(a.pathname) && !a.pathname.startsWith('/api/')) { const r = await env.ASSETS.fetch(new Request(a.origin + a.pathname, { headers: { accept: 'text/html' } })).catch(() => null); if (r?.status === 200) return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'text/html;charset=utf-8', 'cache-control': 'public, max-age=30, stale-if-error=86400', 'x-content-type-options': 'nosniff' } }); }
      // 5xx: CDN tetap menyajikan salinan terakhir halamannya (stale-if-error)
      const bs = bahasaDari(a.pathname), [h, t, k] = MAAF[bs];
      return new Response(`<!doctype html><html lang="${bs || 'id'}"${bs === 'ar' ? ' dir="rtl"' : ''}><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="8"><title>Media Bahari</title><body style="font:17px/1.6 system-ui;margin:18vh auto;max-width:460px;padding:0 24px;color:#0b2a5b"><h1>${h}</h1><p>${t}</p><p><a href="${al(bs, '/')}">${k}</a></p>`, { status: 503, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'retry-after': '20', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff' } });
    }
  },
};
