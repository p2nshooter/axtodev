/** Ruang redaksi, menu Iklan: memasang spanduk pengiklan, mengatur letak dan masa tayangnya, dan melihat laporannya. Hitungannya di iklan.js. */
import { cut, esc, ikon, tgl } from './alat.js';
import { lupakan, match } from './data.js';
import { LETAK, berlaku, laporan } from './iklan.js';

const ribu = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, '.'), persen = (k, t) => (t ? `${(100 * k / t).toFixed(1).replace('.', ',')}%` : '-'), HARI = /^\d{4}-\d\d-\d\d$/;
const keadaan = (x) => { const h = tgl(0, 'iso'); return x.off ? ['draft', 'Dijeda'] : x.s && x.s < h ? ['draft', 'Selesai'] : x.d && x.d > h ? ['jadwal', 'Terjadwal'] : ['published', 'Tayang']; };
const rentang = (x) => `${x.d ? tgl(`${x.d}T05:00:00Z`) : 'sejak dipasang'} sampai ${x.s ? tgl(`${x.s}T05:00:00Z`) : 'dihentikan'}`;
const borang = (P, x, etag) => `<form class="kartu borang" method="post" action="${P}/iklan" enctype="multipart/form-data"><h2>${x ? 'Ubah iklan' : 'Pasang iklan baru'}</h2><input type="hidden" name="etag" value="${esc(etag)}"><input type="hidden" name="k" value="${x?.k || ''}"><div class="deret"><label>Nama pengiklan<input name="n" maxlength="60" value="${esc(x?.n)}" required></label><label>Letak<select name="l">${Object.entries(LETAK).map(([k, l]) => `<option value="${k}"${k === (x?.l || 'beranda') ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><label>Tautan tujuan (https://)<input name="u" maxlength="300" inputmode="url" value="${esc(x?.u)}" placeholder="https://"></label><div class="deret"><label>Mulai tayang<input type="date" name="d" value="${esc(x?.d)}"></label><label>Hari terakhir<input type="date" name="s" value="${esc(x?.s)}"></label></div><label>Gambar iklan (JPG, PNG, atau WebP, paling besar 5 MB)<input type="file" name="i" accept="image/jpeg,image/png,image/webp"${x ? '' : ' required'}></label>${x?.i ? `<img class="besar" src="${esc(x.i)}" alt="">` : ''}<button class="t">${x ? 'Simpan perubahan' : 'Pasang iklan'}</button></form>`;

export async function isiIklan(env, P, q) {
  const l = env.cfg.iklanku || [], satu = l.find((x) => x.k === q.get('i')), etag = env.cfgEtag;
  if (satu) {
    const r = await laporan(env, satu.k), t = r.reduce((n, x) => n + x.t, 0), k = r.reduce((n, x) => n + x.k, 0), [w, s] = keadaan(satu);
    return `<p><a href="${P}?t=iklan">Semua iklan</a></p><section class="kartu"><header><h2>${esc(satu.n)}</h2><span class="lb ${w}">${s}</span></header><p class="redup">${LETAK[satu.l]}, ${rentang(satu)}</p><div class="angka4">${[['grafik', ribu(t), 'Tampil'], ['bagikan', ribu(k), 'Diketuk'], ['bola', persen(k, t), 'Rasio ketukan']].map(([i, n, j]) => `<div class="angka">${ikon(i)}<b>${n}</b><span>${j}</span></div>`).join('')}</div>${r.length ? `<div class="gulir"><table><thead><tr><th>Hari</th><th>Tampil</th><th>Diketuk</th><th>Rasio</th></tr></thead><tbody>${r.slice(0, 60).map((x) => `<tr><td>${tgl(`${x.d}T05:00:00Z`)}</td><td>${ribu(x.t)}</td><td>${ribu(x.k)}</td><td>${persen(x.k, x.t)}</td></tr>`).join('')}</tbody></table></div><p><a class="t garis" href="${P}?t=iklan&i=${satu.k}&csv=1" download>${ikon('unduh')}Unduh laporan CSV</a></p>` : '<p class="redup">Hitungannya muncul setelah iklan ini dilihat pembaca.</p>'}</section>
${borang(P, satu, etag)}<form class="kartu tindak" method="post" action="${P}/iklan"><input type="hidden" name="etag" value="${esc(etag)}"><input type="hidden" name="k" value="${satu.k}"><button class="t garis" name="act" value="jeda">${satu.off ? 'Tayangkan lagi' : 'Jeda'}</button><button class="t bahaya" name="act" value="hapus" data-yakin="Hapus iklan ini beserta laporannya?">Hapus</button></form>`;
  }
  const angka = await Promise.all(l.map(async (x) => { const r = await laporan(env, x.k); return [r.reduce((n, y) => n + y.t, 0), r.reduce((n, y) => n + y.k, 0)]; }));
  return `<section class="kartu"><header><h2>${l.filter((x) => berlaku(x)).length} iklan sedang tayang</h2></header><p class="redup">Iklan di sini Anda jual sendiri dan tidak lewat AdSense. Pembaca melihat keterangan Iklan di atasnya, dan pengiklan bisa diberi laporan tampil dan ketukannya.</p>${l.length ? `<ul class="daftar">${l.map((x, i) => { const [w, s] = keadaan(x); return `<li><a href="${P}?t=iklan&i=${x.k}"><img src="${esc(x.i)}" alt="" width="96" height="54" loading="lazy"><span><b>${esc(x.n)}</b><small>${LETAK[x.l]}, ${rentang(x)}. ${ribu(angka[i][0])} tampil, ${ribu(angka[i][1])} ketukan</small></span></a><span class="lb ${w}">${s}</span></li>`; }).join('')}</ul>` : ''}</section>${borang(P, null, etag)}`;
}
/** Simpan, jeda, atau hapus. simpanGambar datang dari redaksi.js. → { ke, catat, kabar } */
export async function aksiIklan(env, form, simpanGambar) {
  const f = (k, n) => cut(form.get(k), n), o = await env.DATA.get('cfg.json'), c = o ? await o.json() : {}, l = [...(c.iklanku || [])], i = l.findIndex((x) => x.k === f('k', 12)), act = f('act', 10); let catat;
  if (act === 'hapus' && i >= 0) {
    const [x] = l.splice(i, 1); catat = ['menghapus iklan', x.n]; const kunci = (await env.DATA.list({ prefix: `iklan/${x.k}/`, limit: 500 })).objects.map((y) => y.key); if (kunci.length) await env.DATA.delete(kunci);
  } else if (act === 'jeda' && i >= 0) { l[i] = { ...l[i], off: l[i].off ? undefined : 1 }; catat = [l[i].off ? 'menjeda iklan' : 'menayangkan iklan', l[i].n]; } else {
    const b = form.get('i'), g = b?.size ? await simpanGambar(env, await b.arrayBuffer()) : '', u = f('u', 300), d = f('d', 10), s = f('s', 10), lama = l[i];
    if (b?.size && !g) return { kabar: 'Gambar harus JPG, PNG, atau WebP, paling besar 5 MB.' }; if (!f('n', 60) || !(g || lama?.i)) return { kabar: 'Nama pengiklan dan gambarnya wajib diisi.' };
    if (u && !/^https:\/\/[^\s"<>]+$/.test(u)) return { kabar: 'Tautan tujuan harus dimulai dengan https://' }; if ((d && !HARI.test(d)) || (s && !HARI.test(s)) || (d && s && s < d)) return { kabar: 'Hari terakhir harus sesudah hari mulai.' };
    if (!lama && l.length >= 30) return { kabar: 'Sudah ada 30 iklan. Hapus yang sudah selesai dulu.' };
    const x = { k: lama?.k || crypto.randomUUID().replace(/-/g, '').slice(0, 10), n: f('n', 60), i: g || lama.i, l: Object.hasOwn(LETAK, f('l', 10)) ? f('l', 10) : 'beranda', ...(u ? { u } : {}), ...(d ? { d } : {}), ...(s ? { s } : {}), ...(lama?.off ? { off: 1 } : {}) };
    if (lama) l[i] = x; else l.unshift(x); catat = [lama ? 'mengubah iklan' : 'memasang iklan', x.n];
  }
  c.iklanku = l; if (!await env.DATA.put('cfg.json', JSON.stringify(c), { onlyIf: match(form.get('etag') || o?.etag) })) return { kabar: 'Datanya baru saja diubah dari tempat lain. Kembali, muat ulang, lalu coba lagi.' };
  lupakan('cfg.json'); return { catat, ke: act === 'jeda' ? `&i=${f('k', 12)}` : '' };
}
/** Laporan satu iklan sebagai CSV, bisa dikirim ke pengiklan. */
export async function csvIklan(env, k) {
  const x = (env.cfg.iklanku || []).find((y) => y.k === k); if (!x) return null; const r = await laporan(env, k);
  return ['Hari,Tampil,Diketuk', ...r.map((y) => `${y.d},${y.t},${y.k}`)].join('\r\n');
}
