"""Pengatur mesin Nur Al-Qur'an di GitHub Actions.

MODE=contoh  buat episode CONTOH_EPISODE (mis. "1 2"), cek kanal YouTube (hanya membaca), tidak mengunggah apa pun.
MODE=harian  baca setelan.json; kalau "unggah" true, cari episode berikutnya dari judul video di kanal, buat, unggah.
"""
import json
import os
import subprocess
import sys

SINI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SINI)
import film  # noqa: E402
import youtube  # noqa: E402

AXTO = os.environ.get('AXTO_DIR', '.axto')
KELUAR = os.environ.get('KELUAR', os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'nur-alquran'))
os.makedirs(KELUAR, exist_ok=True)
laporan = {'mode': os.environ.get('MODE', 'contoh')}


def catat(judul, pesan):
    print(f'::notice title={judul}::{pesan}', flush=True)
    laporan.setdefault('catatan', []).append(f'{judul}: {pesan}')


def simpan_laporan():
    json.dump(laporan, open(os.path.join(KELUAR, 'laporan.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def cek_kanal():
    laporan['secret_youtube_kurang'] = youtube.kurang()
    if not youtube.siap():
        catat('YouTube', 'secret belum lengkap: ' + ', '.join(youtube.kurang()))
        return None
    try:
        k = youtube.kanal()
    except Exception as e:  # noqa: BLE001
        catat('YouTube', f'token tidak bisa dipakai: {e}')
        return None
    if not k:
        catat('YouTube', 'token sah tetapi tidak punya kanal')
        return None
    laporan['kanal'] = {'judul': k['judul'], 'handle': k['handle'], 'video_panjang': k['video_panjang']}
    catat('YouTube', f"kanal: {k['judul']} {k['handle']} (video panjang: {k['video_panjang']})")
    return k


def pratinjau(mp4):
    """Salinan 720p yang kecil untuk dilihat pemilik sebelum tayang."""
    ke = os.path.join(KELUAR, 'contoh', os.path.basename(mp4))
    os.makedirs(os.path.dirname(ke), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp4, '-vf', 'scale=1280:720', '-c:v', 'libx264', '-preset', 'medium',
                    '-crf', '30', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', ke], check=True)
    return ke


def contoh():
    cek_kanal()
    eps = [int(x) for x in os.environ.get('CONTOH_EPISODE', '1 2').split()]
    laporan['episode'] = []
    for e in eps:
        mp4, meta = film.buat_episode(AXTO, e, KELUAR, crf=20)
        os.makedirs(os.path.join(KELUAR, 'contoh'), exist_ok=True)
        film.tulis_naskah_md(meta, os.path.join(KELUAR, 'contoh', f'nur-alquran-{e:03d}-naskah.md'))
        kecil = pratinjau(mp4)
        for ext in ('jpg', 'json'):
            src = os.path.join(KELUAR, f'nur-alquran-{e:03d}.{ext}')
            subprocess.run(['cp', src, os.path.join(KELUAR, 'contoh')], check=True)
        laporan['episode'].append({'episode': e, 'judul': meta['judul'], 'durasi': meta['durasi'],
                                   'mb_1080p': round(os.path.getsize(mp4) / 1e6, 1), 'mb_contoh': round(os.path.getsize(kecil) / 1e6, 1)})
        catat(f'Episode {e}', f"{meta['judul']} — {meta['durasi']} detik")


def harian():
    st = json.load(open(os.path.join(SINI, 'setelan.json')))
    laporan['setelan'] = st
    if not st.get('unggah'):
        catat('Nur Al-Qur\'an', 'unggah belum dinyalakan di setelan.json, tidak ada yang dibuat')
        return
    k = cek_kanal()
    if not k:
        raise SystemExit('kanal tidak siap')
    sudah = youtube.episode_terunggah(k)
    pl = youtube.playlist("Nur Al-Qur'an — Mushaf Madinah 5 Bahasa", "Halaman demi halaman mushaf Madinah: tilawah dan terjemah 5 bahasa.", st.get('privasi', 'public'))
    n = 0
    e = 1
    laporan['diunggah'] = []
    while n < int(st.get('episode_per_jalan', 1)) and e <= 604:
        if e in sudah:
            e += 1
            continue
        mp4, meta = film.buat_episode(AXTO, e, KELUAR, crf=20)
        vid = youtube.unggah(mp4, meta, st.get('privasi', 'public'))
        youtube.thumbnail(vid, os.path.join(KELUAR, f'nur-alquran-{e:03d}.jpg'))
        youtube.ke_playlist(pl, vid)
        laporan['diunggah'].append({'episode': e, 'video': vid, 'judul': meta['judul']})
        catat(f'Episode {e}', f'diunggah ({st.get("privasi")}): https://youtu.be/{vid}')
        n += 1
        e += 1


if __name__ == '__main__':
    try:
        contoh() if laporan['mode'] == 'contoh' else harian()
    finally:
        simpan_laporan()
