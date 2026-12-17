'use client';

import { useEffect, useState } from 'react';
import { AXTO, UNDUH } from '@/lib/axto-coin';

type Eip1193 = { request(args: { method: string; params?: unknown }): Promise<unknown> };
type RpcError = { code?: number; data?: { originalError?: { code?: number } } };

const nf = (max = 2) => new Intl.NumberFormat('en-US', { maximumFractionDigits: max });

/* ── APK details from unduh.axto.dev/versi.json ─────────────────────────────────────────────────── */

type Versi = { versi: string; ukuran: number; sha256: string; sertifikatSha256: string; terbit: string; berkas: string };

export function ApkInfo() {
  const [v, setV] = useState<Versi | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    fetch(`${UNDUH}/versi.json`, { cache: 'no-store', signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: Versi) => setV(j))
      .catch(() => {
        if (!ac.signal.aborted) setFailed(true);
      });
    return () => ac.abort();
  }, []);

  if (!v) {
    return (
      <p className="mt-3 text-xs opacity-60">
        {failed ? 'Release details are published with every build at unduh.axto.dev/versi.json.' : 'Loading release details…'}
      </p>
    );
  }
  const date = new Date(v.terbit).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <dl className="mt-4 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-[10rem_1fr]">
      <dt className="opacity-60">Version</dt>
      <dd>
        {v.versi} · {nf(1).format(v.ukuran / 1_048_576)} MB · {date}
      </dd>
      <dt className="opacity-60">APK SHA-256</dt>
      <dd className="break-all font-mono">{v.sha256}</dd>
      <dt className="opacity-60">Signing certificate</dt>
      <dd className="break-all font-mono">{v.sertifikatSha256}</dd>
    </dl>
  );
}

/* ── Live facts read straight from Base (public RPC, no keys) ───────────────────────────────────── */

const pad = (a: string) => a.toLowerCase().replace('0x', '').padStart(64, '0');
const CALLS = [
  { to: AXTO.address, data: '0x18160ddd' }, // totalSupply()
  { to: AXTO.pool, data: '0x3850c7bd' }, // slot0()
  { to: AXTO.address, data: '0x70a08231' + pad(AXTO.pool) }, // AXTO.balanceOf(pool)
  { to: AXTO.usdc, data: '0x70a08231' + pad(AXTO.pool) } // USDC.balanceOf(pool)
];

async function readChain(rpc: string): Promise<bigint[]> {
  const body = CALLS.map((c, id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [c, 'latest'] }));
  const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  const out = (await r.json()) as { id: number; result?: string }[];
  return CALLS.map((_, id) => {
    const res = out.find((o) => o.id === id)?.result;
    if (!res || res.length < 66) throw new Error('empty');
    return BigInt(res.slice(0, 66));
  });
}

type Live = { supply: number; priceUsd: number; poolAxto: number; poolUsdc: number };

export function OnChainNow() {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    (async () => {
      for (const rpc of AXTO.rpc) {
        try {
          const [supply, sqrtPriceX96, poolAxto, poolUsdc] = await readChain(rpc);
          // token0 = USDC (6 decimals), token1 = AXTO (18): raw price = AXTO-wei per USDC unit.
          const raw = (Number(sqrtPriceX96) / 2 ** 96) ** 2;
          const axtoPerUsdc = raw * 1e-12;
          if (!off)
            setLive({
              supply: Number(supply / 10n ** 18n),
              priceUsd: axtoPerUsdc > 0 ? 1 / axtoPerUsdc : 0,
              poolAxto: Number(poolAxto / 10n ** 18n),
              poolUsdc: Number(poolUsdc) / 1e6
            });
          return;
        } catch {
          /* try the next public endpoint */
        }
      }
      if (!off) setFailed(true);
    })();
    return () => {
      off = true;
    };
  }, []);

  if (!live) return <p className="text-xs opacity-60">{failed ? 'Live figures are on BaseScan and DexScreener (links below).' : 'Reading Base…'}</p>;
  const price = live.priceUsd >= 0.01 ? `$${nf(4).format(live.priceUsd)}` : `$${live.priceUsd.toPrecision(3)}`;
  return (
    <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
      <dt className="opacity-60">Total supply now</dt>
      <dd>{nf(0).format(live.supply)} AXTO</dd>
      <dt className="opacity-60">Pool spot price</dt>
      <dd>≈ {price} per AXTO</dd>
      <dt className="opacity-60">In the pool</dt>
      <dd>
        {nf(2).format(live.poolUsdc)} USDC + {nf(0).format(live.poolAxto)} AXTO
      </dd>
    </dl>
  );
}

/* ── Copy and add-to-wallet buttons ─────────────────────────────────────────────────────────────── */

export function CopyText({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          },
          () => undefined
        )
      }
      className="ml-2 rounded border border-gold-500/60 px-2 py-0.5 text-[11px] font-semibold text-gold-600 transition hover:bg-gold-400/10"
    >
      {done ? 'Copied' : label}
    </button>
  );
}

export function AddToWallet() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    const eth = (window as unknown as { ethereum?: Eip1193 }).ethereum;
    if (!eth) {
      setMsg('No browser wallet found here. Open this page inside your wallet app’s browser, or add AXTO by hand with the details on this page.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      try {
        await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: AXTO.chainIdHex }] });
      } catch (e) {
        const err = e as RpcError;
        if (err?.code !== 4902 && err?.data?.originalError?.code !== 4902) throw e;
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: AXTO.chainIdHex,
              chainName: 'Base',
              nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['https://mainnet.base.org'],
              blockExplorerUrls: [AXTO.explorer]
            }
          ]
        });
      }
      const ok = await eth.request({
        method: 'wallet_watchAsset',
        params: { type: 'ERC20', options: { address: AXTO.address, symbol: AXTO.symbol, decimals: AXTO.decimals, image: AXTO.image } }
      });
      setMsg(ok ? 'AXTO is now in your wallet, with its logo.' : 'Not added. You can try again.');
    } catch (e) {
      const err = e as RpcError;
      setMsg(err?.code === 4001 ? 'Cancelled in your wallet.' : 'Your wallet could not add AXTO automatically. Add it by hand with the details on this page.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={add}
        disabled={busy}
        className="rounded-md border border-gold-500 px-4 py-2 text-sm font-bold text-gold-600 transition hover:bg-gold-400/10 disabled:opacity-50"
      >
        {busy ? 'Waiting for your wallet…' : 'Add AXTO to MetaMask'}
      </button>
      {msg && <p className="mt-2 text-xs opacity-80">{msg}</p>}
    </div>
  );
}
