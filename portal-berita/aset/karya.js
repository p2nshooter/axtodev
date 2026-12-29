/* Pembelian dan penawaran karya asli 1/1 dengan dompet pembaca sendiri. Harga dan isi transaksinya selalu dari situs; berkas ini hanya
   mengantar. Kontraknya sendiri menolak harga, pembeli, atau alamat bayar yang tidak ditandatangani situs. */
(() => {
  const d = document, q = (s, e) => (e || d).querySelector(s), kotak = q('[data-karya]'), T = JSON.parse((kotak || q('[data-t]')).dataset.t), kode = kotak?.dataset.karya, BASE = '0x2105';
  const st = kotak && q('.ky-s', kotak), laci = kotak && q('.ky-d', kotak); let sibuk = false, akun = '', dompet = null, ada = [];
  const kata = (t, j) => { const e = st || hasil(); if (!e) return; e.hidden = false; e.className = `ky-s ${j || ''}`; e.textContent = t; }, hasil = () => q('[data-hasil-saya]');
  const elemen = (n, isi, sifat) => { const e = d.createElement(n); if (isi != null) e.textContent = isi; Object.assign(e, sifat); return e; };
  const minta = (method, params) => dompet.request({ method, params: params || [] }), jeda = (ms) => new Promise((s) => setTimeout(s, ms));
  const kirim = async (p, b) => { const r = await fetch(`/api/karya/${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ k: kode, ...b }) }); return { s: r.status, d: await r.json().catch(() => ({})) }; };
  const uang = (n) => `US$ ${Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, /^(?:id|es)/.test(d.documentElement.lang) ? '.' : ',')}`;

  /* dompet: semua yang terpasang diumumkan lewat EIP-6963; di ponsel dibuka lewat aplikasi dompetnya */
  addEventListener('eip6963:announceProvider', (e) => { if (!ada.some((x) => x.info.uuid === e.detail.info.uuid)) ada.push(e.detail); }); dispatchEvent(new Event('eip6963:requestProvider'));
  function pilihan(isi, tempat) { tempat.replaceChildren(...isi); tempat.hidden = false; }
  async function sambung(tempat) {
    if (dompet && akun) return true;
    const l = ada.length ? ada : window.ethereum ? [{ info: { name: 'Wallet' }, provider: window.ethereum }] : [];
    if (!l.length) {
      const u = location.href.split('#')[0], polos = u.replace(/^https?:\/\//, ''), a = (n, h) => elemen('a', n, { href: h, className: 'tombol putih', rel: 'noopener' });
      kata(T.tanpa); pilihan([a('MetaMask', `https://link.metamask.io/dapp/${polos}`), a('Base', `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(u)}`), a('Trust Wallet', `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(u)}`)], tempat);
      const p = q('.ky-qr'); if (p && !matchMedia('(pointer:coarse)').matches) p.parentElement.open = true; return false;
    }
    dompet = l.length === 1 ? l[0].provider : await new Promise((s) => { kata(T.dompet); pilihan(l.map((x) => { const b = elemen('button', x.info.name, { type: 'button', className: 'tombol putih' }); if (/^data:image\//.test(x.info.icon || '')) b.prepend(elemen('img', null, { src: x.info.icon, width: 20, height: 20, alt: '' })); b.onclick = () => { tempat.hidden = true; s(x.provider); }; return b; }), tempat); });
    kata(T.sambung); [akun] = await minta('eth_requestAccounts'); dompet.on?.('accountsChanged', (x) => { [akun] = x; }); return !!akun;
  }
  async function keBase() {
    if (String(await minta('eth_chainId')).toLowerCase() === BASE) return; kata(T.jaringan);
    try { await minta('wallet_switchEthereumChain', [{ chainId: BASE }]); } catch (e) { if ((e?.code ?? e?.data?.originalError?.code) !== 4902) throw e; await minta('wallet_addEthereumChain', [{ chainId: BASE, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }]); }
  }
  const pesanHex = (s) => `0x${[...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  /** Tanda tangan pesan teks: membuktikan pemilik dompet, tanpa biaya dan tanpa izin apa pun atas isinya. */
  async function tandai(buat) { const waktu = new Date().toISOString(), al = await alamatRapi(akun); kata(T.tandai); return { ke: al, waktu, ttd: await minta('personal_sign', [pesanHex(buat(al, waktu)), akun]) }; }
  const alamatRapi = async (a) => { const r = await fetch(`/api/karya/alamat?a=${a}`); return (await r.json()).a; };
  const tunggu = async (tx) => { for (let i = 0; i < 150; i += 1) { const r = await minta('eth_getTransactionReceipt', [tx]).catch(() => null); if (r) return r; await jeda(2000); } return null; };
  const GALAT = { saldo: 'saldo', terjual: 'terjual', rupiah: 'rupiah', rantai: 'rantai', penuh: 'penuh', nilai: 'nilai', kontak: 'kontak' };
  const tolak = (r) => { kata(T[GALAT[r.d.error]] || T.gagal, 'salah'); if (r.d.error === 'rupiah') q('.ky-o', kotak).open = true; };

  async function jalankan(f, tempat) {
    if (sibuk) return; sibuk = true; d.body.classList.add('sibuk');
    try { await f(); } catch (e) { const c = e?.code ?? e?.data?.originalError?.code; kata(c === 4001 || c === 'ACTION_REJECTED' ? T.batal : /insufficient funds/i.test(e?.message || '') ? T.saldo : T.gagal, 'salah'); } finally { sibuk = false; d.body.classList.remove('sibuk'); }
  }
  async function lapor(tx) {
    kata(T.kirim); const r = await tunggu(tx); if (!r || r.status !== '0x1') return kata(T.gagal, 'salah');
    for (let i = 0; i < 12; i += 1) { const x = await kirim('terima', { tx }); if (x.s === 200) break; await jeda(2500); }
    kata(T.selesai, 'baik'); kotak.classList.add('milikku'); const b = elemen('button', T.buka, { type: 'button', className: 'tombol' }); b.onclick = () => jalankan(koleksi); pilihan([b], laci); q('.ky-b', kotak)?.remove();
  }
  const beli = (mata) => jalankan(async () => {
    if (!await sambung(laci)) return; await keBase(); kata(T.hitung);
    let r = await kirim('harga', { ke: akun, mata }); if (r.s !== 200) return tolak(r);
    if (r.d.izin) { // izin sekali pakai: cukup satu transaksi. Dompet yang tidak mendukungnya memakai persetujuan biasa
      kata(T.izin); let izin = ''; try { izin = await minta('eth_signTypedData_v4', [akun, JSON.stringify(r.d.izin)]); } catch (e) { if (e?.code === 4001) throw e; }
      r = await kirim('harga', { ke: akun, mata, ...(/^0x[0-9a-f]{130}$/i.test(izin) ? { izin, batas: r.d.batas } : { biasa: 1 }) }); if (r.s !== 200) return tolak(r);
    }
    if (r.d.setujui) { kata(T.izin); const a = await tunggu(await minta('eth_sendTransaction', [{ from: akun, ...r.d.setujui }])); if (a?.status !== '0x1') return kata(T.gagal, 'salah'); kata(T.hitung); r = await kirim('harga', { ke: akun, mata }); if (r.s !== 200) return tolak(r); }
    if (!r.d.tx) return kata(T.gagal, 'salah');
    kata(T.bayar); await lapor(await minta('eth_sendTransaction', [{ from: akun, ...r.d.tx }]));
  });

  /* koleksi saya: karya milik dompet ini, tautan pribadinya, dan jawaban penawarannya */
  async function koleksi() {
    const w = hasil() || laci; if (!await sambung(w)) return;
    const t = await tandai((a, z) => `mediabahari.id\n\nMembuka koleksi karya saya / Open my collection\n\nDompet / Wallet: ${a}\nWaktu / Time: ${z}`), r = await kirim('saya', t); if (r.s !== 200) return kata(T.gagal, 'salah');
    const bs = { zh: 'zh', es: 'es', ar: 'ar', hi: 'hi', en: 'en' }[d.documentElement.lang], isi = []; if (kode) { const x = r.d.punya.find((y) => y.k === kode); if (x) return location.assign(x.l + (bs ? `?b=${bs}` : '')); }
    if (st) st.hidden = true; isi.push(elemen('h2', T.punya)); if (!r.d.punya.length) isi.push(elemen('p', T.kosong));
    for (const x of r.d.punya) isi.push(elemen('a', x.k, { href: x.l + (bs ? `?b=${bs}` : ''), className: 'tombol' }));
    if (r.d.tawar.length) { isi.push(elemen('h2', T.penawaran)); for (const x of r.d.tawar) { const p = elemen('p', `${x.k} · ${uang(x.usd)} · ${T[x.st] || ''}${x.st === 'dibalas' ? ` ${uang(x.b)}` : ''}`); if (x.st === 'diterima' || x.st === 'dibalas') { p.append(' '); p.append(elemen('a', '→', { href: location.pathname.replace(/\/MB-.*$/, '') + `/${x.k}` })); } isi.push(p); } }
    pilihan(isi, w); w.className = w === laci ? 'ky-d' : 'ky-saya';
  }
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-karya-saya],[data-beli],[data-serah],[data-salin-teks]'); if (!b) return; if (b.dataset.salinTeks) { navigator.clipboard?.writeText(b.dataset.salinTeks); b.classList.add('tersalin'); setTimeout(() => b.classList.remove('tersalin'), 1200); } else if (b.dataset.beli) beli(b.dataset.beli); else if ('serah' in b.dataset) terimaSerah(); else jalankan(koleksi); });
  const terimaSerah = () => jalankan(async () => { if (!await sambung(laci)) return; await keBase(); const r = await kirim('serah', { ke: akun }); if (!r.d.tx) return tolak(r); kata(T.bayar); await lapor(await minta('eth_sendTransaction', [{ from: akun, ...r.d.tx }])); });
  if (!kotak) return;

  const f = q('[data-tawar]', kotak); f?.addEventListener('submit', (e) => { e.preventDefault(); jalankan(async () => {
    const b = Object.fromEntries(new FormData(f)); b.usd = +String(b.usd).replace(/\D/g, ''); if (b.usd < 1e5) return kata(T.nilai, 'salah');
    if (dompet || (ada.length || window.ethereum) && !b.kontak.trim()) { if (!await sambung(laci)) return; Object.assign(b, await tandai((a, z) => `mediabahari.id\n\nPenawaran karya / Offer for the work ${kode}\nNilai / Amount: US$ ${b.usd}\n\nDompet / Wallet: ${a}\nWaktu / Time: ${z}`)); }
    const r = await kirim('tawar', b); if (r.s !== 200) return tolak(r); f.parentElement.open = false; f.reset(); kata(T.tawar, 'baik');
  }); });
  // nilai dalam ETH mengikuti kurs saat ini; pembaca di Indonesia langsung diarahkan ke jalur rupiah
  if (+kotak.dataset.hg && q('[data-eth]', kotak)) fetch('/api/karya/kurs').then((r) => r.json()).then((x) => { if (x.eth) q('[data-eth]', kotak).textContent = ` · ≈ ${(kotak.dataset.hg / x.eth).toFixed(2)} ETH`; }).catch(() => 0);
  const milik = q('[data-pemilik]', kotak); if (milik) fetch(`/api/karya/pemilik?k=${kode}`).then((r) => r.json()).then((x) => { if (x.pemilik) { milik.href = `https://basescan.org/address/${x.pemilik}`; milik.replaceChildren(elemen('bdi', `${x.pemilik.slice(0, 6)}…${x.pemilik.slice(-4)}`)); } }).catch(() => 0);
  if (new URLSearchParams(location.search).has('terima') && q('[data-serah]', kotak)) { q('[data-serah]', kotak).hidden = false; q('.ky-b', kotak).hidden = true; }
})();
