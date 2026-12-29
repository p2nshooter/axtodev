/**
 * Pengaturan tertutup untuk nilai yang tidak boleh terlihat di repositori publik atau catatan kerjanya (nama orang, alamat pembayaran).
 * Tanpa masukan: menampilkan kunci publiknya. Dengan masukan: membuka isinya (ECDH P-256 + AES-256-GCM) dan meneruskannya ke pintu
 * mesin situs. Yang dicetak hanya nama perintah dan hasilnya. Mengunci satu perintah: node atur.mjs kunci <kunci publik> '<json>' (atau - untuk membacanya dari stdin).
 */
import { createECDH, createHmac, createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const K = 'prime256v1', turun = (rahasia) => Buffer.from(hkdfSync('sha256', rahasia, '', 'surat-v1', 32));
if (process.argv[2] === 'kunci') {
  const e = createECDH(K); e.generateKeys(); const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', turun(e.computeSecret(Buffer.from(process.argv[3], 'base64url'))), iv);
  const isi = Buffer.concat([c.update(process.argv[4] === '-' ? readFileSync(0, 'utf8') : process.argv[4], 'utf8'), c.final()]); console.log(Buffer.concat([e.getPublicKey(null, 'compressed'), iv, c.getAuthTag(), isi]).toString('base64url')); process.exit(0);
}
const { CLOUDFLARE_API_KEY: DASAR, ISI = '' } = process.env; if (!DASAR) throw new Error('rahasia belum terpasang');
const saya = createECDH(K); saya.setPrivateKey(createHmac('sha256', DASAR).update('surat-v1').digest());
if (!ISI) { console.log(`kunci publik: ${saya.getPublicKey('base64url', 'compressed')}`); process.exit(0); }
const b = Buffer.from(ISI, 'base64url'), d = createDecipheriv('aes-256-gcm', turun(saya.computeSecret(b.subarray(0, 33))), b.subarray(33, 45)); d.setAuthTag(b.subarray(45, 61));
const isi = JSON.parse(Buffer.concat([d.update(b.subarray(61)), d.final()]).toString()); let gagal = 0;   // satu perintah, atau beberapa dalam array
const angka = (o) => (o && typeof o === 'object' ? Object.entries(o).map(([k, v]) => `${k} ${+v || 0}`).join(', ') : '');   // hanya jumlah per penyedia
for (const perintah of [isi].flat()) {
  const r = await fetch('https://media-bahari.pages.dev/api/mesin', { method: 'POST', headers: { authorization: `Bearer ${createHmac('sha256', DASAR).update('mesin-v1').digest('hex')}`, 'content-type': 'application/json' }, body: JSON.stringify(perintah), signal: AbortSignal.timeout(30_000) });
  const j = await r.json().catch(() => ({})); if (!j.ok) gagal = 1;
  console.log(`${String(perintah.act).slice(0, 20)}: ${r.status} ${j.ok ? 'berhasil' : j.error || 'gagal'}${j.baru ? ` · baru: ${angka(j.baru)} · tersimpan: ${angka(j.jumlah)}` : ''}${j.akun ? ` · LinkedIn ${j.linkedin ? 'ada' : 'belum ada'} · ${Object.entries(j.akun).map(([s, l]) => `${s}: ${l}`).join(' · ')}` : ''}`);
}
process.exit(gagal);
