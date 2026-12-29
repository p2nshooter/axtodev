/**
 * Karya asli (NFT 1/1) dari sisi mesin, dijalankan rawat.mjs. Situs hanya membaca hasilnya; tidak ada yang perlu ditekan siapa pun.
 *
 *   tandai      gambar yang tayang sebelum tanda air ada: lukisan bersihnya disalin dulu ke berkas tertutup asli/ dan dicocokkan sidiknya,
 *               baru versi situsnya diberi tanda air mediabahari.id
 *   daftarkan   setiap gambar dan film yang sudah tayang menjadi satu karya; harganya menurut keunikan rupa, kelangkaan, dan ramainya
 *   pesanan     karya yang sudah dibeli: edisi cetak 4 kali lebih besar; film bersihnya dikerjakan mesin-video (jenis: bersih)
 *
 *   mesin/karya.json   { h: { nama berkas: sidik rupa 256 bit } }, pembanding keunikan karya berikutnya
 */
import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { berkasDari, duka } from './src/karya.js';

const AIR = new URL('./aset/tanda-air.png', import.meta.url).pathname, sha = (b) => createHash('sha256').update(b).digest('hex');
/** Sidik rupa: arah terang-gelap 16 x 16 petak, tidak berubah oleh ukuran atau mutu berkas. */
export async function rupa(sharp, b) { const d = await sharp(b).resize(17, 16, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer(), n = d.length / 272; let s = ''; for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) s += d[(y * 17 + x) * n] > d[(y * 17 + x + 1) * n] ? 1 : 0; return BigInt(`0b${s}`).toString(16).padStart(64, '0'); }
const jarak = (a, b) => { let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`), n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; };
/** 0 sampai 1: seberapa jauh rupanya dari karya lain yang paling mirip. Dua gambar yang tidak berhubungan berbeda sekitar setengah petaknya. */
export const unik = (h, lain) => Math.min(1, lain.reduce((n, x) => Math.min(n, jarak(h, x)), 128) / 120);
/** US$ 100.000 sampai US$ 10 juta, dibulatkan ke dua angka depan. Keunikan di bawah 70% tidak menambah harga. */
export function harga({ u, langka, ramai }) { const n = Math.min(1, Math.max(0, 0.45 * Math.max(0, (u - 0.7) / 0.3) + 0.25 * langka + 0.3 * ramai)), h = 1e5 * 100 ** (n ** 2.2), p = 10 ** (Math.floor(Math.log10(h)) - 1); return Math.round(h / p) * p; }
/** Tanda air kecil di pojok kanan bawah, ukuran dan letaknya sama dengan mesin-berita/lukis.py (tandai). */
export async function beriAir(sharp, b, w, h) {
  const l = Math.round(w * (w > 700 ? 0.165 : 0.27)), a = await sharp(AIR).ensureAlpha().resize(l).linear([1, 1, 1, 0.86], [0, 0, 0, 0]).png().toBuffer({ resolveWithObject: true }), tepi = Math.round(w * 0.012);
  return sharp(await sharp(b).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).composite([{ input: a.data, left: w - l - tepi, top: h - a.info.height - tepi }]).png().toBuffer());
}

export function karyaAsli(P) {
  const { api, taruh, baca, berkas, objek, antre, tayang, hitungan, kering } = P;
  const daftarM = async () => new Set((await objek('m/')).map(([k]) => k)), daftarA = async () => new Set((await objek('asli/')).map(([k]) => k)), punyaMesin = (a) => a.ai && !a.fo && berkasDari(a.i);
  /** Semua gambar sebuah berita: yang utama dan adegan berikutnya (…-1, …-2). */
  const gambar = (a, m) => { const n = berkasDari(a.i), d = /^(.+)-1$/.exec(n)?.[1]; return [n, ...(d ? [`${d}-2`, `${d}-3`] : [])].filter((x) => m.has(`${x}.webp`)); };
  const muat = async () => (await import('sharp')).default;

  async function tandai() {
    const [m, asli] = await Promise.all([daftarM(), daftarA()]), kerja = [...new Set(P.semua.filter(punyaMesin).flatMap((a) => gambar(a, m)))].filter((n) => !asli.has(`${n}.webp`));
    if (!kerja.length) return 'semua gambar sudah bertanda air'; if (kering) return `${kerja.length} gambar perlu tanda air (tidak dikerjakan)`;
    const sharp = await muat(); let n = 0, gagal = 0;
    await antre(kerja.slice(0, 300), 4, async (x) => {
      try {
        const b = await berkas(`m/${x}.webp`); await taruh(`asli/${x}.webp`, b); if (sha(await berkas(`asli/${x}.webp`)) !== sha(b)) throw new Error('salinan bersihnya tidak sama');
        const { width: w = 1200, height: h = 675 } = await sharp(b).metadata();
        await taruh(`m/${x}.webp`, await (await beriAir(sharp, b, w, h)).webp({ quality: 82, effort: 6 }).toBuffer()); await taruh(`m/${x}-k.webp`, await (await beriAir(sharp, b, 400, 225)).webp({ quality: 76, effort: 6 }).toBuffer());
        await taruh(`m/${x}-og.jpg`, await (await beriAir(sharp, b, 1200, 675)).jpeg({ quality: 85, progressive: true }).toBuffer()); n += 1;
      } catch (e) { gagal += 1; console.log(`  tanda air ${x.slice(0, 50)}: ${String(e.message).slice(0, 80)}`); }
    });
    return `${n} gambar lama diberi tanda air${gagal ? `, ${gagal} gagal` : ''}`;
  }

  async function daftarkan() {
    const [m, asli, d0, simpanan, vid] = await Promise.all([daftarM(), daftarA(), baca('idx/nft.json'), baca('mesin/karya.json'), baca('video/daftar.json')]), d = d0?.a || [], ada = new Set(d.map((x) => x[2])), tertua = d.length > 880 ? d.at(-1)[5] : '', H = simpanan?.h || {}, live = P.semua.filter(tayang), slug = new Map(live.map((a) => [a.slug, a]));
    const calon = [
      ...live.filter(punyaMesin).flatMap((a) => gambar(a, m).filter((n) => asli.has(`${n}.webp`)).map((n) => ({ j: 'g', b: n, a, d: a.d, th: duka(a) }))),
      ...(vid?.a || []).filter((v) => asli.has(`video/${v.id}.json`) && asli.has(`video/${v.id}.ogg`)).map((v) => ({ j: 'v', b: `v-${v.id}`, a: slug.get(v.satu || v.b?.[0]), d: v.d, th: duka({ t: v.t, e: v.p ? v.e : '' }), v })).filter((x) => x.a),
    ].filter((x) => !ada.has(x.b) && x.d > tertua).sort((x, y) => x.d.localeCompare(y.d)).slice(0, 400);
    if (!calon.length) return `${d.length} karya, tidak ada yang baru`;
    const sharp = await muat(), kanal = {}; for (const x of d) if (x[1] === 'g') kanal[x[4]] = (kanal[x[4]] || 0) + 1; for (const x of calon) if (x.j === 'g') kanal[x.a.c] = (kanal[x.a.c] || 0) + 1;
    const terbanyak = Math.max(1, ...Object.values(kanal)), dibaca = Math.log1p(Math.max(1, ...live.map((a) => hitungan[a.slug] || 0))), l = [];
    await antre(calon, 6, async (x) => {
      try {
        if (x.j === 'g') { x.isi = await berkas(`asli/${x.b}.webp`); const i = await sharp(x.isi).metadata(); x.w = i.width; x.h = i.height; x.gbr = x.isi; }
        else { x.isi = await berkas(`asli/video/${x.v.id}.ogg`); [x.w, x.h] = x.v.p ? [1080, 1920] : [1920, 1080]; x.gbr = await berkas(`m/${(x.v.i || '').slice(7)}`).catch(() => null); }
        if (x.gbr) x.rp = await rupa(sharp, x.gbr); x.sha = sha(x.isi); x.siap = !!x.rp; delete x.isi; delete x.gbr;
      } catch (e) { console.log(`  karya ${x.b.slice(0, 50)}: ${String(e.message).slice(0, 80)}`); }
    });
    for (const x of calon.filter((y) => y.siap)) {   // urut dari yang terlama, jadi keunikan dibandingkan dengan karya yang lebih dulu ada
      const u = unik(x.rp, Object.entries(H).filter(([k]) => k !== x.b && (x.j === 'g' || !x.v.i?.includes(k))).map(([, v]) => v)), langka = x.j === 'v' ? 1 : 1 - (kanal[x.a.c] || 1) / (terbanyak * 1.15), ramai = x.th ? 0 : 0.6 * Math.min(1, (x.a.pn || 45) / 100) + 0.4 * Math.log1p(hitungan[x.a.slug] || 0) / dibaca;
      H[x.b] = x.rp; l.push({ j: x.j, b: x.b, s: x.a.slug, c: x.a.c, d: x.d, sha: x.sha, w: x.w, h: x.h, u: Math.round(u * 100), hr: harga({ u, langka, ramai }), ...(x.th ? { th: 1 } : {}) });
    }
    const hg = l.filter((x) => !x.th).map((x) => x.hr).sort((x, y) => x - y), rb = (n) => n.toLocaleString('id-ID'), ringkas = hg.length ? `harga US$ ${rb(hg[0])} sampai ${rb(hg.at(-1))}, tengah ${rb(hg[hg.length >> 1])}` : 'tanpa harga';
    if (kering) return `${l.length} karya siap dicatat (${l.filter((x) => x.j === 'v').length} film, ${l.filter((x) => x.th).length} tidak dijual), ${ringkas}, keunikan ${l.map((x) => x.u).sort((x, y) => x - y).join(' ')} (tidak dicatat)`;
    let n = 0; for (let i = 0; i < l.length; i += 20) { const r = await api({ act: 'karya', l: l.slice(i, i + 20) }); if (r.error) throw new Error(r.error); n += r.n; }
    await taruh('mesin/karya.json', JSON.stringify({ at: Date.now(), h: Object.fromEntries(Object.entries(H).slice(-3000)) }));
    return `${n} karya baru dicatat (${l.filter((x) => x.j === 'v').length} film, ${l.filter((x) => x.th).length} tidak dijual), ${ringkas}`;
  }

  async function pesanan() {
    const r = await api({ act: 'karya-cek' }), { l } = await api({ act: 'karya-pesanan' }), film = l.filter((x) => x.j === 'v').map((x) => x.b.slice(2)); let n = 0;
    if (kering) return `${l.length} pesanan menunggu`;
    for (const x of l.filter((y) => y.j === 'g')) { const sharp = await muat(), b = await berkas(`asli/${x.b}.webp`), { width } = await sharp(b).metadata(); await taruh(`asli/${x.b}-cetak.jpg`, await sharp(b).resize(width * 4, null, { kernel: 'lanczos3' }).sharpen({ sigma: 1.1, m1: 0.4, m2: 1.4 }).jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).withMetadata({ density: 300 }).toBuffer()); n += 1; }
    if (film.length && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `film=${film.filter((x) => /^[\w-]{11}$/.test(x)).join(' ')}\n`);
    return `${r.diperiksa || 0} pembelian diperiksa, ${r.terjual || 0} baru terjual, ${n} edisi cetak dibuat, ${film.length} film bersih diminta`;
  }
  return { tandai, daftarkan, pesanan };
}
