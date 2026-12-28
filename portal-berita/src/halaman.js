/** Halaman publik Media Bahari. */
import { esc, slugify, cut, ikon, tgl, waktu, wib, menitBaca, varian, topikDari } from './alat.js';
import { berita, daftar, satu, baca, terkait, hangat, tayang, sosial, halTambahan } from './data.js';
import { halaman, ikuti, penerbit, remah } from './tata.js';
import { ikonCuaca } from './ikon.js';
import { uraianKanal, kanalEn } from './kanal.js';
import { TETAP } from './tetap.js';

/* ── isi berita ── */
const sebaris = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((\/[\w\-/?=.#]*|https:\/\/[\w\-./?=%#&;:]+)\)/g, (_, t, l) => `<a href="${l}"${l[0] === '/' ? '' : ' target="_blank" rel="noopener"'}>${t}</a>`);
const BUTIR = /^( {2,})?(?:([-•])|(\d+)[.)]|([a-z])[.)])\s+(.+)$/;
function senarai(baris) {
  let out = '', dalam = false, buka = '';
  for (const b of baris) {
    const [, masuk, titik, angka, , isi] = BUTIR.exec(b), tag = titik ? 'ul' : angka ? 'ol' : 'ol type="a"';
    if (masuk) { if (!dalam) { out = out.replace(/<\/li>$/, ''); out += `<${tag}>`; dalam = tag.slice(0, 2); } out += `<li>${sebaris(isi)}</li>`; } else {
      if (dalam) { out += `</${dalam}></li>`; dalam = false; }
      if (!buka) { out += `<${tag}>`; buka = tag.slice(0, 2); }
      out += `<li>${sebaris(isi)}</li>`;
    }
  }
  return out + (dalam ? `</${dalam}></li>` : '') + `</${buka}>`;
}
/** Teks redaksi menjadi blok HTML: subjudul, kutipan, daftar, gambar, video YouTube, dan paragraf. */
export function blok(t) {
  return String(t || '').replace(/Media Bahri/g, 'Media Bahari').split(/\n\s*\n/).map((x) => x.replace(/^\n+|\s+$/g, '')).filter(Boolean).map((x) => {
    const yt = /^https:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/))([\w-]{11})\S*$/.exec(x.trim()); if (yt) return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Video" loading="lazy" allowfullscreen></iframe></div>`;
    const g = /^!\[([^\]]*)\]\((\/media\/[\w.-]+)\)$/.exec(x.trim()); if (g) return `<figure><img src="${g[2]}" srcset="${varian(g[2], '-k.webp')} 400w, ${g[2]} 1200w" sizes="(max-width:760px) 100vw, 720px" alt="${esc(g[1])}" width="1200" height="675" loading="lazy" decoding="async"><figcaption>${esc(g[1])}</figcaption></figure>`;
    if (x.startsWith('## ')) return `<h2>${sebaris(x.slice(3))}</h2>`;
    if (x.startsWith('> ')) return `<blockquote>${sebaris(x.slice(2))}</blockquote>`;
    const baris = x.split('\n'); if (baris.every((b) => BUTIR.test(b))) return senarai(baris);
    return `<p>${sebaris(x)}</p>`;
  });
}

/* ── kartu ── */
const L = (a, en) => en ? { ...a, t: a.t_en, e: a.e_en } : a;
const ke = (a, en) => `${en ? '/en' : ''}/berita/${a.slug}`;
const foto = (a, sizes, utama) => a.i ? `<img src="${esc(varian(a.i, '-k.webp'))}"${a.i.startsWith('/media/') ? ` srcset="${esc(varian(a.i, '-k.webp'))} 400w, ${esc(a.i)} 1200w" sizes="${sizes}"` : ''} width="400" height="225" alt="" ${utama ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">` : `<span class="ph">${ikon('jangkar')}</span>`;
const label = (a, en) => `<a class="label" href="${en ? '/en' : ''}/${slugify(a.c)}">${esc(en ? kanalEn(slugify(a.c), a.c) : a.c)}</a>`;
const kartu = (a, { en, ringkas, sizes = '(max-width:700px) 100vw, 380px', utama, h = 'h3', kelas = '', tanpaLabel } = {}) => { a = L(a, en); return `<article class="kartu ${kelas}"><a class="gbr" href="${ke(a, en)}" tabindex="-1" aria-hidden="true">${foto(a, sizes, utama)}</a><div>${tanpaLabel ? '' : label(a, en)}<${h}><a href="${ke(a, en)}">${esc(a.t)}</a></${h}>${ringkas ? `<p>${esc(a.e)}</p>` : ''}<span class="meta">${waktu(a.d, 'pendek', en ? 'en' : 'id')}</span></div></article>`; };
const baris = (a, o = {}) => kartu(a, { sizes: '130px', ...o, kelas: 'rebah' });
const kepalaBlok = (judul, l, lihat = 'Lihat semua') => `<div class="kb"><h2>${l ? `<a href="${l}">${esc(judul)}</a>` : esc(judul)}</h2>${l ? `<a class="smua" href="${l}">${lihat}${ikon('panah')}</a>` : ''}</div>`;
const peringkat = (l) => `<ol class="ranking">${l.map((a) => `<li><a href="${ke(a)}">${esc(a.t)}</a></li>`).join('')}</ol>`;
const keping = (l) => l.length ? `<div class="keping">${l.map((t) => `<a href="/topik/${slugify(t)}">${esc(t)}</a>`).join('')}</div>` : '';
const iklan = (c) => c.ad ? `<aside class="iklan"><small>Iklan</small><a${/^https:\/\//.test(c.ad_url) ? ` href="${esc(c.ad_url)}" rel="sponsored noopener" target="_blank"` : ''}><img src="${esc(c.ad)}" alt="Iklan" loading="lazy"></a></aside>` : '';
const halamanan = (dasar, hal, total, per, en) => { const n = Math.ceil(total / per); if (n < 2) return ''; const l = (h) => h > 1 ? `${dasar}?hal=${h}` : dasar, no = [...new Set([1, hal - 1, hal, hal + 1, n])].filter((x) => x > 0 && x <= n); return `<nav class="halaman" aria-label="${en ? 'Pages' : 'Halaman'}">${hal > 1 ? `<a href="${l(hal - 1)}" rel="prev" aria-label="${en ? 'Newer' : 'Lebih baru'}">${ikon('kiri')}</a>` : ''}${no.map((x, i) => `${i && x - no[i - 1] > 1 ? '<span>…</span>' : ''}<a href="${l(x)}"${x === hal ? ' aria-current="page"' : ''}>${x}</a>`).join('')}${hal < n ? `<a href="${l(hal + 1)}" rel="next" aria-label="${en ? 'Older' : 'Lebih lama'}">${ikon('kanan')}</a>` : ''}</nav>`; };

