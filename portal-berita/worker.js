const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '');
const key = s => `a/${slugify(s)}.json`;
const fmt = (d, o = { dateStyle: 'long' }) => new Date(d || Date.now()).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', ...o });
const CATS = ['Nasional', 'Bahari', 'Daerah', 'Layanan Publik', 'Suara Warga', 'Politik', 'Ekonomi', 'Internasional', 'Olahraga', 'Teknologi', 'Gaya Hidup'];
const PHOTOS = [["https://thumb.wikimedia.org/wikipedia/en/thumb/7/7a/Asian_Games_2018_GBK_Stadium_10.jpg/960px-Asian_Games_2018_GBK_Stadium_10.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Asian_Games_2018_GBK_Stadium_10.jpg"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Istana_Negara_%2830139691680%29.jpg/960px-Istana_Negara_%2830139691680%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Istana_Negara_(30139691680).jpg"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Bringharjo_Market_Yogyakarta_-_Pasar_Bringharjo_Jogja_%282025%29_-_img_06.jpg/960px-Bringharjo_Market_Yogyakarta_-_Pasar_Bringharjo_Jogja_%282025%29_-_img_06.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Bringharjo_Market_Yogyakarta_-_Pasar_Bringharjo_Jogja_(2025)_-_img_06.jpg"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Utah_Data_Center_Panorama_%28cropped%29.jpg/960px-Utah_Data_Center_Panorama_%28cropped%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Utah_Data_Center_Panorama_(cropped).jpg"], ["https://thumb.wikimedia.org/wikipedia/en/thumb/7/7a/Asian_Games_2018_GBK_Stadium_10.jpg/960px-Asian_Games_2018_GBK_Stadium_10.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Asian_Games_2018_GBK_Stadium_10.jpg"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Gamelan_Player_1.JPG/960px-Gamelan_Player_1.JPG?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Gamelan_Player_1.JPG"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/Midtown_Manhattan_Skyline_004_%28cropped%29.jpg/960px-Midtown_Manhattan_Skyline_004_%28cropped%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Midtown_Manhattan_Skyline_004_(cropped).jpg"], ["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Pradaksina.jpg/960px-Pradaksina.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail", "https://commons.wikimedia.org/wiki/File:Pradaksina.jpg"], ["https://upload.wikimedia.org/wikipedia/commons/6/62/Tanjung_priok2.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled", "https://commons.wikimedia.org/wiki/File:Tanjung_priok2.jpg"]];
const DEMO = ['Nasional|Judul berita utama tampil besar di bagian teratas beranda', 'Politik|Berita pendamping berada tepat di samping berita utama', 'Ekonomi|Kabar usaha dan pasar punya kanal ekonomi sendiri', 'Teknologi|Kabar gawai dan internet tersusun rapi di kanal teknologi', 'Olahraga|Hasil pertandingan tampil cepat di kanal olahraga', 'Gaya Hidup|Agenda film dan musik mengisi kanal gaya hidup', 'Internasional|Peristiwa luar negeri dirangkum di kanal internasional', 'Nasional|Foto dipotong seragam agar tata letak tetap rapi', 'Daerah|Judul panjang tetap nyaman dibaca di layar ponsel']
  .map((x, n) => { const [c, t] = x.split('|'); return { c, t, slug: `contoh-${n + 1}`, demo: true, e: 'Ringkasan singkat muncul di sini supaya pembaca tahu isi berita sebelum membukanya.', i: PHOTOS[n][0], src: PHOTOS[n][1] }; });
const STATIC = {
  tentang: ['Tentang kami', 'Media Bahari adalah media berita umum nasional dengan keunggulan khusus pada isu bahari dan masyarakat pesisir.\n\n## Arah pemberitaan\n\nMengutamakan fakta dan keberimbangan.\n\nMengangkat suara masyarakat kecil.\n\nMengawasi pelayanan publik.\n\nMemberikan ruang bagi berita daerah.\n\nMenjadi media informasi kemaritiman Indonesia.'],
  redaksi: ['Redaksi', 'Susunan redaksi segera dipublikasikan.'],
  'pedoman-media-siber': ['Pedoman media siber', 'Redaksi merujuk Pedoman Pemberitaan Media Siber dari Dewan Pers. Naskah lengkapnya ada di dewanpers.or.id.'],
  disclaimer: ['Disclaimer', 'Berita disusun untuk tujuan informasi. Koreksi dan hak jawab dapat disampaikan kepada redaksi.'],
  privasi: ['Kebijakan privasi', 'Media Bahari dapat dibaca tanpa mendaftar. Nama dan kontak yang Anda kirim lewat formulir hanya dibaca redaksi dan tidak pernah ditayangkan.\n\n## Iklan dan kuki\n\nSitus ini memakai Google AdSense untuk menayangkan iklan. Vendor pihak ketiga, termasuk Google, menggunakan kuki untuk menayangkan iklan berdasarkan kunjungan Anda sebelumnya ke situs ini atau situs lain.\n\nDengan kuki iklan, Google dan mitranya dapat menayangkan iklan kepada Anda berdasarkan kunjungan ke situs ini dan/atau situs lain di internet.\n\nAnda dapat menonaktifkan iklan hasil personalisasi di Setelan Iklan Google (https://www.google.com/settings/ads), atau menonaktifkan kuki vendor pihak ketiga di www.aboutads.info. Cara Google memakai data dijelaskan di https://policies.google.com/technologies/partner-sites.\n\n## Hak Anda\n\nAnda dapat meminta salinan, perbaikan, atau penghapusan data kiriman Anda lewat halaman Kirim berita.'],
  kontak: ['Kontak', 'Alamat kontak redaksi segera dicantumkan.']
};
const CSS = `:root{--n:#0b1f3a;--r:#c4122f;--l:#e3e6ea;--m:#5d6673}*{box-sizing:border-box}body{margin:0;font:16px/1.6 'Plus Jakarta Sans',system-ui,sans-serif;color:#141a22;background:#fff;overflow-wrap:anywhere}a{color:inherit;text-decoration:none}h3 a:hover,nav a:hover{color:var(--r)}.w{max-width:1140px;margin:auto;padding:0 16px}.bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}.top{background:var(--n);color:#fff;font-size:13px;padding:6px 0}.top a{margin-left:14px}.mast{padding:16px 0}.logo{font:700 clamp(28px,7vw,44px)/1 'Source Serif 4',serif;color:var(--n);border-left:9px solid var(--r);padding-left:12px}input,textarea,select{font:inherit;padding:10px 12px;border:1px solid #c5cbd3;border-radius:6px;max-width:100%}nav{position:sticky;top:0;z-index:2;background:#fff;border-top:1px solid var(--l);border-bottom:3px solid var(--n)}nav .w{display:flex;gap:22px;overflow-x:auto;white-space:nowrap;padding-block:10px;font-weight:600}.tick{display:flex;overflow:hidden;border-bottom:1px solid var(--l);font-size:14px}.tick b{background:var(--r);color:#fff;padding:6px 14px;z-index:1}.tick div{display:flex;gap:48px;white-space:nowrap;padding:6px 20px;animation:t 45s linear infinite}.tick:hover div{animation-play-state:paused}@keyframes t{to{transform:translateX(-100%)}}@media(prefers-reduced-motion:reduce){.tick div{animation:none}}img,.ph{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--l);border-radius:4px}.ph{display:grid;place-items:center;background:var(--n);color:#fff;font:700 16px 'Source Serif 4',serif}h1,h2,h3{font-family:'Source Serif 4',serif;line-height:1.2;margin:6px 0}h3{font-size:19px}.lead h3{font-size:clamp(27px,4vw,40px)}.k{color:var(--r);font-weight:600;font-size:13px}.demo{font-size:11px;color:var(--m);border:1px solid var(--l);border-radius:3px;padding:0 5px}time,.mut{color:var(--m);font-size:13px}.hero{display:grid;gap:24px;padding:24px 0;border-bottom:1px solid var(--l)}.row{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--l)}.row>a{flex:none;width:clamp(108px,26vw,150px)}.row h3{font-size:17px}.wide>a{width:clamp(108px,28vw,240px)}.h{font-size:25px;border-left:6px solid var(--r);padding-left:10px;margin:32px 0 14px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:24px}.art{max-width:720px;margin:24px auto}.art h1{font-size:clamp(30px,6vw,46px)}.body{font:19px/1.75 'Source Serif 4',serif}blockquote{margin:0;border-left:4px solid var(--r);padding-left:16px;font-style:italic}.btn{display:inline-block;background:var(--r);color:#fff;border:0;border-radius:6px;padding:11px 18px;font:600 15px 'Plus Jakarta Sans',sans-serif;cursor:pointer}.f input,.f textarea,.f select{display:block;width:100%;margin:4px 0 16px}.stats{display:flex;gap:10px;margin:16px 0}.stats div{flex:1;border:1px solid var(--l);border-radius:8px;padding:10px}.stats b{display:block;font:700 28px 'Source Serif 4',serif}.item{padding:12px 0;border-bottom:1px solid var(--l)}footer{background:var(--n);color:#cfd6e0;margin-top:48px;font-size:14px}footer .grid{padding-block:32px}footer a{display:block}@media(min-width:860px){.hero{grid-template-columns:1.9fr 1fr}}`;

const THEME = `:root{--n:#0c1c3d;--r:#8a6a22;--g:#c6a354;--l:#e8e2d3;--m:#5f6675}body{background:#fbfaf7}[hidden]{display:none!important}
.top,.tick b{background:var(--n);color:#e9d9ae}.tick b,.tick div{flex:none}.mast.w{max-width:none;padding:22px max(16px,calc(50% - 554px));background:var(--n);border-top:1px solid #ffffff1f}.mast a{color:#fff}.mast .logo{border:0;padding:0}.logo::after{content:"";display:block;width:56px;height:3px;margin-top:10px;background:var(--g)}
nav{border:0;border-bottom:1px solid var(--l);box-shadow:0 2px 14px #0c1c3d0f}nav a{border-bottom:2px solid transparent;transition:.2s}nav a:hover{border-color:var(--g)}
.own{text-align:center;padding:14px;background:#fff;border-bottom:1px solid var(--l)}.own small{display:block;color:var(--m);font-size:13px}.own b{font:700 24px 'Source Serif 4',serif;color:var(--n)}
img,.ph{border-radius:8px}article>a{overflow:hidden;border-radius:8px}article img{transition:transform .5s}article:hover>a img{transform:scale(1.04)}
.h{border:0;padding:0 0 8px;color:var(--n);border-bottom:1px solid var(--l)}
input,textarea,select{background:#fff;border-radius:8px}input:focus,textarea:focus,select:focus{outline:2px solid var(--g)}
.btn{background:var(--n);border-radius:8px;transition:.2s}.btn:hover{background:#1a3266}.btn.alt{background:#fff;color:var(--n);border:1px solid var(--l)}footer{background:var(--n);border-top:3px solid var(--g)}
.card{background:#fff;border:1px solid var(--l);border-radius:14px;padding:24px;margin:20px 0;box-shadow:0 12px 32px #0c1c3d14}.login{max-width:400px;margin:56px auto;border-top:3px solid var(--g)}.pw{display:block;position:relative}.pw button{position:absolute;right:10px;top:15px;border:0;background:none;color:var(--r);cursor:pointer;font-weight:600}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin:20px 0}.tabs a{padding:8px 16px;border-radius:99px;border:1px solid var(--l);background:#fff;font-weight:600}.tabs a.on{background:var(--n);color:#fff}
.adm{display:flex;gap:14px;align-items:center;background:#fff;border:1px solid var(--l);border-radius:12px;padding:12px;margin:10px 0;transition:.2s}.adm:hover{border-color:var(--g);box-shadow:0 8px 20px #0c1c3d12}.adm img,.adm .ph{width:84px;flex:none;font-size:12px}.adm h3{font-size:17px}.badge{border-radius:99px;padding:1px 10px;font-size:12px;font-weight:600;background:#fdf1d5;color:#7a5410}.badge.on{background:#dcf3e4;color:#17603a}.stats div{background:#fff;border-radius:12px}
.seg{display:flex;gap:4px;padding:4px;background:#0000000d;border-radius:12px;margin:12px 0 16px}.seg label{flex:1;text-align:center;padding:9px 0;border-radius:9px;font-weight:600;cursor:pointer;transition:.25s}.f .seg input{position:absolute;opacity:0;width:1px;margin:0}.seg label:has(:checked){background:var(--n);color:#fff;box-shadow:0 4px 12px #0003}.seg label:has(:focus-visible){outline:2px solid var(--g)}.card,.adm,.stats div{animation:in .45s ease both}.adm:nth-of-type(even){animation-delay:.08s}@keyframes in{from{opacity:0;transform:translateY(10px)}}.btn:active{transform:scale(.97)}@media(prefers-reduced-motion:reduce){*{transition:none!important}}`;
const img = a => a.i ? `<img src="${esc(a.i)}" alt="" loading="lazy">` : `<div class="ph">${esc(a.c)}</div>`;
const tag = a => `<a class="k" href="/${slugify(a.c)}">${esc(a.c)}</a>${a.demo ? ' <span class="demo">Contoh</span>' : ''}`;
const card = (a, cls = '', sum) => `<article class="${cls}"><a href="/berita/${a.slug}">${img(a)}</a><div>${tag(a)}<h3><a href="/berita/${a.slug}">${esc(a.t)}</a></h3>${sum ? `<p class="mut">${esc(a.e)}</p>` : ''}<time>${fmt(a.d)}</time></div></article>`;

/** Halaman publik: segar semenit; sesudah itu salinan CDN tetap tampil sambil diperbarui, juga saat situsnya sedang gagal. */
const SIMPAN = 'public, max-age=60, stale-while-revalidate=600, stale-if-error=86400';
function page(env, { title, body, status = 200, simpan = true, desc = 'Berita terkini dan tepercaya', image, url, noindex, admin, who, ticker = [], lang = 'id' }) {
  const n = esc(env.cfg.name), links = keys => keys.map(k => `<a href="/${k}">${STATIC[k][0]}</a>`).join('');
  const at = url ? new URL(url).pathname : '', on = h => at === h ? ' class="on"' : '';
  // AdSense: tag meta di setiap halaman publik, cuplikan kode di halaman yang diindeks. Google hanya mendukung CSP dengan nonce.
  const pub = !admin && /^pub-\d{16}$/.test(env.cfg.adsense) ? env.cfg.adsense : '', nonce = pub && crypto.randomUUID().replace(/-/g, '');
  const ads = pub ? `<meta name="google-adsense-account" content="ca-${pub}">${noindex || status !== 200 ? '' : `<script nonce="${nonce}" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${pub}" crossorigin="anonymous"></script>`}` : '';
  const head = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${env.cfg.c1}"><title>${esc(title)} - ${n}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${image ? `<meta property="og:image" content="${esc(image)}">` : ''}${url ? `<link rel="canonical" href="${esc(url)}">` : ''}${noindex || admin ? '<meta name="robots" content="noindex">' : ''}<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@800&family=Playfair+Display:wght@800&family=Plus+Jakarta+Sans:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,700&display=swap" rel="stylesheet"><style>${CSS}${THEME}${look(env.cfg)}${UI}${FX}</style><link rel="manifest" href="/manifest.webmanifest">${ads}<script src="/app.js" defer${pub && ` nonce="${nonce}"`}></script></head><body class="${env.cfg.anim === false ? '' : 'fx'}">`;
  const html = admin ? `${head}<header class="mast w bar"><a class="logo" href="${env.P}">Redaksi</a><span class="hr"><a href="/">Lihat situs</a>${who ? '<form method="post" action="${env.P}/logout"><button class="out">Keluar</button></form>' : ''}</span></header><main class="w" style="max-width:820px">${body}</main>`
    : `${head}<div class="top"><div class="w bar"><span class="date" id="tgl">${CAL}<span class="xl">${fmt(0, { dateStyle: 'full' })}</span><span class="xs">${fmt(0, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</span></span><span class="tl">${links(['tentang', 'redaksi'])}<a href="${lang === 'en' ? '/' : '/en'}">${lang === 'en' ? 'Indonesia' : 'English'}</a></span></div></div><header class="mast w bar site">${MAP}${GLOBE}<a class="brand" href="/">${MB}<span><span class="logo">${n}</span><small>${esc(env.cfg.tagline)}</small></span></a><form class="find" action="/search"><input name="q" type="search" placeholder="${esc(env.cfg.find)}" aria-label="Cari berita"><button aria-label="Cari">${LENS}</button></form></header><nav><div class="w"><a class="home" href="/" aria-label="Beranda">${HOME}</a><a href="/"${on('/')}>Beranda</a>${env.cfg.cats.map(c => `<a href="/${slugify(c)}"${on('/' + slugify(c))}>${esc(c)}</a>`).join('')}<a href="/galeri">Galeri</a></div></nav>${ticker.length ? `<div class="tick">${env.cfg.tick ? `<b>${esc(env.cfg.tick)}</b>` : ''}<div>${ticker.slice(0, 6).map(a => `<a href="/berita/${a.slug}">${esc(a.t)}</a>`).join('')}</div></div>` : ''}${env.cfg.brand ? `<section class="bah"><svg class="boat" viewBox="0 0 48 40" aria-hidden="true"><path fill="currentColor" d="M22 2v26H6zM26 8l15 20H26zM4 31h40l-7 8H11z"/></svg><b>${esc(env.cfg.brand)}</b><small>${esc(env.cfg.motto)}</small>${['b', 'a'].map(w => `<svg class="wave ${w}" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20Q75 0 150 20T300 20T450 20T600 20T750 20T900 20T1050 20T1200 20V40H0Z"/></svg>`).join('')}</section>` : ''}<main class="w">${body}</main><footer><div class="w grid"><div><h2>${n}</h2>${esc(env.cfg.tagline)}</div><div>${links(['tentang', 'redaksi', 'kontak'])}</div><div>${links(['pedoman-media-siber', 'disclaimer', 'privasi'])}</div></div><div class="w" style="padding-bottom:20px">© ${new Date().getFullYear()} ${n} <a href="/lapor" style="margin-left:16px">Kirim berita atau koreksi</a> <a href="/feed.xml" style="margin-left:16px">RSS</a> <a href="${FB}" target="_blank" rel="noopener" style="margin-left:16px">Facebook</a> <a href="/tersimpan" style="margin-left:16px">Berita tersimpan</a> <button type="button" data-dark style="margin-left:16px;background:none;border:0;color:inherit;font:inherit;cursor:pointer">Mode malam</button></div></footer>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': admin || !simpan ? 'no-store' : SIMPAN, 'x-content-type-options': 'nosniff', ...(admin && { 'x-robots-tag': 'noindex, nofollow, noarchive', 'referrer-policy': 'same-origin' }), 'content-security-policy': pub ? `object-src 'none'; script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; base-uri 'none'; worker-src 'self' blob:; form-action 'self'; frame-ancestors 'none'` : "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https: blob:; script-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-src https://www.youtube-nocookie.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
}

async function index(env) {
  const out = []; let cursor;
  do {
    const r = await env.DATA.list({ prefix: 'a/', cursor, include: ['customMetadata'] });
    out.push(...r.objects.map(o => ({ ...JSON.parse(o.customMetadata?.m || '{}'), slug: o.key.slice(2, -5) })));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => String(b.d).localeCompare(String(a.d)));
}
const UI = `body{font:16px/1.65 'Plus Jakarta Sans',system-ui,sans-serif;color:#1b1f27}h1,h2,h3{letter-spacing:-.01em}h3{font-size:18px;line-height:1.3}.lead h3{font-size:clamp(24px,6.4vw,40px);line-height:1.2}.row h3{font-size:16px}.k{font-size:12.5px;font-weight:700}time{font-size:12px}.body{font-size:18px}
.top{font-size:12px;padding:7px 0}.top .bar{flex-wrap:nowrap}.xl{display:none}@media(min-width:700px){.xl{display:inline}}@media(min-width:700px){.xs{display:none}}.tl{flex:none}
.mast.w{position:relative;flex-wrap:nowrap;padding-top:16px;padding-bottom:16px}.brand{min-width:0}.brand small{display:block;margin-top:6px;font-size:12px;opacity:.85}.mast .logo{font:800 clamp(30px,8.6vw,46px)/1.05 'Playfair Display',serif}.logo::after{display:none}
nav .w{gap:2px;padding-block:0;padding-inline:8px;scrollbar-width:none;font-size:14px}nav .w::-webkit-scrollbar{display:none}nav a{padding:12px 10px 9px;border-bottom:3px solid transparent;color:#262b35}nav a.on{color:var(--r);border-color:var(--r)}
.tick{align-items:center;font-size:13px;background:#fff;color:#262b35}.tick b{margin:6px 0;border-radius:0 99px 99px 0;padding:2px 14px 3px;font-size:12px}.tick div{padding-block:8px}
.own{display:flex;justify-content:center;align-items:baseline;flex-wrap:wrap;column-gap:8px;padding:9px 16px}.own small{display:inline;font-size:12px}.own b{font-size:18px}
.note{margin:10px 0 0;text-align:center;font-size:12px;color:var(--m)}.hero{padding:14px 0 20px}.h{font-size:22px;margin-top:28px}
.top{font-size:11px;border-bottom:1px solid #ffffff2e}.date{display:flex;align-items:center;gap:5px;white-space:nowrap;padding:7px 12px 7px 0;margin:-7px 0;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}.tl{display:flex;white-space:nowrap}.tl a{margin:0;padding:0 7px;border-left:1px solid #ffffff66}.tl a:first-child{border:0}.tl a:last-child{padding-right:0}@media(max-width:379px){.tl a{padding:0 4px}.tl a:first-child{padding-left:0}}
.site.mast.w{overflow:hidden;flex-direction:column;align-items:stretch;gap:12px;padding-top:18px;padding-bottom:16px;background:linear-gradient(135deg,#0003 0 12%,#0000 12%),linear-gradient(160deg,#0000 78%,#ffffff24 78% 84%,#0000 84% 88%,#ffffff17 88%),linear-gradient(110deg,var(--n),var(--c1) 45%,var(--c2))}
.map{position:absolute;right:-20px;top:0;height:100%;opacity:.16;pointer-events:none}.brand{display:flex;align-items:center;gap:10px;position:relative}.mb{width:clamp(70px,20vw,124px);flex:none}.mast .logo{font:700 clamp(30px,8.8vw,60px)/1 'Source Serif 4',serif;letter-spacing:-.02em;white-space:nowrap}
.brand small{display:flex;align-items:center;gap:6px;font:italic 400 clamp(9.5px,2.7vw,17px)/1.4 'Source Serif 4',serif;opacity:1}.brand small::before,.brand small::after{content:"";flex:1;min-width:8px;border-top:1px solid currentColor}
.find{display:flex;position:relative;background:#fff;border-radius:10px;padding:3px}.find input{flex:1;min-width:0;border:0}.find button{border:0;border-radius:8px;width:48px;background:var(--c1);color:#fff;cursor:pointer;display:grid;place-items:center}
@media(min-width:860px){.site.mast.w{flex-direction:row;align-items:center;justify-content:space-between;padding-top:28px;padding-bottom:28px}.find{width:340px}}
nav{border:0;border-bottom:4px solid var(--c1);border-image:none}nav .w{gap:0;align-items:stretch}nav a{border:0;padding:12px 13px;display:flex;align-items:center}nav a.home{background:var(--n);color:#fff}nav a.on:not(.home){background:var(--c1);color:#fff}.banner{aspect-ratio:auto;height:auto;margin-top:14px}
.bah{position:relative;overflow:hidden;text-align:center;padding:16px 16px 38px;color:#ffe9b0;background:linear-gradient(120deg,var(--n),var(--c1))}.bah .boat{display:block;width:38px;height:32px;margin:0 auto 4px}.bah b{display:block;font:800 clamp(26px,8vw,42px)/1.25 'Playfair Display',serif;background:linear-gradient(90deg,#ffe9b0,#fff,#e8b84b,#ffe9b0) 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}.bah small{display:block;font:italic 400 15px 'Source Serif 4',serif;color:#fff}.bah .wave{position:absolute;left:0;bottom:-2px;width:200%;height:24px;fill:#ffffff40}.bah .wave.b{height:34px;fill:#ffffff1f}.fx .bah b{animation:shimmer 6s linear infinite}.fx .bah .boat{animation:bob 3s ease-in-out infinite}.fx .bah .wave{animation:roll 7s linear infinite}.fx .bah .wave.b{animation:roll 12s linear infinite reverse}@keyframes shimmer{to{background-position:200% 0}}@keyframes bob{0%,100%{transform:rotate(-7deg)}50%{transform:translateY(-4px) rotate(7deg)}}@keyframes roll{to{transform:translateX(-50%)}}@media(prefers-reduced-motion:reduce){.bah *{animation:none!important}}
html.dark{background:#151515}html.dark body{filter:invert(.92) hue-rotate(180deg)}html.dark img,html.dark .bah,html.dark .top,html.dark .mast,html.dark footer{filter:invert(1) hue-rotate(180deg)}`;
const ico = (d, z, extra = 'fill="none" stroke="currentColor" stroke-width="2.4"') => `<svg viewBox="0 0 24 24" width="${z}" height="${z}" ${extra}><path d="${d}"/></svg>`;
const CAL = ico('M4 5h16v15H4zM4 10h16M8 3v4M16 3v4', 14), LENS = ico('M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-4-4', 20), HOME = ico('M12 3 2 12h3v9h5v-6h4v6h5v-9h3z', 18, 'fill="currentColor"');
const MB = `<svg class="mb" viewBox="0 0 120 88" aria-hidden="true"><path d="M20 66V20h12l18 24 18-24h10v46H65V42L50 61 33 42v24z" fill="#fff"/><path d="M66 20h20c20 0 20 22 7 23 17 2 15 23-6 23H66V54h20c6 0 6-7 0-7H72V37h13c6 0 6-6 0-6H66z" fill="var(--c2)" stroke="#fff" stroke-width="2"/><path d="M96 10C124 22 103 56 62 74S0 84 8 62C4 80 34 79 66 65s56-46 30-55z" fill="#fff"/></svg>`;
const MAP = `<svg class="map" viewBox="0 0 360 150" aria-hidden="true"><defs><pattern id="dot" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#fff"/></pattern></defs><path fill="url(#dot)" d="M12 42 50 22l50-2 25 12-13 16-12 12-8 12-12-2-12-18-13-12-25 5zM100 82l25 4 13 14-13 20-13 25-6-20-8-25zM170 52l8-17 22-13 15 8-10 15-15 7-10 3zM165 62l25-7 22 7 16 18-13 15-5 20-12 10-8-25-8-12-14-3-8-10zM215 30l45-12 60 4 25 13-25 10-10 15-15 5-10 23-10-13-13 7-10-14-17 7-15-15-15-15zM292 112l26-9 14 12-6 17-18-4-14 2z"/></svg>`;
const GLOBE = `<div class="globe" aria-hidden="true"><div>${'<i></i>'.repeat(6)}${'<b></b>'.repeat(3)}</div></div>`;
const FX = `.globe{position:absolute;right:-34px;top:8px;width:150px;height:150px;perspective:600px;opacity:.34;pointer-events:none}@media(min-width:860px){.globe{right:calc(50% - 170px);top:50%;margin-top:-75px}}.globe>div{position:relative;width:100%;height:100%;transform-style:preserve-3d;transform:rotateX(-18deg)}.globe i,.globe b{position:absolute;inset:0;border:1px solid #fff;border-radius:50%}
.globe i:nth-of-type(2){transform:rotateY(30deg)}.globe i:nth-of-type(3){transform:rotateY(60deg)}.globe i:nth-of-type(4){transform:rotateY(90deg)}.globe i:nth-of-type(5){transform:rotateY(120deg)}.globe i:nth-of-type(6){transform:rotateY(150deg)}.globe b{transform:rotateX(90deg)}.globe b:nth-of-type(2){transform:translateY(-25%) rotateX(90deg) scale(.866)}.globe b:nth-of-type(3){transform:translateY(25%) rotateX(90deg) scale(.866)}
.fx .globe>div{animation:globe 14s linear infinite}@keyframes globe{from{transform:rotateX(-18deg) rotateY(0)}to{transform:rotateX(-18deg) rotateY(360deg)}}
.brand{perspective:500px}.fx .mb{animation:swing 6s ease-in-out infinite}@keyframes swing{0%,100%{transform:rotateY(-24deg)}50%{transform:rotateY(24deg) rotateX(8deg) translateY(-4px)}}
.fx .site.mast::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.4;background:radial-gradient(circle,#fff 1px,#0000 2px) 0 0/90px 70px,radial-gradient(circle,#ffd98a 1.5px,#0000 3px) 40px 30px/140px 110px;animation:stars 18s linear infinite}@keyframes stars{to{background-position:0 -140px,40px -190px}}
.fx .site.mast::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,#0000 42%,#ffffff30 50%,#0000 58%);animation:sweep 7s ease-in-out infinite}@keyframes sweep{0%,55%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.fx article>a{transition:transform .5s,box-shadow .5s}.fx article:hover>a,.fx article:active>a{transform:perspective(700px) rotateX(6deg) rotateY(-8deg) translateY(-4px);box-shadow:0 22px 34px #0000002e}
@supports (animation-timeline:view()){.fx .hero article,.fx .big article,.fx .grid>article,.fx .grid>section,.fx .wide{animation:rise linear backwards;animation-timeline:view();animation-range:entry 0% entry 80%}}@keyframes rise{from{opacity:.35;transform:perspective(900px) rotateX(32deg) translateY(48px) scale(.93)}}
.fx .own b{display:inline-block;animation:float 5s ease-in-out infinite}@keyframes float{50%{transform:perspective(300px) rotateX(16deg) translateY(-2px)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important}}
.ikuti{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:28px 0;padding:16px 18px;border-radius:12px;background:#0866ff;color:#fff}.ikuti svg{flex:none}.ikuti div{flex:1 1 210px}.ikuti b,.ikuti span{display:block}.ikuti b{font-size:17px;line-height:1.3}.ikuti span{font-size:14px;line-height:1.45;margin-top:2px}.ikuti a{background:#fff;color:#0a4fc4;font-weight:700;border-radius:8px;padding:11px 18px}`;
const PRESETS = [['Merah Putih', '#a8000d', '#e60a18'], ['Delima', '#6d0a2c', '#e8466a'], ['Senja', '#8e1b3a', '#ff8a5b'], ['Samudra', '#0b2a5b', '#1f8fd1'], ['Zamrud', '#0a5443', '#27a879'], ['Ungu Raja', '#3b1470', '#9159e8'], ['Emas Malam', '#17120a', '#9a7624']];
const LAYOUTS = { koran: 'Koran: berita utama dan daftar samping', majalah: 'Majalah: foto besar dan kartu', ringkas: 'Ringkas: daftar berita terbaru' };
const look = ({ c1, c2 }) => {
  const lum = h => (parseInt(h.slice(1, 3), 16) * .299 + parseInt(h.slice(3, 5), 16) * .587 + parseInt(h.slice(5), 16) * .114) / 255;
  const ink = lum(c1) > .6 ? '#1d1416' : '#fff', end = ink === '#fff' && lum(c2) > .6 ? `color-mix(in srgb,${c1} 65%,${c2})` : c2;
  return `:root{--c1:${c1};--c2:${c2};--ink:${ink};--n:color-mix(in srgb,${c1} 50%,#14070a);--r:color-mix(in srgb,${c1} 90%,#000);--g:${c2};--l:#eee6e6}
body{background:linear-gradient(180deg,color-mix(in srgb,var(--c2) 9%,#fff),#fff 520px) #fff}
.mast.w,.btn,.tick b,.tabs a.on,footer{background:linear-gradient(170deg,#fff0 55%,#ffffff2b),linear-gradient(120deg,var(--n),var(--c1) 50%,${end});color:var(--ink)}
.mast a,footer a{color:var(--ink)}.logo::after{background:linear-gradient(90deg,#fff 60%,#fff0)}.top{background:var(--n);color:#fff}.btn:hover{background:var(--n);color:#fff}.btn.alt{background:#fff;color:var(--r)}
nav{border-bottom:3px solid;border-image:linear-gradient(90deg,var(--c1),var(--c2),#fff) 1}.own{background:linear-gradient(90deg,color-mix(in srgb,var(--c1) 14%,#fff),#fff,color-mix(in srgb,var(--c1) 14%,#fff))}.own b,.h{color:var(--n)}footer{border-top:0}
.big article{position:relative;margin:24px 0}.big article>div{position:absolute;inset:auto 0 0;padding:64px 20px 16px;border-radius:0 0 8px 8px;background:linear-gradient(#0000,#000d);color:#fff}.big a,.big p,.big time{color:#fff}.big img,.big .ph{aspect-ratio:4/5}.big h3{font-size:clamp(25px,5vw,44px)}@media(min-width:700px){.big img,.big .ph{aspect-ratio:21/9}}
.opt{display:block;border:1px solid var(--l);border-radius:10px;padding:12px;margin:8px 0}.f .opt input,.f .pick input{display:inline;width:auto;margin:0 8px 0 0}.pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin:8px 0 16px}.pick label{color:#fff;font-weight:600;border-radius:12px;padding:20px 12px;text-shadow:0 1px 3px #0008}.two{display:flex;gap:12px}.two label{flex:1}.f input[type=color]{height:52px;padding:4px}#sw{height:90px;border-radius:12px;display:grid;place-items:center;color:#fff;font:700 24px 'Source Serif 4',serif;text-shadow:0 1px 4px #000a;margin-bottom:16px}
.site.mast .logo{font:800 clamp(27px,7.8vw,56px)/1.15 'Cinzel',serif;letter-spacing:.01em;${ink === '#fff' ? 'background:linear-gradient(100deg,#fff 0,#fff 30%,#ffd36a 45%,#fff3c4 55%,#fff 70%) 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 2px #0008)' : 'color:var(--ink)'}}
.site .brand small:empty{display:none}.fx .site.mast .logo{animation:shine 4s linear infinite}@keyframes shine{to{background-position:-200% 0}}.fx .brand small{animation:in .9s .2s ease both}.fx section.own{animation:in .8s ease both}.fx nav a{animation:in .5s ease both}.fx nav a:nth-child(even){animation-delay:.12s}.fx .tick b{animation:glow 2s ease-in-out infinite}@keyframes glow{50%{filter:brightness(1.45)}}.find{transition:box-shadow .3s}.find:focus-within{box-shadow:0 0 0 3px #ffd36a}
.pin{text-align:center}.dots{display:flex;justify-content:center;gap:14px;margin:14px}.dots i{width:16px;height:16px;border-radius:50%;border:2px solid var(--c1);transition:.2s}.dots i.on{background:var(--c1);transform:scale(1.25)}.keys{display:grid;grid-template-columns:repeat(3,72px);justify-content:center;gap:14px;margin:12px 0}.keys button{height:72px;border-radius:50%;border:1px solid var(--l);background:#fff;color:var(--n);font:700 28px 'Source Serif 4',serif;cursor:pointer;box-shadow:0 6px 14px #0002;transition:.15s}.keys button:active{transform:scale(.9);background:var(--c1);color:#fff}
.card.pin{margin-top:16px;background:radial-gradient(130% 70% at 50% 0,var(--c1),color-mix(in srgb,var(--c1) 22%,#0d0306));color:#fff;border:1px solid #d9ae4e}.pin h1,.pin h3{color:#fff8e6}.pin label,.pin .k{color:#fbe3a2}.pin .mut{color:#f3dada}.pin select{color:#1b1f27}
.pin .seg{background:#ffffff1f}.pin .seg label{color:#fff}.pin .seg label:has(:checked){background:#e8c368;color:#2a0508}.pin .acc{display:none}.pin:has(input[value=owner]:checked) .acc-owner,.pin:has(input[value=admin]:checked) .acc-admin,.pin:has(input[value=writer]:checked) .acc-writer{display:block}
.pin .keys{grid-template-columns:repeat(3,76px);gap:16px}.pin .keys button{height:76px;background:radial-gradient(circle at 35% 28%,var(--c1),color-mix(in srgb,var(--c1) 40%,#000));color:#fbe3a2;border:1px solid #e8c36877;font-size:32px}.pin .keys button:active{background:#e8c368;color:#2a0508}.pin .dots i{border-color:#e8c368}.pin .dots i.on{background:#e8c368}
.mast .hr{display:flex;gap:12px;align-items:center}.hr form{margin:0}.out{border:0;border-radius:99px;padding:8px 18px;background:#fff;color:var(--r);font:700 14px 'Plus Jakarta Sans',sans-serif;cursor:pointer}
section.own{flex-direction:column;align-items:center;row-gap:2px;padding:18px 16px 20px;position:relative;overflow:hidden;background:radial-gradient(130% 170% at 50% 0,var(--c1),color-mix(in srgb,var(--c1) 25%,#12040a) 72%);border-block:2px solid #d9ae4e}
section.own small{display:flex;align-items:center;gap:10px;font:italic 400 14px 'Source Serif 4',serif;color:#fbe9bd}section.own small:empty{display:none}
section.own small::before,section.own small::after{content:"";width:44px;height:1px;background:linear-gradient(90deg,#0000,#d9ae4e)}section.own small::after{transform:scaleX(-1)}
section.own b{font:800 clamp(22px,6.6vw,34px)/1.35 'Cinzel',serif;text-align:center;background:linear-gradient(100deg,#f0cc6e 30%,#fffbe8 50%,#f0cc6e 70%) 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 2px #0009)}
.fx section.own b{animation:shine 5s linear infinite}.fx section.own::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,#0000 42%,#ffffff24 50%,#0000 58%);animation:sweep 6s ease-in-out infinite}`;
};
/** Halaman Facebook resmi (pemilik, 28 Des 2026): ajakan mengikuti di beranda, di akhir berita, dan di kaki situs. */
const FB = 'https://www.facebook.com/media.bahari';
const ikuti = `<aside class="ikuti"><svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><path fill="#0866ff" d="M13.6 20v-6.6h2.2l.4-2.7h-2.6V9c0-.8.3-1.4 1.5-1.4h1.3V5.2c-.3 0-1.1-.1-2-.1-2.1 0-3.5 1.3-3.5 3.6v2H8.6v2.7h2.3V20z"/></svg><div><b>Media Bahari ada di Facebook</b><span>Ikuti halamannya, setiap berita baru langsung muncul di beranda Anda.</span></div><a href="${FB}" target="_blank" rel="noopener">Ikuti di Facebook</a></aside>`;
const TXT = [['name', 'Nama media'], ['brand', 'Nama brand penyemangat'], ['motto', 'Kalimat penyemangat'], ['tick', 'Label berita berjalan'], ['find', 'Teks kolom pencarian'], ['adsense', 'Kode AdSense (pub- dan 16 angka)']];
const getCfg = async env => { const o = await env.DATA.get('cfg.json'); const c = { cats: CATS, brand: 'Semangat Bahari', motto: 'Berani berlayar, jujur mengabarkan', name: env.SITE_NAME, owner: env.OWNER_NAME || '', ownLabel: 'Pemilik Media', tick: 'Terkini', find: 'Cari berita', tagline: 'Informasi Aktual, Terpercaya dan Inspiratif', layout: 'koran', c1: '#a8000d', c2: '#e60a18', adsense: env.ADSENSE || '', ...(o && await o.json()), etag: o?.etag || '' }; c.name = String(c.name).replace(/media bahri/i, 'Media Bahari'); return c; };
const getPage = async (env, k) => { const o = await env.DATA.get(`p/${k}.json`); if (o) { const x = await o.json(); return { t: x.t.replace(/Media Bahri/g, 'Media Bahari'), body: x.body.replace(/Media Bahri/g, 'Media Bahari'), etag: o.etag }; } return o ? null : { t: STATIC[k][0], body: STATIC[k][1], etag: '' }; };
const match = etag => etag ? { etagMatches: etag } : new Headers({ 'if-none-match': '*' });
const JS = `addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;const f=b.form,p=f.elements.password,a=f.elements['name_'+f.elements.role.value],k=b.dataset.k;if(!a.value){f.querySelector('.hint').textContent='Pilih akun dulu.';return a.focus()}p.value=k==='b'?p.value.slice(0,-1):k==='x'?'':(p.value+k).slice(0,5);f.querySelectorAll('.dots i').forEach((d,i)=>d.className=i<p.value.length?'on':'');if(p.value.length===5&&!(Date.now()-f.sent<3000)){f.sent=Date.now();f.requestSubmit()}});addEventListener('click',e=>{const b=e.target;if(b.id!=='eye')return;const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'Lihat':'Tutup'});addEventListener('input',e=>{if(e.target.id!=='q'&&e.target.id!=='st')return;const q=document.getElementById('q').value.toLowerCase(),s=document.getElementById('st').value;for(const x of document.querySelectorAll('.adm'))x.hidden=!x.textContent.toLowerCase().includes(q)||!!s&&x.dataset.s!==s});const D=document.documentElement;try{if(localStorage.dark)D.classList.add('dark')}catch(e){}addEventListener('click',e=>{if(e.target.closest('[data-dark]')){D.classList.toggle('dark');localStorage.dark=D.classList.contains('dark')?'1':''}const v=e.target.closest('[data-save]');if(v){const l=JSON.parse(localStorage.saved||'[]').filter(x=>x.u!==location.pathname);l.unshift({u:location.pathname,t:document.querySelector('.art h1').textContent});localStorage.saved=JSON.stringify(l.slice(0,50));v.textContent='Tersimpan'}});addEventListener('DOMContentLoaded',()=>{const s=document.getElementById('saved');if(s){const l=JSON.parse(localStorage.saved||'[]');for(const x of l){const a=document.createElement('a');a.href=x.u;a.textContent=x.t;a.className='adm';s.append(a)}if(!l.length)s.textContent='Belum ada. Tekan Simpan berita saat membaca.'}const t=document.querySelector('textarea[name=body]'),w=document.getElementById('wc');if(!t||!w)return;const k='draft:'+t.form.elements.slug.value,old=localStorage[k],r=document.getElementById('restore'),count=()=>w.textContent=t.value.split(/\\s+/).filter(Boolean).length+' kata';if(old&&old!==t.value){r.hidden=false;r.onclick=()=>{t.value=old;r.hidden=true;count()}}t.addEventListener('input',()=>{localStorage[k]=t.value;count()});count()});addEventListener('click',e=>{const t=e.target.dataset.t;if(!t)return;const b=document.querySelector('.body');if(t==='copy')navigator.clipboard.writeText(location.href).then(()=>e.target.textContent='Tersalin');else if(t==='say'){const s=speechSynthesis;if(s.speaking){s.cancel();e.target.textContent='Dengarkan'}else{for(const x of [document.querySelector('.art h1'),...b.children]){const v=new SpeechSynthesisUtterance(x.textContent);v.lang='id-ID';s.speak(v)}e.target.textContent='Berhenti'}}else b.style.fontSize=Math.min(26,Math.max(15,parseFloat(getComputedStyle(b).fontSize)+(t==='up'?2:-2)))+'px'});addEventListener('change',e=>{const f=e.target.name==='photo'&&e.target.files[0];if(f){const p=document.getElementById('pv');p.src=URL.createObjectURL(f);p.hidden=false}});addEventListener('input',e=>{const f=e.target.form;if(!f||!f.c1)return;if(e.target.name==='preset'){const v=e.target.value.split(',');f.c1.value=v[0];f.c2.value=v[1]}document.getElementById('sw').style.background='linear-gradient(135deg,'+f.c1.value+','+f.c2.value+')'})`;
async function sign(env, v) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', e.encode(env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(v)))));
}
/**
 * Alamat ruang redaksi terenkripsi dan selalu berganti (pemilik, 28 Des 2026: „masuk loginya di sembunyikan, make 5x ketuk di
 * hari tgl bln thn paling atas … di encryption jgn /admin“). Lima ketukan pada tanggal meminta /<sandi>: AES-256-GCM berisi batas
 * waktunya. Sandi yang salah atau lewat waktu dijawab 404 biasa, sama seperti halaman yang tidak ada. Penjaga yang sebenarnya
 * tetap PIN dan kata sandi di belakangnya.
 */
const SANDI = /^\/([\w-]{64})(\/[a-z]+)?$/;
const kunciPintu = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pintu|' + env.ADMIN_PASSWORD)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function pintu(env, menit) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), isi = crypto.getRandomValues(new Uint8Array(20));
  new DataView(isi.buffer).setUint32(0, Math.ceil(Date.now() / 6e4) + menit);
  const b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunciPintu(env), isi));
  return '/' + btoa(String.fromCharCode(...iv, ...b)).replace(/\+/g, '-').replace(/\//g, '_');
}
async function bukaPintu(env, sandi) {
  try {
    const b = Uint8Array.from(atob(sandi.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const isi = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await kunciPintu(env), b.slice(12));
    return new DataView(isi).getUint32(0) > Date.now() / 6e4;
  } catch { return false; }
}
const KUKI = '__Host-mb';
const go = (P, cookie) => new Response(null, { status: 303, headers: { location: P, ...(cookie !== undefined && { 'set-cookie': `${KUKI}=${cookie}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${cookie ? 43200 : 0}` }) } });

// Pintu mesin berita (mesin-berita/): token = HMAC dari kata sandi admin. Hapus selalu menyalin cadangan ke backup/.
const ringkas = a => a?.t_en ? { t_en: a.t_en, e_en: a.e_en, u: a.u, ai: a.ai } : {};
const refsHtml = (a, label, note) => a.refs?.length ? `<p class="mut">${label}: ${a.refs.map(r => /^https:\/\//.test(r.u) ? `<a href="${esc(r.u)}" rel="noopener">${esc(r.n)}</a>` : esc(r.n)).join(', ')}. ${note}</p>` : '';
// Dekode cepat: batas CPU Workers gratis ketat.
const unb64 = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function mesin(req, env) {
  const jawab = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
  if ((env.ADMIN_PASSWORD || '').length < 8 || req.headers.get('authorization') !== `Bearer ${await sign(env, 'mesin')}`) return jawab({ error: 'ditolak' }, 401);
  const b = await req.json();
  if (b.act === 'list') return jawab((await index(env)).map(({ t, e, u, slug, s, ai, tarik, c, d }) => ({ t, e, u, slug, s, ai, tarik, c, d })));
  if (b.act === 'tarik') { // berita mesin (ai) kembali ke draf, tidak dihapus
    const o = await env.DATA.get(key(String(b.slug || '')));
    if (!o) return jawab({ error: 'tidak ada' }, 404);
    const { body, body_en, refs, ...m } = await o.json();
    if (!m.ai) return jawab({ error: 'bukan berita mesin' }, 403);
    m.s = 'draft'; m.tarik = 1; // ditandai: mesin boleh menulis ulang peristiwanya dengan benar
    return jawab({ ok: !!await env.DATA.put(key(String(b.slug)), JSON.stringify({ ...m, body, body_en, refs }), { customMetadata: { m: JSON.stringify(m) }, onlyIf: { etagMatches: o.etag } }) });
  }
  if (b.act === 'purge') {
    const tag = `backup/${new Date().toISOString().slice(0, 10)}/`;
    const salin = async k => { const o = await env.DATA.get(k); if (!o) return ''; const isi = await o.arrayBuffer(); await env.DATA.put(tag + k, isi, { httpMetadata: o.httpMetadata, customMetadata: o.customMetadata }); await env.DATA.delete(k); return k.startsWith('a/') ? new TextDecoder().decode(isi) : ''; };
    let dihapus = 0;
    for (const prefix of ['a/', 'c/', 'v/']) {
      for (const { key: k } of (await env.DATA.list({ prefix, limit: 40 })).objects) {
        const isi = await salin(k); dihapus++;
        if (prefix === 'a/') for (const f of new Set([...isi.matchAll(/\/media\/([\w.-]+)/g)].map(x => x[1]))) await salin(`m/${f}`);
      }
    }
    await env.DATA.put('seeded', '1');
    return jawab({ dihapus });
  }
  if (b.act === 'publish') {
    for (const [name, data] of Object.entries(b.images || {}))
      if (/^[\w-]+\.webp$/.test(name)) await env.DATA.put(`m/${name}`, unb64(data), { httpMetadata: { contentType: 'image/webp' } });
    const a = b.article, cut = (v, n) => String(v || '').slice(0, n);
    const m = { t: cut(a.t, 150), c: cut(a.c, 40) || 'Nasional', e: cut(a.e, 250), i: /^\/media\/[\w.-]+$/.test(a.i) ? a.i : '', s: a.s === 'published' ? 'published' : 'review', by: 'Redaksi AI', d: new Date().toISOString(), t_en: cut(a.t_en, 150), e_en: cut(a.e_en, 250), u: cut(a.refs?.[0]?.u, 300), ai: 1 };
    const base = slugify(m.t).slice(0, 74);
    for (let n = 1; n < 6; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      if (await env.DATA.put(key(slug), JSON.stringify({ ...m, body: a.body, body_en: a.body_en, refs: a.refs }), { customMetadata: { m: JSON.stringify(m) }, onlyIf: new Headers({ 'if-none-match': '*' }) })) return jawab({ slug });
    }
    return jawab({ error: 'judul sudah dipakai' }, 409);
  }
  return jawab({ error: 'perintah tidak dikenal' }, 400);
}

async function admin(req, env, u, P, jalan) {
  env = { ...env, cfg: await getCfg(env), P };
  let who, terkunci = false;
  const show = (body, status) => page(env, { title: 'Redaksi', body, status, admin: true, who });
    const form = req.method === 'POST' ? await req.formData() : null;
  const f = k => String(form.get(k) || '').trim();
  const U = await env.DATA.get('users.json'), users = U ? await U.json() : {};
  const own = k => Object.hasOwn(users, k) && users[k];
  const hash = (k, pw) => sign(env, `pw|${k}|${pw}`);
  const to = l => new Response(null, { status: 303, headers: { location: l } });
  const saveUsers = () => env.DATA.put('users.json', JSON.stringify(users), { onlyIf: match(U?.etag) }).catch(() => null);
  if (form && jalan === '/login') {
    const k = form.has('role') ? f('name_' + f('role')) : '', x = own(k);
    let h = false;
    if (!k && !form.has('role')) {
      const kk = `kunci/${slugify(await sign(env, 'ip' + req.headers.get('cf-connecting-ip')))}`, { n = 0, d = 0 } = (await env.DATA.head(kk))?.customMetadata || {};
      const salah = Date.now() - d < 9e5 ? +n : 0;
      if (salah < 5 && await sign(env, f('password')) === await sign(env, env.ADMIN_PASSWORD)) h = 'master';
      else if (salah < 5) await env.DATA.put(kk, '', { customMetadata: { n: String(salah + 1), d: String(Date.now()) } }).catch(() => {});
      else terkunci = true;
    }
    if (x && !x.off && !(x.lock > Date.now())) {
      const good = x.h === await hash(k, f('password'));
      x.fail = good ? 0 : (x.fail || 0) + 1;
      if (x.fail >= 5) { x.lock = Date.now() + 9e5; x.fail = 0; }
      if (await saveUsers() && good) h = x.h;
    }
    if (h) {
      const until = Date.now() + 432e5, baru = await pintu(env, 730), res = go(baru, `${k}.${until}.${await sign(env, `${k}|${until}|${h}`)}`);
      if (!Object.keys(users).length) res.headers.set('location', baru + '?t=users');
      return res;
    }
  }
  const [, id, exp, sig] = /(?:^|; )__Host-mb=([a-z0-9-]*)\.(\d+)\.([^;]+)/.exec(req.headers.get('cookie') || '') || [];
  const me = id ? own(id) : { n: 'Redaksi', r: 'admin', h: 'master', master: true };
  if (!(exp > Date.now() && me && !me.off && sig === await sign(env, `${id}|${exp}|${me.h}`))) {
    const pw = u.searchParams.has('pw') || (form && !form.has('role'));
    const acc = form && own(f('name_' + f('role'))), lock = acc?.lock, left = 5 - (acc?.fail || 0);
    const err = form ? `<p class="k">${pw ? (terkunci ? 'Terlalu banyak percobaan. Tunggu 15 menit.' : 'Kata sandi salah.') : lock > Date.now() ? `Akun terkunci sampai ${new Date(lock).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })}.` : (left < 5 ? `PIN salah, sisa ${left} percobaan.` : 'PIN salah, atau akun diblokir.') + ' PIN yang berlaku ada di tab Akun.'}</p>` : '';
    const keys = [...'0123456789'].sort(() => Math.random() - .5);
    keys.splice(9, 0, 'b'); keys.push('x');
    const R = [['owner', 'Owner'], ['admin', 'Admin'], ['writer', 'Penulis']], role = form?.get('role') || 'owner';
    const accounts = R.map(([r, l]) => {
      const list = Object.entries(users).filter(([, x]) => x.r === r && !x.off);
      return `<label class="acc acc-${r}">Akun ${l}<select name="name_${r}">${list.length === 1 ? '' : `<option value="">${list.length ? '— pilih akun —' : 'Belum ada akun'}</option>`}${list.map(([k, x]) => `<option value="${k}">${esc(x.n)}</option>`).join('')}</select></label>`;
    }).join('');
    return show(pw ? `<form class="f card login" method="post" action="${P}/login"><h1>Admin utama</h1>${err}<label>Kata sandi<span class="pw"><input type="password" name="password" required><button type="button" id="eye">Lihat</button></span></label><button class="btn" style="width:100%">Masuk</button><p><a class="mut" href="${P}">Kembali ke papan PIN</a></p></form>`
      : `<form class="f card login pin" method="post" action="${P}/login"><h1>Ruang redaksi</h1>${err}${Object.keys(users).length ? '' : '<p class="k">Belum ada akun PIN. Masuk sebagai admin utama untuk membuat Owner.</p>'}<div class="seg">${R.map(([r, l]) => `<label><input type="radio" name="role" value="${r}"${r === role ? ' checked' : ''}>${l}</label>`).join('')}</div>${accounts}<h3>Ketuk PIN</h3><p class="mut hint">5 angka, letaknya selalu diacak.</p><div class="dots">${'<i></i>'.repeat(5)}</div><input type="hidden" name="password"><div class="keys">${keys.map(k => `<button type="button" data-k="${k}">${k === 'b' ? '⌫' : k === 'x' ? '✕' : k}</button>`).join('')}</div><p class="mut">Lima kali salah, akun dikunci 15 menit.</p><a class="mut" href="${P}?pw=1">Masuk sebagai admin utama</a></form>`, 401);
  }
  who = me.n;
  const boss = me.r !== 'writer', canUsers = me.r === 'owner' || me.master;
  const mine = a => a.u ? a.u === id : a.by === me.n;
  if (!await env.DATA.head('seeded')) {
    if (!(await index(env)).length) await Promise.all(DEMO.map(({ slug, t, c, e, i }, n) => {
      const m = { t, c, e, i, s: 'published', by: 'Redaksi', demo: true, d: new Date(Date.now() - n * 6e4).toISOString() };
      return env.DATA.put(key(slug), JSON.stringify({ ...m, body: 'Ini berita contoh. Sunting atau hapus melalui portal redaksi.' }), { customMetadata: { m: JSON.stringify(m) } });
    }));
    await env.DATA.put('seeded', '1');
  }
  if (form && jalan === '/logout') return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': go(P, '').headers.get('set-cookie') } });
  if (form && jalan === '/delete') {
    const o = await env.DATA.get(key(f('slug'))), a = o && await o.json();
    if (!boss && (!a || !mine(a) || a.s === 'published')) return go(P);
    if (a?.i?.startsWith('/media/')) await env.DATA.delete(`m/${a.i.slice(7)}`);
    await env.DATA.delete(key(f('slug')));
    return go(P);
  }
  if (form && jalan === '/save') {
    let photo = f('image');
    const file = form.get('photo');
    if (file?.size) {
      const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const ext = b[0] === 255 && b[1] === 216 ? 'jpeg' : b[0] === 137 && b[1] === 80 ? 'png' : b[8] === 87 && b[9] === 69 ? 'webp' : '';
      if (!ext || file.size > 5e6) return show('<p>Foto harus JPG, PNG, atau WebP, maksimal 5 MB. Kembali untuk memperbaiki.</p>', 400);
      const name = `${crypto.randomUUID()}.${ext}`;
      await env.DATA.put(`m/${name}`, await file.arrayBuffer(), { httpMetadata: { contentType: `image/${ext}` } });
      photo = `/media/${name}`;
    }
    const old = f('slug'), slug = slugify(old || f('title'));
    const prev = old && await env.DATA.get(key(old)).then(o => o?.json());
    if (!boss && prev && !mine(prev)) return show('<p>Penulis hanya bisa menyunting tulisannya sendiri.</p>', 403);
    const now = new Date().toISOString(), at = f('at');
    const m = { t: f('title').slice(0, 150), c: f('category').slice(0, 40) || 'Nasional', e: f('excerpt').slice(0, 250), i: /^(https:\/\/|\/media\/)/.test(photo) ? photo.slice(0, 500) : '', s: ['draft', 'review', 'published'].includes(f('status')) ? f('status') : 'draft', by: f('by').slice(0, 60) || me.n, d: at ? new Date(at + '+07:00').toISOString() : f('date') && f('date') <= now ? f('date') : now, u: prev ? prev.u : id, h: boss ? form.has('head') : !!prev?.h };
    if (!boss && m.s === 'published') m.s = 'review';
    const ok = slug && await env.DATA.put(key(slug), JSON.stringify({ ...prev, ...m, body: f('body') }), { customMetadata: { m: JSON.stringify({ ...m, ...ringkas(prev) }) }, onlyIf: old ? { etagMatches: f('etag') } : new Headers({ 'if-none-match': '*' }) });
    return ok ? to(`${P}?v=${slug}`) : show('<p>Belum tersimpan: judul sudah dipakai atau berita baru diubah. Kembali lalu coba lagi.</p>', 409);
  }
  const tab = u.searchParams.get('t'), pg = u.searchParams.get('p');
  if (!boss && ((tab && tab !== 'me') || pg || jalan === '/page' || jalan === '/settings')) return go(P);
  const mePin = me.master ? [] : [['me', 'PIN saya']];
  const TABS = !boss ? [['', 'Berita'], ...mePin] : [['', 'Berita'], ['inbox', 'Kiriman'], ['look', 'Tampilan'], ['pages', 'Halaman'], ['settings', 'Pengaturan'], ...(canUsers ? [['users', 'Akun']] : []), ...mePin];
  const ST = { draft: 'Draf', review: 'Menunggu review', published: 'Tayang' };
  const tabs = on => `<div class="tabs">${TABS.map(([k, l]) => `<a class="${k === on ? 'on' : ''}" href="${P}${k && `?t=${k}`}">${l}</a>`).join('')}</div>`;
  const back = t => new Response(null, { status: 303, headers: { location: `${P}?t=${t}` } });
  const conflict = () => show('<p>Belum tersimpan karena data baru diubah. Kembali lalu coba lagi.</p>', 409);
  if (!me.master && form && jalan === '/me') {
    if (!/^\d{5}$/.test(f('pin'))) return show('<p>PIN harus 5 angka.</p>', 400);
    Object.assign(me, { p: f('pin'), h: await hash(id, f('pin')), fail: 0, lock: 0 });
    return await saveUsers() ? go(P, '') : conflict();
  }
  if (!me.master && tab === 'me') return show(`${tabs('me')}<form class="f card" method="post" action="${P}/me"><h1>Ganti PIN saya</h1><label>PIN baru 5 angka<input name="pin" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" required></label><button class="btn">Simpan PIN</button><p class="mut">Setelah disimpan, masuk lagi dengan PIN baru.</p></form>`);
  const roles = [...(me.master && !Object.values(users).some(x => x.r === 'owner') ? [['owner', 'Owner']] : []), ['writer', 'Penulis'], ['admin', 'Admin']];
  const newPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e5).padStart(5, '0');
  const five = 'inputmode="numeric" pattern="[0-9]{5}" maxlength="5"';
  if (form && jalan === '/user' && canUsers) {
    const n = f('name').slice(0, 60), k = slugify(n), r = f('role');
    if (!k || own(k) || !/^\d{5}$/.test(f('pin')) || !roles.some(x => x[0] === r)) return show('<p>Nama sudah dipakai atau PIN bukan 5 angka.</p>', 400);
    users[k] = { n, r, p: f('pin'), h: await hash(k, f('pin')) };
    return await saveUsers() ? back('users') : conflict();
  }
  if (form && jalan === '/account' && canUsers) {
    const k = f('id'), x = own(k), act = f('act');
    if (x && (me.master || x.r !== 'owner' || ((act === 'pin' || act === 'rand') && k === id))) {
      const p = act === 'rand' ? newPin() : f('pin');
      if ((act === 'pin' || act === 'rand') && /^\d{5}$/.test(p)) Object.assign(x, { p, h: await hash(k, p), fail: 0, lock: 0 });
      if (act === 'ban') x.off = !x.off;
      if (act === 'del' && f('sure')) delete users[k];
      if (!await saveUsers()) return conflict();
    }
    return back('users');
  }
  if (form && jalan === '/publish' && boss) {
    const o = await env.DATA.get(key(f('slug')));
    if (!o) return go(P);
    const { body, body_en, refs, ...m } = await o.json(); m.s = f('act') === 'down' ? 'draft' : 'published';
    return await env.DATA.put(key(f('slug')), JSON.stringify({ ...m, body, body_en, refs }), { customMetadata: { m: JSON.stringify(m) }, onlyIf: { etagMatches: f('etag') } }) ? go(P) : conflict();
  }
  if (tab === 'users' && canUsers) return show(`${tabs('users')}<form class="f card" method="post" action="${P}/user"><h1>Tambah akun</h1><label>Nama<input name="name" required></label><label>Peran<select name="role">${roles.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>PIN 5 angka (acak, boleh diganti)<input name="pin" value="${newPin()}" ${five} required></label><button class="btn">Buat akun</button></form>${Object.entries(users).map(([k, x]) => `<form class="f card" method="post" action="${P}/account"><h3>${esc(x.n)} <span class="badge${x.off ? '' : ' on'}">${{ owner: 'Owner', admin: 'Admin', writer: 'Penulis' }[x.r]}${x.off ? ', diblokir' : ''}</span></h3><input type="hidden" name="id" value="${k}"><label>${x.p ? 'PIN yang berlaku' : 'PIN belum tercatat. Isi lalu simpan, atau tekan Acak PIN.'}<input name="pin" value="${x.p || ''}" ${five}></label>${x.lock > Date.now() ? '<p class="k">Terkunci karena salah PIN. Simpan atau acak PIN untuk membukanya.</p>' : ''}<button class="btn" name="act" value="pin">Simpan PIN</button> <button class="btn alt" name="act" value="rand">Acak PIN</button>${me.master || x.r !== 'owner' ? ` <button class="btn alt" name="act" value="ban">${x.off ? 'Aktifkan' : 'Blokir'}</button> <button class="btn alt" name="act" value="del">Hapus</button><label class="opt"><input type="checkbox" name="sure"> Yakin hapus</label>` : ''}</form>`).join('')}`);
  const v = u.searchParams.get('v');
  if (v) {
    const o = await env.DATA.get(key(v));
    if (!o) return go(P);
    const a = await o.json(), s = slugify(v);
    return show(`<p>Pratinjau <span class="badge">${ST[a.s]}</span></p><article class="card"><p class="k">${esc(a.c)}</p><h1>${esc(a.t)}</h1><p>${esc(a.e)}</p><p class="mut">${esc(a.by || 'Redaksi')}, ${fmt(a.d)}</p>${img(a)}<div class="body">${render(a.body)}</div></article>${boss ? `<form method="post" action="${P}/publish"><input type="hidden" name="slug" value="${s}"><input type="hidden" name="etag" value="${o.etag}"><button class="btn" name="act" value="${a.s === 'published' ? 'down' : 'up'}">${a.s === 'published' ? 'Tarik dari tayang' : 'Terbitkan'}</button></form>` : ''}<p><a class="btn alt" href="${P}?e=${s}">Sunting atau hapus</a> <a href="${P}">Kembali ke daftar</a></p>`);
  }
  if (form && jalan === '/page'  && Object.hasOwn(STATIC, f('slug')))
    return await env.DATA.put(`p/${f('slug')}.json`, JSON.stringify({ t: f('title').slice(0, 150), body: f('body') }), { onlyIf: match(f('etag')) }) ? back('pages') : conflict();
  if (form && jalan === '/settings') {
    const { etag, ...next } = env.cfg, isLook = form.has('layout');
    if (isLook) {
      if (Object.hasOwn(LAYOUTS, f('layout'))) next.layout = f('layout');
      for (const k of ['c1', 'c2']) if (/^#[0-9a-f]{6}$/i.test(f(k))) next[k] = f(k);
      next.anim = f('anim') === '1';
      for (const s of ['banner', 'ad']) { if (f('no' + s)) delete next[s];
      const bf = form.get(s);
      if (bf?.size) {
        const b = new Uint8Array(await bf.slice(0, 12).arrayBuffer());
        const ext = b[0] === 255 && b[1] === 216 ? 'jpeg' : b[0] === 137 && b[1] === 80 ? 'png' : b[8] === 87 && b[9] === 69 ? 'webp' : '';
        if (!ext || bf.size > 5e6) return show('<p>Gambar harus JPG, PNG, atau WebP, maksimal 5 MB.</p>', 400);
        const name = `${crypto.randomUUID()}.${ext}`;
        await env.DATA.put(`m/${name}`, await bf.arrayBuffer(), { httpMetadata: { contentType: `image/${ext}` } });
        next[s] = `/media/${name}`;
      } }
      next.ad_url = f('ad_url').slice(0, 300); next.poll_q = f('poll_q').slice(0, 150); next.poll_o = f('poll_o').slice(0, 300);
    } else {
      const cats = [...new Set(f('cats').split('\n').map(x => x.trim().slice(0, 40)).filter(slugify))].slice(0, 12);
      next.cats = cats.length ? cats : CATS;
      next.tagline = f('tagline').slice(0, 200);
      for (const [k] of TXT) next[k] = f(k).slice(0, 80);
      next.name ||= env.SITE_NAME;
      next.adsense = /^(?:ca-)?(pub-\d{16})$/.exec(f('adsense'))?.[1] || env.cfg.adsense; // kode AdSense tidak bisa terhapus tanpa sengaja
    }
    return await env.DATA.put('cfg.json', JSON.stringify(next), { onlyIf: match(f('etag')) }) ? back(isLook ? 'look' : 'settings') : conflict();
  }
  if (pg && Object.hasOwn(STATIC, pg)) { const s = await getPage(env, pg); return show(`${tabs('pages')}<form class="f card" method="post" action="${P}/page"><h1>Sunting halaman</h1><input type="hidden" name="slug" value="${pg}"><input type="hidden" name="etag" value="${esc(s.etag)}"><label>Judul<input name="title" value="${esc(s.t)}" required></label><label>Isi<textarea name="body" rows="14" required>${esc(s.body)}</textarea></label><button class="btn">Simpan halaman</button> <a class="btn alt" href="/${pg}">Lihat halaman</a></form>`); }
  if (form && jalan === '/inbox' && boss && /^[kc]\//.test(f('id'))) {
    if (f('act') === 'ok') { const o = await env.DATA.get(f('id')), x = o && await o.json(); if (x?.slug) await env.DATA.put(`c/${slugify(x.slug)}/${f('id').slice(2)}`, JSON.stringify(x)); }
    await env.DATA.delete(f('id')); return back('inbox');
  }
  if (tab === 'inbox') {
    const l = (await env.DATA.list({ prefix: 'k/', limit: 200 })).objects.slice(-20).reverse(), shown = (await env.DATA.list({ prefix: 'c/', limit: 10 })).objects;
    const items = await Promise.all([...l, ...shown].map(async o => ({ ...await (await env.DATA.get(o.key)).json(), k: o.key })));
    return show(tabs('inbox') + (items.map(x => `<form class="f card" method="post" action="${P}/inbox"><h3>${esc(x.type)}${x.k[0] === 'c' ? ' (sudah tayang)' : ''}</h3><p class="mut">${esc(x.name)}, ${x.contact ? `${esc(x.contact)}, ` : ''}${fmt(x.d)}</p><p style="white-space:pre-line">${esc(x.text)}</p>${x.slug ? `<p><a href="/berita/${slugify(x.slug)}">Lihat beritanya</a></p>` : ''}<input type="hidden" name="id" value="${esc(x.k)}">${x.slug && x.k[0] === 'k' ? '<button class="btn" name="act" value="ok">Tayangkan</button> ' : ''}<button class="btn alt">Hapus</button></form>`).join('') || '<p>Belum ada kiriman pembaca.</p>'));
  }
  if (tab === 'pages') return show(tabs('pages') + Object.keys(STATIC).map(k => `<a class="adm" href="${P}?p=${k}"><h3>${STATIC[k][0]}</h3></a>`).join(''));
  if (tab === 'look') return show(`${tabs('look')}<form class="f card" method="post" action="${P}/settings" enctype="multipart/form-data"><h1>Tampilan situs</h1><input type="hidden" name="etag" value="${esc(env.cfg.etag)}"><h3>Template beranda</h3>${Object.entries(LAYOUTS).map(([k, v]) => `<label class="opt"><input type="radio" name="layout" value="${k}"${k === env.cfg.layout ? ' checked' : ''}>${v}</label>`).join('')}<h3>Gradasi siap pakai</h3><div class="pick">${PRESETS.map(([n, a, b]) => `<label style="background:linear-gradient(135deg,${a},${b})"><input type="radio" name="preset" value="${a},${b}">${n}</label>`).join('')}</div><h3>Atau pilih sendiri</h3><div class="two"><label>Warna awal<input type="color" name="c1" value="${env.cfg.c1}"></label><label>Warna akhir<input type="color" name="c2" value="${env.cfg.c2}"></label></div><div id="sw" style="background:linear-gradient(135deg,${env.cfg.c1},${env.cfg.c2})">Pratinjau</div><label class="opt"><input type="checkbox" name="anim" value="1"${env.cfg.anim === false ? '' : ' checked'}>Animasi 4D aktif</label><h3>Iklan (beranda dan bawah berita)</h3><input type="file" name="ad" accept="image/jpeg,image/png,image/webp">${env.cfg.ad ? '<label class="opt"><input type="checkbox" name="noad" value="1">Hapus iklan</label>' : ''}<label>Link iklan (https://)<input name="ad_url" value="${esc(env.cfg.ad_url || '')}"></label><h3>Polling</h3><label>Pertanyaan<input name="poll_q" value="${esc(env.cfg.poll_q || '')}" maxlength="150"></label><label>Pilihan, pisahkan dengan titik koma<input name="poll_o" value="${esc(env.cfg.poll_o || '')}" maxlength="300"></label><h3>Banner beranda</h3><input type="file" name="banner" accept="image/jpeg,image/png,image/webp">${env.cfg.banner ? '<label class="opt"><input type="checkbox" name="nobanner">Hapus banner</label>' : ''}<button class="btn">Terapkan ke situs</button> <a class="btn alt" href="/">Lihat situs</a></form>`);
  if (tab === 'settings') return show(`${tabs('settings')}<form class="f card" method="post" action="${P}/settings"><h1>Pengaturan</h1><input type="hidden" name="etag" value="${esc(env.cfg.etag)}">${TXT.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(env.cfg[k])}" maxlength="80"></label>`).join('')}<p class="mut">Kosongkan teks untuk menyembunyikannya.</p><label>Slogan (header dan footer)<input name="tagline" value="${esc(env.cfg.tagline)}"></label><label>Menu kanal, satu per baris<textarea name="cats" rows="8">${esc(env.cfg.cats.join('\n'))}</textarea></label><button class="btn">Simpan pengaturan</button></form>`);
  const e = u.searchParams.get('e');
  if (!e) {
    const all = await index(env), live = all.filter(a => a.s === 'published').length;
    return show(`${tabs('')}<p class="mut">Masuk sebagai <b>${esc(me.n)}</b></p><div class="stats"><div><b>${all.length}</b>Total</div><div><b>${live}</b>Tayang</div><div><b>${all.length - live}</b>Belum tayang</div></div><p class="mut">Penulis teraktif: ${[...all.reduce((m, x) => m.set(x.by || 'Redaksi', (m.get(x.by || 'Redaksi') || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([n, v]) => `${esc(n)} (${v})`).join(', ') || 'belum ada'}</p><p><a class="btn" href="${P}?e=new-article">Tulis berita</a></p><input id="q" type="search" placeholder="Cari judul atau kanal" aria-label="Cari berita" style="width:100%"><select id="st" aria-label="Saring status" style="width:100%;margin-top:8px"><option value="">Semua status</option>${Object.entries(ST).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>${all.map(a => `<a class="adm" data-s="${a.s}" href="${P}?v=${a.slug}">${img(a)}<div><h3>${esc(a.t)}</h3><span class="badge${a.s === 'published' ? ' on' : ''}">${a.s === 'published' && Date.parse(a.d) > Date.now() ? 'Terjadwal' : ST[a.s]}</span> <span class="mut">${esc(a.c)}, ${fmt(a.d)}</span></div></a>`).join('') || '<p>Belum ada berita. Mulai dari tombol Tulis berita.</p>'}<form method="post" action="${P}/logout"><p><button class="btn alt">Keluar</button></p></form>`);
  }
  const o = e === 'new-article' ? null : await env.DATA.get(key(e)), a = o ? await o.json() : {}, slug = o ? slugify(e) : '';
  return show(`<h1>${o ? 'Sunting' : 'Tulis'} berita</h1><form class="f card" method="post" action="${P}/save" enctype="multipart/form-data"><input type="hidden" name="slug" value="${slug}"><input type="hidden" name="etag" value="${o?.etag || ''}"><input type="hidden" name="date" value="${esc(a.d)}"><label>Judul<input name="title" value="${esc(a.t)}" required></label><label>Nama penulis<input name="by" value="${esc(a.by || (o ? 'Redaksi' : me.n))}" maxlength="60" required></label><label>Kanal<input name="category" list="c" value="${esc(a.c)}"></label><datalist id="c">${env.cfg.cats.map(c => `<option>${esc(c)}</option>`).join('')}</datalist><label>Ringkasan<input name="excerpt" value="${esc(a.e)}"></label><label>Unggah foto<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><img id="pv" alt="Pratinjau foto" ${a.i ? `src="${esc(a.i)}"` : 'hidden'}><label>atau alamat foto<input name="image" value="${esc(a.i)}"></label><label>Isi berita<textarea name="body" rows="14" required>${esc(a.body)}</textarea></label><p class="mut"><span id="wc"></span> <button type="button" class="btn alt" id="restore" hidden>Pulihkan ketikan terakhir</button></p><p class="mut">Pisahkan paragraf dengan baris kosong. Awali dengan ## untuk subjudul, &gt; untuk kutipan.</p><label>Status<select name="status">${Object.entries(ST).filter(([k]) => boss || k !== 'published').map(([k, l]) => `<option value="${k}"${k === (!boss && a.s === 'published' ? 'review' : a.s) ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Jadwal tayang WIB (kosongkan bila langsung)<input type="datetime-local" name="at" value="${a.d > new Date().toISOString() ? new Date(Date.parse(a.d) + 252e5).toISOString().slice(0, 16) : ''}"></label>${boss ? `<label class="opt"><input type="checkbox" name="head"${a.h ? ' checked' : ''}> Jadikan berita utama</label>` : ''}<button class="btn">Simpan dan pratinjau</button></form>${o ? `<form method="post" action="${P}/delete"><input type="hidden" name="slug" value="${slug}"><p><label><input type="checkbox" required> Yakin hapus</label> <button class="btn">Hapus</button></p></form>` : ''}<p><a href="${P}">Kembali ke daftar</a></p>`);
}

const render = t => t.replace(/Media Bahri/g, 'Media Bahari').split(/\n\s*\n/).map(x => x.trim()).map(x => /^https:\/\/(www\.|m\.)?(youtu\.be\/|youtube\.com\/(watch\?v=|shorts\/))[\w-]{11}\S*$/.test(x) ? `<iframe style="width:100%;aspect-ratio:16/9;border:0" src="https://www.youtube-nocookie.com/embed/${x.match(/(?:be\/|v=|shorts\/)([\w-]{11})/)[1]}" title="Video" loading="lazy" allowfullscreen></iframe>` : /^!\[[^\]]*\]\(\/media\/[\w.-]+\)$/.test(x) ? `<figure style="margin:18px 0"><img src="${x.match(/\((\/media\/[\w.-]+)\)$/)[1]}" alt="" loading="lazy" style="width:100%;border-radius:10px"><figcaption class="mut">${esc(x.slice(2, x.indexOf(']')))}</figcaption></figure>` : x.startsWith('## ') ? `<h2>${esc(x.slice(3))}</h2>` : x.startsWith('> ') ? `<blockquote>${esc(x.slice(2))}</blockquote>` : `<p>${esc(x)}</p>`).join('');

/** Topik berita: nama diri di ringkasannya (orang, tempat, lembaga, klub), paling banyak tiga. */
const UMUM = new Set('Pemerintah Presiden Menteri Menko Kepala Wakil Ketua Gubernur Bupati Wali Kota Kabupaten Provinsi Direktur Badan Kementerian Dinas Polisi Polda Polres Korlantas Senin Selasa Rabu Kamis Jumat Sabtu Minggu Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember Indonesia Simak Mengapa Berikut Sementara Setelah Namun Tablet Survei Konser Tiga Dua Empat Lima Natal Tahun Baru Rp KM'.split(' '));
const topik = a => {
  const out = [];
  for (const kal of String(a.e || '').split(/(?<=[.!?])\s+/)) for (const m of kal.matchAll(/\p{Lu}[\p{L}\d.’'-]*(?:\s+\p{Lu}[\p{L}\d.’'-]*)*/gu)) {
    let k = m[0].split(/\s+/).map(w => w.replace(/[.’'-]+$/, ''));
    while (k.length && UMUM.has(k[0])) k.shift();
    while (k.length && UMUM.has(k.at(-1))) k.pop();
    if (!k.length || k.length > 4 || (m.index === 0 && k.length === 1 && !/^\p{Lu}{2,}$/u.test(k[0])) || k.join('').length < 3) continue;
    const t = k.join(' ');
    if (!out.some(x => x.includes(t) || t.includes(x))) out.push(t);
  }
  return out.slice(0, 3);
};
const SW = `self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||/^\\/[\\w-]{64}/.test(u.pathname))return;e.respondWith(fetch(r).then(s=>{if(s.ok&&!/no-store/.test(s.headers.get('cache-control')||'')){const c=s.clone();caches.open('mb1').then(k=>k.put(r,c))}return s}).catch(()=>caches.match(r).then(m=>m||caches.match('/'))))})`;
const hit = async (env, s) => { const o = await env.DATA.head(`v/${s}`); await env.DATA.put(`v/${s}`, '', { customMetadata: { n: String(1 + (+o?.customMetadata?.n || 0)) } }).catch(() => {}); };
const popular = async (env, pub) => { const l = (await env.DATA.list({ prefix: 'v/', include: ['customMetadata'] })).objects, n = Object.fromEntries(l.map(o => [o.key.slice(2), +o.customMetadata?.n || 0])), top = pub.filter(a => n[a.slug]).sort((x, y) => n[y.slug] - n[x.slug]).slice(0, 5); return top.length ? `<h2 class="h">Terpopuler</h2><ol>${top.map(a => `<li><a href="/berita/${a.slug}">${esc(a.t)}</a></li>`).join('')}</ol>` : ''; };
const gempa = async () => { try { const g = (await (await fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { signal: AbortSignal.timeout(2500), cf: { cacheTtl: 300, cacheEverything: true } })).json()).Infogempa.gempa; return `<p class="note"><b>Gempa terkini</b> · M${esc(g.Magnitude)} · ${esc(g.Wilayah)} · ${esc(g.Tanggal)} ${esc(g.Jam)} · ${esc(g.Potensi)} <small>(Sumber: BMKG)</small></p>`; } catch { return ''; } };
const adBox = c => c.ad ? `<aside style="text-align:center;margin:18px 0"><small>Iklan</small><br><a${/^https:\/\//.test(c.ad_url) ? ` href="${esc(c.ad_url)}" rel="sponsored noopener" target="_blank"` : ''}><img src="${esc(c.ad)}" alt="Iklan" style="max-width:100%;height:auto"></a></aside>` : '';
const pollOpts = c => String(c.poll_o || '').split(';').map(x => x.trim()).filter(Boolean).slice(0, 6);
const poll = async env => {
  const q = env.cfg.poll_q, opts = pollOpts(env.cfg); if (!q || opts.length < 2) return '';
  const n = opts.map(() => 0); let cursor;
  do { const r = await env.DATA.list({ prefix: `poll/${slugify(q)}/`, cursor, include: ['customMetadata'] }); for (const o of r.objects) { const v = +o.customMetadata?.v; if (v < n.length) n[v]++; } cursor = r.truncated ? r.cursor : null; } while (cursor);
  const total = n.reduce((a, b) => a + b, 0);
  return `<section class="note" id="polling"><h2 class="h">Polling</h2><form method="post" action="/polling"><p><b>${esc(q)}</b></p>${opts.map((o, i) => `<p><button class="btn alt" name="v" value="${i}">${esc(o)}</button> ${total ? Math.round(100 * n[i] / total) : 0}%</p>`).join('')}<small>${total} suara, satu per koneksi</small></form></section>`;
};
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname, asal = env.SITUS || u.origin;
    // Alamat lama pindah selamanya ke mediabahari.id (dinyalakan pasang.mjs setelah domainnya hidup); pintu mesin tetap di sini.
    if (env.ALIHKAN === '1' && u.hostname === 'media-bahari.pages.dev' && /^(GET|HEAD)$/.test(req.method) && !p.startsWith('/api/')) return Response.redirect(asal + p + u.search, 301);
    if (p === '/api/mesin' && req.method === 'POST') return mesin(req, env);
    if (req.method === 'POST' && req.headers.get('origin') !== u.origin) return new Response('Ditolak', { status: 403 });
    const siap = (env.ADMIN_PASSWORD || '').length >= 8;
    if (p === '/api/pintu' && req.method === 'POST' && siap) return new Response(await pintu(env, 15), { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    const [, sandi, jalan = ''] = siap && SANDI.exec(p) || [];
    if (sandi && await bukaPintu(env, sandi)) return admin(req, env, u, '/' + sandi, jalan);
    if (p.startsWith('/media/')) {
      const o = await env.DATA.get(`m/${p.slice(7)}`);
      return o ? new Response(o.body, { headers: { 'content-type': o.httpMetadata.contentType, 'cache-control': 'public,max-age=31536000,immutable', 'x-content-type-options': 'nosniff' } }) : new Response('Tidak ada', { status: 404 });
    }
    if (p === '/app.js') return new Response(JS + ";{let n=0,w=0,d=document.getElementById('tgl');d&&d.addEventListener('click',async()=>{const t=Date.now();n=t-w<1200?n+1:1;w=t;if(n>4){n=0;const r=await fetch('/api/pintu',{method:'POST'});if(r.ok)location.href=await r.text()}})}if(location.pathname.startsWith('/berita/')&&Math.random()<.5)navigator.sendBeacon('/lihat',location.pathname.slice(8));if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js')", { headers: { 'content-type': 'text/javascript' } });
    if (p === '/sw.js') return new Response(SW, { headers: { 'content-type': 'text/javascript' } });
    env = { ...env, cfg: await getCfg(env) };
    if (p === '/ads.txt') return env.cfg.adsense ? new Response(`google.com, ${env.cfg.adsense}, DIRECT, f08c47fec0942fa0\n`, { headers: { 'content-type': 'text/plain;charset=utf-8', 'cache-control': 'public, max-age=300' } }) : new Response('Tidak ada', { status: 404 });
    if (p === '/icon.svg') return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#a8000d"/><text x="256" y="320" font-family="serif" font-size="190" font-weight="700" text-anchor="middle" fill="#e8c368">MB</text></svg>`, { headers: { 'content-type': 'image/svg+xml' } });
    if (p === '/manifest.webmanifest') return new Response(JSON.stringify({ name: env.cfg.name, short_name: env.cfg.name, start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: env.cfg.c1, icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] }), { headers: { 'content-type': 'application/manifest+json' } });
    if (p === '/lihat' && req.method === 'POST') {
      const s = slugify((await req.text()).slice(0, 90));
      if (s && !/bot|crawl|spider|preview/i.test(req.headers.get('user-agent') || '') && await env.DATA.head(key(s))) ctx.waitUntil(hit(env, s));
      return new Response(null, { status: 204 });
    }
    if (p === '/polling' && req.method === 'POST') {
      const v = (await req.formData()).get('v');
      if (env.cfg.poll_q && /^[0-5]$/.test(v)) await env.DATA.put(`poll/${slugify(env.cfg.poll_q)}/${slugify(await sign(env, 'poll' + req.headers.get('cf-connecting-ip')))}`, '', { customMetadata: { v } });
      return Response.redirect(u.origin + '/#polling', 303);
    }
    const pub = (await index(env)).filter(a => a.s === 'published' && !(Date.parse(a.d) > Date.now()));
    if (p === '/robots.txt') return new Response(`User-agent: *\nDisallow: /api/\nSitemap: ${asal}/sitemap.xml\nSitemap: ${asal}/news-sitemap.xml\n`);
    if (p === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pub.map(a => `<url><loc>${asal}/berita/${a.slug}</loc></url>${a.t_en ? `<url><loc>${asal}/en/berita/${a.slug}</loc></url>` : ''}`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml', 'cache-control': SIMPAN } });
    if (p === '/news-sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${pub.filter(a => Date.now() - Date.parse(a.d) < 1728e5).map(a => `<url><loc>${asal}/berita/${a.slug}</loc><news:news><news:publication><news:name>${esc(env.cfg.name)}</news:name><news:language>id</news:language></news:publication><news:publication_date>${new Date(a.d).toISOString()}</news:publication_date><news:title>${esc(a.t)}</news:title></news:news></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml', 'cache-control': SIMPAN } });
    if (p === '/feed.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(env.cfg.name)}</title><link>${asal}</link><description>${esc(env.cfg.tagline)}</description>${pub.slice(0, 80).map(a => `<item><title>${esc(a.t)}</title><link>${asal}/berita/${a.slug}</link><pubDate>${new Date(a.d).toUTCString()}</pubDate><category>${esc(a.c)}</category><description>${esc(a.e)}</description></item>`).join('')}</channel></rss>`, { headers: { 'content-type': 'application/rss+xml;charset=utf-8', 'cache-control': SIMPAN } });
    if (p === '/feed.json') return new Response(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: env.cfg.name, home_page_url: asal, feed_url: `${asal}/feed.json`, language: 'id', items: pub.slice(0, 60).map(a => ({ id: a.slug, url: `${asal}/berita/${a.slug}`, title: a.t, summary: a.e, image: a.i ? (a.i.startsWith('/') ? asal + a.i : a.i) : undefined, date_published: new Date(a.d).toISOString(), authors: [{ name: a.by || 'Redaksi' }], tags: [a.c, ...topik(a)] })) }), { headers: { 'content-type': 'application/feed+json;charset=utf-8', 'cache-control': SIMPAN } });
    const demo = !pub.length && !(await env.DATA.head('seeded')), all = demo ? DEMO : pub, fake = all.every(a => a.demo);
    const show = (title, body, o = {}) => page(env, { title, body, noindex: fake, ticker: all, url: asal + p, ...o });
    const hal = Math.max(1, parseInt(u.searchParams.get('hal')) || 1);
    const at = n => { const s = new URLSearchParams(u.search); s.set('hal', n); return esc(s); };
    const list = items => (items.slice((hal - 1) * 10, hal * 10).map(a => card(a, 'row wide', true)).join('') || '<p>Belum ada berita di sini.</p>') + `<p>${hal > 1 ? `<a class="btn alt" href="?${at(hal - 1)}">Lebih baru</a> ` : ''}${items.length > hal * 10 ? `<a class="btn alt" href="?${at(hal + 1)}">Lebih lama</a>` : ''}</p>`;
    if (p === '/lapor') {
      const T = ['Kirim berita', 'Koreksi berita', 'Hak jawab'];
      let note = '';
      if (req.method === 'POST') {
        const form = await req.formData(), f = (k, n) => String(form.get(k) || '').trim().slice(0, n);
        const kom = f('type', 20) === 'Komentar' && slugify(f('slug', 90));
        const x = { slug: kom || undefined, type: kom ? 'Komentar' : T.includes(f('type', 20)) ? f('type', 20) : T[0], name: f('name', 60), contact: f('contact', 80), text: f('text', 3000), d: new Date().toISOString() };
        const ok = !f('web', 9) && x.name && (kom ? x.text.length >= 3 : x.contact && x.text.length >= 20) && (await env.DATA.list({ prefix: 'k/', limit: 200 })).objects.length < 200;
        if (ok) await env.DATA.put(`k/${Date.now()}-${crypto.randomUUID()}.json`, JSON.stringify(x));
        note = `<p class="k">${ok ? 'Terkirim. Redaksi akan memeriksanya.' : 'Belum terkirim. Lengkapi semua isian (isi minimal 20 huruf) atau coba lagi nanti.'}</p>${kom ? `<p><a href="/berita/${kom}">Kembali ke berita</a></p>` : ''}`;
      }
      return show('Lapor redaksi', `<form class="f card" method="post" action="/lapor"><h1>Kirim ke redaksi</h1>${note}<label>Jenis<select name="type">${T.map(t => `<option>${t}</option>`).join('')}</select></label><label>Nama<input name="name" maxlength="60" required></label><label>Nomor WhatsApp atau email<input name="contact" maxlength="80" required></label><label>Isi<textarea name="text" rows="8" minlength="20" maxlength="3000" required></textarea></label><input name="web" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px"><p class="mut">Data kontak hanya dibaca redaksi.</p><button class="btn">Kirim</button></form>`, { simpan: req.method === 'GET' });
    }
    if (p === '/en') {
      const l = all.filter(a => a.t_en).map(a => ({ ...a, t: a.t_en, e: a.e_en }));
      return show('Latest news', `<h1 class="h">Latest news</h1>${l.slice((hal - 1) * 10, hal * 10).map(a => card(a, 'row wide', true).replaceAll('href="/berita/', 'href="/en/berita/')).join('') || '<p>No English news yet.</p>'}<p>${hal > 1 ? `<a class="btn alt" href="?hal=${hal - 1}">Newer</a> ` : ''}${l.length > hal * 10 ? `<a class="btn alt" href="?hal=${hal + 1}">Older</a>` : ''}</p>`, { lang: 'en', ticker: [] });
    }
    if (p.startsWith('/en/berita/')) {
      const slug = slugify(p.slice(11)), o = await env.DATA.get(key(slug)), a = o && await o.json();
      if (a?.body_en && a.s === 'published' && !(Date.parse(a.d) > Date.now())) return show(a.t_en, `<article class="art"><p class="mut"><a href="/en">Home</a> / ${esc(a.c)}</p><h1>${esc(a.t_en)}</h1><p>${esc(a.e_en)}</p><p class="mut">${esc(a.by || 'Redaksi')}, ${new Date(a.d).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })} · <a href="/berita/${slug}">Baca dalam Bahasa Indonesia</a></p>${img(a)}${a.ai ? '<p class="mut">AI-generated anime-style illustration, not a photo of the event.</p>' : ''}<div class="body">${render(a.body_en)}</div>${refsHtml(a, 'Sources', 'Written with AI assistance.')}</article>`, { lang: 'en', ticker: [], desc: a.e_en, image: a.i?.startsWith('/') ? asal + a.i : a.i });
    }
    if (p === '/') {
      if (!all.length) return show('Beranda', '<p class="note">Belum ada berita.</p>');
      const [lead, ...rest] = [...all].sort((a, b) => !!b.h - !!a.h);
      const blocks = [...new Set(all.map(a => a.c))].slice(0, 6).map(c => { const [first, ...more] = all.filter(a => a.c === c); return `<section><h2 class="h">${esc(c)}</h2>${card(first)}${more.slice(0, 3).map(a => `<h3 class="item"><a href="/berita/${a.slug}">${esc(a.t)}</a></h3>`).join('')}</section>`; }).join('');
      const top = env.cfg.layout === 'majalah' ? `<section class="big">${card(lead, '', true)}</section><div class="grid">${rest.slice(0, 6).map(a => card(a, '', true)).join('')}</div>`
        : env.cfg.layout === 'ringkas' ? '' : `<section class="hero">${card(lead, 'lead', true)}<div>${rest.slice(0, 4).map(a => card(a, 'row')).join('')}</div></section><div class="grid">${blocks}</div>`;
      return show('Beranda', `${env.cfg.banner ? `<img class="banner" src="${esc(env.cfg.banner)}" alt="${esc(env.SITE_NAME)}">` : ''}${fake ? '<p class="note">Tampilan contoh. Berita asli muncul setelah diterbitkan.</p>' : ''}${top}${adBox(env.cfg)}${await gempa()}${await popular(env, pub)}${await poll(env)}${ikuti}<h2 class="h">Berita terbaru</h2>${list(all)}`);
    }
    if (p === '/search') {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      return show('Cari', `<h1 class="h">Hasil pencarian: ${esc(q)}</h1>${list(all.filter(a => `${a.t} ${a.e} ${a.c} ${a.by}`.toLowerCase().includes(q)))}`);
    }
    if (p.startsWith('/berita/')) {
      const slug = p.slice(8);
      let a = demo ? DEMO.find(x => x.slug === slug) : null;
      if (a) a = { ...a, body: 'Ini halaman contoh untuk memperlihatkan tata letak artikel.\n\n## Subjudul di dalam berita\n\nParagraf isi memakai huruf serif dengan jarak baris lega supaya nyaman dibaca.\n\n> Kutipan narasumber tampil menonjol seperti ini.' };
      else { const o = await env.DATA.get(key(slug)); a = o && { ...await o.json(), slug: slugify(slug) }; }
      if (a && (a.demo || a.s === 'published') && !(Date.parse(a.d) > Date.now())) {
        a.src = PHOTOS.find(x => x[0] === a.i)?.[1];
        const link = encodeURIComponent(asal + p), related = all.filter(x => x.c === a.c && x.slug !== a.slug).slice(0, 3);
        const sl = slugify(slug), cm = await Promise.all((await env.DATA.list({ prefix: `c/${sl}/`, limit: 20 })).objects.map(async o => (await env.DATA.get(o.key)).json()));
        const talk = a.demo ? '' : `<section class="art"><h2 class="h">Komentar</h2>${cm.map(c => `<p><b>${esc(c.name)}</b> <span class="mut">${fmt(c.d)}</span><br>${esc(c.text)}</p>`).join('') || '<p class="mut">Belum ada komentar.</p>'}<form class="f" method="post" action="/lapor"><input type="hidden" name="type" value="Komentar"><input type="hidden" name="slug" value="${sl}"><label>Nama<input name="name" maxlength="60" required></label><label>Komentar<textarea name="text" rows="3" minlength="3" maxlength="1000" required></textarea></label><input name="web" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px"><button class="btn">Kirim komentar</button><p class="mut">Tayang setelah disetujui redaksi.</p></form></section>`;
        return show(a.t, `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.t, datePublished: a.d, author: { '@type': 'Person', name: a.by || 'Redaksi' } }).replace(/</g, '\\u003c')}</script><article class="art"><p class="mut"><a href="/">Beranda</a> / ${tag(a)}</p><h1>${esc(a.t)}</h1><p>${esc(a.e)}</p><p class="mut"><a href="/penulis/${slugify(a.by || 'Redaksi')}">${esc(a.by || 'Redaksi')}</a>, ${fmt(a.d)}, ${Math.ceil(a.body.split(/\s+/).length / 200)} menit baca${a.body_en ? ` · <a href="/en/berita/${a.slug}">Read in English</a>` : ''}</p>${img(a)}${a.ai ? '<p class="mut">Ilustrasi AI bergaya animasi, bukan foto kejadian.</p>' : ''}${a.src ? `<p class="mut"><a href="${a.src}">Foto ilustrasi: Wikimedia Commons</a></p>` : ''}<p><button type="button" class="btn alt" data-t="down">A−</button> <button type="button" class="btn alt" data-t="up">A+</button> <button type="button" class="btn alt" data-t="say">Dengarkan</button> <button type="button" class="btn alt" data-t="copy">Salin tautan</button> <button type="button" class="btn alt" data-save>Simpan berita</button> <button type="button" class="btn alt" data-dark>Mode malam</button></p><div class="body">${render(a.body)}</div>${refsHtml(a, 'Sumber', 'Disusun dengan bantuan AI.')}<p class="k">Bagikan: <a href="https://wa.me/?text=${link}">WhatsApp</a>, <a href="https://www.facebook.com/sharer/sharer.php?u=${link}">Facebook</a>, <a href="https://x.com/intent/post?url=${link}">X</a>, <a href="https://t.me/share/url?url=${link}">Telegram</a>. <a href="/lapor">Kirim koreksi</a></p>${ikuti}${adBox(env.cfg)}</article>${talk}${related.length ? `<h2 class="h">Berita terkait</h2><div class="grid">${related.map(x => card(x)).join('')}</div>` : ''}`, { desc: a.e, image: a.i?.startsWith('/') ? asal + a.i : a.i });
      }
    }
    if (p === '/galeri') return show('Galeri foto', `<h1 class="h">Galeri foto</h1><div class="grid">${all.filter(a => a.i).slice(0, 60).map(a => card(a)).join('')}</div>`);
    if (p.startsWith('/penulis/')) { const l = all.filter(a => slugify(a.by || 'Redaksi') === p.slice(9)); if (l.length) return show(l[0].by || 'Redaksi', `<h1 class="h">Tulisan ${esc(l[0].by || 'Redaksi')}</h1>${list(l)}`); }
    if (p === '/tersimpan') return show('Berita tersimpan', '<h1 class="h">Berita tersimpan</h1><p class="mut">Disimpan di perangkat ini saja.</p><div id="saved"></div>');
    const k = p.slice(1);
    if (Object.hasOwn(STATIC, k)) { const s = await getPage(env, k); return show(s.t, `<article class="art"><h1>${esc(s.t)}</h1><div class="body">${render(s.body)}</div></article>`); }
    const c = [...env.cfg.cats, ...all.map(a => a.c)].find(c => `/${slugify(c)}` === p);
    if (c) return show(c, `<h1 class="h">${esc(c)}</h1>${list(all.filter(a => a.c === c))}`);
    return show('Tidak ditemukan', '<h1>Halaman tidak ditemukan</h1><p><a class="btn" href="/">Kembali ke beranda</a></p>', { status: 404 });
  }
};
