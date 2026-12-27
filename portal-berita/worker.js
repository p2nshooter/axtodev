const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '');
const key = s => `a/${slugify(s)}.json`;
const fmt = (d, o = { dateStyle: 'long' }) => new Date(d || Date.now()).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', ...o });
const CATS = ['Nasional', 'Politik', 'Ekonomi', 'Internasional', 'Teknologi', 'Olahraga', 'Hiburan'];
const DEMO = ['Nasional|Judul berita utama tampil besar di bagian teratas beranda', 'Politik|Berita pendamping berada tepat di samping berita utama', 'Ekonomi|Kabar usaha dan pasar punya kanal ekonomi sendiri', 'Teknologi|Kabar gawai dan internet tersusun rapi di kanal teknologi', 'Olahraga|Hasil pertandingan tampil cepat di kanal olahraga', 'Hiburan|Agenda film dan musik mengisi kanal hiburan', 'Internasional|Peristiwa luar negeri dirangkum di kanal internasional', 'Nasional|Foto dipotong seragam agar tata letak tetap rapi', 'Ekonomi|Judul panjang tetap nyaman dibaca di layar ponsel']
  .map((x, n) => { const [c, t] = x.split('|'); return { c, t, slug: `contoh-${n + 1}`, demo: true, e: 'Ringkasan singkat muncul di sini supaya pembaca tahu isi berita sebelum membukanya.', i: `/art/${n}.svg` }; });
const STATIC = {
  tentang: ['Tentang kami', 'Media Bahri menyajikan berita nasional, politik, ekonomi, dan kanal lainnya.'],
  redaksi: ['Redaksi', 'Susunan redaksi segera dipublikasikan.'],
  'pedoman-media-siber': ['Pedoman media siber', 'Redaksi merujuk Pedoman Pemberitaan Media Siber dari Dewan Pers. Naskah lengkapnya ada di dewanpers.or.id.'],
  disclaimer: ['Disclaimer', 'Berita disusun untuk tujuan informasi. Koreksi dan hak jawab dapat disampaikan kepada redaksi.'],
  privasi: ['Kebijakan privasi', 'Pembaca tidak diberi cookie pelacak. Cookie hanya dipakai untuk sesi masuk redaksi.'],
  kontak: ['Kontak', 'Alamat kontak redaksi segera dicantumkan.']
};
const CSS = `:root{--n:#0b1f3a;--r:#c4122f;--l:#e3e6ea;--m:#5d6673}*{box-sizing:border-box}body{margin:0;font:16px/1.6 'Public Sans',system-ui,sans-serif;color:#141a22;background:#fff;overflow-wrap:anywhere}a{color:inherit;text-decoration:none}h3 a:hover,nav a:hover{color:var(--r)}.w{max-width:1140px;margin:auto;padding:0 16px}.bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}.top{background:var(--n);color:#fff;font-size:13px;padding:6px 0}.top a{margin-left:14px}.mast{padding:16px 0}.logo{font:700 clamp(28px,7vw,44px)/1 Newsreader,serif;color:var(--n);border-left:9px solid var(--r);padding-left:12px}input,textarea,select{font:inherit;padding:10px 12px;border:1px solid #c5cbd3;border-radius:6px;max-width:100%}nav{position:sticky;top:0;z-index:2;background:#fff;border-top:1px solid var(--l);border-bottom:3px solid var(--n)}nav .w{display:flex;gap:22px;overflow-x:auto;white-space:nowrap;padding-block:10px;font-weight:600}.tick{display:flex;overflow:hidden;border-bottom:1px solid var(--l);font-size:14px}.tick b{background:var(--r);color:#fff;padding:6px 14px;z-index:1}.tick div{display:flex;gap:48px;white-space:nowrap;padding:6px 20px;animation:t 45s linear infinite}.tick:hover div{animation-play-state:paused}@keyframes t{to{transform:translateX(-100%)}}@media(prefers-reduced-motion:reduce){.tick div{animation:none}}img,.ph{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--l);border-radius:4px}.ph{display:grid;place-items:center;background:var(--n);color:#fff;font:700 16px Newsreader,serif}h1,h2,h3{font-family:Newsreader,serif;line-height:1.2;margin:6px 0}h3{font-size:19px}.lead h3{font-size:clamp(27px,4vw,40px)}.k{color:var(--r);font-weight:600;font-size:13px}.demo{font-size:11px;color:var(--m);border:1px solid var(--l);border-radius:3px;padding:0 5px}time,.mut{color:var(--m);font-size:13px}.hero{display:grid;gap:24px;padding:24px 0;border-bottom:1px solid var(--l)}.row{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--l)}.row>a{flex:none;width:clamp(108px,26vw,150px)}.row h3{font-size:17px}.wide>a{width:clamp(108px,28vw,240px)}.h{font-size:25px;border-left:6px solid var(--r);padding-left:10px;margin:32px 0 14px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:24px}.art{max-width:720px;margin:24px auto}.art h1{font-size:clamp(30px,6vw,46px)}.body{font:19px/1.75 Newsreader,serif}blockquote{margin:0;border-left:4px solid var(--r);padding-left:16px;font-style:italic}.btn{display:inline-block;background:var(--r);color:#fff;border:0;border-radius:6px;padding:11px 18px;font:600 15px 'Public Sans',sans-serif;cursor:pointer}.f input,.f textarea,.f select{display:block;width:100%;margin:4px 0 16px}.stats{display:flex;gap:10px;margin:16px 0}.stats div{flex:1;border:1px solid var(--l);border-radius:8px;padding:10px}.stats b{display:block;font:700 28px Newsreader,serif}.item{padding:12px 0;border-bottom:1px solid var(--l)}footer{background:var(--n);color:#cfd6e0;margin-top:48px;font-size:14px}footer .grid{padding-block:32px}footer a{display:block}@media(min-width:860px){.hero{grid-template-columns:1.9fr 1fr}}`;

