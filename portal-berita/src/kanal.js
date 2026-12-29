import { pl } from './bahasa.js';

/** Kanal bawaan: nama Inggris, uraian pendek, dan uraian Inggris (dipakai di halaman kanal dan mesin pencari). Kanal baru dari portal tetap jalan. */
export const KANAL = {
  nasional: ['National', 'Kabar nasional terkini: kebijakan pemerintah, hukum, transportasi, dan peristiwa penting dari seluruh Indonesia.', 'National news from Indonesia: government policy, law, transport, and the events that matter across the country.'],
  bahari: ['Maritime', 'Berita laut dunia: pelabuhan, pelayaran, nelayan, keselamatan kapal, cuaca laut, dan ekonomi pesisir.', 'The world’s seas: ports, shipping, fishing communities, vessel safety, marine weather, and the coastal economy.'],
  daerah: ['Regions', 'Peristiwa dari kota, provinsi, dan daerah, di Indonesia maupun di negara lain.', 'Stories from cities, provinces, and regions, in Indonesia and around the world.'],
  'layanan-publik': ['Public Services', 'Layanan publik di berbagai negara: kesehatan, transportasi, tarif, administrasi, cuaca, dan bantuan yang perlu diketahui warga.', 'Public services around the world: health, transport, fares, paperwork, weather, and assistance people should know about.'],
  'suara-warga': ['Citizens’ Voice', 'Laporan, aspirasi, dan pengalaman warga. Anda juga dapat mengirim kabar dari lingkungan Anda.', 'Reports, hopes, and experiences from residents. You can send news from your own neighbourhood too.'],
  politik: ['Politics', 'Politik Indonesia dan dunia: pemerintahan, parlemen, partai, pemilihan umum, dan diplomasi.', 'Politics in Indonesia and the world: government, parliament, parties, elections, and diplomacy.'],
  ekonomi: ['Economy', 'Berita ekonomi dan bisnis: harga, pasar, investasi, usaha kecil, dan ekonomi biru.', 'Economy and business: prices, markets, investment, small enterprises, and the blue economy.'],
  internasional: ['World', 'Peristiwa dunia: diplomasi, keamanan, kemanusiaan, lingkungan, dan pelayaran internasional.', 'World events: diplomacy, security, humanitarian affairs, the environment, and international shipping.'],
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
