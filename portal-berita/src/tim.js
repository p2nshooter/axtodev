/**
 * Halaman „Tim berita“ di portal: siapa sedang mengerjakan apa, hasil hari ini, rencana topik per menu beserta alasannya, kata yang
 * ramai dicari di dunia, dan riwayat giliran. Datanya ditulis mesin (mesin-berita/perancang.py, tim.py) ke mesin/tim.json dan mesin/rencana.json.
 */
import { esc, ikon, tgl, waktu } from './alat.js';
import { baca, depan, tayang, targetMenu } from './data.js';

/** Awal giliran tim berita, WIB (ops/jam.mjs). Giliran sesudah target tercapai selesai sendiri. */
export const JADWAL = ['01.05', '04.05', '07.05', '10.05', '13.05', '16.05', '19.05', '22.05'];
const ANGGOTA = [
  ['perancang', 'indeks', 'Perancang', 'Membaca umpan berita dunia dan kata yang ramai dicari, lalu memilih topik paling hangat untuk setiap menu', 'topik dipilih'],
  ['tulis', 'pena', 'Juru tulis', 'Menulis berita panjang dari beberapa sumber dan memeriksa faktanya', 'naskah jadi'],
  ['pelukis', 'kuas', 'Pelukis', 'Melukis dua ilustrasi untuk setiap berita', 'gambar jadi'],
  ['bahasa', 'bola', 'Juru bahasa', 'Menerjemahkan isi berita ke bahasa Mandarin, Spanyol, Arab, dan Hindi', 'terjemahan jadi'],
  ['penerbit', 'bagikan', 'Penerbit', 'Menayangkan berita begitu enam bahasa dan gambarnya lengkap', 'berita tayang'],
];
const ST = { kerja: ['published', 'Bekerja'], selesai: ['', 'Selesai'], menunggu: ['jadwal', 'Menunggu giliran'] };
const TOPIK = { rencana: ['jadwal', 'Ditulis'], cadangan: ['', 'Cadangan'], calon: ['', 'Calon'], lewat: ['review', 'Dilewati'] };
const ribu = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, '.');

/** Giliran berikutnya menurut jam WIB sekarang. */
export const berikutnya = (jam) => JADWAL.find((x) => x > jam) || `${JADWAL[0]} besok`;

