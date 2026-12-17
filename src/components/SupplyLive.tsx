'use client';

import { useCallback, useEffect, useState } from 'react';
import { AXTO } from '@/lib/axto-coin';

/**
 * Live supply status of the AXTO token, and the Treasury's buttons for the supply addition announced on 17 Dec 2026
 * (owner: „Kasih aja pengumuman supply maximal axto 200M, tambahin di treasury nya 100M lg biar 190M yg d treasury“).
 * Everything is read straight from Base through public RPC. Only the wallet that owns the AXTO contract (the Treasury) can
 * sign the announcement or cancel it — the contract enforces this, not this page. Anyone may execute it once the 7 days have
 * passed. No wallet address is shown or stored here.
 */

type Eip1193 = { request(args: { method: string; params?: unknown }): Promise<unknown> };
type Pending = { amount: bigint; from: number; toTreasury: boolean };
type State = { supply: bigint; minted: bigint; owner: string; pending: Pending | null };

const WEI = 10n ** 18n;
const CAP = 200_000_000n * WEI; // BATAS_CETAK, fixed in the contract
const ADDITION = 100_000_000n * WEI; // the owner's addition: all of it to the Treasury
const SEL = {
  totalSupply: '0x18160ddd',
  totalDicetak: '0xc97a2100',
  pengumuman: '0x6908b783',
  owner: '0x8da5cb5b',
  announce: '0xf4aca66a', // umumkanTambahSuplai(address,uint256)
  execute: '0xd034202e', // jalankanTambahSuplai()
  cancel: '0x0cec4a68' // batalkanTambahSuplai()
} as const;
const REVERTS: Record<string, string> = {
  '972fcc38': 'An announcement is already running.',
  '2f0db244': 'There is no announcement to execute or cancel.',
  aaaa5c9b: 'The 7-day waiting period has not ended yet.',
  d5e68d8c: 'This would go over the 200,000,000 cap.',
  '118cdaa7': 'Only the Treasury (the owner of the AXTO contract) can do this.'
};

const pad = (hex: string) => hex.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const word = (hex: string, i: number) => BigInt(`0x${hex.slice(2 + i * 64, 2 + (i + 1) * 64) || '0'}`);
const addr = (hex: string, i: number) => `0x${hex.slice(2 + i * 64 + 24, 2 + (i + 1) * 64)}`;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const fmt = (n: bigint) => new Intl.NumberFormat('en-US').format(Number(n / WEI));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const when = (s: number) =>
  `${new Date(s * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB`;

class Revert extends Error {
  constructor(message: string, readonly data: unknown) {
    super(message);
  }
}

async function rpc(method: string, params: unknown[]): Promise<unknown> {
  let last: unknown = new Error('Base is not reachable right now. Try again in a moment.');
  for (const url of AXTO.rpc) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      const j = (await r.json()) as { result?: unknown; error?: { message?: string; data?: unknown } };
      if (!j.error) return j.result;
      if (j.error.data || /revert/i.test(j.error.message ?? '')) throw new Revert(j.error.message ?? 'reverted', j.error.data);
      last = new Error(j.error.message ?? 'RPC error');
    } catch (e) {
      if (e instanceof Revert) throw e;
      last = e;
    }
  }
  throw last;
}
const read = (data: string, from?: string) => rpc('eth_call', [{ to: AXTO.address, data, ...(from ? { from } : {}) }, 'latest']) as Promise<string>;

async function readState(): Promise<State> {
  const [s, m, p, o] = await Promise.all([read(SEL.totalSupply), read(SEL.totalDicetak), read(SEL.pengumuman), read(SEL.owner)]);
  const amount = word(p, 2);
  return {
    supply: word(s, 0),
    minted: word(m, 0),
    owner: addr(o, 0),
    pending: amount === 0n ? null : { amount, from: Number(word(p, 3)), toTreasury: same(addr(p, 0), addr(p, 1)) }
  };
}

function plain(e: unknown): string {
  const err = e as { code?: number; message?: string };
  if (err?.code === 4001 || /user (rejected|denied)|rejected the request/i.test(String(err?.message))) return 'Cancelled in your wallet.';
  const text = JSON.stringify([(e as { data?: unknown })?.data, err?.message, e]);
  for (const m of text.matchAll(/0x([0-9a-f]{8})/gi)) {
    const known = REVERTS[m[1].toLowerCase()];
    if (known) return known;
  }
  if (/insufficient funds/i.test(text)) return 'This wallet needs a little ETH on Base to pay the gas.';
  return String(err?.message ?? 'Something went wrong.').slice(0, 180);
}

