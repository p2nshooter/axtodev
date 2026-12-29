// Menggambar lapisan tulisan video (PNG tembus pandang) dari HTML dengan Chrome: node gambar.mjs tugas.json
// tugas = { gaya: "css", lapis: [{ ke: "berkas.png", html: "…", l: lebar, t: tinggi }] }
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PW_MODUL || 'playwright-core');
const { gaya, lapis } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
const antre = [...lapis];
await Promise.all(Array.from({ length: 4 }, async () => {
  const p = await b.newPage({ viewport: { width: 1920, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html lang="id"><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0;padding:0}html,body{background:transparent}#k{position:absolute;left:0;top:0;overflow:hidden}${gaya}</style><body><div id="k"></div>`);
  await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  for (let x; (x = antre.shift());) {
    await p.evaluate(({ html, l, t }) => { const k = document.getElementById('k'); k.style.width = `${l}px`; k.style.height = `${t}px`; k.innerHTML = html; for (const e of k.querySelectorAll('[data-muat]')) { let u = parseFloat(getComputedStyle(e).fontSize); const maks = Number(e.dataset.muat); while (e.scrollHeight > maks && u > 20) { u -= 2; e.style.fontSize = `${u}px`; } } for (const e of k.querySelectorAll('[data-pas]')) { const r = document.createRange(); r.selectNodeContents(e); const q = [...r.getClientRects()]; if (q.length) { const g = getComputedStyle(e); e.style.width = `${Math.ceil(Math.max(...q.map((z) => z.right)) - Math.min(...q.map((z) => z.left)) + parseFloat(g.paddingLeft) + parseFloat(g.paddingRight) + 2)}px`; } } }, x);
    await p.screenshot({ path: x.ke, omitBackground: true, clip: { x: 0, y: 0, width: x.l, height: x.t } });
  }
}));
await b.close(); console.log(`lapisan: ${lapis.length} gambar`);
