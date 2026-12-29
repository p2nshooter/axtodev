/**
 * Portal redaksi, menu „Autopost“ dan „Kunci AI“ (Owner dan admin utama saja). Autopost: keadaan setiap kanal, jam dan jatahnya, bahasa,
 * kirim sekarang, tombol sambungkan, dan riwayat posting. Kunci AI: jumlah dan keadaan kunci setiap penyedia; isinya tidak pernah ditampilkan.
 */
import { esc, ikon, tgl, waktu } from './alat.js';
import { baca } from './data.js';
import { KANAL, ringkasan, simpanAtur, mintaKirim, lepasJeda, putuskan, tempelToken, kembaliDari } from './sosial.js';
import { PENYEDIA, daftarKunci, simpanTeks, simpanBerkas, ujiKunci, hapusKunci } from './pena.js';

const BAHASA = [['', 'Indonesia'], ['en', 'Inggris'], ['zh', 'Mandarin'], ['es', 'Spanyol'], ['ar', 'Arab'], ['hi', 'Hindi']], jamWib = (ms) => tgl(new Date(ms).toISOString(), 'jam'), pilih = (l, kini) => l.map(([k, n]) => `<option value="${k}"${String(k) === String(kini) ? ' selected' : ''}>${n}</option>`).join('');
const CARA = { fb: 'Masuk dengan akun Facebook pemilik Halaman, lalu centang Halaman Media Bahari. Cukup sekali.', th: 'Masuk dengan akun Threads yang akan dipakai, lalu izinkan. Cukup sekali, izinnya diperbarui sendiri.', li: 'Masuk dengan akun LinkedIn yang akan dipakai, lalu izinkan.', pin: 'Masuk dengan akun Pinterest yang akan dipakai, lalu izinkan. Cukup sekali, izinnya diperbarui sendiri.', ig3: 'Tekan Sambungkan ulang di kartu Facebook; akun Instagram milik Halaman Media Bahari ikut tersambung.' };

