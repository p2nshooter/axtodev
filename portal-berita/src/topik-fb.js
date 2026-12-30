/**
 * Topik setiap Halaman Facebook pemilik (pemilik, 30 Des 2026: „berita sesuai halaman“, „beda-beda topik“). Halaman dikenali dari nomornya,
 * bukan namanya, karena namanya bisa diganti. Media Bahari tetap menerima semua berita dan tidak ada di sini.
 *
 * Sebuah berita cocok bila kategorinya atau judulnya menyebut topik itu, atau ringkasan dan tagarnya menyebutnya sedikitnya tiga kali. Berita tentang
 * korban, perang, dan kekerasan tidak pernah dikirim ke Halaman topik: jenis itu dibatasi dalam kebijakan monetisasi Meta.
 */
import { slugify } from './alat.js';
import { CATS } from './data.js';

const kata = (s, g = 'iu') => new RegExp(`(?<![\\p{L}\\d])(?:${s})(?![\\p{L}\\d])`, g);
const HINDARI = kata('tewas|menewaskan|ditewaskan|meninggal|wafat|korban|jenazah|mayat|(?:mem|di|pem)?bunuh\\p{L}*|suntik mati|perkosa\\p{L}*|pemerkosaan|pelecehan|pencabulan|narkoba|sabu|ganja|teror\\p{L}*|bom|rudal|ranjau|proyektil|serangan (?:militer|udara|bersenjata|rudal|teror|rusia|israel|as)|perang|invasi|genosida|gencatan senjata|militan|pemberontak|isis|penembakan|ditembak|menembak|mutilasi|sesat|penistaan|aborsi|judi|penculikan|penganiayaan|kekerasan|bentrok\\p{L}*|kerusuhan');