/* ── Info Bahari: data terbuka BMKG ── */
const ARAH = { N: 'utara', NE: 'timur laut', E: 'timur', SE: 'tenggara', S: 'selatan', SW: 'barat daya', W: 'barat', NW: 'barat laut', VARIABLE: 'berubah-ubah' };
const knot = (kmj) => Math.round(kmj / 1.852);
/** Ramalan pelabuhan pada jam ini: [jam UTC, suhu, kode, uraian, angin km/jam, arah, kelembapan]. */
const kini = (p) => { const j = Date.now() / 36e5; return p.j.filter((x) => x[0] <= j).at(-1) || p.j[0]; };
export async function gempa() {
  try {
    const r = await fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { headers: { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' }, signal: AbortSignal.timeout(1500), cf: { cacheTtl: 300, cacheEverything: true } });
    const g = (await r.json()).Infogempa.gempa; return { m: String(g.Magnitude).replace('.', ','), w: g.Wilayah, t: g.Tanggal, j: g.Jam, k: g.Kedalaman, p: g.Potensi, r: g.Dirasakan };
  } catch { return null; }
}
const BULAN = 'January February March April May June July August September October November December'.split(' '), ZONA = { WIB: 7, WITA: 8, WIT: 9 };
/** Peringatan dini cuaca yang masih berlaku, langsung dari umpan BMKG: [{ w: wilayah, t: judul, u: uraian }]. */
export async function awas() {
  try {
    const r = await fetch('https://www.bmkg.go.id/alerts/nowcast/id', { headers: { 'user-agent': 'MediaBahari/1.0 (+https://mediabahari.id)' }, signal: AbortSignal.timeout(1500), cf: { cacheTtl: 600, cacheEverything: true } }), x = await r.text(), out = [];
    for (const [, i] of x.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const t = /<title>([^<]+)/.exec(i)?.[1].trim(), d = /<description>([^<]+)/.exec(i)?.[1] || '', w = [...d.matchAll(/(\d\d?) ([A-Z][a-z]+) (\d{4}), (\d\d):(\d\d) (WITA|WIB|WIT)/g)]; if (!t || w.length < 2) continue;
      const [a, b] = [w[0], w.at(-1)], habis = Date.UTC(+b[3], BULAN.indexOf(b[2]), +b[1], b[4] - ZONA[b[6]], +b[5]); if (!(habis > Date.now())) continue;
      const di = (/khususnya di ([^\n]+?)\.?\s*(?:\n|$)/.exec(d)?.[1] || '').split(', ').map((k) => k.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase())).filter(Boolean);
      out.push({ w: t.split(/ di /).pop(), t, u: `Berlaku pukul ${a[4]}.${a[5]} sampai ${b[4]}.${b[5]} ${b[6]}${di.length ? ` di ${di.slice(0, 9).join(', ')}${di.length > 9 ? `, dan ${di.length - 9} kecamatan lain` : ''}` : ''}.` });
    }
    return out;
  } catch { return []; }
}
const tempatGempa = (w) => String(w || '').replace(/^Pusat gempa berada (di\s+)?/i, '').replace(/^(darat|laut)\s+/i, '');
/** Bola dunia dengan info yang mengitarinya: cuaca pelabuhan, gempa, jam, jumlah berita hari ini, topik. */
export function panggung(info, g, semua, kelas = '') {
  const pel = (info?.pel || []).filter((p) => p.j?.length), hariIni = tgl(0, 'iso'), n = semua.filter((a) => tgl(a.d, 'iso') === hariIni).length, t = hangat(semua, 1)[0];
  const cuaca = (p) => { const x = kini(p); return `<a href="/info-bahari">${ikon(ikonCuaca(x[2]))}${esc(p.n)} <b>${x[1]}°</b></a>`; }, deras = [...pel].sort((a, b) => kini(b)[4] - kini(a)[4])[0];
  const isi = [pel[0] && cuaca(pel[0]), g && `<a href="/info-bahari#gempa">${ikon('gempa')}Gempa <b>M${esc(g.m)}</b></a>`, pel[1] && cuaca(pel[1]), n > 0 && `<a href="/indeks">${ikon('pena')}<b>${n}</b> berita hari ini</a>`, deras && `<a href="/info-bahari">${ikon('angin')}${esc(deras.n)} <b>${knot(kini(deras)[4])} knot</b></a>`, t && `<a href="/topik/${slugify(t)}">${ikon('api')}${esc(t)}</a>`, pel[3] && cuaca(pel[3])].filter(Boolean);
  return `<div class="panggung ${kelas}" data-bola><canvas aria-hidden="true"></canvas><div class="orbit">${isi.join('')}</div><span class="jamz" data-jam></span></div>`;
}
const kartuPelabuhan = (p, penuh) => { const x = kini(p), depan = p.j.filter((y) => y[0] > x[0]).slice(0, penuh ? 7 : 0); return `<li class="pel"><b>${esc(p.n)}</b><small>${esc(p.k)}</small><span class="suhu">${ikon(ikonCuaca(x[2]))}${x[1]}°</span><span>${esc(x[3])}</span><span class="angin">${ikon('angin')}${knot(x[4])} knot${penuh ? `, ${ARAH[x[5]] || esc(x[5])}` : ''}</span>${depan.length ? `<ol>${depan.map((y) => `<li><small>${String((y[0] + p.z) % 24).padStart(2, '0')}.00</small>${ikon(ikonCuaca(y[2]))}<small>${y[1]}°</small></li>`).join('')}</ol>` : ''}</li>`; };
const infoRingkas = (info, g) => info?.pel?.length || info?.awas?.length || g ? `<section class="laut" aria-label="Info Bahari">${kepalaBlok('Info Bahari', '/info-bahari', 'Selengkapnya')}<div class="laut-isi">${info?.pel?.length ? `<ul class="pelabuhan">${info.pel.slice(0, 10).map((p) => kartuPelabuhan(p)).join('')}</ul>` : ''}<div class="siaga">${info?.awas?.length ? `<a href="/info-bahari#peringatan">${ikon('awas')}<span><b>Peringatan dini cuaca</b>${info.awas.length} wilayah: ${esc([...new Set(info.awas.map((x) => x.w))].slice(0, 4).join(', '))}${info.awas.length > 4 ? ' dan lainnya' : ''}</span></a>` : ''}${g ? `<a href="/info-bahari#gempa">${ikon('gempa')}<span><b>Gempa terkini M${esc(g.m)}</b>${esc(tempatGempa(g.w))}, ${esc(g.j)}</span></a>` : ''}</div></div><p class="sumber">Sumber: BMKG</p></section>` : '';

/* ── beranda ── */
export async function beranda(env, asal) {
  const [semua, pop, laut, g, vid, aw] = await Promise.all([berita(env), baca(env, 'populer.json', 120), baca(env, 'info/laut.json', 120), gempa(), daftarVideo(env), awas()]), info = { ...laut, awas: aw }, { cfg } = env, ada = (k) => !(cfg.mati || []).includes(k);
  const dasar = { jalur: '/', padanan: '/en', aktif: '', judulPenuh: cfg.seo_t || `${cfg.name}: Berita Bahari, Nasional, dan Daerah Terkini`, desc: cfg.seo_d || 'Berita terkini Indonesia dan dunia: laut dan pelabuhan, nasional, daerah, ekonomi, politik, olahraga, dan teknologi, lengkap dengan cuaca pelabuhan dan info gempa.', kelas: 'depan', ld: [penerbit(env, asal), { '@type': 'WebSite', '@id': `${asal}/#situs`, name: cfg.name, url: `${asal}/`, inLanguage: 'id', publisher: { '@id': `${asal}/#penerbit` }, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${asal}/cari?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } }] };
  if (!semua.length) return halaman(env, asal, { ...dasar, isi: `<h1 class="sr">${esc(cfg.name)}</h1><p class="kosong">Belum ada berita.</p>` });
  const utamaKanal = new Set(['bahari', 'nasional', 'politik', 'ekonomi', 'daerah', 'layanan-publik']), baru = semua.slice(0, 14);
  const lead = semua.find((a) => a.h && Date.now() - Date.parse(a.d) < 1728e5) || baru.find((a) => a.i && utamaKanal.has(slugify(a.c))) || semua[0];
  const pakai = new Set([lead.slug]), ambil = (l, n) => { const r = l.filter((a) => !pakai.has(a.slug)).slice(0, n); r.forEach((a) => pakai.add(a.slug)); return r; };
  const samping = []; for (const a of semua) { if (samping.length === 2) break; if (!pakai.has(a.slug) && a.i && a.c !== lead.c && !samping.some((x) => x.c === a.c)) { samping.push(a); pakai.add(a.slug); } }
  const kanal = cfg.cats.map((c) => ({ c, s: slugify(c), l: semua.filter((a) => a.c === c) })).filter((k) => k.l.length);
  const isiKanal = (k, n) => { const r = ambil(k.l, n); return r.length ? r : k.l.slice(0, n); };
  const kolom = (k) => { const [a, ...r] = isiKanal(k, 4); return `<section class="bk">${kepalaBlok(k.c, `/${k.s}`)}${kartu(a, { tanpaLabel: true })}${r.map((x) => `<article class="butir"><h3><a href="${ke(x)}">${esc(x.t)}</a></h3><span class="meta">${waktu(x.d)}</span></article>`).join('')}</section>`; };
  const bahari = kanal.find((k) => k.s === 'bahari'), sisa = kanal.filter((k) => k !== bahari), lebar = sisa.slice(3).reduce((m, k) => (k.l.length > (m?.l.length || 3) ? k : m), null), tiga = sisa.filter((k) => k !== lebar);
  const blokBahari = bahari ? (() => { const [a, ...r] = isiKanal(bahari, 5); return `<section class="sorot"><div class="sorot-k">${kepalaBlok('Bahari', '/bahari')}<p>Laut, pelabuhan, pelayaran, dan masyarakat pesisir.</p></div><div class="sorot-isi">${kartu(a, { ringkas: true, tanpaLabel: true, sizes: '(max-width:900px) 100vw, 560px' })}<div>${r.map((x) => baris(x, { tanpaLabel: true })).join('')}</div></div></section>`; })() : '';
  const populer = (pop?.pekan || []).slice(0, 6), topik = hangat(semua, 12);
  const isi = `<h1 class="sr">${esc(cfg.name)}: ${esc(cfg.tagline)}</h1>${cfg.banner ? `<img class="spanduk" src="${esc(cfg.banner)}" alt="${esc(cfg.name)}">` : ''}
<section class="utama">${kartu(lead, { ringkas: true, utama: true, h: 'h2', kelas: 'lead', sizes: '(max-width:900px) 100vw, 660px' })}<div class="samping">${samping.map((a) => kartu(a, { sizes: '(max-width:700px) 50vw, 300px' })).join('')}</div><div class="lini">${kepalaBlok('Terbaru', '/indeks', 'Indeks')}<ol>${semua.filter((a) => a !== lead).slice(0, 8).map((a) => `<li>${waktu(a.d, 'jam')}<a href="${ke(a)}">${esc(a.t)}</a></li>`).join('')}</ol></div></section>
${topik.length && ada('topik') ? `<div class="hangat"><b>${ikon('api')}Topik hangat</b>${keping(topik)}</div>` : ''}${ada('laut') ? infoRingkas(info, g) : ''}${ada('sorot') ? blokBahari : ''}${iklan(cfg)}
<div class="tiga">${tiga.slice(0, 3).map(kolom).join('')}</div>
${lebar ? `<section class="empat">${kepalaBlok(lebar.c, `/${lebar.s}`)}<div>${isiKanal(lebar, 4).map((a) => kartu(a, { tanpaLabel: true, sizes: '(max-width:700px) 50vw, 280px' })).join('')}</div></section>` : ''}
${ada('video') && vid.length ? `<section class="empat gelap">${kepalaBlok('Video terbaru', '/video')}<div>${vid.slice(0, 4).map(kartuVideo).join('')}</div></section>` : ''}
${ada('ajak') ? `<section class="ajak"><div>${ikon('kamera')}<p><b>Ada kejadian di sekitar Anda?</b>Kirim kabar dan foto. Redaksi memeriksa setiap kiriman sebelum tayang.</p></div><a class="tombol" href="/lapor">Kirim berita</a></section>` : ''}
<div class="tiga">${tiga.slice(3).map(kolom).join('')}${populer.length && ada('populer') ? `<section class="bk">${kepalaBlok('Terpopuler', '/terpopuler')}${peringkat(populer)}</section>` : ''}</div>
${await jajak(env)}<button class="pasang" type="button" data-pasang hidden>${ikon('ponsel')}<span><b>Pasang aplikasi ${esc(cfg.name)}</b>Buka lebih cepat, bisa dibaca tanpa sinyal.</span>${ikon('unduh')}</button>${ikuti(env)}`;
  return halaman(env, asal, { ...dasar, isi, terkini: semua, panggung: panggung(info, g, semua), pramuat: lead.i ? varian(lead.i, '-k.webp') && lead.i : '', gambar: `${asal}/aset/bagikan.jpg` });
}

