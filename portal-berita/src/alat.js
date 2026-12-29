/** Alat kecil bersama. Tanggal dihitung sendiri (WIB = UTC+7): Intl terlalu berat untuk batas 10 ms CPU paket gratis. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '');
export const cut = (v, n) => String(v ?? '').trim().slice(0, n);
/** Ringkasan yang melewati n huruf: berhenti di akhir kalimat, atau di akhir kata dengan elipsis; tidak pernah di tengah kata. */
const HENTI = /[.!?…。！？।؟]["”’»)）]*(?=\s|$)|[。！？]["”’»)）]*/g;
export const terpotong = (v, n) => { const s = String(v ?? '').trim(); return s.length > n || (s.length > n - 3 && !/[.!?…。！？।؟]["”’»)）]*$/.test(s)); };
export function ringkas(v, n) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (!terpotong(s, n)) return s;
  const i = Math.max(0, ...[...s.matchAll(HENTI)].map((x) => x.index + x[0].length).filter((x) => x <= n)); if (i >= n * 0.4) return s.slice(0, i);
  const p = s.slice(0, n - 1); return `${(/\s/.test(p) ? p.replace(/\s+\S*$/, '') : p).replace(/[\s,;:–-]+$/, '')}…`;
}
export const ikon = (id, kelas = '') => `<svg class="i ${kelas}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/** Nama hari, bulan, dan bulan pendek setiap bahasa. */
const W = {
  id: ['Minggu Senin Selasa Rabu Kamis Jumat Sabtu', 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember', 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'],
  en: ['Sunday Monday Tuesday Wednesday Thursday Friday Saturday', 'January February March April May June July August September October November December', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'],
  es: ['domingo lunes martes miércoles jueves viernes sábado', 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre', 'ene feb mar abr may jun jul ago sep oct nov dic'],
  ar: ['الأحد الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت', 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر', 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'],
  hi: ['रविवार सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार', 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर', 'जन॰ फ़र॰ मार्च अप्रैल मई जून जुल॰ अग॰ सित॰ अक्टू॰ नव॰ दिस॰'],
};
for (const k of Object.keys(W)) W[k] = W[k].map((x) => x.split(' '));
/** Pengalihan; yang tetap (301) boleh diingat peramban satu jam. */
export const pindah = (l, s = 301) => new Response(null, { status: s, headers: { location: l, 'cache-control': s === 301 ? 'public, max-age=3600' : 'no-store' } });

export const wib = (d) => new Date((d ? Date.parse(d) : Date.now()) + 252e5);
const dua = (n) => String(n).padStart(2, '0');
/** gaya: penuh (hari + tanggal), panjang, pendek, jam, lengkap (tanggal + jam WIB), iso (YYYY-MM-DD). */
export function tgl(d, gaya = 'panjang', lang = 'id') {
  const w = wib(d), h = w.getUTCDate(), b = w.getUTCMonth(), th = w.getUTCFullYear(), zh = lang === 'zh', L = W[lang] || W.en, jam = `${dua(w.getUTCHours())}${lang === 'id' ? '.' : ':'}${dua(w.getUTCMinutes())}`;
  if (gaya === 'iso') return w.toISOString().slice(0, 10);
  if (gaya === 'jam') return jam;
  if (gaya === 'pendek') return zh ? `${th}年${b + 1}月${h}日` : `${h} ${L[2][b]} ${th}`;
  const t = zh ? `${th}年${b + 1}月${h}日` : lang === 'es' ? `${h} de ${L[1][b]} de ${th}` : `${h} ${L[1][b]} ${th}`, koma = zh ? ' ' : lang === 'ar' ? '، ' : ', ';
  if (gaya === 'penuh') return zh ? `${t} 星期${'日一二三四五六'[w.getUTCDay()]}` : `${L[0][w.getUTCDay()]}${koma}${t}`;
  return gaya === 'lengkap' ? `${t}${koma}${jam} WIB` : t;
}
/** <time>; situs.js mengubahnya menjadi „12 menit lalu“ bila beritanya kurang dari sehari. */
export const waktu = (d, gaya = 'pendek', lang = 'id') => `<time datetime="${esc(new Date(d).toISOString())}" data-r>${tgl(d, gaya, lang)}</time>`;
/** Aksara Han tidak memakai spasi: dua aksara dihitung satu kata. */
export const jumlahKata = (s, bs) => bs === 'zh' ? Math.round((String(s || '').match(/\p{Script=Han}/gu) || []).length / 2) : String(s || '').split(/\s+/).length;
export const menitBaca = (s, bs) => Math.max(1, Math.round(jumlahKata(s, bs) / 200));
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
/**
 * Topik satu berita dalam bahasa halaman: [[alamat, nama], …]. Terjemahannya datang dari mesin (tn, urutannya sama dengan tg). Tanpa
 * terjemahan, nama Indonesianya hanya tampil bila memang tertulis begitu di berita bahasa itu, supaya bahasa tidak pernah bercampur.
 */
export const topikBahasa = (a, bs) => { const l = topikDari(a); return bs ? l.map((t, i) => [slugify(t), a.tn?.[i] || (`${a.t} ${a.e}`.includes(t) ? t : '')]).filter(([, n]) => n) : l.map((t) => [slugify(t), t]); };