/** n = nama, k = kata yang dicari, c = kategori yang seluruhnya masuk, bukan = pemakaian lain dari kata yang sama, tg = tagar topiknya, hari = umur berita paling lama, maks = posting sehari. */
export const TOPIK = {
  alam: {
    n: 'Alam, cuaca, lingkungan', maks: 3, hari: 2, tg: ['Alam', 'Lingkungan', 'JagaAlam'], tanpa: ['Olahraga'],
    k: kata('cuaca|iklim|hujan|banjir|rob|longsor|badai|siklon|topan|angin kencang|gelombang tinggi|gempa|gunung|erupsi|vulkanik|el ni[nñ]o|la ni[nñ]a|kekeringan|kemarau|hutan|kawasan hutan|karhutla|mangrove|bakau|terumbu karang|satwa|hewan|burung|paus|lumba-lumba|penyu|hiu|kudanil|harimau|gajah|badak|komodo|orang ?utan|panda|anjing|kucing|spesies|konservasi|taman nasional|kebun binatang|kebun raya|lingkungan hidup|pencemaran|limbah|sampah|plastik|polusi|emisi|karbon|dekarbonisasi|net zero|energi (?:terbarukan|bersih|hijau)|tenaga (?:surya|angin)|panel surya|keanekaragaman hayati|sungai|danau|samudra|pesisir|bmkg|penghijauan|reboisasi'),
    bukan: kata('iklim (?:investasi|usaha|bisnis|politik)|hujan (?:gol|kritik|pujian|peluru)|banjir (?:gol|promo|pesanan|produk|kritik|impor)|badai (?:cedera|phk|politik)'),
  },
  tekno: {
    n: 'Teknologi dan AI', maks: 3, hari: 3, c: ['Teknologi'], tg: ['Teknologi', 'TeknologiTerbaru', 'Inovasi'], tanpa: ['Olahraga'],
    k: kata('ai|kecerdasan buatan|robot|robotika|gawai|ponsel|smartphone|laptop|tablet|chip|semikonduktor|komputer|siber|peretas\\p{L}*|satelit|roket|antariksa|luar angkasa|nasa|spacex|starlink|internet|5g|6g|perangkat lunak|openai|chatgpt|anthropic|gemini|google|microsoft|apple|iphone|android|samsung|nvidia|huawei|xiaomi|kendaraan listrik|mobil listrik|pusat data|kuantum|teknologi'),
  },
  seni: {
    n: 'Seni, budaya, hiburan', maks: 2, hari: 5, tg: ['SeniBudaya', 'Budaya', 'Hiburan'], tanpa: ['Olahraga', 'Politik'],
    k: kata('seni|seniman|lukisan|pelukis|pameran|galeri|museum|budaya|kebudayaan|batik|tenun|wayang|gamelan|tari|tarian|teater|musik|musisi|konser|album|lagu|penyanyi|band|film|sineas|aktor|aktris|sutradara|bioskop|netflix|serial|festival|sastra|novel|buku|penulis|warisan (?:budaya|dunia)|unesco|arsitektur|fotografi|animasi|masyarakat adat|tradisi|tradisional|candi|keraton|cagar budaya|kuliner|busana|mode|perayaan|desa wisata|pariwisata|wisata'),
    bukan: kata('mode (?:gelap|senyap|pesawat)|tradisi (?:kemenangan)|plafon bioskop'),
  },
  bisnis: {
    n: 'Ekonomi dan bisnis', maks: 4, hari: 2, c: ['Ekonomi'], tg: ['Ekonomi', 'Bisnis', 'EkonomiIndonesia'], tanpa: ['Olahraga'],
    k: kata('ekonomi|bisnis|saham|ihsg|rupiah|dolar|inflasi|deflasi|suku bunga|investasi|investor|ekspor|impor|umkm|bank|perbankan|perdagangan|industri|apbn|apbd|pajak|bea cukai|harga (?:emas|minyak|beras|bbm|pangan|tiket)|upah|ump|umk|subsidi|kpr|properti|pasar modal|obligasi|anggaran|keuangan|kemiskinan|logistik|manufaktur|tambang|kilang|bumn'),
  },
  islami: {
    n: 'Islam dan pendidikan', maks: 2, hari: 5, tg: ['Islam', 'Pendidikan', 'InspirasiMuslim'], tanpa: ['Olahraga'],
    utama: kata('islam|islami|muslim|muslimah|masjid|musala|haji|umrah|ramadan|ramadhan|puasa|lebaran|idul ?fitri|idul ?adha|al[- ]?qur[’\']?an|zakat|wakaf|sedekah|santri|pesantren|ulama|kiai|ustaz|ustazah|halal|kemenag|kementerian agama|nahdlatul ulama|muhammadiyah|baznas|makkah|mekkah|madinah'),   // berita Islam selalu didahulukan; pendidikan mengisi saat berita Islam tidak ada
    k: kata('islam|islami|muslim|muslimah|masjid|musala|haji|umrah|ramadan|ramadhan|puasa|lebaran|idul ?fitri|idul ?adha|al[- ]?qur[’\']?an|zakat|wakaf|sedekah|santri|pesantren|ulama|kiai|ustaz|ustazah|halal|kemenag|kementerian agama|nahdlatul ulama|muhammadiyah|baznas|makkah|mekkah|madinah|pendidikan|sekolah|guru|siswa|murid|pelajar|mahasiswa|kampus|universitas|perguruan tinggi|beasiswa|kurikulum|literasi|perpustakaan|kemendikdasmen|kemdiktisaintek'),
    jangan: kata('natal|gereja|kristen|katolik|paskah|imlek|nyepi|waisak'),
  },
  digital: {
    n: 'Bisnis digital', maks: 2, hari: 5, tg: ['BisnisDigital', 'EkonomiDigital', 'Digital'], tanpa: ['Olahraga'],
    k: kata('digital|digitalisasi|e-commerce|niaga elektronik|marketplace|lokapasar|startup|perusahaan rintisan|usaha rintisan|fintech|dompet digital|qris|pembayaran (?:digital|elektronik)|pinjaman daring|toko daring|toko online|belanja (?:daring|online)|bank digital|ekonomi kreatif|umkm|kripto|bitcoin|blockchain|media sosial|tiktok|instagram|youtube|whatsapp|shopee|tokopedia|lazada|goto|grab|gojek|amazon|alibaba|meta|kreator|konten kreator|pemasaran|periklanan|keamanan siber|perbankan digital|transformasi digital|data pribadi|daring'),
  },
};
/** Topik bawaan menurut nomor Halaman (publik di Facebook); pemilik bisa menggantinya di portal, menu Autopost. */
export const TOPIK_AWAL = { 1001852153005562: 'alam', 1224067270786492: 'tekno', 1032575306594364: 'seni', 407920435737582: 'bisnis', 1241987452324582: 'islami', 1387917737728491: 'digital' };
/** Nama Halaman menurut topiknya, untuk ajakan di akhir berita. */
const NAMA = { alam: 'Bahari Alam', tekno: 'Bahari Tekno', seni: 'Bahari Seni', bisnis: 'Bahari Bisnis', islami: 'Bahari Islami', digital: 'Bahari Digital' };