const THEME = `:root{--n:#0a1f5c;--r:#946c0a;--l:#ead9a6}body{background:#fbf6e9 radial-gradient(#d4a53130 1.5px,transparent 2px) 0 0/28px 28px}body::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:9;background:radial-gradient(circle,#f6d775 1.5px,transparent 3px) 0 0/170px 190px,radial-gradient(circle,#d4a531 1px,transparent 2px) 60px 80px/110px 130px;animation:dust 14s linear infinite;opacity:.5}
.top{background:#06123d;color:#ffe9a3;border-bottom:2px solid #d4a531}.mast.w{max-width:none;padding:18px max(16px,calc(50% - 554px));background:linear-gradient(120deg,#06123d,#0f3f94 55%,#04606b);border-bottom:4px double #d4a531}.mast a{color:#ffe9a3}.mast .logo{color:transparent;border:0;padding:0;background:linear-gradient(100deg,#c99a24,#fff3bf,#d4a531,#fff3bf,#c99a24) 0/250% auto;-webkit-background-clip:text;background-clip:text;animation:gold 5s linear infinite}
nav{background:linear-gradient(#fff8e1,#f3e2ae);border-bottom:3px solid #d4a531}nav a{color:#0a1f5c;transition:transform .3s}nav a:hover{transform:translateY(-3px)}.tick{background:#06123d;color:#ffe9a3}.tick b{flex:none;white-space:nowrap;background:linear-gradient(#f6d775,#b8860b);color:#06123d}.tick div{flex:none}
.own{display:flex;justify-content:center;align-items:center;gap:20px;padding:30px 12px;perspective:700px;text-align:center;color:#ffe9a3;background:linear-gradient(#0a1f5c,#04606b);border-bottom:3px solid #d4a531;position:relative;overflow:hidden}.own::after{content:"";position:absolute;inset:50% -40% -60%;background:repeating-linear-gradient(100deg,#0000 0 22px,#bdf3ff40 27px,#0000 33px 54px);transform:rotateX(62deg);animation:water 7s linear infinite}.own div{z-index:1;animation:sway 6s ease-in-out infinite}.own small{display:block;font-size:14px}.own b{font:700 clamp(25px,6vw,42px) Newsreader,serif;color:#f6d775;text-shadow:0 1px #b8860b,0 2px #8a6210,0 3px #6b4b0b,0 8px 16px #000a}.own i{z-index:1;flex:none;width:38px;height:38px;background:linear-gradient(45deg,#fff3bf,#b8860b);animation:spin 6s linear infinite;clip-path:polygon(50% 0,65% 15%,85% 15%,85% 35%,100% 50%,85% 65%,85% 85%,65% 85%,50% 100%,35% 85%,15% 85%,15% 65%,0 50%,15% 35%,15% 15%,35% 15%)}
.hero article,.grid section{background:#fffdf6;border:1px solid #d4a531;border-radius:14px;padding:10px;box-shadow:0 10px 24px #0a1f5c26;transition:transform .45s,box-shadow .45s}.hero article:hover,.hero article:active,.grid section:hover,.grid section:active{transform:perspective(800px) rotateX(4deg) rotateY(-6deg) translateY(-6px);box-shadow:0 24px 40px #0a1f5c59}img,.ph{border-radius:50% 50% 6px 6px/22% 22% 6px 6px}.ph{background:linear-gradient(#0a1f5c,#04606b);color:#f6d775}.h{border:0;padding:0;color:#0a1f5c;border-bottom:3px double #d4a531}.h::before{content:"✦ ";color:#c99a24}.btn{background:linear-gradient(#f6d775,#b8860b);color:#06123d}footer{background:linear-gradient(#0a1f5c,#04303a);border-top:4px double #d4a531}
@supports (animation-timeline:view()){.hero article,.grid section,.wide{animation:rise linear backwards;animation-timeline:view();animation-range:entry 0% entry 70%}}@keyframes rise{from{opacity:.2;transform:perspective(900px) rotateX(30deg) translateY(50px)}}@keyframes gold{to{background-position:250% 0}}@keyframes water{to{background-position:540px 0}}@keyframes sway{50%{transform:rotateY(14deg) rotateX(6deg) translateY(-4px)}}@keyframes spin{to{transform:rotateY(360deg)}}@keyframes dust{to{background-position:0 -190px,60px -50px}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`;
const ART = n => { const h = [222, 196, 168, 252, 210][n % 5], x = 380 + (n % 3) * 100; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="hsl(${h},75%,13%)"/><stop offset="1" stop-color="hsl(${h},65%,40%)"/></linearGradient><linearGradient id="g" x2="1" y2="1"><stop stop-color="#fff1b8"/><stop offset=".5" stop-color="#d4a531"/><stop offset="1" stop-color="#8a6210"/></linearGradient><g id="p"><path d="M${x - 150} 370V250Q${x} 40 ${x + 150} 250V370Z" fill="url(#g)"/><path d="M${x - 60} 370V290Q${x} 200 ${x + 60} 290V370Z" fill="hsl(${h},70%,16%)"/>${[-290, -220, 220, 290].map(d => `<path d="M${x + d - 18} 370V190q18-55 36 0V370Z" fill="url(#g)"/>`).join('')}</g></defs><rect width="960" height="540" fill="url(#s)"/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 131 + n * 57) % 960}" cy="${(i * 47) % 170}" r="${i % 3 + 1}" fill="#ffe9a3"/>`).join('')}<use href="#p"/><rect y="370" width="960" height="170" fill="hsl(${h},80%,22%)"/><use href="#p" transform="matrix(1 0 0 -.55 0 573.5)" opacity=".35"/>${[400, 435, 475, 515].map((y, i) => `<path d="M${40 + i * 30} ${y}h${880 - i * 60}" stroke="#bdf3ff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="${60 + i * 20} 40"/>`).join('')}</svg>`; };
const img = a => a.i ? `<img src="${esc(a.i)}" alt="" loading="lazy">` : `<div class="ph">${esc(a.c)}</div>`;
const tag = a => `<a class="k" href="/${slugify(a.c)}">${esc(a.c)}</a>${a.demo ? ' <span class="demo">Contoh</span>' : ''}`;
const card = (a, cls = '', sum) => `<article class="${cls}"><a href="/berita/${a.slug}">${img(a)}</a><div>${tag(a)}<h3><a href="/berita/${a.slug}">${esc(a.t)}</a></h3>${sum ? `<p class="mut">${esc(a.e)}</p>` : ''}<time>${fmt(a.d)}</time></div></article>`;

