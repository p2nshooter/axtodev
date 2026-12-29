/**
 * Menghapus pemasangan lama di Cloudflare Pages. Setiap pemasangan punya alamat sendiri yang tetap hidup dengan kode lamanya, padahal data dan
 * kuncinya sama: celah yang sudah ditambal di versi baru tetap terbuka di sana. Yang tinggal hanya pemasangan yang sedang tayang; versi lama bisa
 * dipasang lagi kapan saja dari riwayat repositori. Yang dicetak hanya jumlahnya.
 */
const { CLOUDFLARE_ACCOUNT_ID: AKUN, CLOUDFLARE_EMAIL: EMAIL, CLOUDFLARE_API_KEY: KUNCI } = process.env, PROYEK = process.argv[2] || 'media-bahari';
const cf = async (p, method = 'GET') => { const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${AKUN}/pages/projects/${PROYEK}${p}`, { method, headers: { 'X-Auth-Email': EMAIL, 'X-Auth-Key': KUNCI }, signal: AbortSignal.timeout(30_000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${method}: ${r.status} ${(j.errors || []).map((e) => e.message).join('; ').slice(0, 160)}`); return j; };
const tayang = (await cf('')).result?.canonical_deployment?.id; if (!tayang) throw new Error('pemasangan yang sedang tayang tidak diketahui');
const l = []; for (let h = 1; h < 60; h += 1) { const j = await cf(`/deployments?page=${h}&per_page=25`).catch((e) => { if (h > 1 && /400/.test(e.message)) return {}; throw e; }); l.push(...(j.result || [])); if ((j.result || []).length < 25) break; }
const lama = l.filter((x) => x.id !== tayang && x.latest_stage?.status !== 'active'); let n = 0, gagal = '';
await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = lama.pop());) await cf(`/deployments/${x.id}?force=true`, 'DELETE').then(() => { n += 1; }, (e) => { gagal = e.message; }); }));
console.log(`pemasangan: ${l.length}, dihapus ${n}, tinggal ${l.length - n}${gagal ? `; ${gagal}` : ''}`); if (gagal) process.exitCode = 1;
