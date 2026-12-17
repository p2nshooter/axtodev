# axtodev — standing rules

These rules come from the owner and apply to every change in this repository.

## The AXTO Coin business site is built here (owner, 8 Dec 2026)

Owner, 8 Dec 2026: „Untuk pembuatan bisnis Coin Axto nanti di bangun di repo axtodev, transaksi di bangun di repo coinaxto
private dan simpan berkas penting coinaxto-arsip private“.

- This repository (public) is where the AXTO Coin business site, axto.dev, is built.
- Transactions — coin contracts, the coin worker, payment and transfer code — live in the private `p2nshooter/coinaxto`.
- Important files — notes, plans, records — live in the private `p2nshooter/coinaxto-arsip`.
- No keys, no transaction internals and no business details here. axto.io (the NFT museum) is a separate business and
  never comes here.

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

Keys stay only in GitHub/Worker secrets. axto.io and AXTO Coin are separate businesses and never share a repository.
