/**
 * Portal redaksi, menu „Kiriman“: yang menunggu keputusan Anda, peti es, yang masih diperiksa, dan yang sudah ditangani tim AI (meja.js).
 * Nama dan kontak pengirim hanya tampil di sini.
 */
import { esc, ikon, waktu } from './alat.js';
import { satu } from './data.js';
import { ALASAN, selesai, tayangkanJawaban, tayangkanKomentar } from './meja.js';

const POLA = /^(?:k|es)\/[\w-]+\.json$/, HASIL = { tayang: 'Tayang', baik: 'Beritanya diperbaiki', cabut: 'Beritanya ditarik', tetap: 'Beritanya tidak diubah', tolak: 'Dibuang', anda: 'Selesai' };
const BHS = { '': 'Indonesia', en: 'Inggris', zh: 'Mandarin', es: 'Spanyol', ar: 'Arab', hi: 'Hindi' };
const hub = (c) => { const n = String(c || '').replace(/[\s-]/g, ''), wa = /^(?:\+?62|0)8\d{7,12}$/.test(n) ? n.replace(/^\+?(?:62|0)/, '62') : ''; return wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener">${ikon('wa')} ${esc(c)}</a>` : /^\S+@\S+\.\S+$/.test(c || '') ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : esc(c); };

export async function halKiriman(env, P) {
  const daftar = async (prefix, limit) => (await env.DATA.list({ prefix, limit, include: ['customMetadata'] })).objects, baca = async (l) => (await Promise.all(l.map(async (o) => { const x = await (await env.DATA.get(o.key))?.json(); return x && { ...x, k: o.key }; }))).filter(Boolean);
  const [antre, es, beres] = await Promise.all([daftar('k/', 400), daftar('es/', 40), daftar('ks/', 60)]), anda = await baca(antre.filter((o) => o.customMetadata?.s === 'anda').slice(0, 40)), cek = await baca(antre.filter((o) => !o.customMetadata?.s).slice(-20).reverse()), beku = await baca(es);
  const judul = new Map((await Promise.all([...new Set([...anda, ...cek].map((x) => x.slug).filter(Boolean))].slice(0, 40).map(async (s) => [s, (await satu(env, s))?.t]))));
  const tombol = (act, l, k = '', y = '') => `<button class="t${k ? ` ${k}` : ''}" name="act" value="${act}"${y ? ` data-yakin="${y}"` : ''}>${l}</button>`;
  const aksi = (x, bagian) => bagian === 'es' ? `<a class="t" href="${P}?e=baru&dari=${encodeURIComponent(x.k)}">Jadikan berita</a>${tombol('hapus', 'Hapus', 'garis', 'Hapus kiriman ini dari peti es?')}`
    : bagian === 'cek' ? tombol('tolak', 'Buang', 'garis', 'Buang kiriman ini?')
      : x.type === 'Koreksi berita' ? `${x.slug ? `<a class="t" href="${P}?e=${esc(x.slug)}">Sunting beritanya</a>` : ''}${tombol('baik', 'Sudah diperbaiki', 'garis')}${tombol('sesuai', 'Tidak perlu diubah', 'garis')}`
        : x.type === 'Kerja sama' ? `${tombol('beres', 'Selesai')}${tombol('tolak', 'Buang', 'garis', 'Buang tawaran ini?')}`
          : `${tombol('tayang', 'Tayangkan', '', x.type === 'Hak jawab' ? 'Tayangkan hak jawab ini di bawah beritanya, dalam semua bahasa?' : '')}${tombol('tolak', 'Tolak', 'garis', 'Tolak kiriman ini?')}`;
  const kartu = (x, bagian) => `<article class="kartu kirim" data-jenis="${bagian}"><header><h2>${esc(x.ai?.t || x.type)}</h2>${waktu(x.d, 'lengkap')}</header>${x.ai?.e ? `<p><b>Ringkasan AI:</b> ${esc(x.ai.e)}${x.ai.c ? ` <span class="lb">${esc(x.ai.c)}</span>` : ''}</p>` : ''}<p class="dari"><b>${esc(x.name)}</b> ${hub(x.contact)}${x.bs ? ` · ${BHS[x.bs] || ''}` : ''}</p>${x.slug ? `<p class="redup">Tentang <a href="/berita/${esc(x.slug)}" target="_blank" rel="noopener">${esc(judul.get(x.slug) || x.slug)}</a></p>` : ''}<p class="tx">${esc(x.text)}</p>${x.t6 && x.bs && x.t6[''] ? `<details><summary>Terjemahan Indonesia</summary><p class="tx">${esc(x.t6[''])}</p></details>` : ''}${x.foto ? `<a href="${P}/foto?k=${encodeURIComponent(x.foto)}" target="_blank"><img src="${P}/foto?k=${encodeURIComponent(x.foto)}" alt="Foto kiriman" loading="lazy"></a>` : ''}<form method="post" action="${P}/kiriman"><input type="hidden" name="id" value="${esc(x.k)}">${aksi(x, bagian)}</form></article>`;
  const sebab = (o) => { const { a } = o.customMetadata || {}; return a && Object.hasOwn(ALASAN, a) ? ` <small>${ALASAN[a][0]}</small>` : ''; };
  const chip = [['', 'Semua'], ['anda', 'Menunggu Anda', anda.length], ['es', 'Peti es', es.length], ['cek', 'Diperiksa AI', cek.length], ['beres', 'Sudah ditangani', beres.length]];
  return `<p class="redup">Tim AI memilah semua kiriman sendiri. Komentar tampil begitu lolos pemeriksaan; ancaman, hinaan, adu domba, dan cacian ditolak, dan koreksi dicocokkan lagi dengan sumbernya. Kabar dari pembaca tidak pernah tayang sendiri: yang bagus menunggu di peti es.</p>
<div class="chip">${chip.map(([k, l, n], i) => `<button type="button" data-j="${k}"${i ? '' : ' class="on"'}>${l}${n ? ` ${n}` : ''}</button>`).join('')}</div>
${anda.map((x) => kartu(x, 'anda')).join('') || `<div class="kartu kosong" data-jenis="anda">${ikon('lonceng')}<p>Tidak ada yang menunggu keputusan Anda.</p></div>`}
${beku.map((x) => kartu(x, 'es')).join('') || `<div class="kartu kosong" data-jenis="es">${ikon('lonceng')}<p>Peti es masih kosong.</p></div>`}
${cek.map((x) => kartu(x, 'cek')).join('')}
${beres.length ? `<section class="kartu" data-jenis="beres"><h2>Sudah ditangani, 60 hari terakhir</h2><ul class="riwayat">${beres.map((o) => `<li>${waktu(new Date(1e13 - +o.key.slice(3, 16)).toISOString(), 'lengkap')} <span>${esc(o.customMetadata?.j || '')}: ${HASIL[o.customMetadata?.s] || ''}${sebab(o)}</span></li>`).join('')}</ul></section>` : ''}`;
}

/** → { catat: [aksi, tentang], gagal } */
export async function aksiKiriman(env, f, nama) {
  const k = f('id', 80), act = f('act', 10), o = POLA.test(k) && await env.DATA.get(k), x = o && await o.json(); if (!x) return {};
  if (k.startsWith('es/')) { if (act !== 'hapus') return {}; if (x.foto) await env.DATA.delete(x.foto); await env.DATA.delete(k); return { catat: ['menghapus dari peti es', x.ai?.t || x.type] }; }
  if (act === 'tayang') {
    if (!['Hak jawab', 'Komentar'].includes(x.type)) return {}; if (!await (x.type === 'Komentar' ? tayangkanKomentar : tayangkanJawaban)(env, x)) return { gagal: 'Beritanya tidak ditemukan atau baru saja diubah. Coba sekali lagi.' };
    await selesai(env, k, x, { s: 'tayang', oleh: nama }); return { catat: [`menayangkan ${x.type.toLowerCase()}`, x.slug] };
  }
  const [s, a, kata] = { baik: ['baik', '', 'memperbaiki dari laporan pembaca'], sesuai: ['tetap', 'sesuai', 'memeriksa laporan pembaca'], beres: ['anda', '', 'menyelesaikan kerja sama'], tolak: ['tolak', 'redaksi', 'menolak kiriman'] }[act] || []; if (!s) return {};
  await selesai(env, k, x, { s, a, oleh: nama }); return { catat: [kata, x.slug || x.type] };
}
