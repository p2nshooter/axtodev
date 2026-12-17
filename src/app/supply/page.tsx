import type { Metadata } from 'next';
import { AXTO, AXTO_LINKS } from '@/lib/axto-coin';
import { SITE } from '@/lib/site';
import { SupplyLive } from '@/components/SupplyLive';

/**
 * Public supply announcement (owner, 17 Dec 2026: „Kasih aja pengumuman supply maximal axto 200M, tambahin di treasury nya 100M
 * lg biar 190M yg d treasury“ · „Pengumuman di axto.dev“). Contract addresses only — never a wallet address. No price promises.
 */
export const metadata: Metadata = {
  title: 'AXTO supply: the 200,000,000 cap and 100,000,000 more AXTO for the Treasury',
  description:
    'Announcement of 17 December 2026: AXTO’s maximum supply is 200,000,000, fixed in the token contract. The remaining 100,000,000 AXTO are minted to the Treasury after a public 7-day waiting period on Base.',
  alternates: { canonical: '/supply' },
  openGraph: { title: 'AXTO supply announcement', images: ['/coin/axto-coin-512.png'] }
};

const ext = { target: '_blank', rel: 'noopener noreferrer', className: 'text-gold-600 underline' } as const;

export default function SupplyPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: 'AXTO supply: the 200,000,000 cap and 100,000,000 more AXTO for the Treasury',
    datePublished: '2026-12-17',
    inLanguage: ['en', 'id'],
    image: `${SITE.url}/coin/axto-coin-512.png`,
    publisher: { '@id': `${SITE.url}#org` },
    mainEntityOfPage: `${SITE.url}/supply`
  };

  return (
    <div className="mx-auto max-w-prose2 px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/coin/axto-coin-256.png" alt="AXTO Coin logo" width={88} height={88} className="h-20 w-20 shrink-0" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-600">✦ Announcement · 17 December 2026</p>
          <h1 className="mt-1 font-serif text-3xl font-black">AXTO supply: 200,000,000 is the cap</h1>
        </div>
      </div>
      <div className="ornament-rule mt-4 max-w-sm" />

      <p className="mt-4 text-base leading-relaxed">
        The maximum supply of AXTO is <strong>200,000,000 AXTO</strong>. The cap is written into the token contract and cannot be changed by
        anyone, the owner included. It counts every coin ever minted, so coins that are burned can never be minted again.
      </p>
      <p className="mt-3 text-base leading-relaxed">
        Today 100,000,000 AXTO exist. The owner has decided to mint the remaining <strong>100,000,000 AXTO, all of it to the AXTO Treasury</strong>,
        so that the Treasury holds 190,000,000 AXTO and the full supply of 200,000,000 is reached.
      </p>

      <h2 className="mt-8 font-serif text-xl font-bold">How it happens, in public</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        <li>The Treasury signs an announcement on Base. From that moment the amount and the recipient are locked.</li>
        <li>A 7-day waiting period runs, visible to everyone. The announcement can still be cancelled in that time, but never changed.</li>
        <li>After the 7 days anyone can execute it, and exactly the announced 100,000,000 AXTO are minted to the Treasury.</li>
        <li>From then on no AXTO can ever be minted again: 200,000,000 minted equals the cap.</li>
      </ol>
      <p className="mt-3 text-sm leading-relaxed opacity-80">
        Nothing else changes: the Uniswap pool, the balances of holders and the rules of the contract stay exactly as they are.
      </p>

      <section className="mt-8 rounded-lg border border-gold-500/50 p-5">
        <h2 className="font-serif text-xl font-bold">Live from Base</h2>
        <div className="mt-4">
          <SupplyLive />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-xl font-bold">Bahasa Indonesia</h2>
        <p className="mt-3 text-sm leading-relaxed">
          <strong>Pengumuman 17 Desember 2026.</strong> Suplai maksimal AXTO adalah <strong>200.000.000 AXTO</strong>. Batas ini tertulis di
          kontrak token dan tidak bisa diubah oleh siapa pun, termasuk pemilik; koin yang sudah dibakar tidak bisa dicetak ulang.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Saat ini ada 100.000.000 AXTO. Pemilik menambah 100.000.000 AXTO lagi, <strong>seluruhnya ke Treasury</strong>, sehingga Treasury
          memegang 190.000.000 AXTO dan suplai mencapai batas 200.000.000. Caranya terbuka: Treasury menandatangani pengumuman di jaringan Base,
          lalu berjalan jeda 7 hari yang bisa dilihat semua orang (selama jeda hanya bisa dibatalkan, tidak bisa diubah). Setelah 7 hari siapa
          pun boleh menjalankannya, dan koin dicetak ke Treasury. Sesudah itu AXTO tidak bisa dicetak lagi.
        </p>
      </section>

      <section className="mt-8 text-sm leading-relaxed">
        <h2 className="font-serif text-xl font-bold">Check it yourself</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>
            AXTO token contract on Base: <span className="break-all font-mono text-xs">{AXTO.address}</span> —{' '}
            <a href={AXTO_LINKS.contract} {...ext}>
              verified source on BaseScan
            </a>
          </li>
          <li>
            The rules in the contract: <span className="font-mono text-xs">BATAS_CETAK</span> (200,000,000 cap),{' '}
            <span className="font-mono text-xs">JEDA_TAMBAH</span> (7 days), <span className="font-mono text-xs">pengumuman</span> (the running
            announcement), <span className="font-mono text-xs">totalDicetak</span> (all coins ever minted).
          </li>
          <li>
            <a href={`https://repo.sourcify.dev/${AXTO.chainId}/${AXTO.address}`} {...ext}>
              Full source on Sourcify (exact match)
            </a>
          </li>
        </ul>
        <p className="mt-6 text-xs opacity-60">
          This page announces a change of supply. It is not financial advice and makes no promise about the price of AXTO.
        </p>
      </section>
    </div>
  );
}
