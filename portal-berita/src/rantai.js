/**
 * Alat jaringan Base untuk karya NFT: alamat kontrak setiap karya, tanda tangan harga, dan pembacaan rantai. Dimuat hanya oleh halaman
 * karya (impor dinamis), jadi halaman berita tidak menanggungnya. Kontraknya: nft-bahari/kontrak/KaryaBahari.sol.
 */
import { secp256k1, keccak_256, qrcode } from './pustaka.js';
import { KODE_AWAL } from './kontrak.js';

export const RANTAI = 8453, USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', KURS = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70';
/** Penyebar CREATE2 dan Multicall3: kontrak umum yang sama di semua jaringan. */
export const PENYEBAR = '0x4e59b44847b379578588920cA78FbF26c0B4956C', BANYAK = '0xcA11bde05977b3631167028862bE2a173976CA11';
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://base-mainnet.public.blastapi.io'];
secp256k1.ProjectivePoint.BASE.precompute(4, true); // jendela kecil: paket gratis memberi 10 ms CPU per permintaan

const te = new TextEncoder();
export const bita = (h) => { const x = h.replace(/^0x/, ''), u = new Uint8Array(x.length / 2); for (let i = 0; i < u.length; i += 1) u[i] = parseInt(x.substr(i * 2, 2), 16); return u; };
export const heks = (u) => `0x${[...u].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
const sambung = (...l) => { const u = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { u.set(x, i); i += x.length; } return u; };
const kc = (x) => keccak_256(typeof x === 'string' ? te.encode(x) : x), pilih = (s) => kc(s).slice(0, 4);
const kata = (n) => bita(BigInt(n).toString(16).padStart(64, '0')), kiri = (a) => sambung(new Uint8Array(12), bita(a)), kanan = (u) => sambung(u, new Uint8Array((32 - (u.length % 32)) % 32));
const teks = (s) => { const b = typeof s === 'string' ? te.encode(s) : s; return sambung(kata(b.length), kanan(b)); };
export const alamatSah = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || ''));
/** Penulisan alamat dengan huruf besar-kecil pengaman (EIP-55). */
export function rapikan(a) { const x = a.toLowerCase().slice(2), h = heks(kc(x)).slice(2); return `0x${[...x].map((c, i) => (parseInt(h[i], 16) > 7 ? c.toUpperCase() : c)).join('')}`; }

/* ── alamat karya ── */
const GARAM = kc('mediabahari.id'), AWAL = Uint8Array.from(atob(KODE_AWAL), (c) => c.charCodeAt(0));
let serap; // sebagian besar kode kontrak sama untuk semua karya: cukup diserap sekali
const isian = ({ pencipta, penanda, sidik, kode }) => sambung(kiri(pencipta), kiri(penanda), bita(sidik), kata(128), teks(kode));
/** Alamat kontrak sebuah karya, tetap sejak hari pertama, sebelum kontraknya dipasang di rantai. */
export function alamatKarya(k) {
  serap ||= keccak_256.create().update(AWAL);
  return rapikan(heks(kc(sambung(new Uint8Array([255]), bita(PENYEBAR), GARAM, serap.clone().update(isian(k)).digest())).slice(12)));
}
const pemasangan = (k) => sambung(GARAM, AWAL, isian(k));

/* ── tanda tangan ── */
export const alamatKunci = (k) => rapikan(heks(kc(secp256k1.getPublicKey(bita(k), false).slice(1)).slice(12)));
const JENIS = { DOM: kc('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)'), JUAL: kc('Sale(address to,address currency,uint256 price,uint256 deadline)'), SERAH: kc('Handover(address to,uint256 deadline)') };
const intisari = (karya, isi) => kc(sambung(new Uint8Array([25, 1]), kc(sambung(JENIS.DOM, kc('Media Bahari'), kc('1'), kata(RANTAI), kiri(karya))), kc(isi)));
const tandai = (d, k) => { const s = secp256k1.sign(d, bita(k), { lowS: true }); return sambung(kata(s.r), kata(s.s), new Uint8Array([27 + s.recovery])); };
export const MATA = { usdc: USDC, eth: `0x${'0'.repeat(40)}` };
const intiJual = (x) => intisari(x.karya, sambung(JENIS.JUAL, kiri(x.ke), kiri(MATA[x.mata]), kata(x.jumlah), kata(x.batas))), intiSerah = (x) => intisari(x.karya, sambung(JENIS.SERAH, kiri(x.ke), kata(x.batas)));
export function pulihkan(d, ttd) {
  try { const s = bita(ttd); if (s.length !== 65) return ''; const v = s[64] > 26 ? s[64] - 27 : s[64]; return v > 1 ? '' : rapikan(heks(kc(secp256k1.Signature.fromCompact(s.slice(0, 64)).addRecoveryBit(v).recoverPublicKey(d).toRawBytes(false).slice(1)).slice(12))); } catch { return ''; }
}
const intiPesan = (p) => { const m = te.encode(p); return kc(sambung(te.encode(`\x19Ethereum Signed Message:\n${m.length}`), m)); };
/** Benarkah pesan ini ditandatangani dompet itu? Dompet kontrak ditanya lewat ERC-1271. */
export async function tandaBenar(dompet, pesan, ttd) {
  if (!/^0x(?:[0-9a-f]{2}){65,4096}$/i.test(ttd || '')) return false;
  const d = intiPesan(pesan); if (pulihkan(d, ttd).toLowerCase() === dompet.toLowerCase()) return true;
  const r = await rpc('eth_call', [{ to: dompet, data: heks(sambung(pilih('isValidSignature(bytes32,bytes)'), d, kata(64), teks(bita(ttd)))) }, 'latest']).catch(() => ''); return String(r).startsWith('0x1626ba7e');
}

/* ── transaksi pembeli ── */
const panggil = (l) => { // Multicall3.aggregate3Value((address target, bool allowFailure, uint256 value, bytes data)[])
  const e = l.map(([ke, gagal, nilai, data]) => sambung(kiri(ke), kata(gagal ? 1 : 0), kata(nilai), kata(128), teks(data))); let n = 32 * l.length;
  return heks(sambung(pilih('aggregate3Value((address,bool,uint256,bytes)[])'), kata(32), kata(l.length), ...e.map((x) => { const k = kata(n); n += x.length; return k; }), ...e));
};
/**
 * Satu transaksi: memasang kontrak karyanya (bila belum ada), memakai izin USDC pembeli, lalu membayar dan menerima tokennya.
 * k = isian kontrak, x = { karya, ke, mata, jumlah, batas }, ada = kontraknya sudah terpasang, izin = tanda tangan permit USDC (65 bita).
 */
export function transaksiBeli(k, x, kunci, { ada, izin }) {
  const ttd = tandai(intiJual(x), kunci), beli = sambung(pilih('buy(address,address,uint256,uint256,bytes)'), kiri(x.ke), kiri(MATA[x.mata]), kata(x.jumlah), kata(x.batas), kata(160), teks(ttd)), nilai = x.mata === 'eth' ? x.jumlah : 0n, l = [];
  if (!ada) l.push([PENYEBAR, true, 0n, pemasangan(k)]);
  if (izin) { const s = bita(izin); l.push([USDC, true, 0n, sambung(pilih('permit(address,address,uint256,uint256,uint8,bytes32,bytes32)'), kiri(x.ke), kiri(x.karya), kata(x.jumlah), kata(x.batas), kata(s[64] < 27 ? s[64] + 27 : s[64]), s.slice(0, 32), s.slice(32, 64))]); }
  l.push([x.karya, false, nilai, beli]); return { to: BANYAK, data: panggil(l), value: `0x${nilai.toString(16)}` };
}
/** Serah terima karya yang dibayar di luar rantai: tanda tangan pencipta (dari dompetnya) dan tanda tangan situs. */
export function transaksiSerah(k, x, kunci, ttdPencipta, ada) {
  const a = teks(bita(ttdPencipta)), b = teks(tandai(intiSerah(x), kunci)), isi = sambung(pilih('handOver(address,uint256,bytes,bytes)'), kiri(x.ke), kata(x.batas), kata(128), kata(128 + a.length), a, b);
  return { to: BANYAK, data: panggil([...(ada ? [] : [[PENYEBAR, true, 0n, pemasangan(k)]]), [x.karya, false, 0n, isi]]), value: '0x0' };
}
export const penandaSerah = (x, ttd) => pulihkan(intiSerah(x), ttd);
const RANAH = [['name', 'string'], ['version', 'string'], ['chainId', 'uint256'], ['verifyingContract', 'address']].map(([name, type]) => ({ name, type })), tipe = (l) => l.map(([name, type]) => ({ name, type }));
export const pesanSerah = (x) => ({ domain: { name: 'Media Bahari', version: '1', chainId: RANTAI, verifyingContract: x.karya }, primaryType: 'Handover', types: { EIP712Domain: RANAH, Handover: tipe([['to', 'address'], ['deadline', 'uint256']]) }, message: { to: x.ke, deadline: String(x.batas) } });
/** Izin sekali pakai (EIP-2612) supaya pembayaran USDC cukup satu transaksi. */
export const pesanIzin = (x, nonce) => ({ domain: { name: 'USD Coin', version: '2', chainId: RANTAI, verifyingContract: USDC }, primaryType: 'Permit', types: { EIP712Domain: RANAH, Permit: tipe([['owner', 'address'], ['spender', 'address'], ['value', 'uint256'], ['nonce', 'uint256'], ['deadline', 'uint256']]) }, message: { owner: x.ke, spender: x.karya, value: String(x.jumlah), nonce: String(nonce), deadline: String(x.batas) } });
export const izinBiasa = (x) => ({ to: USDC, data: heks(sambung(pilih('approve(address,uint256)'), kiri(x.karya), kata(x.jumlah))) });

/* ── membaca rantai ── */
let terakhir = 0;
/** Tanya beberapa pintu umum bergantian; penolakan kontrak adalah jawaban akhir, gangguan jaringan pindah ke pintu berikutnya. */
export async function rpc(method, params = []) {
  let salah = '';
  for (let i = 0; i < RPC.length; i += 1) {
    const n = (terakhir + i) % RPC.length; let j;
    try { j = await (await fetch(RPC[n], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(6000) })).json(); } catch (e) { salah = e?.name || 'jaringan'; continue; }
    if (j?.error) { salah = String(j.error.message || '').slice(0, 80); if (/revert/i.test(salah)) throw new Error('revert'); continue; }
    if (j && 'result' in j) { terakhir = n; return j.result; }
  }
  throw new Error(`rantai tidak menjawab (${salah})`);
}
const lihat = (ke, sig, ...isi) => rpc('eth_call', [{ to: ke, data: heks(sambung(pilih(sig), ...isi)) }, 'latest']), besar = (h) => BigInt(h && h !== '0x' ? h : 0);
export const terpasang = async (a) => (await rpc('eth_getCode', [a, 'latest']) || '0x') !== '0x';
/** Pemilik karya sekarang: alamat, '' bila belum terjual, atau null bila rantainya tidak menjawab. */
export async function pemilik(karya) {
  try { if (!await terpasang(karya)) return ''; const n = besar(await lihat(karya, 'totalSupply()')); return n ? rapikan(`0x${(await lihat(karya, 'ownerOf(uint256)', kata(1))).slice(-40)}`) : ''; } catch { return null; }
}
export const nonceUsdc = async (a) => besar(await lihat(USDC, 'nonces(address)', kiri(a))), saldoUsdc = async (a) => besar(await lihat(USDC, 'balanceOf(address)', kiri(a))), saldoEth = async (a) => besar(await rpc('eth_getBalance', [a, 'latest'])), izinkah = async (a, k) => besar(await lihat(USDC, 'allowance(address,address)', kiri(a), kiri(k)));
/** Dolar per ETH (8 desimal) dari Chainlink; ditolak bila lebih tua dari tiga jam, sama seperti kontraknya. */
export async function kursEth() { const r = bita(await lihat(KURS, 'latestRoundData()')), k = besar(heks(r.slice(32, 64))), at = Number(besar(heks(r.slice(96, 128)))); if (!k || at + 10800 < Date.now() / 1e3) throw new Error('kurs lama'); return k; }
export const weiDari = (usd, kurs) => (BigInt(usd) * 10n ** 26n + kurs - 1n) / kurs;
const TERBELI = heks(kc('Purchased(address,address,uint256)')), DISERAHKAN = heks(kc('HandedOver(address)'));
/** Pembelian yang tercatat pada satu transaksi: { ke, mata, jumlah, tx, blok }, null bila transaksinya bukan pembelian karya itu, undefined bila belum masuk blok. */
export async function bacaBeli(karya, tx) {
  const r = await rpc('eth_getTransactionReceipt', [tx]); if (!r) return undefined; if (r.status !== '0x1') return null;
  return dariCatatan((r.logs || []).filter((l) => l.address.toLowerCase() === karya.toLowerCase()));
}
function dariCatatan(l) { const b = l.find((x) => [TERBELI, DISERAHKAN].includes(x.topics[0])); if (!b) return null; const d = bita(b.data), jual = b.topics[0] === TERBELI; return { ke: rapikan(`0x${b.topics[1].slice(-40)}`), mata: !jual ? 'rupiah' : besar(heks(d.slice(0, 32))) ? 'usdc' : 'eth', jumlah: jual ? besar(heks(d.slice(32, 64))).toString() : '0', tx: b.transactionHash, blok: Number(b.blockNumber) }; }
/** Pembelian yang tidak dilaporkan peramban pembelinya: dicari di catatan rantai beberapa jam terakhir. */
export async function cariBeli(karya, jam = 5) { const kini = Number(besar(await rpc('eth_blockNumber'))), l = await rpc('eth_getLogs', [{ address: karya, fromBlock: `0x${Math.max(0, kini - Math.min(9900, jam * 1800)).toString(16)}`, toBlock: 'latest' }]).catch(() => []); return dariCatatan(l || []); }

/** Kode QR sebagai SVG satu jalur. */
export function qr(isi, judul = '') {
  const q = qrcode(0, 'M'); q.addData(isi); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (q.isDark(y, x)) { let w = 1; while (x + w < n && q.isDark(y, x + w)) w += 1; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; }
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="${judul}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0b2a5b"/></svg>`;
}
