#!/usr/bin/env node
/**
 * Merakit situs ke dist/ tanpa pustaka luar:
 *   dist/_worker.js/   kode Functions (src/ apa adanya, nama aset dan pesan pengaman diisikan)
 *   dist/aset/         gaya, skrip, dan huruf dengan nama memuat sidik isinya, sehingga boleh disimpan peramban setahun
 *   dist/sw.js         pekerja layanan (terbuka tanpa sinyal)
 */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugU, kode, URUTAN } from './src/alamat.js';

const SINI = dirname(fileURLToPath(import.meta.url)), D = join(SINI, 'dist'), A = join(SINI, 'aset'), baca = (f) => readFileSync(join(A, f));
const sidik = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);
rmSync(D, { recursive: true, force: true }); mkdirSync(join(D, 'aset'), { recursive: true }); mkdirSync(join(D, '_worker.js'));

/** Taruh berkas dengan sidik isinya di namanya; kembalikan alamatnya. */
const taruh = (nama, isi) => { const [n, e] = nama.split('.'), f = `${n}-${sidik(isi)}.${e}`; writeFileSync(join(D, 'aset', f), isi); return `/aset/${f}`; };
const isikan = (teks, peta) => Object.entries(peta).reduce((t, [k, v]) => t.replaceAll(k, () => v), teks);
const ringkas = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '');

const [judul, naskah, miring, luas, arab, sans, merek] = ['judul', 'naskah', 'miring', 'luas', 'arab', 'sans', 'merek'].map((n) => taruh(`${n}.woff2`, baca(`huruf/${n}.woff2`)));
const huruf = { __JUDUL__: judul, __NASKAH__: naskah, __MIRING__: miring, __LUAS__: luas, __ARAB__: arab, __SANS__: sans, __MEREK__: merek }, bola = JSON.parse(baca('bola.json'));
const aset = {
  judul, naskah, arab, sans,
  css: taruh('situs.css', ringkas(isikan(String(baca('situs.css')), huruf))),
  rcss: taruh('redaksi.css', ringkas(isikan(String(baca('redaksi.css')), huruf))),
  js: taruh('situs.js', isikan(String(baca('situs.js')), { __DARAT__: bola.darat, __INDO__: bola.indo, __SLUG__: slugU.toString(), __KODE__: kode.toString(), __BERITA__: JSON.stringify(Object.fromEntries(URUTAN)) })),
  rjs: taruh('redaksi.js', baca('redaksi.js')),
  kjs: taruh('karya.js', baca('karya.js')),
  // dijalankan sebelum halaman digambar: mode malam tidak berkedip putih, dan bahasa pilihan pembaca berlaku di semua halaman sampai ia sendiri menggantinya
  gelap: "(function(d,s){d.classList.add('js');try{s=localStorage;(s.dark?s.dark==='1':matchMedia('(prefers-color-scheme:dark)').matches)&&d.classList.add('dark');var b=s.bahasa,j;if(b&&b!==d.lang&&(j=(' '+d.getAttribute('data-ada')).split(' '+b+'=')[1]))location.replace(j.split(' ')[0]+location.search+location.hash)}catch(e){}})(document.documentElement)",
};
for (const f of readdirSync(join(A, 'tetap'))) cpSync(join(A, 'tetap', f), join(D, f === 'favicon.ico' ? f : `aset/${f}`));

for (const f of readdirSync(join(SINI, 'src'))) writeFileSync(join(D, '_worker.js', f), isikan(readFileSync(join(SINI, 'src', f), 'utf8'), { __ASET__: JSON.stringify(aset) }));
const versi = sidik(Object.values(aset).join() + readFileSync(join(A, 'sw.js')));
writeFileSync(join(D, 'sw.js'), isikan(String(baca('sw.js')), { __VERSI__: versi, __INTI__: JSON.stringify([aset.css, aset.js, judul, naskah, sans, merek]) }));

// Aset tidak menyentuh jatah Functions (100.000 permintaan sehari di paket gratis)
writeFileSync(join(D, '_routes.json'), JSON.stringify({ version: 1, include: ['/*'], exclude: ['/aset/*', '/h/*', '/sw.js', '/favicon.ico'] }));
// /h/…: hitungan pembaca (src/pengunjung.js). Semua alamatnya menjawab satu berkas kosong; yang dihitung adalah catatan permintaannya di Cloudflare
writeFileSync(join(D, 'aset', 'h.txt'), 'ok\n');
writeFileSync(join(D, '_redirects'), '/h/* /aset/h.txt 200\n');
writeFileSync(join(D, '_headers'), `/aset/*
  cache-control: public, max-age=31536000, immutable
  access-control-allow-origin: *
  x-content-type-options: nosniff
/aset/h.txt
  ! cache-control
  cache-control: public, max-age=60
/h/*
  ! cache-control
  cache-control: public, max-age=60
  x-robots-tag: noindex
/sw.js
  cache-control: no-cache
`);
console.log('dist siap:', readdirSync(join(D, 'aset')).length, 'aset,', readdirSync(join(D, '_worker.js')).length, 'modul, versi', versi);