/* ── daftar: kanal, topik, indeks, penulis, terpopuler, pencarian, galeri ── */
const PER = 18;
const hal = (u) => Math.min(500, Math.max(1, parseInt(u.searchParams.get('hal'), 10) || 1));
function lembar(env, asal, { u, judul, uraian, l, jalur, en, ...o }) {
  const h = hal(u), isi = l.slice((h - 1) * PER, h * PER); if (h > 1 && !isi.length) return null;
  const [a, ...r] = isi, j = (x) => x > 1 ? `${jalur}?hal=${x}` : jalur, n = Math.ceil(l.length / PER);
  return halaman(env, asal, { jalur: j(h), judul: h > 1 ? `${judul}, ${en ? 'page' : 'halaman'} ${h}` : judul, desc: uraian, prev: h > 1 ? j(h - 1) : '', next: h < n ? j(h + 1) : '', lang: en ? 'en' : 'id', ld: [penerbit(env, asal), { '@type': 'CollectionPage', name: judul, description: uraian, url: asal + j(h), inLanguage: en ? 'en' : 'id', isPartOf: { '@id': `${asal}/#situs` }, mainEntity: { '@type': 'ItemList', itemListElement: isi.map((x, i) => ({ '@type': 'ListItem', position: (h - 1) * PER + i + 1, url: asal + ke(x, en), name: en ? x.t_en : x.t })) } }, remah(asal, [[en ? 'Home' : 'Beranda', en ? '/en' : '/'], [judul, jalur]])], ...o,
    isi: `<header class="kh"><h1>${esc(judul)}</h1><p>${esc(uraian)}</p>${o.tambahan || ''}</header>${a ? (h === 1 ? kartu(a, { en, ringkas: true, utama: true, h: 'h2', kelas: 'lead datar', sizes: '(max-width:900px) 100vw, 660px' }) : baris(a, { en, ringkas: true })) + `<div class="kisi">${r.map((x) => kartu(x, { en, ringkas: true })).join('')}</div>` : `<p class="kosong">${en ? 'No stories here yet.' : 'Belum ada berita di sini.'}</p>`}${halamanan(jalur, h, l.length, PER, en)}` });
}
export async function halKanal(env, asal, u, c, en) {
  const s = slugify(c), l = await daftar(env, `kanal/${s}`, (a) => a.c === c && (!en || a.t_en)), nama = en ? kanalEn(s, c) : c;
  return lembar(env, asal, { u, judul: en ? `${nama} News` : `Berita ${nama}`, uraian: en ? `Latest ${nama.toLowerCase()} news from Indonesia by ${env.cfg.name}.` : uraianKanal(s, c), l, jalur: `${en ? '/en' : ''}/${s}`, padanan: `${en ? '' : '/en'}/${s}`, aktif: s, en, umpan: en ? '' : `/feed/${s}.xml` });
}
export async function depanInggris(env, asal, u) {
  const l = (await berita(env)).filter((a) => a.t_en);
  return lembar(env, asal, { u, judul: 'Latest News from Indonesia', uraian: 'Indonesian news in English: the sea and its ports, national affairs, the economy, politics, sport, and technology.', l, jalur: '/en', padanan: '/', aktif: '', en: true, terkini: l });
}
export async function halTopik(env, asal, u, s) {
  const l = await daftar(env, `topik/${s}`, (a) => topikDari(a).some((t) => slugify(t) === s)); if (!l.length) return null;
  const t = topikDari(l[0]).find((x) => slugify(x) === s);
  return lembar(env, asal, { u, judul: t, uraian: `Kumpulan berita terbaru tentang ${t} di ${env.cfg.name}: ${l.length} berita.`, l, jalur: `/topik/${s}`, noindex: l.length < 3 });
}
export async function semuaTopik(env, asal) {
  const [semua, r] = await Promise.all([berita(env), baca(env, 'idx/topik.json', 300)]), m = new Map((r?.a || []).map((x) => [x.t, x.n])); if (!m.size) for (const a of semua) for (const t of topikDari(a)) m.set(t, (m.get(t) || 0) + 1);
  const l = [...m].sort((x, y) => y[1] - x[1]).slice(0, 150);
  return halaman(env, asal, { jalur: '/topik', judul: 'Topik berita', desc: `Orang, tempat, dan lembaga yang paling banyak diberitakan ${env.cfg.name}.`, terkini: semua, isi: `<header class="kh"><h1>Topik berita</h1><p>Orang, tempat, dan lembaga yang paling banyak diberitakan.</p></header><div class="keping besar">${l.map(([t, n]) => `<a href="/topik/${slugify(t)}">${esc(t)}<small>${n}</small></a>`).join('')}</div>` });
}
export async function indeks(env, asal, hari) {
  // tanpa tanggal: hari ini, atau hari terakhir yang ada beritanya (lewat tengah malam halaman ini tidak pernah kosong)
  const semua = await berita(env), kini0 = tgl(0, 'iso'), h = hari || (semua[0] ? tgl(semua[0].d, 'iso') : kini0); if (!/^\d{4}-\d\d-\d\d$/.test(h) || Number.isNaN(Date.parse(h)) || h > kini0 || h < '2026-12-01') return null;
  const l = await daftar(env, `bulan/${h.slice(0, 7)}`, (a) => tgl(a.d, 'iso') === h), geser = (n) => new Date(Date.parse(h) + n * 864e5).toISOString().slice(0, 10), nama = tgl(`${h}T05:00:00Z`, 'penuh');
  return halaman(env, asal, { jalur: hari ? `/indeks/${h}` : '/indeks', judul: hari ? `Indeks berita ${tgl(`${h}T05:00:00Z`)}` : 'Indeks berita', desc: `Semua berita ${env.cfg.name} pada ${nama}, tersusun menurut jam tayang.`, noindex: !l.length, terkini: semua, isi: `<header class="kh"><h1>Indeks berita</h1><p>${nama}: ${l.length} berita</p><nav class="hari" aria-label="Pilih hari"><a href="/indeks/${geser(-1)}">${ikon('kiri')}Hari sebelumnya</a>${h < kini0 ? `<a href="${geser(1) === kini0 ? '/indeks' : `/indeks/${geser(1)}`}">Hari berikutnya${ikon('kanan')}</a>` : ''}</nav></header>${l.length ? `<ol class="jadwal">${l.map((a) => `<li>${`<time datetime="${esc(a.d)}">${tgl(a.d, 'jam')}</time>`}<div>${label(a)}<h3><a href="${ke(a)}">${esc(a.t)}</a></h3></div></li>`).join('')}</ol>` : '<p class="kosong">Tidak ada berita pada hari ini.</p>'}` });
}
export async function terpopuler(env, asal) {
  const [semua, p] = await Promise.all([berita(env), baca(env, 'populer.json', 120)]), blk = (j, l) => l?.length ? `<section class="bk">${kepalaBlok(j)}${l.map((a) => baris(a)).join('')}</section>` : '';
  return halaman(env, asal, { jalur: '/terpopuler', judul: 'Berita terpopuler', desc: `Berita yang paling banyak dibaca di ${env.cfg.name} hari ini dan sepekan terakhir.`, terkini: semua, isi: `<header class="kh"><h1>Berita terpopuler</h1><p>Paling banyak dibaca hari ini dan sepekan terakhir.</p></header>${p?.hari?.length || p?.pekan?.length ? `<div class="dua-k">${blk('Hari ini', p.hari)}${blk('Sepekan', p.pekan)}</div>` : `<p class="kosong">Hitungan pembaca sedang dikumpulkan.</p><div class="kisi">${semua.slice(0, 6).map((a) => kartu(a)).join('')}</div>`}` });
}
export async function penulis(env, asal, u, s) {
  const l = (await berita(env)).filter((a) => slugify(a.by || 'Redaksi') === s); if (!l.length) return null;
  const n = l[0].by || 'Redaksi', ai = l[0].ai;
  return lembar(env, asal, { u, judul: n, uraian: ai ? `Berita yang disusun redaksi ${env.cfg.name} dengan bantuan kecerdasan buatan dari sumber yang disebutkan.` : `Semua tulisan ${n} di ${env.cfg.name}.`, l, jalur: `/penulis/${s}`, tambahan: ai ? '<p><a href="/kecerdasan-buatan">Bagaimana kami memakai AI</a></p>' : '' });
}
export async function cari(env, asal, u) {
  const q = cut(u.searchParams.get('q'), 80), semua = await berita(env); let l = [];
  if (q.length > 1) {
    const k = q.toLowerCase().split(/\s+/).filter(Boolean), b = wib().toISOString().slice(0, 7), lalu = new Date(Date.parse(`${b}-01`) - 864e5).toISOString().slice(0, 7), skor = (a) => { const t = `${a.t} ${a.t_en || ''}`.toLowerCase(), e = `${a.e} ${a.c} ${topikDari(a).join(' ')}`.toLowerCase(); let n = 0; for (const w of k) { const i = t.includes(w) ? 3 : e.includes(w) ? 1 : 0; if (!i) return 0; n += i; } return n; };
    const peta = new Map(); for (const f of [`bulan/${b}`, `bulan/${lalu}`]) for (const a of await daftar(env, f, tayang)) peta.set(a.slug, a);
    l = [...peta.values()].map((a) => [skor(a), a]).filter(([n]) => n).sort((x, y) => y[0] - x[0]).slice(0, 60).map(([, a]) => a);
  }
  return halaman(env, asal, { jalur: '/cari', judul: q ? `Hasil pencarian: ${q}` : 'Cari berita', noindex: true, terkini: semua, isi: `<header class="kh"><h1>${q ? `Hasil untuk „${esc(q)}“` : 'Cari berita'}</h1><form class="cari luas" action="/cari" role="search"><input name="q" type="search" value="${esc(q)}" aria-label="Kata pencarian" maxlength="80" required><button aria-label="Cari">${ikon('cari')}</button></form>${q ? `<p>${l.length} berita</p>` : ''}</header>${l.length ? l.map((a) => baris(a, { ringkas: true })).join('') : `${q ? '<p class="kosong">Tidak ada yang cocok. Coba kata yang lebih umum, atau lihat topik di bawah.</p>' : ''}${keping(hangat(semua, 16))}`}` });
}
export async function galeri(env, asal) {
  const semua = await berita(env);
  return halaman(env, asal, { jalur: '/galeri', judul: 'Galeri foto dan ilustrasi berita', desc: `Ilustrasi dan foto dari berita terbaru ${env.cfg.name}, dari laut dan pelabuhan sampai kota-kota di seluruh Indonesia.`, terkini: semua, isi: `<header class="kh"><h1>Galeri</h1><p>Gambar dari berita terbaru. Ketuk untuk membaca beritanya.</p></header><div class="galeri">${semua.filter((a) => a.i).slice(0, 48).map((a) => `<a href="${ke(a)}">${foto(a, '(max-width:700px) 50vw, 380px')}<span>${esc(a.t)}</span></a>`).join('')}</div>` });
}