export function SupplyLive() {
  const [state, setState] = useState<State | null>(null);
  const [failed, setFailed] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [tx, setTx] = useState('');
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const refresh = useCallback(async () => {
    try {
      setState(await readState());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const a = setInterval(refresh, 30_000);
    const b = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, [refresh]);

  const wallet = () => (window as unknown as { ethereum?: Eip1193 }).ethereum;

  async function connect(): Promise<string> {
    const eth = wallet();
    if (!eth) throw new Error('No wallet found in this browser. Open this page in the MetaMask app (its browser), on the Treasury account.');
    const [a] = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
    if (!a) throw new Error('The wallet gave no account.');
    if ((await eth.request({ method: 'eth_chainId' })) !== AXTO.chainIdHex) {
      try {
        await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: AXTO.chainIdHex }] });
      } catch (e) {
        if ((e as { code?: number })?.code !== 4902) throw e;
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [{ chainId: AXTO.chainIdHex, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: [AXTO.explorer] }]
        });
      }
    }
    setAccount(a);
    return a;
  }

  async function act(label: string, data: string) {
    setBusy(true);
    setMsg('');
    setTx('');
    try {
      const from = account ?? (await connect());
      await read(data, from); // dry run: a revert stops here, before the wallet is asked
      setMsg(`${label}: confirm in your wallet…`);
      const hash = (await wallet()!.request({ method: 'eth_sendTransaction', params: [{ from, to: AXTO.address, data }] })) as string;
      setTx(hash);
      setMsg(`${label}: waiting for Base to confirm…`);
      for (let i = 0; i < 90; i += 1) {
        const r = (await rpc('eth_getTransactionReceipt', [hash]).catch(() => null)) as { status?: string } | null;
        if (r) {
          if (r.status !== '0x1') throw new Error('The transaction failed on Base.');
          setMsg(`${label}: done ✓`);
          await refresh();
          return;
        }
        await sleep(2000);
      }
      setMsg(`${label}: sent, still waiting for confirmation. Check your wallet's activity.`);
    } catch (e) {
      setMsg(plain(e));
    } finally {
      setBusy(false);
    }
  }

  if (!state) return <p className="text-sm opacity-70">{failed ? 'Base could not be read right now. The figures are on BaseScan (link below).' : 'Reading Base…'}</p>;

  const isTreasury = same(account, state.owner);
  const left = CAP - state.minted;
  const p = state.pending;
  const ready = !!p && now >= p.from;
  const button = 'rounded-md px-4 py-2 text-sm font-bold transition disabled:opacity-50';

  let status: string;
  if (p) status = `Announced on Base: +${fmt(p.amount)} AXTO${p.toTreasury ? ', all of it to the Treasury' : ''}. ${ready ? 'The 7 days have passed — it can be executed now.' : `It can be executed from ${when(p.from)}.`}`;
  else if (left === 0n) status = 'Complete: 200,000,000 AXTO have been minted. The cap is reached; no AXTO can ever be minted again.';
  else status = `Waiting for the Treasury to sign the on-chain announcement of +${fmt(ADDITION)} AXTO. The 7-day public waiting period starts when it is signed.`;

  const wait = p && !ready ? p.from - now : 0;
  const countdown = wait > 0 ? `${Math.floor(wait / 86400)}d ${Math.floor((wait % 86400) / 3600)}h ${Math.floor((wait % 3600) / 60)}m ${wait % 60}s` : '';

  return (
    <div>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[14rem_1fr]">
        <dt className="opacity-60">Maximum supply (fixed)</dt>
        <dd className="font-semibold">{fmt(CAP)} AXTO</dd>
        <dt className="opacity-60">Minted so far</dt>
        <dd>{fmt(state.minted)} AXTO</dd>
        <dt className="opacity-60">Total supply now</dt>
        <dd>{fmt(state.supply)} AXTO</dd>
        <dt className="opacity-60">Still mintable under the cap</dt>
        <dd>{fmt(left)} AXTO</dd>
        <dt className="opacity-60">Status</dt>
        <dd>
          {status}
          {countdown && <span className="mt-1 block font-mono text-xs text-gold-600">⏳ {countdown}</span>}
        </dd>
      </dl>

      <div className="mt-6 rounded-lg border border-gold-500/50 p-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-600">Treasury · Bendahara</p>
        <p className="mt-2 text-xs leading-relaxed opacity-80">
          Only the wallet that owns the AXTO contract (the Treasury) can sign or cancel the announcement. Open this page in the MetaMask app on
          the Treasury account, connect, then sign. Gas is paid in ETH on Base. After the 7 days anyone may execute the mint.
          <br />
          Hanya dompet pemilik kontrak AXTO (Treasury) yang bisa menandatangani atau membatalkan. Buka halaman ini di aplikasi MetaMask dengan
          akun Treasury, sambungkan, lalu tanda tangani.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!account && (
            <button type="button" disabled={busy} onClick={() => connect().catch((e) => setMsg(plain(e)))} className={`${button} border border-gold-500 text-gold-600 hover:bg-gold-400/10`}>
              Connect wallet · Sambungkan
            </button>
          )}
          {account && !p && left >= ADDITION && (
            <button
              type="button"
              disabled={busy || !isTreasury}
              onClick={() => act('Announcement', `${SEL.announce}${pad(state.owner)}${pad(ADDITION.toString(16))}`)}
              className={`${button} bg-gold-500 text-ink-950 hover:bg-gold-400`}
            >
              Sign: announce +100,000,000 AXTO to the Treasury · Umumkan
            </button>
          )}
          {p && ready && (
            <button type="button" disabled={busy} onClick={() => act('Mint', SEL.execute)} className={`${button} bg-gold-500 text-ink-950 hover:bg-gold-400`}>
              Execute the mint now · Jalankan
            </button>
          )}
          {account && p && isTreasury && (
            <button type="button" disabled={busy} onClick={() => act('Cancellation', SEL.cancel)} className={`${button} border border-gold-500/60 text-gold-600 hover:bg-gold-400/10`}>
              Cancel the announcement · Batalkan
            </button>
          )}
        </div>
        {account && !isTreasury && (p ? !ready : left > 0n) && (
          <p className="mt-2 text-xs opacity-80">
            The connected wallet is not the Treasury. In MetaMask, switch to the Treasury account and reload this page. · Dompet ini bukan
            Treasury: pindah ke akun Treasury di MetaMask lalu muat ulang halaman.
          </p>
        )}
        {account && isTreasury && <p className="mt-2 text-xs text-gold-600">✓ Treasury connected · Treasury tersambung</p>}
        {msg && <p className="mt-2 text-sm">{msg}</p>}
        {tx && (
          <p className="mt-1 text-xs">
            <a href={`${AXTO.explorer}/tx/${tx}`} target="_blank" rel="noopener noreferrer" className="text-gold-600 underline">
              View the transaction on BaseScan
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
