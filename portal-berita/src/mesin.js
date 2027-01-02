/**
 * Pintu mesin (mesin-berita/ dan rawat.mjs). Tandanya secret MESIN, tidak pernah dari kata sandi (kunci.js).
 *   list      berita terakhir, untuk menolak judul ganda          publish   terbitkan satu berita
 *   tarik     berita mesin kembali ke draf (ke: berita yang dipertahankan)  purge     hapus berita, selalu dengan cadangan di backup/
 *   indeks    daftar objek a/ v/ m/ c/ per lembar                 baca      isi satu objek
 *   lengkapi  ganti kanal, topik, bahasa, atau komentar berita    bersih    rapikan indeks depan dan catatan lama sesudah rawat
 *   kabari    IndexNow untuk berita yang baru tayang               bahasa    simpan satu terjemahan (es, ar, zh, hi)
 *   owner     ganti nama akun Owner; namanya datang dari masukan tertutup (atur.mjs), tidak pernah ada di repositori
 *   notifikasi  pilih berita terpenting dan kirim satu lembar notifikasi (kabar.js); { lanjut } hanya meneruskan
 *   koreksi   catatan koreksi di bawah berita dan di halaman Koreksi
 *   terbit    satu berita lengkap enam bahasa; kurang satu bahasa pun, tidak terbit (pemilik, 28 Des 2026)
 *   karya     karya 1/1 baru dari perawat · karya-pasang (alamat pencipta, masukan tertutup) · karya-cek · karya-pesanan
 *   sambung   simpan token sebuah kanal autopost · denyut   satu denyut autopost (sosial.js), cadangan bila jam Cloudflare diam
 *   tulis     satu permintaan ke model bahasa (pena.js) · kunci-ai   simpan semua kunci dari satu teks atau berkas · kunci-cek   jumlahnya, dan uji satu penyedia
 *   meja-daftar · meja-hasil · meja-sunting · meja-cabut   koreksi dan hak jawab pembaca (meja.js) untuk mesin-berita/meja.py
 *   situs-cek   berapa website artikel yang portalnya menjawab (situs-artikel.js)
 *   PUT /api/mesin/berkas?k=   simpan gambar atau berkas indeks langsung dari alirannya
 */
import { buangLama } from './pengunjung.js';
import { cut, ringkas, terpotong, slugify, topik, json } from './alat.js';
import { KODE } from './bahasa.js';
import { kode, slugU } from './alamat.js';
import { depan, daftar, tayang, pengaturan, koreksi, simpan, simpanBahasa, satu, pisah, key, lupakan, judulLain, CATS, LAIN } from './data.js';
import { tanda, kunciIndeks, mesinSah, sama } from './kunci.js';
import { kabari } from './umpan.js';
import { tambah, pasang, periksaJanji, pesanan } from './karya.js';
import { gantiNama } from './redaksi.js';
import { tulis, simpanTeks, simpanBerkas, daftarKunci, ujiKunci, daftarModel } from './pena.js';
import { tempelToken, tik, cekLinkedinBuffer, contohHalaman } from './sosial.js';
import { kawasan } from './kawasan.js';
import { kabarOtomatis, lanjutKabar } from './kabar.js';
import { pintuMeja, bersihkanMeja } from './meja.js';

