// Public facts about AXTO Coin on Base: contract addresses only (token, pool, USDC). No wallet addresses here.
export const AXTO = {
  name: 'AXTO',
  symbol: 'AXTO',
  decimals: 18,
  chainId: 8453,
  chainIdHex: '0x2105',
  chainName: 'Base',
  address: '0xa9c94851F7eF17217326287DC7827966e4d14d55',
  pool: '0x287091682AB00C0bD59099Fb1f1f2EfD8132eD99', // Uniswap v3 USDC/AXTO, 1% fee tier
  usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  image: 'https://axto.dev/coin/axto-coin-256.png',
  initialSupply: 100_000_000,
  mintCap: 200_000_000,
  rpc: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org'],
  explorer: 'https://basescan.org'
} as const;

export const AXTO_LINKS = {
  token: `${AXTO.explorer}/token/${AXTO.address}`,
  contract: `${AXTO.explorer}/address/${AXTO.address}#code`,
  pool: `https://dexscreener.com/base/${AXTO.pool}`,
  swap: `https://app.uniswap.org/swap?chain=base&inputCurrency=${AXTO.usdc}&outputCurrency=${AXTO.address}`
} as const;

// AXTO Wallet downloads are served from a public R2 bucket on this domain.
export const UNDUH = 'https://unduh.axto.dev';
export const APK_URL = `${UNDUH}/axto-wallet.apk`;
