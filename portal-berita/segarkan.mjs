/** Alamat yang disegarkan di CDN sesudah situs dipasang: halaman depan, kanal, dan daftar di semua bahasa. Satu baris = satu permintaan (paling banyak 30 alamat). */
import { KODE } from './src/bahasa.js';
import { al } from './src/alamat.js';
import { CATS } from './src/data.js';
import { slugify } from './src/alat.js';

const S = 'https://mediabahari.id', j = ['/', '/indeks', '/terpopuler', '/video', '/karya', '/info-bahari', '/info-harian', '/rangkuman', '/dunia', '/topik', '/cari', '/tersimpan', '/aplikasi', '/lapor', '/putaran.json', '/cari.json', '/robots.txt', ...CATS.map((c) => `/${slugify(c)}`)];
const l = ['', ...KODE].flatMap((bs) => j.map((x) => S + al(bs, x))); while (l.length) console.log(JSON.stringify({ files: l.splice(0, 30) }));
