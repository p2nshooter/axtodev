"""YouTube Data API v3 untuk seri Nur Al-Qur'an: OAuth refresh, cek kanal, unggah resumable, thumbnail, playlist.
Kunci hanya dibaca dari secret repo ini (nama mana pun yang terisi dari daftar di bawah); tidak ada yang dicetak."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

NAMA = {
    'id': ['YOUTUBE_CLIENT_ID', 'YT_CLIENT_ID', 'GOOGLE_CLIENT_ID'],
    'secret': ['YOUTUBE_CLIENT_SECRET', 'YT_CLIENT_SECRET', 'GOOGLE_CLIENT_SECRET'],
    'refresh': ['YOUTUBE_REFRESH_TOKEN', 'YT_REFRESH_TOKEN', 'GOOGLE_REFRESH_TOKEN'],
}


def _ambil(daftar):
    for n in daftar:
        v = (os.environ.get(n) or '').strip()
        if v:
            return v
    return ''


def siap():
    return all(_ambil(v) for v in NAMA.values())


def kurang():
    return [v[0] for v in NAMA.values() if not _ambil(v)]


_token = {}


def token():
    if _token.get('exp', 0) > time.time() + 60:
        return _token['v']
    data = urllib.parse.urlencode({'client_id': _ambil(NAMA['id']), 'client_secret': _ambil(NAMA['secret']),
                                   'refresh_token': _ambil(NAMA['refresh']), 'grant_type': 'refresh_token'}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request('https://oauth2.googleapis.com/token', data=data), timeout=60) as r:
            j = json.load(r)
    except urllib.error.HTTPError as e:
        j = json.loads(e.read() or b'{}')
        raise RuntimeError(f"oauth: {j.get('error')} {j.get('error_description', '')}".strip())
    if os.environ.get('GITHUB_ACTIONS'):
        print(f"::add-mask::{j['access_token']}", flush=True)
    _token.update(v=j['access_token'], exp=time.time() + j.get('expires_in', 3600))
    return _token['v']


def api(jalur, metode='GET', badan=None, jenis='application/json'):
    req = urllib.request.Request(f'https://www.googleapis.com/youtube/v3{jalur}', method=metode,
                                 data=json.dumps(badan).encode() if badan is not None else None,
                                 headers={'authorization': f'Bearer {token()}', 'content-type': jenis})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        j = json.loads(e.read() or b'{}')
        alasan = (j.get('error', {}).get('errors') or [{}])[0].get('reason') or j.get('error', {}).get('message')
        raise RuntimeError(f"youtube {jalur.split('?')[0]}: {e.code} {alasan}")


def kanal():
    j = api('/channels?part=snippet,status,contentDetails&mine=true')
    c = (j.get('items') or [None])[0]
    if not c:
        return None
    return {'id': c['id'], 'judul': c['snippet']['title'], 'handle': c['snippet'].get('customUrl', ''),
            'unggahan': c['contentDetails']['relatedPlaylists']['uploads'],
            'video_panjang': c.get('status', {}).get('longUploadsStatus')}


def episode_terunggah(k):
    """Nomor episode Nur Al-Qur'an yang sudah ada di kanal (dibaca dari judul), supaya mesin tidak perlu database."""
    nomor, halaman = set(), ''
    while True:
        j = api(f"/playlistItems?part=snippet&maxResults=50&playlistId={k['unggahan']}" + (f'&pageToken={halaman}' if halaman else ''))
        for it in j.get('items', []):
            t = it['snippet']['title']
            if t.startswith("Nur Al-Qur'an #"):
                try:
                    nomor.add(int(t.split('#', 1)[1].split()[0]))
                except ValueError:
                    pass
        halaman = j.get('nextPageToken')
        if not halaman:
            return nomor


def unggah(berkas, meta, privasi):
    ukuran = os.path.getsize(berkas)
    badan = {'snippet': {'title': meta['judul'][:100], 'description': meta['deskripsi'][:4900], 'tags': meta['tags'][:30],
                         'categoryId': '27', 'defaultLanguage': 'id', 'defaultAudioLanguage': 'ar'},
             'status': {'privacyStatus': privasi, 'selfDeclaredMadeForKids': False, 'containsSyntheticMedia': True}}
    req = urllib.request.Request('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
                                 method='POST', data=json.dumps(badan).encode(),
                                 headers={'authorization': f'Bearer {token()}', 'content-type': 'application/json; charset=utf-8',
                                          'x-upload-content-type': 'video/mp4', 'x-upload-content-length': str(ukuran)})
    with urllib.request.urlopen(req, timeout=120) as r:
        url = r.headers['location']
    potong = 8 * 1024 * 1024
    off, coba = 0, 0
    with open(berkas, 'rb') as f:
        while off < ukuran and coba < 20:
            f.seek(off)
            isi = f.read(potong)
            akhir = off + len(isi) - 1
            req = urllib.request.Request(url, method='PUT', data=isi, headers={
                'authorization': f'Bearer {token()}', 'content-length': str(len(isi)), 'content-range': f'bytes {off}-{akhir}/{ukuran}'})
            try:
                with urllib.request.urlopen(req, timeout=300) as r:
                    return json.load(r)['id']
            except urllib.error.HTTPError as e:
                if e.code == 308:
                    rg = e.headers.get('range')
                    off = int(rg.split('-')[1]) + 1 if rg else 0
                    coba = 0
                    continue
                coba += 1
            except Exception:  # noqa: BLE001
                coba += 1
            time.sleep(min(60, 2 ** coba))
    raise RuntimeError('unggahan tidak selesai')


def thumbnail(vid, jpg):
    req = urllib.request.Request(f'https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={vid}', method='POST',
                                 data=open(jpg, 'rb').read(), headers={'authorization': f'Bearer {token()}', 'content-type': 'image/jpeg'})
    try:
        urllib.request.urlopen(req, timeout=120).read()
        return True
    except urllib.error.HTTPError:
        return False  # kanal belum terverifikasi untuk thumbnail khusus


def playlist(judul, desk, privasi):
    j = api('/playlists?part=snippet&mine=true&maxResults=50')
    for p in j.get('items', []):
        if p['snippet']['title'] == judul:
            return p['id']
    return api('/playlists?part=snippet,status', 'POST', {'snippet': {'title': judul, 'description': desk}, 'status': {'privacyStatus': privasi}})['id']


def ke_playlist(pl, vid):
    api('/playlistItems?part=snippet', 'POST', {'snippet': {'playlistId': pl, 'resourceId': {'kind': 'youtube#video', 'videoId': vid}}})
