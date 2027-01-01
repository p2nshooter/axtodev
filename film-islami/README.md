# Film Nur Al-Qur'an

Seri YouTube dari galeri NFT Muslim axto.io: satu episode = satu halaman mushaf Madinah (604 episode, berurutan).

Isi tiap episode: animasi pembuka → narasi pembuka (menyambung episode sebelumnya) → tilawah satu halaman oleh qari
Mishary Rashid Alafasy dengan ayat yang sedang dibaca disorot → terjemah 5 bahasa (Indonesia, English, اردو, Türkçe,
Français), masing-masing diawali kalimat penghubung dalam bahasanya → narasi penutup (sambungan ke halaman berikutnya) →
animasi penutup. Tanpa musik. Narator tidak membacakan ayat Arab; ayat hanya dari rekaman qari.

Bahan dibaca saat jalan dari repo publik p2nshooter/axto (data NFT museum), tidak disalin ke repo ini:
teks KFGQPC Uthmanic Hafs (CC BY 4.0), terjemah via api.alquran.cloud, latar kanvas per juz, huruf Amiri Quran (OFL).

- `naskah.py` — semua kalimat narasi dan aturan naskah
- `film.py` — menggambar halaman mushaf, kartu, animasi, suara, dan merakit dengan ffmpeg
- `youtube.py` — kanal, unggah, thumbnail, playlist
- `jalan.py` — mode `contoh` (tanpa unggah) dan `harian` (unggah sesuai `setelan.json`)
- `setelan.json` — `unggah` tetap `false` sampai pemilik menyetujui skrip dan contoh film

Uji gambar tanpa internet: `python3 film-islami/film.py --axto <axto> --episode 2 --keluar /tmp/x --tanpa-suara`
