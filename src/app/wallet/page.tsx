import type { Metadata } from 'next';
import { AXTO, AXTO_LINKS, APK_URL } from '@/lib/axto-coin';
import { SITE } from '@/lib/site';
import { AddToWallet, ApkInfo, CopyText, OnChainNow } from '@/components/AxtoCoinTools';

/**
 * AXTO Wallet download page (owner, 16 Dec 2026: „bisa di download di website resmi ny axto.dev“).
 * Contract addresses only — never a wallet address. No price promises.
 */
export const metadata: Metadata = {
  title: 'AXTO Wallet — the official Android wallet for AXTO Coin',
  description:
    'Download AXTO Wallet for Android: a non-custodial wallet made for AXTO Coin and its pairs (USDC, ETH) on Base. Create or import a wallet, send, receive, swap and buy.',
  alternates: { canonical: '/wallet' },
  openGraph: { title: 'AXTO Wallet', images: ['/coin/axto-coin-512.png'] }
};

const ext = { target: '_blank', rel: 'noopener noreferrer', className: 'text-gold-600 underline' } as const;

export default function WalletPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AXTO Wallet',
    operatingSystem: 'Android 7.0 or later',
    applicationCategory: 'FinanceApplication',
    downloadUrl: APK_URL,
    image: `${SITE.url}/coin/axto-coin-512.png`,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': `${SITE.url}#org` }
  };

  return (
    <div className="mx-auto max-w-prose2 px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/coin/axto-coin-256.png" alt="AXTO Coin logo" width={88} height={88} className="h-20 w-20 shrink-0" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-600">✦ AXTO Coin</p>
          <h1 className="mt-1 font-serif text-3xl font-black">AXTO Wallet</h1>
        </div>
      </div>
      <div className="ornament-rule mt-4 max-w-sm" />
      <p className="mt-4 text-base leading-relaxed">
        A wallet made for one coin. AXTO Wallet shows AXTO and the coins it trades against — USDC and ETH on Base — and nothing else, so buying,
        swapping and sending AXTO takes a few taps. More networks will be added one at a time.
      </p>

      <section className="mt-6 rounded-lg border border-gold-500/50 p-5">
        <a
          href={APK_URL}
          className="inline-block rounded-md bg-gold-500 px-5 py-3 text-sm font-black text-ink-950 transition hover:bg-gold-400"
        >
          ⬇ Download for Android (APK)
        </a>
        <p className="mt-3 text-xs opacity-70">Free · Android 7.0 or later · app language: Indonesian (more languages coming)</p>
        <ApkInfo />
      </section>

      <div className="article-body mt-8">
        <h2>What it does</h2>
        <ul>
          <li>
            <strong>Your keys stay on your phone.</strong> A new wallet gets a 12-word recovery phrase made on the device and kept encrypted with your
            password. It is never sent anywhere — not to us, not to anyone.
          </li>
          <li>
            <strong>Create or import.</strong> Start a new wallet, or bring an existing one with its recovery phrase or private key. Several wallets can
            live side by side.
          </li>
          <li>
            <strong>Send and receive.</strong> Send AXTO, USDC or ETH; receive with a QR code; scan a QR code to fill in an address.
          </li>
          <li>
            <strong>Swap and buy.</strong> Swap between AXTO, USDC and ETH through the Uniswap pool, with the price impact shown before you confirm.
          </li>
          <li>
            <strong>Quiet by design.</strong> No account, no tracking. The app only talks to public Base network endpoints to read balances and to send
            the transactions you sign.
          </li>
        </ul>

        <h2>Install in four steps</h2>
        <ol>
          <li>Tap <em>Download for Android</em> on your phone.</li>
          <li>Open the file. If Android asks, allow your browser to install apps (Settings → Install unknown apps).</li>
          <li>Open AXTO Wallet and create a new wallet, or import yours.</li>
          <li>Write the 12 words on paper and keep them offline. Anyone with them controls the wallet; without them, a lost phone means lost coins.</li>
        </ol>

        <h2>Check that your copy is genuine</h2>
        <p>
          Only download AXTO Wallet from this page. Every release lists the file’s SHA-256 and the fingerprint of the certificate that signs it, above.
          Android refuses to update the app with a file signed by anyone else, and you can check a download yourself with
          <code> sha256sum </code> or <code>apksigner verify --print-certs</code>.
        </p>
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-bold">AXTO on Base</h2>
        <div className="ornament-rule mt-3 max-w-xs" />
        <dl className="mt-5 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="opacity-60">Network</dt>
          <dd>Base (chain ID {AXTO.chainId})</dd>
          <dt className="opacity-60">Token contract</dt>
          <dd className="break-all font-mono text-xs">
            {AXTO.address}
            <CopyText text={AXTO.address} />
          </dd>
          <dt className="opacity-60">Symbol · decimals</dt>
          <dd>
            {AXTO.symbol} · {AXTO.decimals}
          </dd>
          <dt className="opacity-60">Market</dt>
          <dd className="break-all">
            Uniswap v3 USDC/AXTO, 1% fee tier — <span className="font-mono text-xs">{AXTO.pool}</span>
          </dd>
        </dl>

        <div className="mt-6 rounded-lg border border-gold-500/30 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-gold-600">Read live from Base</p>
          <OnChainNow />
        </div>

        <p className="mt-4 text-sm">
          <a href={AXTO_LINKS.token} {...ext}>Token on BaseScan</a> · <a href={AXTO_LINKS.contract} {...ext}>Contract code</a> ·{' '}
          <a href={AXTO_LINKS.pool} {...ext}>Pool chart</a> · <a href={AXTO_LINKS.swap} {...ext}>Swap on Uniswap</a>
        </p>
      </section>

      <div className="article-body mt-8">
        <h2>Rules written into the contract</h2>
        <ul>
          <li>No transfer tax, no blacklist, no pause switch, no trading lock.</li>
          <li>
            {AXTO.initialSupply.toLocaleString('en-US')} AXTO at launch. New coins can only be added after a public on-chain notice that waits seven days,
            and all coins ever minted can never pass {AXTO.mintCap.toLocaleString('en-US')} AXTO. Burned coins cannot be minted again.
          </li>
          <li>Anyone can burn their own coins.</li>
        </ul>

        <h2>Seeing AXTO in another wallet</h2>
        <p>
          AXTO is a new token, so wallets such as MetaMask do not list it until you add it. On a computer or inside your wallet app’s browser, one tap
          does it, logo included:
        </p>
      </div>
      <div className="mt-2">
        <AddToWallet />
      </div>
      <div className="article-body mt-4">
        <p>
          By hand: switch the wallet to <strong>Base</strong>, choose <em>Import token</em>, paste the token contract above, and confirm the symbol
          AXTO with 18 decimals.
        </p>

        <h2>Before you buy</h2>
        <ul>
          <li>Nobody from AXTO will ever ask for your recovery phrase or private key. Anyone who does is trying to rob you.</li>
          <li>The pool is still small, so even modest trades move the price. The wallet shows the price impact before every swap.</li>
          <li>Crypto prices go down as well as up. Nothing on this site is a promise of price or profit, or financial advice.</li>
          <li>Check the token contract above before any trade: other tokens can call themselves “AXTO”.</li>
        </ul>
      </div>
    </div>
  );
}
