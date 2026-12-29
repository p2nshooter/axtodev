/**
 * Jam Media Bahari: Worker kecil dengan jadwal Cloudflare (gratis). Setiap lima menit ia membangunkan autopost di situs, dan setiap seperempat
 * jam pengatur mesin di GitHub (ops/jam.mjs), karena jadwal bawaan GitHub sering terlewat berjam-jam. Tidak punya alamat umum.
 */
export default {
  async scheduled(e, env) {
    const m = new Date(e.scheduledTime).getUTCMinutes(), kerja = [fetch('https://media-bahari.pages.dev/api/jam', { method: 'POST', headers: { authorization: `Bearer ${env.JAM}` }, signal: AbortSignal.timeout(110_000) }).then(async (r) => `situs ${r.status} ${(await r.text()).slice(0, 300)}`)];
    if (env.GH && m % 15 < 5) kerja.push(fetch('https://api.github.com/repos/p2nshooter/axtodev/actions/workflows/jam.yml/dispatches', { method: 'POST', headers: { authorization: `Bearer ${env.GH}`, accept: 'application/vnd.github+json', 'user-agent': 'jam' }, body: '{"ref":"main"}', signal: AbortSignal.timeout(20_000) }).then((r) => `mesin ${r.status}`));
    for (const r of await Promise.allSettled(kerja)) console.log(r.value || `gagal: ${r.reason?.message}`);
  },
};