export async function isiTim(env, P) {
  const [tim, r, d, vid, jw, mt] = await Promise.all([baca(env, 'mesin/tim.json', 5), baca(env, 'mesin/rencana.json', 20), depan(env, 0), baca(env, 'mesin/video.json', 20), baca(env, 'mesin/jam.json', 20), baca(env, 'idx/mutu.json', 20)]), hari = tgl(0, 'iso'), jam = tgl(0, 'jam');
  const kini = d.a.filter((a) => tayang(a) && tgl(a.d, 'iso') === hari), sasaran = env.cfg.target_hari, sasar = targetMenu(env.cfg), macet = tim && Date.now() - tim.at > 20 * 60e3, jalan = !!tim?.jalan && !macet;
  const anggota = ANGGOTA.map(([k, i, nama, tugas, satuan]) => { const x = tim?.anggota?.[k] || {}, [w, s] = !tim ? ['', 'Belum mulai'] : !jalan ? ['', 'Istirahat'] : ST[x.st] || ST.menunggu; return `<li><span class="ph">${ikon(i)}</span><div><b>${nama}</b><small>${tugas}</small><p><strong>${ribu(x.jadi)}</strong> ${satuan}${x.ket ? `, ${esc(x.ket)}` : ''}</p></div><span class="lb ${w}">${s}</span></li>`; }).join('');
  const vHari = (vid?.riwayat || []).filter((v) => v.st === 'public' && tgl(new Date(v.at).toISOString(), 'iso') === hari).length;
  const juruVideo = `<li><span class="ph">${ikon('putar')}</span><div><b>Juru video</b><small>Membuat video dari berita terhangat dan mengunggahnya ke YouTube @mediabahari</small><p><strong>${vHari}</strong> video tayang hari ini</p></div><span class="lb ${vid ? 'jadwal' : ''}">${vid ? 'Sesuai jadwal' : 'Belum mulai'}</span></li>`;
  const judul = (t) => { const [w, s] = TOPIK[t.st] || TOPIK.calon; return `<li><div><b>${esc(t.j)}</b><small>Hangat ${t.s} dari 100${t.alasan?.length ? `, ${esc(t.alasan.join(', '))}` : ''}${t.ket ? ` (${esc(t.ket)})` : ''}</small><small>${esc((t.sumber || []).join(', '))}</small></div><span class="lb ${w}">${s}</span></li>`; };
  const HASIL = { success: 'berhasil', failure: 'gagal', cancelled: 'dihentikan', in_progress: 'sedang bekerja' }, mesin = jw?.a?.length ? `<section class="kartu"><header><h2>Jadwal mesin</h2><span class="lb ${Date.now() - jw.at < 3 * 36e5 ? 'published' : 'review'}">Diperiksa ${tgl(new Date(jw.at).toISOString(), 'jam')} WIB</span></header><ul class="jejak">${jw.a.map((x) => `<li><b>${esc(x.n)}</b> <span>${x.akhir ? HASIL[x.hasil] || 'menunggu' : 'belum pernah jalan'}, berikutnya ${tgl(new Date(x.nanti).toISOString(), 'jam')} WIB</span>${x.akhir ? ` ${waktu(new Date(x.akhir).toISOString(), 'lengkap')}` : ''}</li>`).join('')}</ul></section>` : '';
  const menu = Object.entries(r?.menu || {}).filter(([, x]) => x.topik?.length).map(([c, x]) => `<details class="kartu lipat"${x.perlu ? '' : ' data-cukup'}><summary><b>${esc(c)}</b><span>${kini.filter((a) => a.c === c).length} dari ${sasar} tayang, ${x.topik.length} topik hangat</span></summary><ul class="tim rapat">${x.topik.map(judul).join('')}</ul></details>`).join('');
  // yang sudah ditarik atau dihapus sejak pemeriksaan terakhir tidak ditampilkan lagi
  const ada = new Set(d.a.filter(tayang).map((a) => a.slug)), kembar = (mt?.kembar || []).filter((x) => x.every((a) => ada.has(a.slug))), kurang = (mt?.kurang || []).filter((a) => ada.has(a.slug)), tarik = (a) => `<form method="post" action="${P}/massal"><input type="hidden" name="slug" value="${esc(a.slug)}"><input type="hidden" name="balik" value="${P}?t=tim"><a href="${P}?v=${esc(a.slug)}">${esc(a.t)}</a> <button class="tautan" name="act" value="tarik" data-yakin="Tarik berita ini dari tayang? Isinya tetap tersimpan sebagai draf.">Tarik</button></form>`;
  const mutu = mt ? `<section class="kartu"><header><h2>Pemeriksaan mutu</h2><span class="lb ${kembar.length || kurang.length ? 'review' : 'published'}">${kembar.length + kurang.length ? `${kembar.length + kurang.length} perlu dilihat` : 'Semua baik'}</span></header><p class="redup">${ribu(mt.n)} berita diperiksa ${waktu(new Date(mt.at).toISOString(), 'lengkap')}: berita yang mungkin kembar, dan berita tanpa gambar, sumber, atau terjemahan lengkap.</p>${kembar.length ? `<ul class="jejak">${kembar.slice(0, 12).map((x) => `<li><b>Mungkin peristiwa yang sama</b>${x.map(tarik).join('')}</li>`).join('')}</ul>` : ''}${kurang.length ? `<ul class="jejak">${kurang.slice(0, 12).map((a) => `<li><a href="${P}?v=${esc(a.slug)}">${esc(a.t)}</a> <span>belum ada ${esc(a.k.join(', '))}</span></li>`).join('')}</ul>` : ''}</section>` : '';
  return `<section class="kartu"${jalan ? ' data-segar="60"' : ''}><header><h2>${jalan ? `Giliran ${tim.giliran} sedang berjalan` : 'Tim sedang istirahat'}</h2><span class="lb ${jalan ? 'published' : 'jadwal'}">${jalan ? `${tim.tayang || 0} dari ${tim.target} berita tayang` : `Giliran berikutnya pukul ${berikutnya(jam)} WIB`}</span></header><p class="redup">Hari ini sudah ${kini.length} dari ${sasaran} berita. Jadwal: ${JADWAL.join(', ')} WIB.${tim ? ` Kabar terakhir ${waktu(new Date(tim.at).toISOString(), 'lengkap')}.` : ''}</p><ul class="tim">${anggota}${juruVideo}</ul></section>
${mutu}${mesin}
${tim?.berita?.length ? `<section class="kartu"><header><h2>Baru tayang dari tim</h2></header><ol class="top">${tim.berita.slice(-12).reverse().map((a) => `<li><a href="${P}?v=${esc(a.slug)}">${esc(a.t)}</a><small>${esc(a.c)}</small></li>`).join('')}</ol></section>` : ''}
${vid?.riwayat?.length ? `<section class="kartu"><header><h2>Video terbaru di YouTube</h2></header><ul class="jejak">${vid.riwayat.slice(0, 12).map((v) => `<li><b><a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">${esc(v.t)}</a></b> <span>${v.jenis === 'pendek' ? 'Video tegak' : `Edisi ${ribu(v.n)} berita`}, ${ribu(v.s)} detik${v.st === 'public' ? '' : ', belum terbuka untuk umum'}</span> ${waktu(new Date(v.at).toISOString(), 'lengkap')}</li>`).join('')}</ul></section>` : ''}
${menu ? `<h2 class="jd">Rencana topik per menu</h2><p class="redup jd">Dipilih dari ${ribu(r.sinyal?.judul)} judul di ${ribu(r.sinyal?.media)} media, ${ribu(r.sinyal?.dunia)} di antaranya dari luar Indonesia.</p><div class="kolom2 menu2">${menu}</div>` : '<section class="kartu kosong"><p>Rencana topik muncul di sini setelah giliran pertama.</p></section>'}
<div class="kolom2">${r?.tren?.length ? `<section class="kartu"><header><h2>Ramai dicari di Google</h2></header><ul class="jejak">${r.tren.slice(0, 16).map((t) => `<li><b>${esc(t.k)}</b> <span>${esc(t.g || '')}</span><small> ${ribu(t.n)}+ pencarian</small></li>`).join('')}</ul></section>` : ''}
${tim?.riwayat?.length ? `<section class="kartu"><header><h2>Riwayat giliran</h2></header><ul class="jejak">${tim.riwayat.slice(0, 16).map((x) => `<li><b>${x.tayang} berita tayang</b> <span>${x.ditolak} topik ditolak${x.sisa ? `, ${x.sisa} dilanjutkan` : ''}, ${x.menit} menit</span> ${waktu(new Date(x.at).toISOString(), 'lengkap')}</li>`).join('')}</ul></section>` : ''}</div>`;
}
