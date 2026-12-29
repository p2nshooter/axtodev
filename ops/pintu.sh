#!/usr/bin/env bash
# Tanda pintu mesin mediabahari.id (portal-berita/src/kunci.js mesinSah). Diturunkan dari kunci akun Cloudflare repositori ini, bukan dari kata
# sandi yang dipilih orang, jadi tidak bisa ditebak walau cara menghitungnya terlihat di sini. Hanya langkah ini yang memegang kunci akunnya;
# langkah berikutnya cukup menerima TANDA_PINTU. Nilainya disamarkan di catatan kerja.
set -euo pipefail
[ -n "${K:-}" ] || { echo "::error::CLOUDFLARE_API_KEY belum terpasang"; exit 1; }
T=$(printf mesin-v1 | openssl dgst -sha256 -hmac "$K" -r | cut -d' ' -f1)
echo "::add-mask::$T"; echo "TANDA_PINTU=$T" >> "$GITHUB_ENV"
