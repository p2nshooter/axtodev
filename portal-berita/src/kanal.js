/** Kanal bawaan: nama Inggris dan uraian pendek (dipakai di halaman kanal dan mesin pencari). Kanal baru dari portal tetap jalan. */
export const KANAL = {
  nasional: ['National', 'Kabar nasional terkini: kebijakan pemerintah, hukum, transportasi, dan peristiwa penting dari seluruh Indonesia.'],
  bahari: ['Maritime', 'Berita laut Indonesia: pelabuhan, pelayaran, nelayan, keselamatan kapal, cuaca laut, dan ekonomi pesisir.'],
  daerah: ['Regions', 'Peristiwa dari provinsi, kota, dan kabupaten di seluruh Indonesia, dari Sabang sampai Merauke.'],
  'layanan-publik': ['Public Services', 'Informasi layanan publik: transportasi, tarif, administrasi, kesehatan, dan bantuan yang perlu diketahui warga.'],
  'suara-warga': ['Citizens’ Voice', 'Laporan, aspirasi, dan pengalaman warga. Anda juga dapat mengirim kabar dari lingkungan Anda.'],
  politik: ['Politics', 'Perkembangan politik Indonesia: pemerintahan, parlemen, partai, dan pemilihan umum.'],
  ekonomi: ['Economy', 'Berita ekonomi dan bisnis: harga, pasar, investasi, usaha kecil, dan ekonomi biru.'],
  internasional: ['World', 'Peristiwa dunia dan pelayaran internasional yang berdampak bagi Indonesia.'],
  olahraga: ['Sports', 'Hasil pertandingan, transfer, dan kabar atlet Indonesia maupun dunia.'],
  teknologi: ['Technology', 'Gawai, internet, keamanan siber, dan inovasi digital.'],
  'gaya-hidup': ['Lifestyle', 'Hiburan, kesehatan, psikologi, perjalanan, dan keseharian.'],
};
/** Perubahan dari portal (cfg.kanal_info: { slug: { en, d } }) mengalahkan bawaan di atas. */
let ubahan = {};
export const aturKanal = (x) => { ubahan = x || {}; };
export const kanalEn = (slug, nama) => ubahan[slug]?.en || KANAL[slug]?.[0] || nama;
export const uraianKanal = (slug, nama) => ubahan[slug]?.d || KANAL[slug]?.[1] || `Berita terbaru seputar ${nama}.`;