function page(env, { title, body, status = 200, desc = 'Berita terkini dan tepercaya', image, url, noindex, admin, ticker = [] }) {
  const n = esc(env.SITE_NAME), links = keys => keys.map(k => `<a href="/${k}">${STATIC[k][0]}</a>`).join('');
  const head = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} - ${n}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${image ? `<meta property="og:image" content="${esc(image)}">` : ''}${url ? `<link rel="canonical" href="${esc(url)}">` : ''}${noindex || admin ? '<meta name="robots" content="noindex">' : ''}<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,700&family=Public+Sans:wght@400;600&display=swap" rel="stylesheet"><style>${CSS}${THEME}</style></head><body>`;
  const html = admin ? `${head}<header class="mast w bar"><a class="logo" href="/admin">Redaksi</a><a href="/">Lihat situs</a></header><main class="w" style="max-width:820px">${body}</main>`
    : `${head}<div class="top"><div class="w bar"><span>${fmt(0, { dateStyle: 'full' })}</span><span>${links(['tentang', 'redaksi'])}<a href="/admin">Masuk</a></span></div></div><header class="mast w bar"><a class="logo" href="/">${n}</a><form action="/search"><input name="q" type="search" placeholder="Cari berita" aria-label="Cari berita"></form></header><nav><div class="w"><a href="/">Beranda</a>${CATS.map(c => `<a href="/${slugify(c)}">${c}</a>`).join('')}</div></nav>${ticker.length ? `<div class="tick"><b>Terkini</b><div>${ticker.slice(0, 6).map(a => `<a href="/berita/${a.slug}">${esc(a.t)}</a>`).join('')}</div></div>` : ''}${env.OWNER_NAME ? `<section class="own"><i></i><div><small>Pemilik Media</small><b>${esc(env.OWNER_NAME)}</b></div><i></i></section>` : ''}<main class="w">${body}</main><footer><div class="w grid"><div><h2>${n}</h2>Berita nasional, daerah, dan dunia.</div><div>${links(['tentang', 'redaksi', 'kontak'])}</div><div>${links(['pedoman-media-siber', 'disclaimer', 'privasi'])}</div></div><div class="w" style="padding-bottom:20px">© ${new Date().getFullYear()} ${n}</div></footer>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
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
async function sign(env, v) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', e.encode(env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(v)))));
}
const go = cookie => new Response(null, { status: 303, headers: { location: '/admin', ...(cookie !== undefined && { 'set-cookie': `s=${cookie}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${cookie ? 43200 : 0}` }) } });

async function admin(req, env, u) {
  const show = (body, status) => page(env, { title: 'Redaksi', body, status, admin: true });
  if ((env.ADMIN_PASSWORD || '').length < 12) return show('<p>Admin belum aktif.</p>', 503);
  const form = req.method === 'POST' ? await req.formData() : null;
  const f = k => String(form.get(k) || '').trim();
  if (form && u.pathname === '/admin/login' && await sign(env, f('password')) === await sign(env, env.ADMIN_PASSWORD)) {
    const exp = String(Date.now() + 432e5);
    return go(`${exp}.${await sign(env, exp)}`);
  }
  const [, exp, sig] = /(?:^|; )s=(\d+)\.([^;]+)/.exec(req.headers.get('cookie') || '') || [];
  if (!(exp > Date.now() && sig === await sign(env, exp)))
    return show(`<form class="f" method="post" action="/admin/login" style="max-width:380px;margin:40px auto"><h1>Masuk redaksi</h1>${form ? '<p class="k">Kata sandi salah.</p>' : ''}<input type="password" name="password" placeholder="Kata sandi" required><button class="btn">Masuk</button></form>`, 401);
  if (form && u.pathname === '/admin/logout') return go('');
  if (form && u.pathname === '/admin/delete') {
    const o = await env.DATA.get(key(f('slug'))), a = o && await o.json();
    if (a?.i?.startsWith('/media/')) await env.DATA.delete(`m/${a.i.slice(7)}`);
    await env.DATA.delete(key(f('slug')));
    return go();
  }
  if (form && u.pathname === '/admin/save') {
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
    const m = { t: f('title').slice(0, 150), c: f('category').slice(0, 40) || 'Nasional', e: f('excerpt').slice(0, 250), i: /^(https:\/\/|\/media\/)/.test(photo) ? photo.slice(0, 500) : '', s: f('status') === 'published' ? 'published' : 'draft', d: f('date') || new Date().toISOString() };
    const ok = slug && await env.DATA.put(key(slug), JSON.stringify({ ...m, body: f('body') }), { customMetadata: { m: JSON.stringify(m) }, onlyIf: old ? { etagMatches: f('etag') } : new Headers({ 'if-none-match': '*' }) });
    return ok ? go() : show('<p>Belum tersimpan: judul sudah dipakai atau berita baru diubah. Kembali lalu coba lagi.</p>', 409);
  }
  const e = u.searchParams.get('e');
  if (!e) {
    const all = await index(env), live = all.filter(a => a.s === 'published').length;
    return show(`<a class="btn" href="/admin?e=new-article">Tulis berita</a><div class="stats"><div><b>${all.length}</b>Total</div><div><b>${live}</b>Tayang</div><div><b>${all.length - live}</b>Draf</div></div>${all.map(a => `<div class="item"><a href="/admin?e=${a.slug}"><h3>${esc(a.t)}</h3></a><span class="mut">${a.s === 'published' ? 'Tayang' : 'Draf'}, ${esc(a.c)}, ${fmt(a.d)}</span></div>`).join('') || '<p>Belum ada berita. Mulai dari tombol Tulis berita.</p>'}<form method="post" action="/admin/logout"><p><button class="btn">Keluar</button></p></form>`);
  }
  const o = e === 'new-article' ? null : await env.DATA.get(key(e)), a = o ? await o.json() : {}, slug = o ? slugify(e) : '';
  return show(`<h1>${o ? 'Sunting' : 'Tulis'} berita</h1><form class="f" method="post" action="/admin/save" enctype="multipart/form-data"><input type="hidden" name="slug" value="${slug}"><input type="hidden" name="etag" value="${o?.etag || ''}"><input type="hidden" name="date" value="${esc(a.d)}"><label>Judul<input name="title" value="${esc(a.t)}" required></label><label>Kanal<input name="category" list="c" value="${esc(a.c)}"></label><datalist id="c">${CATS.map(c => `<option>${c}</option>`).join('')}</datalist><label>Ringkasan<input name="excerpt" value="${esc(a.e)}"></label><label>Unggah foto<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><label>atau alamat foto<input name="image" value="${esc(a.i)}"></label><label>Isi berita<textarea name="body" rows="14" required>${esc(a.body)}</textarea></label><p class="mut">Pisahkan paragraf dengan baris kosong. Awali dengan ## untuk subjudul, &gt; untuk kutipan.</p><label>Status<select name="status"><option value="draft">Draf</option><option value="published"${a.s === 'published' ? ' selected' : ''}>Tayang</option></select></label><button class="btn">Simpan berita</button></form>${o ? `<form method="post" action="/admin/delete"><input type="hidden" name="slug" value="${slug}"><p><label><input type="checkbox" required> Yakin hapus</label> <button class="btn">Hapus</button></p></form>` : ''}<p><a href="/admin">Kembali ke daftar</a></p>`);
}

