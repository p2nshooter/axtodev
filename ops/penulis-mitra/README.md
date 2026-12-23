# Penulis Mitra (axto.dev account)

The article engine of `p2nshooter/ulyah.com` writes its articles with free Workers AI. This folder deploys the same
partner Worker that runs in th's account into the axto.dev Cloudflare account, so the engine gets a second free daily
allowance. It does not touch the axto.dev site.

- The code lives in `p2nshooter/th` (`ops/penulis-mitra/src/index.mjs`); the workflow checks it out at deploy time.
- Only GitHub Actions jobs of the allowed repositories can call it, proven by an OIDC token signed by GitHub. No key is
  shared.
- It uses the FREE Workers AI allocation only and stops at 9,000 of the 10,000 daily neurons, read from the account's
  real usage and from its own counter in Workers KV (no R2 needed).
- Its address is kept out of this public repository's logs. The owner adds it to the `PENULIS_MITRA` secret of
  `p2nshooter/ulyah.com`.
