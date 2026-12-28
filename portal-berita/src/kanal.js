import { pl } from './bahasa.js';

/** Kanal bawaan: nama Inggris, uraian pendek, dan uraian Inggris (dipakai di halaman kanal dan mesin pencari). Kanal baru dari portal tetap jalan. */
export const KANAL = {
  nasional: ['National', 'Kabar nasional terkini: kebijakan pemerintah, hukum, transportasi, dan peristiwa penting dari seluruh Indonesia.', 'National news from Indonesia: government policy, law, transport, and the events that matter across the country.'],
  bahari: ['Maritime', 'Berita laut Indonesia: pelabuhan, pelayaran, nelayan, keselamatan kapal, cuaca laut, dan ekonomi pesisir.', 'Indonesia’s sea: ports, shipping, fishing communities, vessel safety, marine weather, and the coastal economy.'],
  daerah: ['Regions', 'Peristiwa dari provinsi, kota, dan kabupaten di seluruh Indonesia, dari Sabang sampai Merauke.', 'Stories from the provinces, cities, and regencies of Indonesia, from Sabang to Merauke.'],
  'layanan-publik': ['Public Services', 'Informasi layanan publik: transportasi, tarif, administrasi, kesehatan, dan bantuan yang perlu diketahui warga.', 'Public services: transport, fares, paperwork, health, and assistance residents should know about.'],
  'suara-warga': ['Citizens’ Voice', 'Laporan, aspirasi, dan pengalaman warga. Anda juga dapat mengirim kabar dari lingkungan Anda.', 'Reports, hopes, and experiences from residents. You can send news from your own neighbourhood too.'],
  politik: ['Politics', 'Perkembangan politik Indonesia: pemerintahan, parlemen, partai, dan pemilihan umum.', 'Politics in Indonesia: government, parliament, parties, and elections.'],
  ekonomi: ['Economy', 'Berita ekonomi dan bisnis: harga, pasar, investasi, usaha kecil, dan ekonomi biru.', 'Economy and business: prices, markets, investment, small enterprises, and the blue economy.'],
  internasional: ['World', 'Peristiwa dunia dan pelayaran internasional yang berdampak bagi Indonesia.', 'World events and international shipping news that matter to Indonesia.'],
  olahraga: ['Sports', 'Hasil pertandingan, transfer, dan kabar atlet Indonesia maupun dunia.', 'Results, transfers, and news about Indonesian and international athletes.'],
  teknologi: ['Technology', 'Gawai, internet, keamanan siber, dan inovasi digital.', 'Devices, the internet, cyber security, and digital innovation.'],
  'gaya-hidup': ['Lifestyle', 'Hiburan, kesehatan, psikologi, perjalanan, dan keseharian.', 'Entertainment, health, psychology, travel, and everyday life.'],
};
/** Perubahan dari portal (cfg.kanal_info: { slug: { en, d } }) mengalahkan bawaan di atas. */
let ubahan = {};
export const aturKanal = (x) => { ubahan = x || {}; };
export const kanalEn = (slug, nama) => ubahan[slug]?.en || KANAL[slug]?.[0] || nama;
/** Nama kanal dalam bahasa halaman. */
export const namaKanal = (slug, nama, bs) => (bs ? ubahan[slug]?.[bs] || pl(bs)(nama, kanalEn(slug, nama)) : nama);
/** Penanda penulis redaksi dalam bahasa halaman; nama orang tetap apa adanya. */
export const namaPenulis = (by, bs) => (!by || by === 'Redaksi' ? pl(bs)('Redaksi', 'Newsroom') : by === 'Redaksi AI' ? pl(bs)('Redaksi AI', 'AI Newsroom') : by);
export const uraianKanal = (slug, nama, bs) => pl(bs)(ubahan[slug]?.d || KANAL[slug]?.[1] || `Berita terbaru seputar ${nama}.`, KANAL[slug]?.[2] || 'The latest stories about {t}.', { t: namaKanal(slug, nama, bs) });