const render = t => t.split(/\n\s*\n/).map(x => x.trim()).map(x => x.startsWith('## ') ? `<h2>${esc(x.slice(3))}</h2>` : x.startsWith('> ') ? `<blockquote>${esc(x.slice(2))}</blockquote>` : `<p>${esc(x)}</p>`).join('');

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (req.method === 'POST' && req.headers.get('origin') !== u.origin) return new Response('Ditolak', { status: 403 });
    if (p === '/admin' || p.startsWith('/admin/')) return admin(req, env, u);
    if (p.startsWith('/media/')) {
      const o = await env.DATA.get(`m/${p.slice(7)}`);
      return o ? new Response(o.body, { headers: { 'content-type': o.httpMetadata.contentType, 'cache-control': 'public,max-age=31536000,immutable', 'x-content-type-options': 'nosniff' } }) : new Response('Tidak ada', { status: 404 });
    }
    if (p.startsWith('/art/')) return new Response(ART(parseInt(p.slice(5)) || 0), { headers: { 'content-type': 'image/svg+xml' } });
    const pub = (await index(env)).filter(a => a.s === 'published');
    if (p === '/robots.txt') return new Response(`User-agent: *\nDisallow: /admin\nSitemap: ${u.origin}/sitemap.xml\n`);
    if (p === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pub.map(a => `<url><loc>${u.origin}/berita/${a.slug}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
    const demo = !pub.length, all = demo ? DEMO : pub;
    const show = (title, body, o = {}) => page(env, { title, body, noindex: demo, ticker: all, url: u.origin + p, ...o });
    const list = items => items.map(a => card(a, 'row wide', true)).join('') || '<p>Belum ada berita di sini.</p>';
    if (p === '/') {
      const [lead, ...rest] = all;
      const blocks = [...new Set(all.map(a => a.c))].slice(0, 6).map(c => { const [first, ...more] = all.filter(a => a.c === c); return `<section><h2 class="h">${esc(c)}</h2>${card(first)}${more.slice(0, 3).map(a => `<h3 class="item"><a href="/berita/${a.slug}">${esc(a.t)}</a></h3>`).join('')}</section>`; }).join('');
      return show('Beranda', `${demo ? '<p class="mut">Ini tampilan contoh. Berita asli menggantikannya setelah diterbitkan dari menu Masuk.</p>' : ''}<section class="hero">${card(lead, 'lead', true)}<div>${rest.slice(0, 4).map(a => card(a, 'row')).join('')}</div></section><div class="grid">${blocks}</div><h2 class="h">Berita terbaru</h2>${list(all.slice(0, 12))}`);
    }
    if (p === '/search') {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      return show('Cari', `<h1 class="h">Hasil pencarian: ${esc(q)}</h1>${list(all.filter(a => `${a.t} ${a.e}`.toLowerCase().includes(q)))}`);
    }
    if (p.startsWith('/berita/')) {
      const slug = p.slice(8);
      let a = demo ? DEMO.find(x => x.slug === slug) : null;
      if (a) a = { ...a, body: 'Ini halaman contoh untuk memperlihatkan tata letak artikel.\n\n## Subjudul di dalam berita\n\nParagraf isi memakai huruf serif dengan jarak baris lega supaya nyaman dibaca.\n\n> Kutipan narasumber tampil menonjol seperti ini.' };
      else { const o = await env.DATA.get(key(slug)); a = o && { ...await o.json(), slug: slugify(slug) }; }
      if (a && (a.demo || a.s === 'published')) {
        const link = encodeURIComponent(u.origin + p), related = all.filter(x => x.c === a.c && x.slug !== a.slug).slice(0, 3);
        return show(a.t, `<article class="art"><p class="mut"><a href="/">Beranda</a> / ${tag(a)}</p><h1>${esc(a.t)}</h1><p>${esc(a.e)}</p><p class="mut">Redaksi, ${fmt(a.d)}, ${Math.ceil(a.body.split(/\s+/).length / 200)} menit baca</p>${img(a)}<div class="body">${render(a.body)}</div><p class="k">Bagikan: <a href="https://wa.me/?text=${link}">WhatsApp</a>, <a href="https://www.facebook.com/sharer/sharer.php?u=${link}">Facebook</a>, <a href="https://x.com/intent/post?url=${link}">X</a></p></article>${related.length ? `<h2 class="h">Berita terkait</h2><div class="grid">${related.map(x => card(x)).join('')}</div>` : ''}`, { desc: a.e, image: a.i?.startsWith('/') ? u.origin + a.i : a.i });
      }
    }
    const s = STATIC[p.slice(1)];
    if (s) return show(s[0], `<article class="art"><h1>${s[0]}</h1><p>${s[1]}</p></article>`);
    const c = [...CATS, ...all.map(a => a.c)].find(c => `/${slugify(c)}` === p);
    if (c) return show(c, `<h1 class="h">${esc(c)}</h1>${list(all.filter(a => a.c === c))}`);
    return show('Tidak ditemukan', '<h1>Halaman tidak ditemukan</h1><p><a class="btn" href="/">Kembali ke beranda</a></p>', { status: 404 });
  }
};