/** Pilihan di portal: topik di atas, lalu setiap kanal berita, lalu semua berita. */
export const pilihanTopik = (cats = CATS) => [...Object.entries(TOPIK).map(([k, t]) => [k, t.n]), ...cats.map((c) => [`r-${slugify(c)}`, `Kanal ${c}`]), ['semua', 'Semua berita']];
export const namaTopikFb = (t, cats = CATS) => pilihanTopik(cats).find(([k]) => k === t)?.[1] || '';
export const aturanTopik = (t) => TOPIK[t] || { hari: 2, maks: 3, tg: [] };

const temuan = (re, s) => { const l = [], g = new RegExp(re.source, 'giu'); for (const m of String(s || '').matchAll(g)) if (!l.includes(m[0].toLowerCase())) l.push(m[0].toLowerCase()); return l; };
/** Seberapa cocok sebuah berita atau video dengan topik: 0 = tidak dikirim. */
export function cocokTopik(topik, x) {
  const semua = `${x.t || ''}. ${x.e || ''}`; if (!topik || HINDARI.test(semua)) return 0; if (topik === 'semua') return 1;
  if (topik.startsWith('r-')) return x.c && slugify(x.c) === topik.slice(2) ? 1 : 0;
  const T = TOPIK[topik]; if (!T || T.tanpa?.includes(x.c) || T.jangan?.test(semua)) return 0;
  const bersih = (s) => (T.bukan ? String(s || '').replace(new RegExp(T.bukan.source, 'giu'), ' ') : s), judul = temuan(T.k, bersih(x.t)).length, ringkas = temuan(T.k, bersih(x.e)).length, tagar = temuan(T.k, (x.tg || []).join(' . ')).length;
  const n = (T.c?.includes(x.c) ? 3 : 0) + judul * 2 + tagar + ringkas, u = !T.utama ? 0 : temuan(T.utama, x.t).length ? 20 : temuan(T.utama, x.e).length ? 10 : 0; return n >= (judul || T.c?.includes(x.c) ? 2 : 3) ? n + u : 0;   // tanpa disebut di judulnya, topiknya harus benar-benar sering disebut
}
/** Kata topik yang benar-benar tertulis di berita itu, untuk tagarnya: „banjir“ → #Banjir. */
export const kataTopik = (topik, x) => { const l = TOPIK[topik] ? [...`${x.t || ''}. ${x.e || ''}`.matchAll(new RegExp(TOPIK[topik].k.source, 'giu'))].map((m) => m[0]).filter((k) => k.length > 3).map((k) => k.charAt(0).toUpperCase() + k.slice(1)) : []; return l.filter((k) => !l.some((y) => y.length > k.length && y.toLowerCase().includes(k.toLowerCase()))); };
/** Halaman Facebook yang paling sesuai dengan sebuah berita, dilihat dari judul dan ringkasan Indonesianya. null = Halaman Media Bahari. */
export function halamanUntuk(x) {
  let pilihan = null, tinggi = 0; for (const [id, topik] of Object.entries(TOPIK_AWAL)) { const n = cocokTopik(topik, x); if (n > tinggi) { tinggi = n; pilihan = { nama: NAMA[topik], url: `https://www.facebook.com/${id}` }; } }
  return pilihan;
}
