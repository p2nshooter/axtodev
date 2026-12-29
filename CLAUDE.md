# axtodev — standing rules

These rules come from the owner and apply to every change in this repository.

## axto.dev is the AXTO platform (owner, 28 Dec 2026)

Owner, 28 Dec 2026: „Pindahkan script dari repo guardian-ai ke axtodev, ganti total context domain axto.dev dengan script dari
guardian-ai... Migrasikan seluruh nya ke repo baru, tp docker jgn di buat, docker di buat saat ada client yg membeli,
kembangkan seluruh logikanya dan perbaiki seluruhnya yg bug, dan SEO nya... Pastikan axto.dev dengan bisnis yg baru seluruh
aplikasi nya berjalan 100% dengan versi terbaru, dan hapus seluruh fitur di seluruh portal yg sudah tidak relevan, ganti
dengan versi terbaru, jika ada autopost pindahkan ke website aisign.my.id, seluruh promosi menggunakan repo aisign“ — then
„kerjakan migrasi repo guardian ai ke repo axtodev dan website axto.dev … sampe axto.dev live“. This replaces the 8 Dec rule
that axto.dev was the AXTO Coin site (the coin's transactions stay in the private `p2nshooter/coinaxto`).

- The repository root is the platform (Next.js on one OpenNext Worker `axto-dev`, free plan): public site, member portal
  `/app`, admin portal `/admin`, API. It came from `p2nshooter/guardian-ai/dashboard`; the old article site is in the git
  history before this change.
- `selfhosted/` holds the sources of the self-hosted Docker apps from guardian-ai. **No Docker image is built here**; an image
  is built only when a client has bought it (owner's rule). `selfhosted/.github-workflows-asli/` keeps guardian-ai's build
  workflows for reference; they are not active.
- The Worker must stay under the free plan's 3 MB (gzip): portal pages (`app/app`, `app/admin`) render in the browser only
  (`page.tsx` loads `_page.tsx` with `ssr: false`) and the bundle is minified. The deploy fails above 3000 KiB.
- Removed as no longer relevant (28 Dec 2026): the site sale / acquisition offer, the investor round, LinkedIn auto-post
  (owner, 28 Dec 2026: every autopost is centralised in `p2nshooter/aisign`, one business at a time; never add social
  posting here), AdSense (cleared for axto.dev until the owner gives a new code;
  `scripts/check-adsense.mjs`), the World Cup banner.
- Company secrets (from guardian-ai): automation, architecture, suppliers, costs and margins never appear on public pages,
  in e-mails to customers or in AI chat answers. No credentials, keys or private infrastructure details in this repository,
  client bundles, logs or AI prompts. Business blueprints live in the private archive, not here.
- Every change: `npm run typecheck && npm test`, then `npm run cf:build`.
- Kept as they were: `mesin-berita/`, `portal-berita/` (Media Bahari), `ops/penulis-mitra`, their workflows and the penjaga.
- `mesin-berita/tim.py` is the news team of mediabahari.id: Gemma 4 writes and translates through one free Google AI Studio key kept in
  the ulyah.com Worker (`pena.py`, proven by GitHub OIDC; the key never leaves that Worker and is never rotated to get past a limit), the
  pictures use the free Workers AI allocation (`lukis.py`) and Colab's free GPU only when that is used up. Every public picture carries the
  small mediabahari.id watermark; the clean painting stays in the private `asli/` files.
- `mesin-video/` makes the videos of mediabahari.id and uploads them to YouTube @mediabahari only (owner, 28 Dec 2026: „bikinin video
  buat channel youtube @mediabahari … engine nya terpisah, dan pastikan otomatis semuanya“). Every other social network goes through aisign.
- **Media Bahari has its own autopost** (owner, 29 Dec 2026: „Untuk mediabahari bikin control autopost sendiri aja yg bisa d lihat super admin & owner“ …
  „Bikin autopost sendiri aja, secret seluruh social media sudah ada di repo axtodev“). It lives in `portal-berita/src/sosial.js` (engine),
  `src/pos-red.js` (portal page „Autopost“, Owner and main admin only) and `jam/` (Cloudflare cron every five minutes). This overrides the
  aisign rule for Media Bahari only; no other business posts from this repository. Limits of every network are respected; keys come from the
  repository secrets and from the encrypted `kunci/` store in Media Bahari's own R2.
- **Assume every attacker has read this code** (owner, 29 Dec 2026: „Walaupun repo publik wajib aman, anti hacker“). Tokens, sessions and
  signatures are derived from random secrets, never from a password a person chose; every login has a limit that also holds for simultaneous
  attempts (`portal-berita/src/masuk.js`, attack tests in `uji/masuk.mjs`); password hashes, bank data and private addresses never go into the
  code, not even as a "seed" or example; old deployments are deleted (`portal-berita/pangkas.mjs`). The engines prove themselves with
  `ops/pintu.sh`.
- **Schedules**: GitHub's timer skips runs for hours, so Media Bahari's engines have no schedule of their own. `ops/jam.mjs` (workflow
  `jam.yml`) holds the timetable and starts what is due; every finished engine, the Cloudflare cron and GitHub's timer wake it up.

## Storage: R2 only — never D1

Owner, 20 Oct 2026: „Catat ya baik di axto.io maupun di xaa.es, ulyah.com  xad.es 1fr.fr tilawa.de dan semua yg membutuhkan penyimpanan, wajib ke R2, jgn pernah ke D1".

- Everything this site or app needs to store — records and files — goes to **Cloudflare R2**. Never create a D1 database, never add a `d1_databases` binding, never write a D1 query, never "temporarily" use D1.
- Use the R2 Store design shared by axto.io and xaa.es (`docs/R2-DATA-BLUEPRINT.md` §3 in the guardian-ai and xaa repositories): one JSON object per document, create-once writes (`If-None-Match: *`) for unique values, compare-and-swap updates (`etagMatches`), index entries with `customMetadata`, append-only logs, no hot keys (R2 takes one write per second per key), daily backups to a private bucket kept 35 days.
- Workers KV is not D1: short-lived caches and rate-limit counters only; durable data never lives there.

## Private archives (owner, 8 Dec 2026)

Owner, 8 Dec 2026: „Biarkan publik, tp jgn ada yg bocor, pindahkan yg penting ke arsipnya, dan arahkan agar AI yg berikutnya
mengetahuinya dimana arsipnya berada“.

This repository is PUBLIC. Internal notes, credentials, personal data and business details never go here, nor into its
commits, PRs or workflow logs. They live in the owner's private archives — attach the one a task needs and read it there:
- `p2nshooter/axto-arsip` — axto.io (the NFT museum)
- `p2nshooter/coinaxto-arsip` — AXTO Coin
- `p2nshooter/arsip-umum` — everything else (ulyah.com and its sites, yapida.sch.id, xaa.es, the partner sites, …)

Keys stay only in GitHub/Worker secrets. axto.io (the NFT museum) and AXTO Coin are separate businesses and never come here.
