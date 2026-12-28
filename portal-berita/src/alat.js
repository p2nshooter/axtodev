/** Alat kecil bersama. Tanggal dihitung sendiri (WIB = UTC+7): Intl terlalu berat untuk batas 10 ms CPU paket gratis. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '');
export const cut = (v, n) => String(v ?? '').trim().slice(0, n);
export const ikon = (id, kelas = '') => `<svg class="i ${kelas}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

const ID = { h: 'Minggu Senin Selasa Rabu Kamis Jumat Sabtu'.split(' '), b: 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' '), p: 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' ') };
const EN = { h: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), b: 'January February March April May June July August September October November December'.split(' '), p: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ') };
export const wib = (d) => new Date((d ? Date.parse(d) : Date.now()) + 252e5);
const dua = (n) => String(n).padStart(2, '0');
/** gaya: penuh (hari + tanggal), panjang, pendek, jam, lengkap (tanggal + jam WIB), iso (YYYY-MM-DD). */
export function tgl(d, gaya = 'panjang', lang = 'id') {
  const w = wib(d), L = lang === 'en' ? EN : ID, t = `${w.getUTCDate()} ${L.b[w.getUTCMonth()]} ${w.getUTCFullYear()}`, jam = `${dua(w.getUTCHours())}${lang === 'en' ? ':' : '.'}${dua(w.getUTCMinutes())}`;
  if (gaya === 'penuh') return `${L.h[w.getUTCDay()]}, ${t}`;
  if (gaya === 'pendek') return `${w.getUTCDate()} ${L.p[w.getUTCMonth()]} ${w.getUTCFullYear()}`;
  if (gaya === 'jam') return jam;
  if (gaya === 'lengkap') return `${t}, ${jam} WIB`;
  if (gaya === 'iso') return w.toISOString().slice(0, 10);
  return t;
}
/** <time>; situs.js mengubahnya menjadi „12 menit lalu“ bila beritanya kurang dari sehari. */
export const waktu = (d, gaya = 'pendek', lang = 'id') => `<time datetime="${esc(new Date(d).toISOString())}" data-r>${tgl(d, gaya, lang)}</time>`;
export const menitBaca = (s) => Math.max(1, Math.round(String(s || '').split(/\s+/).length / 200));
/** Varian gambar buatan mesin/rawat: -k.webp (400 px, daftar) dan -og.jpg (JPEG, media sosial). Yang belum ada dijawab aslinya. */
export const varian = (i, v) => /^\/media\/[\w-]+\.\w+$/.test(i || '') ? i.replace(/\.\w+$/, v) : i;
export const json = (x, status = 200, h = {}) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...h } });

/* ── topik berita ── */
const UMUM = new Set('Pemerintah Presiden Menteri Menko Kepala Wakil Ketua Gubernur Bupati Wali Kota Kabupaten Provinsi Direktur Utama Badan Kementerian Dinas Polisi Polda Polres Korlantas Senin Selasa Rabu Kamis Jumat Sabtu Minggu Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember Indonesia Simak Mengapa Berikut Sementara Setelah Sejumlah Namun Menurut Tablet Survei Konser Tiga Dua Empat Lima Enam Natal Tahun Baru Rp KM Seksi Harga Upah Ilustrasi Foto Sumber Warga Program Kasus Para Seluruh Kapal Pasar Tarif Nilai Koalisi Emisi Serangan Kecelakaan Gangguan Pelabuhan'.split(' '));
/** Nama diri (orang, tempat, lembaga, klub) dari ringkasan, paling banyak empat. Dengan isi beritanya, hanya yang benar-benar sering disebut. */
export function topik(a, isi = '') {
  const out = [];
  for (const kal of String(a.e || '').split(/(?<=[.!?])\s+/)) for (const m of kal.matchAll(/\p{Lu}[\p{L}\d.’'-]*(?:\s+\p{Lu}[\p{L}\d.’'-]*)*/gu)) {
    const k = m[0].split(/\s+/).map((w) => w.replace(/[.’'-]+$/, ''));
    // kata pembuka kalimat hanya ikut bila memang nama diri: juga tertulis kapital di tengah kalimat isi beritanya
    if (m.index === 0 && k.length > 1 && isi && !/^\p{Lu}{2,}$/u.test(k[0]) && !new RegExp(`[a-z,] ${k[0].replace(/[^\p{L}\d]/gu, '.')}`, 'u').test(isi)) k.shift();
    while (k.length && UMUM.has(k[0])) k.shift();
    while (k.length && UMUM.has(k.at(-1))) k.pop();
    if (!k.length || k.length > 4 || (m.index === 0 && k.length === 1 && !/^\p{Lu}{2,}$/u.test(k[0])) || k.join('').length < 3) continue;
    const t = k.join(' '), n = isi ? isi.split(t).length - 1 : 1;
    if (n && !out.some((x) => x.t.includes(t) || t.includes(x.t))) out.push({ t, n });
  }
  return out.sort((x, y) => y.n - x.n).slice(0, 4).map((x) => x.t);
}
/** Topik yang tersimpan di berita; berita lama yang belum punya dihitung dari ringkasannya. */
export const topikDari = (a) => Array.isArray(a.tg) ? a.tg : topik(a);
