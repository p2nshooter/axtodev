#!/usr/bin/env node
/**
 * Mengompilasi kontrak/KaryaBahari.sol menjadi dua berkas situs Media Bahari:
 *   portal-berita/src/kontrak.js               kode pemasangan (base64): dasar perhitungan alamat setiap karya
 *   portal-berita/aset/tetap/kontrak-karya.json   sumber lengkap (Standard JSON) untuk verifikasi umum di Sourcify dan BaseScan
 *
 * Kode pemasangan ikut menentukan alamat karya. Begitu ada karya yang terjual, berkas kontraknya tidak boleh diubah lagi: karya yang
 * belum terjual akan berpindah alamat. Uji: kontrak/KaryaBahari.t.sol (forge test).
 *   npm i --no-save solc@0.8.28 @openzeppelin/contracts@5.4.0 && node bangun.mjs [--periksa]
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url)), SITUS = join(SINI, '../portal-berita'), butuh = createRequire(join(process.env.PUSTAKA || SINI, 'x.js')), solc = butuh('solc');
const sumber = {}, muat = (jalur) => { const isi = jalur === 'KaryaBahari.sol' ? readFileSync(join(SINI, 'kontrak', jalur), 'utf8') : readFileSync(butuh.resolve(jalur), 'utf8'); sumber[jalur] = { content: isi }; for (const [, x] of isi.matchAll(/^import .*?["']([^"']+)["'];/gm)) { const y = x.startsWith('.') ? join(dirname(jalur), x) : x; if (!sumber[y]) muat(y); } };
muat('KaryaBahari.sol');
const masuk = { language: 'Solidity', sources: Object.fromEntries(Object.entries(sumber).sort(([a], [b]) => a.localeCompare(b))), settings: { optimizer: { enabled: true, runs: 1 }, evmVersion: 'cancun', metadata: { bytecodeHash: 'none', appendCBOR: false }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } } };
const hasil = JSON.parse(solc.compile(JSON.stringify(masuk))), galat = (hasil.errors || []).filter((e) => e.severity === 'error'); if (galat.length) { console.error(galat.map((e) => e.formattedMessage).join('\n')); process.exit(1); }
const kode = Buffer.from(hasil.contracts['KaryaBahari.sol'].KaryaBahari.evm.bytecode.object, 'hex'), sidik = createHash('sha256').update(kode).digest('hex');
const js = `/** Dibuat nft-bahari/bangun.mjs dari KaryaBahari.sol (solc ${solc.version().split('+').slice(0, 2).join('+')}); jangan disunting. */\nexport const VERSI_SOLC = '${solc.version().replace('.Emscripten.clang', '')}';\nexport const SIDIK_KODE = '${sidik}';\nexport const KODE_AWAL = '${kode.toString('base64')}';\n`;
const berkas = [[join(SITUS, 'src/kontrak.js'), js], [join(SITUS, 'aset/tetap/kontrak-karya.json'), JSON.stringify(masuk)]];
if (process.argv.includes('--periksa')) { for (const [f, isi] of berkas) if (readFileSync(f, 'utf8') !== isi) { console.error('tidak cocok dengan kontraknya:', f); process.exit(1); } console.log('kontrak cocok', sidik.slice(0, 12)); } else { for (const [f, isi] of berkas) writeFileSync(f, isi); console.log(`kontrak: ${kode.length} bita, sidik ${sidik.slice(0, 12)}, ${Object.keys(sumber).length} berkas sumber`); }