const unb64 = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 1) u[i] = b.charCodeAt(i); return u; };
const BERKAS = /^(?:idx\/[\w/-]+\.json|info\/[\w-]+\.json|p\/(?:es|ar|zh|hi)\/[\w-]+\.json|unduh\/[\w-]+\.(?:json|apk)|populer\.json|video\/[\w-]+\.json|mesin\/[\w-]+\.json|asli\/[\w-]+\.(?:webp|jpg)|asli\/video\/[\w-]+\.(?:json|ogg|mp4)|film\/[\w-]{11}\.mp4|m\/[\w-]+\.(?:webp|jpe?g|png))$/;
const TIPE = { json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', apk: 'application/vnd.android.package-archive', ogg: 'audio/ogg', mp4: 'video/mp4' };

export async function mesin(req, env, ctx, u, asal) {
  if (!await mesinSah(env, req)) return json({ error: 'ditolak' }, 401);
  if (req.method === 'PUT' && u.pathname === '/api/mesin/berkas') {
    const k = u.searchParams.get('k') || ''; if (!BERKAS.test(k)) return json({ error: 'nama berkas' }, 400);
    await env.DATA.put(k, k.endsWith('.mp4') ? req.body : await req.arrayBuffer(), { httpMetadata: { contentType: TIPE[k.split('.').pop()] } }); lupakan(k);
    return json({ ok: true });
  }
  if (req.method === 'GET' && u.pathname === '/api/mesin/berkas') { // gambar induk dan rekaman suara: hanya untuk mesin, tidak pernah tayang
    const k = u.searchParams.get('k') || '', o = /^asli\//.test(k) && BERKAS.test(k) ? await env.DATA.get(k) : null;
    return o ? new Response(o.body, { headers: { 'content-type': TIPE[k.split('.').pop()], 'cache-control': 'private, no-store' } }) : json({ error: 'tidak ada' }, 404);
  }
  if (req.method !== 'POST' || u.pathname !== '/api/mesin') return json({ error: 'tidak ada' }, 404);
  const b = await req.json();
  if (b.act === 'sandi') return json({ ok: true, cocok: sama(b.h, await tanda(env, 'sandi-cek')) });   // ops/jam.mjs: kata sandi di GitHub sudah terpasang di situs?
  if (b.act === 'list') {
    const d = await depan(env, 0), m = new Map(d.a.map((a) => [a.slug, a]));
    for (const a of await daftar(env, 'cari', () => true)) if (!m.has(a.slug)) m.set(a.slug, a);
    return json([...m.values()].map(({ t, e, t_en, u: s, slug, s: st, ai, tarik, c, d: tg }) => ({ t, e, t_en, u: s, slug, s: st, ai, tarik, c, d: tg })));
  }
  if (b.act === 'tarik') { // berita mesin (ai) kembali ke draf, tidak dihapus
    const a = await satu(env, String(b.slug || '')); if (!a) return json({ error: 'tidak ada' }, 404);
    if (!a.ai) return json({ error: 'bukan berita mesin' }, 403);
    const [m, isi] = pisah(a), g = b.ke && slugify(String(b.ke)) !== a.slug ? await satu(env, String(b.ke)) : null; if (b.ke && (!g || g.s !== 'published')) return json({ error: 'berita penggantinya tidak tayang' }, 409);
    m.s = 'draft'; m.tarik = 1; // ditandai: mesin boleh menulis ulang peristiwanya dengan benar
    if (g) m.ke = g.slug; // salinan ganda: alamatnya mengantar pembaca ke berita yang dipertahankan, dan di sana tercatat sebagai koreksi
    const ok = !!await simpan(env, a.slug, m, isi, { etagMatches: a.etag }); return json({ ok, ...(ok && g ? { ke: g.slug, koreksi: await koreksi(env, g.slug, { j: 'tarik' }) } : {}) });
  }
  if (b.act === 'purge') {
    const tg = `backup/${new Date().toISOString().slice(0, 10)}/`;
    const salin = async (k) => { const o = await env.DATA.get(k); if (!o) return ''; const isi = await o.arrayBuffer(); await env.DATA.put(tg + k, isi, { httpMetadata: o.httpMetadata, customMetadata: o.customMetadata }); await env.DATA.delete(k); return k.startsWith('a/') ? new TextDecoder().decode(isi) : ''; };
    let dihapus = 0;
    for (const prefix of ['a/', 'v/']) for (const { key: k } of (await env.DATA.list({ prefix, limit: 40 })).objects) {
      const isi = await salin(k); dihapus += 1;
      if (prefix === 'a/') for (const f of new Set([...isi.matchAll(/\/media\/([\w.-]+)/g)].map((x) => x[1]))) await salin(`m/${f}`);
    }
    await env.DATA.delete('idx/depan.json'); lupakan('idx/depan.json');
    return json({ dihapus });
  }
  if (b.act === 'terbit') {
    const a = b.article || {}, B = b.bahasa || {}, tg = (a.tg || []).map((x) => cut(x, 60)).filter(Boolean).slice(0, 4), nama = (x) => (x?.tn || []).map((y) => cut(y, 60)).filter(Boolean);
    const lengkap = (x, k) => cut(x?.t, 160).length > (k === 'zh' ? 5 : 11) && cut(x?.e, 260).length > (k === 'zh' ? 9 : 24) && String(x?.body || '').length > (k === 'zh' ? 700 : 2000) && nama(x).length === tg.length;
    const kurang = [...(lengkap({ ...a, tn: tg }, '') ? [] : ['id']), ...KODE.filter((k) => !lengkap(B[k], k))]; if (kurang.length) return json({ error: 'belum lengkap', kurang }, 400);
    for (const [n, data] of Object.entries(b.images || {})) if (/^[\w-]+\.(?:webp|jpg)$/.test(n)) await env.DATA.put(`m/${n}`, unb64(data), { httpMetadata: { contentType: TIPE[n.split('.').pop()] } });
    const m = { t: cut(a.t, 150), c: cut(a.c, 40) || CATS[0], e: ringkas(a.e, 250), i: /^\/media\/[\w.-]+$/.test(a.i) ? a.i : '', s: a.s === 'review' ? 'review' : 'published', by: 'Redaksi AI', d: new Date().toISOString(), t_en: cut(B.en.t, 150), e_en: ringkas(B.en.e, 250), tg, tn_en: nama(B.en), bh: [...LAIN], u: cut(a.refs?.[0]?.u, 300), ai: 1, ...(a.ck ? { ck: 1 } : {}), ...(a.pn > 0 ? { pn: Math.round(a.pn) } : {}) }, dasar = slugify(m.t).slice(0, 74); m.kw = kawasan(m);
    const ada = await satu(env, dasar); if (ada && ada.s === 'published' && !ada.tarik) return json({ error: 'berita dengan judul ini sudah tayang' }, 409); // dulu menjadi salinan berakhiran -2
    for (let n = 1; n < 6; n += 1) {
      const slug = n === 1 ? dasar : `${dasar}-${n}`; if (await env.DATA.head(key(slug))) continue;
      // terjemahan dulu, induknya terakhir: begitu beritanya terlihat, keenam bahasanya sudah ada
      let ok = true; for (const g of LAIN) ok = ok && await simpanBahasa(env, g, slug, { t: cut(B[g].t, 160), e: ringkas(B[g].e, 260), tn: nama(B[g]) }, cut(B[g].body, 6e4));
      if (ok && await simpan(env, slug, m, { body: a.body, body_en: B.en.body, refs: a.refs, jl: Object.fromEntries(LAIN.map((g) => [g, slugU(B[g].t, g)])) }, new Headers({ 'if-none-match': '*' }))) { ctx.waitUntil(kunciIndeks(env).then((k) => kabari(env, asal, k, { ...m, slug }))); return json({ slug }); }
      if (!ok) return json({ error: 'terjemahan tidak tersimpan' }, 503);
    }
    return json({ error: 'judul sudah dipakai' }, 409);
  }
  if (b.act === 'publish') {
    for (const [nama, data] of Object.entries(b.images || {})) if (/^[\w-]+\.(?:webp|jpg)$/.test(nama)) await env.DATA.put(`m/${nama}`, unb64(data), { httpMetadata: { contentType: TIPE[nama.split('.').pop()] } });
    const a = b.article, m = { t: cut(a.t, 150), c: cut(a.c, 40) || CATS[0], e: ringkas(a.e, 250), i: /^\/media\/[\w.-]+$/.test(a.i) ? a.i : '', s: a.s === 'published' ? 'published' : 'review', by: 'Redaksi AI', d: new Date().toISOString(), t_en: cut(a.t_en, 150), e_en: ringkas(a.e_en, 250), u: cut(a.refs?.[0]?.u, 300), ai: 1, ...(a.pn > 0 ? { pn: Math.round(a.pn) } : {}) };
    m.tg = topik(m, String(a.body || '')); m.kw = kawasan(m);
    const dasar = slugify(m.t).slice(0, 74);
    for (let n = 1; n < 6; n += 1) {
      const slug = n === 1 ? dasar : `${dasar}-${n}`;
      if (await simpan(env, slug, m, { body: a.body, body_en: a.body_en, refs: a.refs }, new Headers({ 'if-none-match': '*' }))) { ctx.waitUntil(kunciIndeks(env).then((k) => kabari(env, asal, k, { ...m, slug }))); return json({ slug }); }
    }
    return json({ error: 'judul sudah dipakai' }, 409);
  }
  if (b.act === 'indeks' && /^(?:a|v|vn|m|c|s|asli|nft\/k|b\/(?:es|ar|zh|hi))\/$/.test(b.prefix)) {
    const r = await env.DATA.list({ prefix: b.prefix, cursor: b.cursor || undefined, limit: /^(?:m|asli|nft\/k)\/$/.test(b.prefix) ? 1000 : 500, include: ['customMetadata'] });
    return json({ k: r.objects.map((o) => [o.key.slice(b.prefix.length), o.customMetadata?.m ?? o.customMetadata?.n ?? o.customMetadata?.p ?? o.size]), cursor: r.truncated ? r.cursor : null });
  }
  if (b.act === 'baca' && /^(?:a\/[\w-]+\.json|p\/(?:(?:es|ar|zh|hi)\/)?[\w-]+\.json|b\/(?:es|ar|zh|hi)\/[\w-]+\.json|unduh\/[\w-]+\.json|c\/[\w./-]+|idx\/[\w/-]+\.json|(?:info|mesin)\/[\w-]+\.json|pos\/(?:keadaan|log)\.json|(?:asli\/)?video\/[\w-]+\.json|populer\.json|cfg\.json)$/.test(b.k)) { const o = await env.DATA.get(b.k); return o ? new Response(o.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : json(null, 404); }
  if (b.act === 'lengkapi') {
    const a = await satu(env, String(b.slug || '')); if (!a) return json({ error: 'tidak ada' }, 404);
    const [m, isi] = pisah(a);
    if (Array.isArray(b.tg)) m.tg = b.tg.map((x) => cut(x, 60)).filter(Boolean).slice(0, 4); else if (!Array.isArray(m.tg)) m.tg = topik(m, String(a.body || ''));
    if (b.c) m.c = cut(b.c, 40);
    m.e = ringkas(m.e, 250); if (m.e_en) m.e_en = ringkas(m.e_en, 250);
    for (const g of b.e || []) if (LAIN.includes(g)) { const o = await env.DATA.get(`b/${g}/${a.slug}.json`), x = o && await o.json(); if (x && terpotong(x.e, 260)) { const { body, ...y } = x; await simpanBahasa(env, g, a.slug, { ...y, e: ringkas(x.e, 260) }, body); } }
    m.kw = kawasan(m);
    if (Array.isArray(b.bh)) {
      m.bh = [...new Set([...(m.bh || []), ...b.bh])].filter((k) => LAIN.includes(k));
      // judul setiap bahasa menjadi alamatnya; kode beritanya dicatat untuk berita dari sebelum alamat berbahasa ada
      isi.jl = await judulLain(env, a.slug, m.bh); await env.DATA.put(`s/${kode(a.slug)}`, '', { customMetadata: { p: a.slug } });
    }
    if (Array.isArray(b.tn_en) && b.tn_en.length === m.tg?.length) m.tn_en = b.tn_en.map((x) => cut(x, 60));
    if (Number.isFinite(b.pn)) m.pn = Math.round(b.pn);
    if (b.t_en && b.body_en && !a.body_en) { m.t_en = cut(b.t_en, 150); m.e_en = ringkas(b.e_en, 250); isi.body_en = cut(b.body_en, 6e4); }
    if (Array.isArray(b.kom)) isi.kom = b.kom.slice(0, 200).map((x) => ({ name: cut(x.name, 60), text: cut(x.text, 1000), d: cut(x.d, 30) }));
    return json({ ok: !!await simpan(env, a.slug, m, isi, { etagMatches: a.etag }), tg: m.tg, kw: m.kw });
  }
  if (b.act === 'bahasa' && LAIN.includes(b.bs)) {
    const s = slugify(b.slug), m = { t: cut(b.t, 160), e: ringkas(b.e, 260), ...(Array.isArray(b.tn) && b.tn.length ? { tn: b.tn.slice(0, 4).map((x) => cut(x, 60)) } : {}) }, isi = cut(b.body, 6e4); if (!s || m.t.length < 4 || isi.length < 300) return json({ error: 'isi kurang' }, 400);
    return json({ ok: await simpanBahasa(env, b.bs, s, m, isi) });
  }
  if (b.act === 'notifikasi') return json({ ok: true, slug: b.lanjut ? '' : await kabarOtomatis({ ...env, cfg: await pengaturan(env) }), ...await lanjutKabar(env, asal) });
  if (b.act === 'koreksi') return json({ ok: await koreksi(env, String(b.slug || ''), { j: cut(b.j, 10), b: Array.isArray(b.b) ? b.b : [], t: cut(b.t, 400), t_en: cut(b.t_en, 400) }) });
  if (b.act === 'tulis') return tulis(env, b);
  if (String(b.act).startsWith('meja-')) return json(await pintuMeja(env, b));
  if (b.act === 'sambung') { const r = await tempelToken(env, String(b.k || ''), b.token); return json(r.galat ? { error: r.galat } : { ok: true }, r.galat ? 400 : 200); }
  if (b.act === 'denyut') return json({ ok: true, ...await tik(env, asal) });
  if (b.act === 'contoh-halaman') return json({ ok: true, ...await contohHalaman(env, asal) });
  if (b.act === 'li-buffer') return json({ ok: true, ...await cekLinkedinBuffer(env) });
  if (b.act === 'kunci-ai') return json(b.berkas ? await simpanBerkas(env, b.nama, await new Response(new Blob([unb64(b.berkas)]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), b.asal) : await simpanTeks(env, b.k, b.asal, b.bebas === true));
  if (b.act === 'model') return json({ ok: true, m: await daftarModel(env) });
  if (b.act === 'situs-cek') return json({ ok: true, situs: await (await import('./situs-artikel.js')).cekSitus(env) });
  if (b.act === 'kunci-cek') { const d = await daftarKunci(env), uji = b.uji ? await ujiKunci(env, String(b.uji)) : undefined; return json({ ok: true, uji, kunci: Object.fromEntries(Object.entries(uji ? await daftarKunci(env) : d).map(([p, l]) => [p, { jumlah: l.length, ditolak: l.filter((x) => x.m).length, hidup: l.filter((x) => x.u && !x.m).length }])) }); }
  if (b.act === 'karya') return json(await tambah(env, b.l || []));
  if (b.act === 'karya-pasang') return json(await pasang(env, String(b.alamat || '')));
  if (b.act === 'karya-cek') return json(await periksaJanji(env, ctx));
  if (b.act === 'karya-pesanan') return json(await pesanan(env));
  if (b.act === 'owner') {
    const o = await env.DATA.get('users.json'), akun = o ? await o.json() : {}, k = Object.keys(akun).filter((x) => akun[x].r === 'owner'), n = cut(b.nama, 60); if (k.length !== 1 || !n) return json({ error: `akun owner: ${k.length}` }, 409);
    return json({ ok: !!(await gantiNama(env, akun, k[0], n) && await env.DATA.put('users.json', JSON.stringify(akun), { onlyIf: { etagMatches: o.etag } })) });
  }
  if (b.act === 'kabari') { // berita yang baru tayang (termasuk yang terjadwal) ke IndexNow
    const l = (await depan(env)).a.filter((x) => tayang(x) && (b.slug || []).includes(x.slug)); if (!l.length) return json({ ok: true, n: 0 });
    await kabari(env, asal, await kunciIndeks(env), ...l); return json({ ok: true, n: l.length });
  }
  // ops/denyut.mjs: berita yang berubah (depan.k) dan sidik pengaturan serta halaman tetap; bila sidiknya berganti, semua halaman disegarkan
  if (b.act === 'ubahan') { const [d, c, p] = await Promise.all([env.DATA.get('idx/depan.json'), env.DATA.head('cfg.json'), env.DATA.list({ prefix: 'p/', limit: 300 })]); return json({ k: d ? (await d.json()).k || {} : {}, c: `${c?.etag || ''}.${p.objects.map((x) => x.etag.slice(0, 6)).join('')}` }); }
  if (b.act === 'bersih') {
    await buangLama(env);
    // catatan kegiatan portal lebih tua dari 90 hari; kuncinya menurun menurut waktu, jadi yang tua ada di belakang
    const tua = (await env.DATA.list({ prefix: 'log/', startAfter: `log/${1e13 - (Date.now() - 7776e6)}`, limit: 500 })).objects.map((o) => o.key); if (tua.length) await env.DATA.delete(tua);
    const izin = (await env.DATA.list({ prefix: 'pos/izin/', limit: 500 })).objects.filter((o) => Date.now() - new Date(o.uploaded) > 864e5).map((o) => o.key); if (izin.length) await env.DATA.delete(izin); // tanda izin menyambungkan akun, berlaku 15 menit
    const film = (await env.DATA.list({ prefix: 'film/', limit: 500 })).objects.filter((o) => Date.now() - new Date(o.uploaded) > 6 * 864e5).map((o) => o.key); if (film.length) await env.DATA.delete(film); // salinan untuk media sosial; aslinya di YouTube
    const batas = `jaga/${new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10)}`, hitungan = (await env.DATA.list({ prefix: 'jaga/', limit: 1000 })).objects.map((x) => x.key).filter((k) => k < batas); if (hitungan.length) await env.DATA.delete(hitungan); // hitungan percobaan dan kiriman per hari
    await bersihkanMeja(env);
    const o = await env.DATA.get('idx/depan.json'); if (!o) return json({ ok: true });
    const d = await o.json(); for (const w of ['u', 'x']) for (const [k, v] of Object.entries(d[w])) if ((w === 'x' ? v : v._) < b.at) delete d[w][k];
    return json({ ok: !!await env.DATA.put('idx/depan.json', JSON.stringify(d), { onlyIf: { etagMatches: o.etag } }) });
  }
  return json({ error: 'perintah tidak dikenal' }, 400);
}
export { key };
