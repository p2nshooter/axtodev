/* Media Bahari: ruang redaksi. Papan PIN, laci menu, editor, unggah foto, dan pemeriksa mutu. */
(() => {
  const D = document, $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)], P = D.body.dataset.p || '';
  const ketuk = (s, f) => D.addEventListener('click', (e) => { const b = e.target.closest?.(s); if (b) f(b, e); });
  const kotak = { ambil(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, taruh(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* penuh atau ditolak */ } } };
  const pesan = (t) => { let p = $('.pesan'); if (!p) { p = D.createElement('div'); p.className = 'pesan'; p.setAttribute('role', 'status'); D.body.append(p); } p.textContent = t; p.hidden = false; clearTimeout(p.t); p.t = setTimeout(() => { p.hidden = true; }, 3200); };

  /* ── masuk ── */
  ketuk('[data-k]', (b) => {
    const f = b.form, p = f.elements.sandi, akun = f.elements[`nama_${f.elements.peran.value}`], k = b.dataset.k;
    if (!akun?.value) { $('[data-petunjuk]').textContent = akun?.tagName === 'SELECT' ? 'Pilih akun dulu' : 'Belum ada akun untuk peran ini'; akun?.focus?.(); return; }
    p.value = k === 'b' ? p.value.slice(0, -1) : k === 'x' ? '' : (p.value + k).slice(0, 5); $$('.titik i', f).forEach((d, i) => d.classList.toggle('on', i < p.value.length));
    if (p.value.length === 5 && !(Date.now() - f.sent < 3000)) { f.sent = Date.now(); f.requestSubmit(); }
  });
  D.addEventListener('change', (e) => { if (e.target.name === 'peran') { const f = e.target.form; f.elements.sandi.value = ''; $$('.titik i', f).forEach((d) => d.classList.remove('on')); $('[data-petunjuk]').textContent = 'Ketuk PIN 5 angka'; } });
  ketuk('[data-lihat]', (b) => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'Lihat' : 'Tutup'; });

  /* ── rangka ── */
  const sisi = $('#sisi'), tirai = $('.tirai'); ketuk('[data-sisi]', () => { const b = sisi.classList.toggle('buka'); tirai.hidden = !b; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sisi?.classList.contains('buka')) { sisi.classList.remove('buka'); tirai.hidden = true; } });
  D.addEventListener('submit', (e) => { const y = e.submitter?.dataset.yakin || e.target.dataset.yakin; if (y && !confirm(y)) e.preventDefault(); });
  D.addEventListener('change', (e) => { if (e.target.matches('[data-kirim]')) e.target.form.requestSubmit(); });
  ketuk('[data-kembali]', () => history.back());
  ketuk('[data-salin]', async (b) => { try { await navigator.clipboard.writeText(b.dataset.salin); pesan('Tautan disalin'); } catch { prompt('', b.dataset.salin); } });
  ketuk('[data-j]', (b) => { $$('[data-j]').forEach((x) => x.classList.toggle('on', x === b)); $$('[data-jenis]').forEach((x) => { x.hidden = !!b.dataset.j && x.dataset.jenis !== b.dataset.j; }); });

  /* ── serah terima karya berbayar rupiah: ditandatangani dompet pencipta, tanpa biaya ── */
  const serah = $('[data-serah-karya]'), dompet = []; if (serah) {
    addEventListener('eip6963:announceProvider', (e) => dompet.push(e.detail.provider)); dispatchEvent(new Event('eip6963:requestProvider'));
    serah.addEventListener('submit', async (e) => {
      e.preventDefault(); const kabar = $('[data-kabar]', serah), isi = new URLSearchParams(new FormData(serah)); isi.set('act', 'serah');
      const kirim = async () => { const r = await fetch(`${P}/karya`, { method: 'POST', body: isi }); return r.json(); };
      try {
        const w = window.ethereum || dompet[0]; if (!w) { kabar.textContent = 'Buka portal ini di aplikasi dompet pencipta, misalnya MetaMask, lalu ulangi.'; return; }
        const x = await kirim(); if (x.error) { kabar.textContent = x.error; return; }
        const [akun] = await w.request({ method: 'eth_requestAccounts' }); if (akun.toLowerCase() !== x.alamat.toLowerCase()) { kabar.textContent = 'Dompet yang terhubung bukan dompet pencipta. Ganti akunnya di dompet, lalu ulangi.'; return; }
        await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x2105' }] }).catch(() => 0); kabar.textContent = 'Tanda tangani di dompet. Tidak ada biaya.';
        isi.set('ttd', await w.request({ method: 'eth_signTypedData_v4', params: [akun, x.pesan] })); isi.set('batas', x.batas); const y = await kirim();
        kabar.textContent = y.ok ? `Selesai. Kirim tautan ini ke pembeli: ${location.origin}/karya/${isi.get('k').toUpperCase()}?terima=1` : y.error;
      } catch (g) { kabar.textContent = g?.code === 4001 ? 'Dibatalkan di dompet.' : 'Belum berhasil. Ulangi sebentar lagi.'; }
    });
  }

  /* ── direct link: lampu tiap website, dari hasil membuka websitenya saat ini ── */
  const periksa = $('[data-periksa]'); if (periksa) {
    const semua = $$('[data-lampu]'), ringkas = $('[data-lampu-ringkas]'), lagi = $('[data-periksa-lagi]'); let giliran = 0;
    const pasang = (l, w, t) => { l.className = `lampu ${w}`; $('span', l).textContent = t; };
    const hitung = () => {
      const n = (w) => semua.filter((l) => l.classList.contains(w)).length, h = n('hijau'), m = n('merah'), k = n('kuning'), sisa = semua.length - h - m - k;
      ringkas.parentElement.className = `lampu ${sisa ? '' : k ? 'kuning' : m ? 'merah' : 'hijau'}`;
      ringkas.textContent = sisa ? `Memeriksa, ${semua.length - sisa} dari ${semua.length} selesai` : !k && !m ? 'Semua website normal' : [h && `${h} normal`, m && `${m} mati sesuai arahan`, k && `${k} belum menjawab normal`].filter(Boolean).join(', ');
    };
    const jalan = async (daftar, ke = 0) => {
      const ini = ke ? giliran : giliran += 1; if (!ke) daftar.forEach((l) => pasang(l, '', 'Memeriksa')); hitung(); lagi.disabled = true;
      const antre = []; for (let i = 0; i < daftar.length; i += 8) antre.push(daftar.slice(i, i + 8));
      const pekerja = async () => { for (let b; (b = antre.shift());) { let j = {}; try { const r = await fetch(`${periksa.dataset.periksa}?h=${b.map((l) => l.dataset.lampu).join(',')}`, { cache: 'no-store' }); if (r.ok) j = await r.json(); } catch { /* ditandai kuning di bawah */ } if (ini !== giliran) return; b.forEach((l) => { const x = j[l.dataset.lampu]; pasang(l, x?.w || 'kuning', x?.t || 'Belum bisa diperiksa'); }); hitung(); } };
      await Promise.all([pekerja(), pekerja(), pekerja()]); if (ini !== giliran) return; lagi.disabled = false;
      // Perubahan yang baru ditekan perlu beberapa detik sampai di semua server: yang kuning diperiksa ulang sendiri.
      const kuning = semua.filter((l) => l.classList.contains('kuning')); if (kuning.length && ke < 3) setTimeout(() => { if (ini === giliran) jalan(kuning, ke + 1); }, 5000);
    };
    lagi.addEventListener('click', () => jalan(semua)); jalan(semua);
  }

  /* ── website artikel: satu kata sandi, diregangkan di sini untuk tiap website; server hanya menerima hasilnya ── */
  const sandiSitus = $('[data-sandi-situs]'); if (sandiSitus) sandiSitus.addEventListener('submit', async (e) => {
    e.preventDefault(); const a = $('[data-a]', sandiSitus), b = $('[data-b]', sandiSitus), kabar = $('[data-kabar]', sandiSitus), tombol = $('button', sandiSitus), E = new TextEncoder();
    if (a.value !== b.value) { kabar.textContent = 'Kedua kata sandinya belum sama.'; b.focus(); return; }
    const situs = sandiSitus.dataset.sandiSitus.split(' '), hasil = Array(situs.length); let i = 0, jadi = 0; tombol.disabled = true;
    try {
      const k = await crypto.subtle.importKey('raw', E.encode(a.value), 'PBKDF2', false, ['deriveBits']);
      const pekerja = async () => { while (i < situs.length) { const n = i++, s = situs[n], x = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 310000, salt: E.encode(`${s}|${s}`) }, k, 256)); hasil[n] = btoa(String.fromCharCode(...x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); jadi += 1; kabar.textContent = `Menyiapkan ${jadi} dari ${situs.length} website`; } };
      await Promise.all([pekerja(), pekerja(), pekerja(), pekerja()]); sandiSitus.elements.k.value = hasil.join(' '); a.value = b.value = ''; a.required = b.required = false; sandiSitus.submit();
    } catch { kabar.textContent = 'Belum berhasil. Ulangi sebentar lagi.'; tombol.disabled = false; }
  });

  /* ── tampilan ── */
  const contoh = $('.contoh'); if (contoh) D.addEventListener('input', (e) => { const f = e.target.form, n = e.target.name; if (n === 'preset') { const [a, b] = e.target.value.split(','); f.elements.c1.value = a; f.elements.c2.value = b; } if (/^(preset|c1|c2)$/.test(n)) { contoh.style.setProperty('--a', f.elements.c1.value); contoh.style.setProperty('--b', f.elements.c2.value); } });

  /* ── foto: dikecilkan di perangkat, langsung diunggah, berikut ukuran kecil untuk daftar ── */
  const gambar = async (b, maks, tipe, mutu) => { const g = await createImageBitmap(b), s = Math.min(1, maks / g.width), c = D.createElement('canvas'); c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, tipe, mutu)); };
  const unggah = async (berkas) => {
    let b = berkas; try { b = await gambar(berkas, 1600, 'image/jpeg', 0.85); } catch { /* format yang tidak dikenal peramban dikirim apa adanya */ }
    const r = await fetch(`${P}/unggah`, { method: 'POST', body: b }), j = await r.json().catch(() => ({})); if (!j.url) throw new Error(j.error || 'Foto belum terkirim. Coba lagi.');
    try { const k = await gambar(berkas, 400, 'image/webp', 0.78); if (k.type === 'image/webp') await fetch(`${P}/unggah?untuk=${encodeURIComponent(j.url)}`, { method: 'POST', body: k }); } catch { /* dibuatkan mesin rawat */ }
    return j.url;
  };

  /* ── editor ── */
  const f = $('#tulis'); const sudah = $('[data-tersimpan]'); if (sudah) { kotak.taruh(`draf:${sudah.dataset.tersimpan}`, null); kotak.taruh('draf:baru', null); }
  if (f) {
    const el = f.elements, isi = el.body, kunci = `draf:${f.dataset.draf}`, KOLOM = ['title', 'excerpt', 'body', 't_en', 'e_en', 'body_en', 'cap', 'tags', 'refs'], ambil = () => Object.fromEntries(KOLOM.map((k) => [k, el[k].value])), awal = JSON.stringify(ambil());
    const kata = (t) => t.split(/\s+/).filter(Boolean).length;
    const cek = () => {
      const t = el.title.value.trim().length, e = el.excerpt.value.trim().length, n = kata(isi.value);
      $('[data-hitung=title]').textContent = `${t} huruf, baiknya 40 sampai 110`; $('[data-hitung=excerpt]').textContent = `${e} huruf, baiknya 90 sampai 200`; $('[data-hitung=body]').textContent = `${n} kata, sekitar ${Math.max(1, Math.round(n / 200))} menit baca`;
      const l = [[t >= 40 && t <= 110, 'Panjang judul'], [e >= 90 && e <= 200, 'Panjang ringkasan'], [!!el.image.value || !!el.foto_kiriman, 'Foto utama'], [n >= 250, 'Isi minimal 250 kata'], [n < 400 || /^## /m.test(isi.value), 'Subjudul untuk tulisan panjang'], [!!el.refs.value.trim(), 'Sumber dicantumkan'], [!!el.body_en.value.trim(), 'Versi bahasa Inggris']];
      $('[data-cek]').replaceChildren(...l.map(([ok, k]) => Object.assign(D.createElement('li'), { className: ok ? 'ok' : '', textContent: k }))); $('[data-nilai]').textContent = `${l.filter(([ok]) => ok).length} dari ${l.length}`; $('[data-nilai]').className = `lb ${l.filter(([ok]) => ok).length > 5 ? 'published' : 'review'}`;
    }; cek();
    const lama = kotak.ambil(kunci); if (lama && JSON.stringify(lama) !== awal && lama.body) { $('.pulih').hidden = false; ketuk('[data-pulih]', () => { for (const k of KOLOM) if (lama[k] !== undefined) el[k].value = lama[k]; $('.pulih').hidden = true; cek(); }); }
    let tunda; f.addEventListener('input', () => { cek(); clearTimeout(tunda); tunda = setTimeout(() => kotak.taruh(kunci, ambil()), 700); });
    let kirim = false; f.addEventListener('submit', () => { kirim = true; }); addEventListener('beforeunload', (e) => { if (!kirim && JSON.stringify(ambil()) !== awal) e.preventDefault(); });
    const sisip = (a, z = '', contohnya = '') => { const s = isi.selectionStart, n = isi.selectionEnd, p = isi.value.slice(s, n) || contohnya; isi.setRangeText(a + p + z, s, n, 'end'); isi.focus(); isi.dispatchEvent(new Event('input', { bubbles: true })); };
    const blok = (a, c) => { const s = isi.selectionStart, v = isi.value, sblm = v.slice(0, s), jeda = !sblm || /\n\n$/.test(sblm) ? '' : /\n$/.test(sblm) ? '\n' : '\n\n', p = v.slice(s, isi.selectionEnd); sisip(jeda + (p ? p.split('\n').map((x, i) => (typeof a === 'function' ? a(i) : a) + x).join('\n') : (typeof a === 'function' ? a(0) : a) + c) + '\n\n'); if (p) { /* teks terpilih sudah diberi tanda */ } };
    const berkas = $('#gbr');
    ketuk('[data-f]', (b) => { const k = b.dataset.f, p = isi.value.slice(isi.selectionStart, isi.selectionEnd);
      if (k === 'b') sisip('**', '**', 'teks tebal'); else if (k === 'h2') { isi.selectionEnd = isi.selectionStart; blok('## ', p || 'Subjudul'); } else if (k === 'q') blok('> ', 'Kutipan'); else if (k === 'ul') blok('- ', 'Butir pertama'); else if (k === 'ol') blok((i) => `${i + 1}. `, 'Langkah pertama');
      else if (k === 'a') { const l = prompt('Alamat tautan (https:// atau /halaman)'); if (l) sisip('[', `](${l.trim()})`, 'teks tautan'); } else if (k === 'yt') { const l = prompt('Tautan video YouTube'); if (l) { isi.selectionEnd = isi.selectionStart; blok('', l.trim()); } } else if (k === 'img') berkas.click(); });
    berkas.addEventListener('change', async () => { const b = berkas.files[0]; if (!b) return; pesan('Mengunggah gambar'); try { const u = await unggah(b), k = prompt('Keterangan gambar') || ''; blok('', `![${k.replace(/[\]\n]/g, ' ')}](${u})`); } catch (e) { pesan(e.message); } berkas.value = ''; });
    const wadah = $('[data-foto]'), foto = el.photo; foto.addEventListener('change', async () => { const b = foto.files[0], s = $('[data-unggah]'), g = $('img', wadah); if (!b) return; s.textContent = 'Mengunggah foto'; try { const u = await unggah(b); el.image.value = u; foto.value = ''; g.src = u; g.hidden = false; s.textContent = 'Foto terpasang. Isi keterangan dan sumbernya.'; cek(); } catch (e) { s.textContent = e.message; } });
  }
})();
// Tim berita: selagi tim bekerja isinya diperbarui di tempat, tanpa memuat ulang halaman. Bila masa masuknya habis, pembaruannya berhenti di papan masuk.
{
  const isi = () => document.getElementById('isi'), segar = () => isi()?.querySelector('[data-segar]'); let sibuk = false;
  const perbarui = async () => {
    if (sibuk || document.hidden || !segar()) return; sibuk = true;
    try {
      const r = await fetch(location.href, { credentials: 'same-origin' }); if (r.status === 401) { location.replace(r.url); return; } if (!r.ok) return;
      const baru = new DOMParser().parseFromString(await r.text(), 'text/html').getElementById('isi'); if (!baru) return;
      const buka = new Set([...isi().querySelectorAll('details[open] > summary b')].map((b) => b.textContent)); for (const b of baru.querySelectorAll('summary b')) if (buka.has(b.textContent)) b.closest('details').open = true;
      isi().replaceChildren(...baru.childNodes); if (r.redirected) history.replaceState(null, '', r.url);
    } catch { /* tanpa sinyal: dicoba lagi pada putaran berikutnya */ } finally { sibuk = false; }
  };
  if (segar()) setInterval(perbarui, segar().dataset.segar * 1000);
}
