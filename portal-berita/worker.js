const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '');
const key = s => `a/${slugify(s)}.json`;
const date = d => new Date(d).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
const CSS = `body{margin:0;font:18px/1.6 'Source Sans 3',sans-serif;color:#17201d;background:#fff}header,nav,main,footer{max-width:720px;margin:auto;padding:12px 16px}header{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center}.logo{font:800 2rem Fraunces,serif;color:#0b5d4e;text-decoration:none}nav{display:flex;gap:16px;overflow-x:auto;border-block:3px double #0b5d4e}a{color:inherit}h1,h2{font-family:Fraunces,serif;line-height:1.2;margin:.4em 0}article{padding:12px 0;border-bottom:1px solid #ddd;overflow-wrap:anywhere}img{max-width:100%}input,textarea,select,button{font:inherit;padding:8px;box-sizing:border-box;max-width:100%}.f input,.f textarea,.f select{display:block;width:100%;margin-bottom:14px}button{background:#0b5d4e;color:#fff;border:0;border-radius:4px}footer{font-size:.85rem}`;

function page(env, title, body, status = 200, cats = []) {
  const n = esc(env.SITE_NAME);
  return new Response(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} - ${n}</title><link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@800&family=Source+Sans+3:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}</style><header><a class="logo" href="/">${n}</a><form action="/search"><input name="q" placeholder="Cari berita" aria-label="Cari berita"></form></header><nav><a href="/">Beranda</a>${cats.map(c => `<a href="/${slugify(c)}">${esc(c)}</a>`).join('')}</nav><main>${body}</main><footer>© ${new Date().getFullYear()} ${n}</footer>`, { status, headers: {
    'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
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
const go = cookie => new Response(null, { status: 303, headers: { location: '/admin', ...(cookie && { 'set-cookie': cookie }) } });

async function admin(req, env, u) {
  if ((env.ADMIN_PASSWORD || '').length < 12) return page(env, 'Admin', '<h1>Admin belum aktif</h1><p>Isi secret PORTAL_ADMIN_PASSWORD (minimal 12 karakter) di GitHub, lalu jalankan ulang workflow Portal berita.</p>', 503);
  const form = req.method === 'POST' ? await req.formData() : null;
  const f = k => String(form.get(k) || '').trim();
  if (form && u.pathname === '/admin/login' && await sign(env, f('password')) === await sign(env, env.ADMIN_PASSWORD.trim())) {
    const exp = String(Date.now() + 432e5);
    return go(`s=${exp}.${await sign(env, exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
  }
  const [, exp, sig] = /(?:^|; )s=(\d+)\.([^;]+)/.exec(req.headers.get('cookie') || '') || [];
  if (!(exp > Date.now() && sig === await sign(env, exp)))
    return page(env, 'Masuk', `<h1>Masuk redaksi</h1><form class="f" method="post" action="/admin/login"><input type="password" name="password" placeholder="Kata sandi" required><button>Masuk</button></form>`, 401);
  if (form && u.pathname === '/admin/delete') { await env.DATA.delete(key(f('slug'))); return go(); }
  if (form && u.pathname === '/admin/save') {
    const old = f('slug'), slug = slugify(old || f('title'));
    const m = { t: f('title').slice(0, 150), c: f('category').slice(0, 40) || 'Umum', e: f('excerpt').slice(0, 250), i: f('image').startsWith('https://') ? f('image').slice(0, 500) : '', s: f('status') === 'published' ? 'published' : 'draft', d: f('date') || new Date().toISOString() };
    const ok = slug && await env.DATA.put(key(slug), JSON.stringify({ ...m, body: f('body') }), { customMetadata: { m: JSON.stringify(m) }, onlyIf: old ? { etagMatches: f('etag') } : new Headers({ 'if-none-match': '*' }) });
    return ok ? go() : page(env, 'Gagal', '<h1>Belum tersimpan</h1><p>Judul sudah dipakai atau berita baru saja diubah. Kembali, lalu coba lagi.</p>', 409);
  }
  const e = u.searchParams.get('e'), o = e ? await env.DATA.get(key(e)) : null, a = o ? await o.json() : {};
  const slug = o ? slugify(e) : '';
  const rows = (await index(env)).map(x => `<p><a href="/admin?e=${x.slug}">${esc(x.t)}</a> (${x.s === 'published' ? 'tayang' : 'draf'})</p>`).join('');
  return page(env, 'Redaksi', `<h1>${o ? 'Sunting' : 'Tulis'} berita</h1><form class="f" method="post" action="/admin/save"><input type="hidden" name="slug" value="${slug}"><input type="hidden" name="etag" value="${o?.etag || ''}"><input type="hidden" name="date" value="${esc(a.d)}"><input name="title" placeholder="Judul" value="${esc(a.t)}" required><input name="category" placeholder="Kategori" value="${esc(a.c)}"><input name="excerpt" placeholder="Ringkasan" value="${esc(a.e)}"><input name="image" type="url" placeholder="URL foto (https)" value="${esc(a.i)}"><textarea name="body" rows="12" placeholder="Isi berita" required>${esc(a.body)}</textarea><select name="status"><option value="draft">Draf</option><option value="published"${a.s === 'published' ? ' selected' : ''}>Tayang</option></select><button>Simpan berita</button></form>${o ? `<form method="post" action="/admin/delete"><input type="hidden" name="slug" value="${slug}"><label><input type="checkbox" required> Yakin</label> <button>Hapus berita</button></form>` : ''}<h2>Semua berita</h2>${rows}`);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (req.method === 'POST' && req.headers.get('origin') !== u.origin) return new Response('Ditolak', { status: 403 });
    if (p === '/admin' || p.startsWith('/admin/')) return admin(req, env, u);
    const all = (await index(env)).filter(a => a.s === 'published');
    const cats = [...new Set(all.map(a => a.c))];
    const list = items => items.map((a, n) => `<article>${!n && a.i ? `<img src="${esc(a.i)}" alt="">` : ''}<h2><a href="/berita/${a.slug}">${esc(a.t)}</a></h2><p>${esc(a.e)}</p><small>${esc(a.c)}, ${date(a.d)}</small></article>`).join('') || '<p>Belum ada berita.</p>';
    const show = (title, body, status) => page(env, title, body, status, cats);
    if (p === '/') return show('Beranda', list(all));
    if (p === '/search') {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      return show('Cari', `<h1>Hasil: ${esc(q)}</h1>` + list(all.filter(a => `${a.t} ${a.e}`.toLowerCase().includes(q))));
    }
    if (p.startsWith('/berita/')) {
      const o = await env.DATA.get(key(p.slice(8))), a = o && await o.json();
      if (a?.s === 'published') return show(a.t, `<h1>${esc(a.t)}</h1><small>${esc(a.c)}, ${date(a.d)}</small>${a.i ? `<p><img src="${esc(a.i)}" alt=""></p>` : ''}${a.body.split(/\n\s*\n/).map(t => `<p>${esc(t)}</p>`).join('')}`);
    }
    const c = cats.find(c => `/${slugify(c)}` === p);
    if (c) return show(c, `<h1>${esc(c)}</h1>` + list(all.filter(a => a.c === c)));
    return show('Tidak ditemukan', '<h1>Halaman tidak ditemukan</h1>', 404);
  }
};