const TEMPEL = { fb: 'Token pengguna, system user, atau Halaman dengan izin pages_show_list, pages_read_engagement, dan pages_manage_posts. Disimpan terenkripsi.', ig3: 'Token Halaman Media Bahari dengan izin instagram_basic dan instagram_content_publish, atau token Instagram akunnya sendiri. Masa berlakunya diperpanjang sendiri. Disimpan terenkripsi.', th: `Bila Threads menjawab „URL Blocked“, tekan Jalur lain. Kalau masih ditolak, alamat <code>${kembaliDari('threads')}</code> belum tersimpan di aplikasi Meta (Use cases, Access the Threads API, Settings, kolom Redirect Callback URLs). Di halaman itu juga ada tombol Generate Access Token; tokennya bisa ditempel di sini. Disimpan terenkripsi dan diperbarui sendiri.` };
function keadaan(x) {
  if (x.hal === 'sambung') return ['review', 'Perlu disambungkan']; if (x.hal === 'mati') return ['', 'Dimatikan'];
  if (x.hal === 'jeda') return ['bahaya', `Istirahat sampai ${jamWib(x.jedaSampai)}`]; if (x.hal === 'jam') return ['jadwal', `Mulai lagi pukul ${String(x.dari).padStart(2, '0')}.00`];
  if (x.hal === 'jatah') return ['published', 'Jatah hari ini selesai']; if (x.diolah) return ['jadwal', 'Video sedang diolah']; return ['published', x.hal === 'jarak' ? `Berjalan, berikutnya ${jamWib(x.akhir + x.jeda * 6e4)}` : 'Berjalan'];
}
function kartu(P, x) {
  const [w, s] = keadaan(x), jam = (n, v) => pilih(Array.from({ length: 24 }, (_, i) => { const j = n === 'dari' ? i : i + 1; return [j, `${String(j).padStart(2, '0')}.00`]; }), v);
  const sambung = x.bisaTombol ? `<a class="t${x.hal === 'sambung' ? '' : ' garis'}" href="${P}/sambung?k=${x.k}">${x.lewatTombol ? 'Sambungkan ulang' : `Sambungkan ${x.nama}`}</a>${['fb', 'th', 'pin'].includes(x.k) && x.hal === 'sambung' ? `<a class="t garis" href="${P}/sambung?k=${x.k}&amp;j=2">Jalur lain</a>` : ''}` : '';
  return `<section class="kartu pos" id="k-${x.k}"><header><h2>${ikon(x.i)}${x.nama}</h2><span class="lb ${w}">${s}</span></header><p class="redup">${esc(x.namaAkun || (x.hal === 'sambung' ? 'Belum ada akun' : 'Akun tersambung'))}. Hari ini ${x.hariIni} dari ${x.maks} posting.${x.akhir ? ` Terakhir ${waktu(new Date(x.akhir).toISOString(), 'lengkap')}.` : ''}</p>${x.galat ? `<p class="galat">${esc(x.galat)}</p>` : ''}${x.segarkan && x.segarkan - Date.now() < 14 * 864e5 ? `<p class="galat">Izin dari Meta perlu diperbarui sebelum ${tgl(new Date(x.segarkan).toISOString(), 'lengkap')}: tekan Sambungkan ulang di kartu Facebook.</p>` : ''}${x.hal === 'sambung' && CARA[x.k] ? `<p class="redup">${CARA[x.k]}</p>` : ''}
${x.hal === 'sambung' && !sambung ? '' : `<form class="deret" method="post" action="${P}/pos"><input type="hidden" name="k" value="${x.k}">${x.hal === 'sambung' ? '' : '<button class="t garis" name="act" value="kirim">Kirim sekarang</button>'}${sambung}${x.lewatTombol ? '<button class="t bahaya" name="act" value="putus" data-yakin="Putuskan akun ini dari autopost?">Putuskan</button>' : ''}</form>`}
${TEMPEL[x.k] ? `<details class="atur"><summary>Punya tokennya? Tempel di sini</summary><form class="borang" method="post" action="${P}/pos"><input type="hidden" name="k" value="${x.k}"><p class="redup">${TEMPEL[x.k]}</p><label>Token<input name="token" type="password" autocomplete="off" spellcheck="false" required></label><button class="t" name="act" value="token">Periksa dan simpan</button></form></details>` : ''}<details class="atur"><summary>Atur jadwal, bahasa, dan jumlah</summary><form class="borang" method="post" action="${P}/pos"><input type="hidden" name="k" value="${x.k}"><div class="deret"><label>Keadaan<select name="on"><option value="1"${x.on ? ' selected' : ''}>Menyala</option><option value="0"${x.on ? '' : ' selected'}>Mati</option></select></label><label>Bahasa<select name="bs">${pilih(BAHASA, x.bs)}</select></label></div>
<div class="deret"><label>Paling banyak sehari<input name="maks" type="number" min="1" max="${x.puncak}" value="${x.maks}"></label><label>Jarak (menit)<input name="jeda" type="number" min="5" max="720" value="${x.jeda}"></label></div>
<div class="deret"><label>Dari pukul (WIB)<select name="dari">${jam('dari', x.dari)}</select></label><label>Sampai pukul<select name="sampai">${jam('sampai', x.sampai)}</select></label></div>${x.k === 'pin' || x.k === 'li' ? '' : `<div class="deret"><label>Video dari YouTube<select name="v"><option value="1"${x.v ? ' selected' : ''}>Ikut dikirim</option><option value="0"${x.v ? '' : ' selected'}>Berita saja</option></select></label></div>`}
<button class="t" name="act" value="atur">Simpan</button></form></details></section>`;
}
export async function isiPos(env, P) {
  const [r, vid] = await Promise.all([ringkasan(env), baca(env, 'mesin/video.json', 20)]), hari = tgl(0, 'iso'), kini = r.log.filter((x) => tgl(x.d, 'iso') === hari), kirim = kini.filter((x) => !x.g).length, perlu = r.kanal.filter((x) => x.hal === 'sambung'), nyala = r.kanal.filter((x) => x.on && x.hal !== 'sambung'), diam = !r.at || Date.now() - r.at > 25 * 6e4;
  const vHari = (vid?.riwayat || []).filter((v) => v.st === 'public' && tgl(new Date(v.at).toISOString(), 'iso') === hari).length, kotak = [['bagikan', kirim, 'Terkirim hari ini'], ['cek', nyala.length, 'Kanal berjalan'], ['kunci', perlu.length, 'Perlu disambungkan'], ['awas', kini.length - kirim, 'Ditolak hari ini']].map(([i, n, l]) => `<div class="angka">${ikon(i)}<b>${n}</b><span>${l}</span></div>`).join('');
  return `<div class="angka4">${kotak}</div><section class="kartu"><header><h2>Berjalan sendiri</h2><span class="lb ${diam ? 'review' : 'published'}">${diam ? 'Menunggu denyut pertama' : `Denyut terakhir ${jamWib(r.at)} WIB`}</span></header><p class="redup">Setiap lima menit situs ini memeriksa kanal yang gilirannya tiba, lalu mengirim berita atau video terbaru lengkap dengan tautan dan tagarnya. Tidak ada yang perlu ditekan.</p></section>
<div class="kolom2 atas">${r.kanal.map((x) => kartu(P, x)).join('')}<section class="kartu pos"><header><h2>${ikon('yt')}YouTube</h2><span class="lb published">Berjalan</span></header><p class="redup">@mediabahari. Hari ini ${vHari} video. Videonya dibuat dan diunggah juru video, tidak memakai jatah di halaman ini.</p>${vid?.riwayat?.[0] ? `<p><a href="https://youtu.be/${esc(vid.riwayat[0].id)}" target="_blank" rel="noopener">${esc(vid.riwayat[0].t)}</a></p>` : ''}</section></div>
<section class="kartu"><header><h2>Riwayat posting</h2></header>${r.log.length ? `<ul class="jejak">${r.log.slice(0, 60).map((x) => { const k = KANAL[x.k] || {}, j = esc(x.t || 'Tanpa judul'); return `<li><b>${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${j}</a>` : j}</b> <span>${k.nama || x.k}${k.akun?.startsWith('@') ? ` ${k.akun}` : ''}${x.v ? ', video' : ''}${x.g ? `. ${esc(x.g)}` : ''}</span> ${waktu(x.d, 'lengkap')}</li>`; }).join('')}</ul>` : '<p class="redup">Posting pertama muncul di sini.</p>'}</section>`;
}
/** → {kabar} bila ditolak, {catat, ke} bila berhasil. */
export async function aksiPos(env, f) {
  const k = f('k', 5), act = f('act', 10), x = Object.hasOwn(KANAL, k) && KANAL[k]; if (!x) return { kabar: 'Kanalnya tidak dikenal.' }; const nama = `${x.nama} ${x.akun}`.trim();
  if (act === 'atur') { const v = await simpanAtur(env, k, Object.fromEntries(['on', 'bs', 'maks', 'jeda', 'dari', 'sampai', 'v'].map((n) => [n, f(n, 6)]))); return v ? { catat: ['mengatur autopost', `${nama}: ${v.on ? `${v.maks} sehari, jarak ${v.jeda} menit` : 'dimatikan'}`], ke: `#k-${k}` } : { kabar: 'Pengaturannya baru saja diubah dari tempat lain. Coba lagi.' }; }
  if (act === 'kirim') { await lepasJeda(env, k); await mintaKirim(env, k); return { catat: ['meminta posting sekarang', nama], ke: `#k-${k}` }; }
  if (act === 'token') { const r = await tempelToken(env, k, f('token', 700)); return r.galat ? { kabar: esc(r.galat) } : { catat: ['menyambungkan akun autopost', `${nama}: ${r.nama}`], ke: `#k-${k}` }; }
  if (act === 'putus') { await putuskan(env, k); return { catat: ['memutuskan akun autopost', nama], ke: `#k-${k}` }; }
  return { kabar: 'Tindakan tidak dikenal.' };
}

/* ── kunci AI ── */
const GUNA = { google: 'Menulis dan menerjemahkan berita', groq: 'Menulis bila server Google ramai', openrouter: 'Cadangan menulis', huggingface: 'Cadangan gambar', kaggle: 'Hanya disimpan', github: 'Hanya disimpan', nvidia: 'Hanya disimpan', cerebras: 'Cadangan menulis' };
export async function isiKunci(env, P) {
  const l = await daftarKunci(env).catch(() => ({})), baris = Object.entries(PENYEDIA).filter(([p]) => l[p]?.length).map(([p, n]) => { const x = l[p], mati = x.filter((y) => y.m).length, hidup = x.filter((y) => y.u && !y.m).sort((a, b) => (a.u < b.u ? 1 : -1)); return `<li class="kc"><span class="ph">${ikon('kunci')}</span><div><b>${n}</b><small>${GUNA[p]}</small><p><strong>${x.length}</strong> kunci${mati ? `, ${mati} ditolak penyedianya` : ''}${hidup[0] ? `. Terbukti hidup ${waktu(hidup[0].u, 'lengkap')}` : ''}</p></div><form method="post" action="${P}/kunci"><input type="hidden" name="p" value="${p}"><button class="t garis" name="act" value="uji">Uji</button><button class="t bahaya" name="act" value="hapus" data-yakin="Hapus semua kunci ${n}?">Hapus</button></form></li>`; }).join('');
  return `<section class="kartu"><header><h2>Kunci tersimpan</h2><span class="lb published">Terenkripsi</span></header><p class="redup">Mesin memakai satu kunci untuk setiap penyedia dan mengikuti batas gratisnya. Kunci lain menjadi cadangan bila kunci itu ditolak. Isi kunci tidak pernah ditampilkan.</p>${baris ? `<ul class="tim">${baris}</ul>` : '<p class="redup">Belum ada kunci.</p>'}</section>
<form class="kartu borang" method="post" action="${P}/kunci" enctype="multipart/form-data"><h2>Tambah kunci</h2><p class="redup">Tempelkan teksnya apa adanya, atau pilih berkas .txt. Penyedianya dikenali sendiri, dan kunci yang sudah ada tidak digandakan.</p><label>Teks<textarea name="teks" rows="5" autocomplete="off" spellcheck="false"></textarea></label><label>Berkas<input type="file" name="berkas" accept=".txt,.csv,.json,.env,text/plain"></label><button class="t" name="act" value="tambah">Simpan terenkripsi</button></form>`;
}
export async function aksiKunci(env, f, form) {
  const act = f('act', 10), p = f('p', 20), n = PENYEDIA[p];
  if (act === 'tambah') {
    const b = form.get('berkas'), teks = f('teks', 4e5); if (b?.size > 1e6) return { kabar: 'Berkasnya terlalu besar, paling banyak 1 MB.' };
    const r = b?.size ? await simpanBerkas(env, b.name || 'berkas.txt', await b.text(), 'portal') : await simpanTeks(env, teks, 'portal'); if (r.error) return { kabar: 'Tidak ada kunci yang dikenali di situ.' }; if (r.kosong) return { kabar: 'Berkasnya tersimpan terenkripsi, tetapi tidak ada kunci AI di dalamnya.' };
    const j = Object.entries(r.baru || {}).filter(([, y]) => y); return { catat: ['menyimpan kunci AI', j.length ? j.map(([y, z]) => `${PENYEDIA[y]} ${z}`).join(', ') : 'tidak ada yang baru'] };
  }
  if (!n) return { kabar: 'Penyedianya tidak dikenal.' };
  if (act === 'uji') { const r = await ujiKunci(env, p); return r.ok ? { catat: ['menguji kunci AI', `${n}: hidup`] } : { kabar: `${n}: ${esc(r.ket || 'belum terbukti hidup')}.` }; }
  if (act === 'hapus') { await hapusKunci(env, p); return { catat: ['menghapus kunci AI', n] }; }
  return { kabar: 'Tindakan tidak dikenal.' };
}