/* ── video: daftar dari mesin-video/ (YouTube) ── */
export const daftarVideo = async (env) => (await baca(env, 'video/daftar.json', 60))?.a || [];
const durasi = (s) => `${Math.floor(s / 60)}.${String(Math.round(s % 60)).padStart(2, '0')}`;
const gbrVideo = (v) => esc(v.i || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`);
const kartuVideo = (v) => `<article class="kartu vid"><a class="gbr" href="/video/${v.id}" tabindex="-1" aria-hidden="true"><img src="${gbrVideo(v)}" alt="" width="480" height="270" loading="lazy" decoding="async"><span class="main">${ikon('putar')}</span>${v.s ? `<span class="lama">${durasi(v.s)}</span>` : ''}</a><div><h3><a href="/video/${v.id}">${esc(v.t)}</a></h3><span class="meta">${waktu(v.d)}</span></div></article>`;
const ldVideo = (env, asal, v) => ({ '@type': 'VideoObject', name: v.t, description: v.e || v.t, thumbnailUrl: [v.i ? (v.i.startsWith('/') ? asal + v.i : v.i) : `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`], uploadDate: v.d, ...(v.s ? { duration: `PT${Math.floor(v.s / 60)}M${Math.round(v.s % 60)}S` } : {}), embedUrl: `https://www.youtube.com/embed/${v.id}`, contentUrl: `https://www.youtube.com/watch?v=${v.id}`, publisher: penerbit(env, asal) });
const pemutar = (v) => `<div class="video${v.p ? ' tegak' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}" title="${esc(v.t)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>`;
export async function halVideo(env, asal, u, id) {
  const [l, semua] = await Promise.all([daftarVideo(env), berita(env)]);
  if (!id) { const h = hal(u), isi = l.slice((h - 1) * 24, h * 24); return halaman(env, asal, { jalur: h > 1 ? `/video?hal=${h}` : '/video', judul: 'Video berita', desc: `Video berita ${env.cfg.name}: rangkuman harian, cuaca pelabuhan, dan kabar bahari.`, terkini: semua, noindex: !l.length, isi: `<header class="kh"><h1>Video</h1><p>Rangkuman berita harian dan kabar bahari dalam video.</p></header>${isi.length ? `<div class="kisi">${isi.map(kartuVideo).join('')}</div>${halamanan('/video', h, l.length, 24)}` : '<p class="kosong">Video pertama sedang disiapkan.</p>'}${ikuti(env)}` }); }
  const v = l.find((x) => x.id === id); if (!v) return null;
  const isi = (v.b || []).map((s) => semua.find((a) => a.slug === s)).filter(Boolean), lain = l.filter((x) => x !== v).slice(0, 4);
  return halaman(env, asal, { jalur: `/video/${v.id}`, judul: v.t, desc: cut(v.e || v.t, 200), gambar: v.i ? (v.i.startsWith('/') ? asal + v.i : v.i) : `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, terkini: semua, ld: [ldVideo(env, asal, v), remah(asal, [['Beranda', '/'], ['Video', '/video'], [v.t, `/video/${v.id}`]])], isi: `<article class="artikel lebar-v"><nav class="remah" aria-label="Remah roti"><a href="/">Beranda</a><a href="/video">Video</a></nav><h1>${esc(v.t)}</h1><p class="meta">${tgl(v.d, 'lengkap')}</p>${pemutar(v)}<div class="badan">${blok(v.e || '').join('')}</div></article>${isi.length ? `<section class="bk">${kepalaBlok('Berita dalam video ini')}${isi.map((a) => baris(a, { ringkas: true })).join('')}</section>` : ''}${lain.length ? `<section class="empat">${kepalaBlok('Video lain', '/video')}<div>${lain.map(kartuVideo).join('')}</div></section>` : ''}${ikuti(env)}` });
}

/* ── satu berita ── */
const sumber = (a, en) => a.refs?.length ? `<p class="sumber-b"><b>${en ? 'Sources' : 'Sumber'}</b> ${a.refs.map((r) => /^https:\/\//.test(r.u) ? `<a href="${esc(r.u)}" rel="noopener" target="_blank">${esc(r.n)}</a>` : esc(r.n)).join(', ')}</p>` : '';
export async function halBerita(env, asal, s, en) {
  const [a, semua, pop, vid] = await Promise.all([satu(env, s), berita(env), baca(env, 'populer.json', 120), en ? [] : daftarVideo(env)]);
  if (!a || !tayang(a) || (en && !a.body_en)) return null;
  const { cfg } = env, x = L(a, en), jalur = ke(a, en), url = asal + jalur, link = encodeURIComponent(url), tag = topikDari(a), bahasa = en ? 'en' : 'id', c = slugify(a.c), oleh = a.by || 'Redaksi', gambar = a.i ? (a.i.startsWith('/') ? asal + varian(a.i, '-og.jpg') : a.i) : '';
  const dekat = terkait(a, en ? semua.filter((y) => y.t_en) : semua, 6), bagian = blok(en ? a.body_en : a.body), juga = dekat.slice(0, 2);
  // „Baca juga“ dan iklan disisipkan di antara paragraf, tidak pernah tepat sebelum subjudul
  const sisip = (n, isi) => { let p = 0; for (let i = 0; i < bagian.length; i += 1) { if (bagian[i].startsWith('<p>')) p += 1; if (p >= n && bagian[i].startsWith('<p>') && bagian[i + 1]?.startsWith('<p>')) { bagian.splice(i + 1, 0, isi); return; } } };
  if (juga.length && bagian.length > 6) sisip(4, `<aside class="baca-juga"><b>${en ? 'Read also' : 'Baca juga'}</b>${juga.map((y) => `<a href="${ke(y, en)}">${esc(L(y, en).t)}</a>`).join('')}</aside>`);
  if (cfg.ad && bagian.length > 10) sisip(8, iklan(cfg));
  const video = vid.find((v) => v.satu === a.slug);
  const i = semua.findIndex((y) => y.slug === a.slug), sebelum = semua[i + 1], sesudah = i > 0 ? semua[i - 1] : null, ubah = a.up && Date.parse(a.up) - Date.parse(a.d) > 6e5;
  const penulisLd = a.ai || /^redaksi/i.test(oleh) ? { '@type': 'Organization', name: a.ai ? `${oleh} ${cfg.name}` : `Redaksi ${cfg.name}`, url: `${asal}/penulis/${slugify(oleh)}` } : { '@type': 'Person', name: oleh, url: `${asal}/penulis/${slugify(oleh)}` };
  const bagi = [['wa', 'WhatsApp', `https://wa.me/?text=${encodeURIComponent(x.t)}%20${link}`], ['fb', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${link}`], ['ex', 'X', `https://x.com/intent/post?url=${link}&text=${encodeURIComponent(x.t)}`], ['tg', 'Telegram', `https://t.me/share/url?url=${link}&text=${encodeURIComponent(x.t)}`]].map(([k, n, l]) => `<a class="bt ${k}" href="${l}" target="_blank" rel="noopener nofollow" aria-label="${en ? 'Share on' : 'Bagikan ke'} ${n}">${ikon(k)}</a>`).join('');
  const isi = `<div class="maju" aria-hidden="true"></div><div class="berita"><article class="artikel"><nav class="remah" aria-label="${en ? 'Breadcrumb' : 'Remah roti'}"><a href="${en ? '/en' : '/'}">${en ? 'Home' : 'Beranda'}</a><a href="${en ? '/en' : ''}/${c}">${esc(en ? kanalEn(c, a.c) : a.c)}</a></nav><h1>${esc(x.t)}</h1><p class="teras">${esc(x.e)}</p>
<div class="oleh"><span class="av" aria-hidden="true">${esc(oleh.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span><p><a href="/penulis/${slugify(oleh)}" rel="author">${esc(oleh)}</a><span>${`<time datetime="${esc(a.d)}">${tgl(a.d, 'lengkap', bahasa)}</time>`}${ubah ? `, ${en ? 'updated' : 'diperbarui'} <time datetime="${esc(a.up)}">${tgl(a.up, 'lengkap', bahasa)}</time>` : ''}<span class="tt">${menitBaca(en ? a.body_en : a.body)} ${en ? 'min read' : 'menit baca'}</span></span></p>${a.body_en ? `<a class="bhs" href="${ke(a, !en)}" hreflang="${en ? 'id' : 'en'}" lang="${en ? 'id' : 'en'}">${ikon('bola')}${en ? 'Bahasa Indonesia' : 'English'}</a>` : ''}</div>
${a.i ? `<figure class="utama-foto"><img src="${esc(a.i)}"${a.i.startsWith('/media/') ? ` srcset="${esc(varian(a.i, '-k.webp'))} 400w, ${esc(a.i)} 1200w" sizes="(max-width:760px) 100vw, 760px"` : ''} width="1200" height="675" alt="${esc(a.ai && !a.fo ? (en ? `Illustration: ${x.t}` : `Ilustrasi: ${x.t}`) : a.cap || x.t)}" fetchpriority="high" decoding="async">${(a.ai && !a.fo) || a.cap ? `<figcaption>${esc(a.cap || (en ? 'AI-generated anime-style illustration, not a photo of the event.' : 'Ilustrasi AI bergaya animasi, bukan foto kejadian.'))}</figcaption>` : ''}</figure>` : ''}
<div class="alat"><button type="button" data-dengar hidden>${ikon('suara')}<span>${en ? 'Listen' : 'Dengarkan'}</span></button><button type="button" data-huruf aria-label="${en ? 'Text size' : 'Ukuran huruf'}">${ikon('besar')}</button><button type="button" data-simpan aria-label="${en ? 'Save story' : 'Simpan berita'}">${ikon('simpan')}</button><button type="button" data-malam aria-label="${en ? 'Dark mode' : 'Mode malam'}">${ikon('malam')}</button><button type="button" data-salin aria-label="${en ? 'Copy link' : 'Salin tautan'}">${ikon('salin')}</button><button type="button" class="utamakan" data-bagikan>${ikon('bagikan')}<span>${en ? 'Share' : 'Bagikan'}</span></button></div>
<div class="badan">${bagian.join('')}</div>${video ? `<section class="bk">${kepalaBlok('Tonton videonya')}${pemutar(video)}</section>` : ''}${tag.length && !en ? `<div class="tag"><b>Topik</b>${keping(tag)}</div>` : ''}<div class="catatan">${sumber(a, en)}<p>${a.ai ? (en ? 'Written with AI assistance from the sources above. ' : 'Disusun dengan <a href="/kecerdasan-buatan">bantuan AI</a> dari sumber di atas. ') : ''}<a href="/lapor?jenis=koreksi&berita=${a.slug}">${en ? 'Report an error' : 'Laporkan kekeliruan'}</a></p></div>
<div class="bagi"><b>${en ? 'Share' : 'Bagikan'}</b>${bagi}</div>${ikuti(env, en)}${en ? '' : `<nav class="geser" aria-label="Berita lain">${sebelum ? `<a href="${ke(sebelum)}" rel="prev"><small>Sebelumnya</small>${esc(sebelum.t)}</a>` : '<span></span>'}${sesudah ? `<a href="${ke(sesudah)}" rel="next"><small>Selanjutnya</small>${esc(sesudah.t)}</a>` : ''}</nav>${komentar(a)}`}</article>
<aside class="rusuk">${!en && pop?.pekan?.length ? `<section class="bk">${kepalaBlok('Terpopuler', '/terpopuler')}${peringkat(pop.pekan.slice(0, 5))}</section>` : ''}<section class="bk">${kepalaBlok(en ? 'Latest' : 'Terbaru', en ? '/en' : '/indeks', en ? 'All' : 'Indeks')}${(en ? semua.filter((y) => y.t_en) : semua).filter((y) => y.slug !== a.slug).slice(0, 5).map((y) => baris(y, { en })).join('')}</section></aside></div>
${dekat.length > 2 ? `<section class="empat">${kepalaBlok(en ? 'Related stories' : 'Berita terkait')}<div>${dekat.slice(2, 6).map((y) => kartu(y, { en, sizes: '(max-width:700px) 50vw, 280px' })).join('')}</div></section>` : ''}`;
  return halaman(env, asal, { jalur, lang: bahasa, aktif: c, judul: x.t, desc: x.e, gambar, altGambar: x.t, padanan: a.body_en ? ke(a, !en) : '', artikel: { d: a.d, up: a.up, c: a.c, tag }, hitung: a.slug, laju: pop?.laju, pramuat: '', isi,
    ld: [{ '@type': 'NewsArticle', '@id': `${url}#berita`, mainEntityOfPage: url, headline: cut(x.t, 110), description: x.e, ...(gambar ? { image: [gambar, ...(a.i.startsWith('/') ? [asal + a.i] : [])] } : {}), datePublished: a.d, dateModified: a.up || a.d, author: [penulisLd], publisher: penerbit(env, asal), articleSection: a.c, keywords: tag.join(', ') || undefined, inLanguage: bahasa, isAccessibleForFree: true, wordCount: String(en ? a.body_en : a.body).split(/\s+/).length, ...(a.refs?.length ? { citation: a.refs.filter((r) => /^https:/.test(r.u)).map((r) => r.u) } : {}) }, remah(asal, [[en ? 'Home' : 'Beranda', en ? '/en' : '/'], [en ? kanalEn(c, a.c) : a.c, `${en ? '/en' : ''}/${c}`], [x.t, jalur]])] });
}
const komentar = (a) => `<section class="komentar" id="komentar">${kepalaBlok('Komentar')}${(a.kom || []).map((k) => `<div class="kom"><b>${esc(k.name)}</b>${waktu(k.d)}<p>${esc(k.text)}</p></div>`).join('') || '<p class="redup">Belum ada komentar. Jadilah yang pertama.</p>'}<form class="borang" method="post" action="/lapor"><input type="hidden" name="type" value="Komentar"><input type="hidden" name="slug" value="${a.slug}"><label>Nama<input name="name" maxlength="60" autocomplete="name" required></label><label>Komentar<textarea name="text" rows="3" minlength="3" maxlength="1000" required></textarea></label><input name="web" tabindex="-1" autocomplete="off" class="jebak" aria-hidden="true"><button class="tombol">Kirim komentar</button><p class="redup">Tayang setelah disetujui redaksi.</p></form></section>`;

/* ── kiriman pembaca, jajak pendapat, dan halaman lain ── */
export const JENIS = ['Kirim berita', 'Koreksi berita', 'Hak jawab', 'Kerja sama'];
export function borangLapor(env, asal, u, catatan, isian = {}) {
  const j = { koreksi: 'Koreksi berita', 'hak-jawab': 'Hak jawab', 'kerja-sama': 'Kerja sama' }[u.searchParams.get('jenis')] || isian.type || JENIS[0], b = slugify(u.searchParams.get('berita') || '');
  return halaman(env, asal, { jalur: '/lapor', iklan: false, judul: 'Kirim berita, koreksi, atau hak jawab', desc: `Kirim kabar, foto, koreksi, atau hak jawab kepada redaksi ${env.cfg.name}.`, simpan: !catatan, isi: `<div class="sempit"><header class="kh"><h1>Kirim ke redaksi</h1><p>Kabar dari lingkungan Anda, koreksi, atau hak jawab. Semua kiriman diperiksa sebelum tayang.</p></header>${catatan ? `<p class="kabar${catatan.ok ? ' ok' : ''}" role="status">${catatan.teks}</p>` : ''}${catatan?.ok ? '<p><a class="tombol" href="/">Kembali ke beranda</a></p>' : `<form class="borang" method="post" action="/lapor" enctype="multipart/form-data"><fieldset><legend>Jenis kiriman</legend><div class="pilih">${JENIS.map((x) => `<label><input type="radio" name="type" value="${x}"${x === j ? ' checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset><label>Nama<input name="name" maxlength="60" autocomplete="name" value="${esc(isian.name)}" required></label><label>Nomor WhatsApp atau email<input name="contact" maxlength="80" autocomplete="email" value="${esc(isian.contact)}" required></label><label>Isi<textarea name="text" rows="8" minlength="20" maxlength="3000" required>${esc(isian.text || (b ? `Tentang berita: ${asal}/berita/${b}\n\n` : ''))}</textarea></label><label>Foto (boleh dikosongkan)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" data-kecil></label><input name="web" tabindex="-1" autocomplete="off" class="jebak" aria-hidden="true"><p class="redup">Kontak hanya dibaca redaksi dan tidak pernah ditayangkan.</p><button class="tombol">Kirim</button></form>`}</div>` });
}
export const pilihanJajak = (c) => String(c.poll_o || '').split(';').map((x) => x.trim()).filter(Boolean).slice(0, 6);
async function jajak(env) {
  const q = env.cfg.poll_q, o = pilihanJajak(env.cfg); if (!q || o.length < 2) return '';
  const n = (await baca(env, `poll/${slugify(q)}.json`, 30))?.n || [], t = o.reduce((s, _, i) => s + (n[i] || 0), 0);
  return `<section class="jajak" id="jajak"><h2>${esc(q)}</h2><form method="post" action="/polling">${o.map((x, i) => { const p = t ? Math.round(100 * (n[i] || 0) / t) : 0; return `<button name="v" value="${i}" style="--p:${p}%"><span>${esc(x)}</span><b>${p}%</b></button>`; }).join('')}</form><small>${t} suara, satu suara per koneksi</small></section>`;
}
export async function infoBahari(env, asal) {
  const [semua, laut, g, aw] = await Promise.all([berita(env), baca(env, 'info/laut.json', 120), gempa(), awas()]), info = { ...laut, awas: aw }, b = semua.filter((a) => a.c === 'Bahari').slice(0, 4);
  return halaman(env, asal, { jalur: '/info-bahari', judul: 'Info Bahari: cuaca pelabuhan, peringatan dini, dan gempa', desc: 'Cuaca dan angin di pelabuhan utama Indonesia, peringatan dini cuaca, dan gempa terkini dari data resmi BMKG.', terkini: semua, kelas: 'ib', isi: `<header class="kh"><h1>Info Bahari</h1><p>Cuaca pelabuhan, peringatan dini, dan gempa terkini. Sumber: BMKG.</p></header>${panggung(info, g, semua, 'besar')}
${info?.pel?.length ? `<section class="bk">${kepalaBlok('Cuaca pelabuhan')}<ul class="pelabuhan penuh">${info.pel.map((p) => kartuPelabuhan(p, true)).join('')}</ul><p class="sumber">Prakiraan per tiga jam, jam setempat. Diperbarui ${tgl(new Date(info.at).toISOString(), 'lengkap')}. Tinggi gelombang tersedia di <a href="https://maritim.bmkg.go.id" target="_blank" rel="noopener">maritim.bmkg.go.id</a>.</p></section>` : ''}
<section class="bk" id="peringatan">${kepalaBlok('Peringatan dini cuaca')}${info?.awas?.length ? `<ul class="awas">${info.awas.map((x) => `<li>${ikon('awas')}<div><b>${esc(x.t)}</b><p>${esc(x.u)}</p></div></li>`).join('')}</ul>` : '<p class="redup">Tidak ada peringatan dini yang sedang berlaku.</p>'}</section>
<section class="bk" id="gempa">${kepalaBlok('Gempa terkini')}${g ? `<div class="gempa"><b>M${esc(g.m)}</b><div><p>${esc(g.w)}</p><small>${esc(g.t)} ${esc(g.j)}, kedalaman ${esc(g.k)}</small><small>${esc(g.p)}</small></div></div>` : ''}${info?.gempa?.length ? `<div class="gulir"><table><thead><tr><th>Waktu</th><th>Magnitudo</th><th>Kedalaman</th><th>Wilayah</th></tr></thead><tbody>${info.gempa.map((x) => `<tr><td>${esc(x.t)}</td><td><b>${esc(x.m)}</b></td><td>${esc(x.k)}</td><td>${esc(x.w)}</td></tr>`).join('')}</tbody></table></div>` : ''}<p class="sumber">Untuk keputusan berlayar, ikuti informasi resmi BMKG dan syahbandar setempat.</p></section>
${b.length ? `<section class="empat">${kepalaBlok('Berita bahari', '/bahari')}<div>${b.map((a) => kartu(a, { tanpaLabel: true, sizes: '(max-width:700px) 50vw, 280px' })).join('')}</div></section>` : ''}` });
}
export async function halTetap(env, asal, k) {
  const s = await baca(env, `p/${k}.json`, 60), tambahan = halTambahan(env.cfg), [menu, judul, uraian, bawaan] = TETAP[k] || (() => { const x = tambahan.find((y) => y[0] === k); return x && s ? [x[1], x[1], '', ''] : []; })(); if (!menu) return null;
  const { cfg } = env, sebut = (x) => String(x || '').replaceAll('Media Bahari', cfg.name), isi = s?.body || sebut(bawaan), nama = s?.t || sebut(judul), desc = sebut(uraian) || cut(String(isi).replace(/[#>*[\]()]/g, ' ').replace(/\s+/g, ' '), 155), lain = [...Object.entries(TETAP).map(([x, v]) => [x, v[0]]), ...tambahan];
  const kontak = k === 'kontak' ? `<ul class="kontak">${cfg.alamat ? `<li><b>Alamat</b>${esc(cfg.alamat)}</li>` : ''}${cfg.email ? `<li><b>Email</b><a href="mailto:${esc(cfg.email)}">${esc(cfg.email)}</a></li>` : ''}${cfg.wa ? `<li><b>WhatsApp</b><a href="https://wa.me/${esc(cfg.wa)}" target="_blank" rel="noopener">+${esc(cfg.wa)}</a></li>` : ''}${sosial(cfg).map(([, n, l]) => `<li><b>${n}</b><a href="${esc(l)}" target="_blank" rel="noopener">${esc(l.replace(/^https:\/\/(www\.)?/, ''))}</a></li>`).join('')}</ul><p class="aksi"><a class="tombol" href="/lapor">Kirim ke redaksi</a></p>` : '';
  return halaman(env, asal, { jalur: `/${k}`, judul: nama, desc, ld: [penerbit(env, asal), { '@type': k === 'tentang' ? 'AboutPage' : k === 'kontak' ? 'ContactPage' : 'WebPage', name: nama, url: `${asal}/${k}`, inLanguage: 'id', publisher: { '@id': `${asal}/#penerbit` } }, remah(asal, [['Beranda', '/'], [menu, `/${k}`]])], isi: `<div class="tetap"><nav class="sisi" aria-label="Halaman lain">${lain.map(([x, l]) => `<a href="/${x}"${x === k ? ' aria-current="page"' : ''}>${esc(l)}</a>`).join('')}</nav><article class="artikel polos"><h1>${esc(nama)}</h1><div class="badan">${blok(isi).join('')}</div>${kontak}</article></div>` });
}
export const tersimpan = (env, asal) => halaman(env, asal, { jalur: '/tersimpan', judul: 'Berita tersimpan', noindex: true, isi: '<header class="kh"><h1>Berita tersimpan</h1><p>Disimpan di perangkat ini saja.</p></header><div id="tersimpan"></div>' });
export const luring = (env, asal) => halaman(env, asal, { jalur: '/offline', judul: 'Tidak ada sinyal', noindex: true, isi: `<div class="hilang">${ikon('jangkar')}<h1>Sedang tidak ada sinyal</h1><p>Berita yang pernah Anda buka tetap bisa dibaca. Yang lain muncul lagi begitu tersambung.</p><p><a class="tombol" href="/">Coba lagi</a> <a class="tombol garis" href="/tersimpan">Berita tersimpan</a></p></div>` });
export async function hilang(env, asal, jalur) {
  const semua = await berita(env).catch(() => []);
  return halaman(env, asal, { jalur, status: 404, judul: 'Halaman tidak ditemukan', terkini: semua, isi: `<div class="hilang">${ikon('jangkar')}<h1>Halaman tidak ditemukan</h1><p>Alamatnya mungkin salah ketik atau beritanya sudah dicabut.</p><form class="cari luas" action="/cari" role="search"><input name="q" type="search" placeholder="Cari berita" aria-label="Cari berita" maxlength="80" required><button aria-label="Cari">${ikon('cari')}</button></form></div>${semua.length ? `<section class="empat">${kepalaBlok('Berita terbaru', '/indeks', 'Indeks')}<div>${semua.slice(0, 4).map((a) => kartu(a, { sizes: '(max-width:700px) 50vw, 280px' })).join('')}</div></section>` : ''}` });
}
