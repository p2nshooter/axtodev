"""Naskah (script) seri "Nur Al-Qur'an": semua kalimat narasi yang dibacakan narator.

Aturan naskah (dipegang di setiap episode):
- Narator TIDAK membacakan ayat dalam bahasa Arab. Ayat hanya dibacakan oleh qari manusia (rekaman tilawah asli).
- Narator hanya membacakan terjemah yang sudah diterbitkan (sumbernya disebut) dan kalimat penghubung di bawah ini.
- Tidak ada tafsir karangan sendiri: fakta yang disebut hanya nama surah, artinya, Makkiyah/Madaniyah, jumlah ayat,
  juz dan halaman mushaf (semuanya dari data mushaf Madinah KFGQPC).
- Tanpa musik.

Satu episode = satu halaman mushaf Madinah 15 baris. Episode 1 = halaman 1 (Al-Fatihah), episode 2 = halaman 2
(Al-Baqarah ayat 1-5), dan seterusnya sampai halaman 604.
"""

SERI = {
    'ar': 'نُورُ القُرْآنِ',
    'lt': "Nur Al-Qur'an",
    'sub_id': 'Halaman demi halaman mushaf Madinah, dalam lima bahasa',
    'sub_en': 'The Madinah mushaf, page by page, in five languages',
}

# Lima bahasa terjemah: kode data di axto (quran30/tr/<kode>), nama asli, sumber, suara narator (edge-tts).
BAHASA = [
    {'kode': 'id', 'nama': 'Bahasa Indonesia', 'sumber': 'Terjemah Kementerian Agama RI', 'suara': 'id-ID-ArdiNeural', 'rtl': False},
    {'kode': 'en', 'nama': 'English', 'sumber': 'Saheeh International', 'suara': 'en-GB-RyanNeural', 'rtl': False},
    {'kode': 'ur', 'nama': 'اردو', 'sumber': 'فتح محمد جالندھری', 'suara': 'ur-PK-AsadNeural', 'rtl': True},
    {'kode': 'tr', 'nama': 'Türkçe', 'sumber': 'Diyanet İşleri Başkanlığı Meali', 'suara': 'tr-TR-AhmetNeural', 'rtl': False},
    {'kode': 'fr', 'nama': 'Français', 'sumber': 'Muhammad Hamidullah', 'suara': 'fr-FR-HenriNeural', 'rtl': False},
]

QARI = {'kode': 'Alafasy_128kbps', 'nama': 'Mishary Rashid Alafasy', 'sumber': 'everyayah.com'}

ANGKA_ID = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh']


def _tempat_id(t):
    return 'Makkiyah' if t == 'makki' else 'Madaniyah'


def _rentang_id(s, a, b):
    return f'ayat {a}' if a == b else f'ayat {a} sampai {b}'


def _rentang_en(a, b):
    return f'verse {a}' if a == b else f'verses {a} to {b}'


def pembuka(ep, hal, potongan, surah_baru, sebelumnya):
    """Narasi pembuka (bahasa Indonesia). potongan: [(surah_meta, ayat_awal, ayat_akhir)]."""
    k = ['Assalamu\'alaikum warahmatullahi wabarakatuh.']
    if ep == 1:
        k.append("Selamat datang di Nur Al-Qur'an: perjalanan halaman demi halaman menyusuri mushaf Madinah, "
                 'bersama kaligrafi hidup dari galeri NFT Muslim AXTO.')
    else:
        k.append("Selamat datang kembali di Nur Al-Qur'an.")
        if sebelumnya:
            s, a, b = sebelumnya
            k.append(f"Pada episode sebelumnya kita membaca Surah {s['lt']}, {_rentang_id(s, a, b)}.")
    k.append(f'Episode {ep}, halaman {hal["p"]} mushaf, juz {hal["juz"]}.')
    for s, a, b in potongan:
        if s['n'] in surah_baru:
            k.append(f"Halaman ini {'adalah' if a == 1 and s['ayat'] == b else 'membuka'} Surah {s['lt']}, yang artinya {s['id']}: "
                     f"surah {_tempat_id(s['tempat'])} dengan {s['ayat']} ayat.")
        else:
            k.append(f"Kita lanjutkan Surah {s['lt']}, {_rentang_id(s, a, b)}.")
    k.append(f"Mari kita simak tilawahnya bersama qari {QARI['nama']}, lalu maknanya dalam lima bahasa.")
    return ' '.join(k)


def penghubung(kode, potongan, urutan):
    """Kalimat penghubung sebelum terjemah, dibacakan dalam bahasa terjemah itu sendiri."""
    s, a, b = potongan[0]
    if kode == 'id':
        return 'Inilah makna ayat-ayat tadi dalam bahasa Indonesia, menurut terjemah Kementerian Agama Republik Indonesia.'
    if kode == 'en':
        return 'Now, the meaning of these verses in English, from the Saheeh International translation.'
    if kode == 'ur':
        return 'اب ان آیات کا ترجمہ اردو میں سنیے، مولانا فتح محمد جالندھری کے ترجمے سے۔'
    if kode == 'tr':
        return 'Şimdi bu ayetlerin Türkçe mealini, Diyanet İşleri Başkanlığı mealinden dinleyelim.'
    if kode == 'fr':
        return "Voici maintenant le sens de ces versets en français, d'après la traduction de Muhammad Hamidullah."
    raise ValueError(kode)


def penutup(hal, potongan, berikut):
    """Narasi penutup (bahasa Indonesia), dengan sambungan ke episode berikutnya."""
    k = []
    bagian = ', lalu '.join(f"Surah {s['lt']} {_rentang_id(s, a, b)}" for s, a, b in potongan)
    k.append(f"Demikian halaman {hal['p']} mushaf: {bagian}.")
    if berikut:
        s, a, b = berikut
        k.append(f"Di episode berikutnya kita lanjutkan ke halaman {hal['p'] + 1}: Surah {s['lt']}, {_rentang_id(s, a, b)}.")
    else:
        k.append("Alhamdulillah, dengan halaman ini mushaf telah kita khatamkan bersama.")
    k.append('Kaligrafi hidup dalam film ini berasal dari galeri NFT Muslim di axto titik io.')
    k.append('Wassalamu\'alaikum warahmatullahi wabarakatuh.')
    return ' '.join(k)


def penutup_en(hal, berikut):
    if berikut:
        s, a, b = berikut
        return f"Thank you for watching Nur Al-Qur'an. Next time: page {hal['p'] + 1}, Surah {s['lt']}, {_rentang_en(a, b)}."
    return "Thank you for watching Nur Al-Qur'an."


def judul(ep, hal, potongan):
    s, a, b = potongan[0]
    if len(potongan) == 1:
        isi = f"{s['lt']} {a}" if a == b else f"{s['lt']} {a}-{b}"
    else:
        isi = ' · '.join(f"{x['lt']} {y}-{z}" if y != z else f"{x['lt']} {y}" for x, y, z in potongan)
    return f"Nur Al-Qur'an #{ep} — {isi} | Halaman {hal['p']} · Tilawah & Terjemah 5 Bahasa"


def deskripsi(ep, hal, potongan):
    bagian = '\n'.join(f"• Surah {s['lt']} ({s['ar']}, {s['id']}) — ayat {a}–{b}" for s, a, b in potongan)
    bahasa = ', '.join(b['nama'] for b in BAHASA)
    return (
        f"Nur Al-Qur'an — episode {ep}: halaman {hal['p']} mushaf Madinah, juz {hal['juz']}.\n\n{bagian}\n\n"
        f"Tilawah oleh qari {QARI['nama']}, lalu terjemah dalam lima bahasa: {bahasa}.\n"
        'Satu episode satu halaman, berurutan dari Al-Fatihah sampai An-Nas.\n\n'
        'The Madinah mushaf page by page: recitation followed by the meaning in Indonesian, English, Urdu, Turkish and French.\n\n'
        'Sumber / Sources:\n'
        "• Teks mushaf: KFGQPC Uthmanic Hafs (Kompleks Percetakan Al-Qur'an Raja Fahd), CC BY 4.0, via quran.ws\n"
        f"• Rekaman tilawah: {QARI['nama']}, {QARI['sumber']}\n"
        '• Terjemah: ' + '; '.join(f"{b['nama']} — {b['sumber']}" for b in BAHASA) + ' (via api.alquran.cloud)\n'
        '• Kaligrafi hidup & latar: galeri NFT Muslim AXTO — https://axto.io/muslim/\n'
        '• Huruf: Amiri Quran (SIL Open Font License)\n\n'
        'Terjemah adalah usaha memahami makna, bukan pengganti Al-Qur\'an. Narasi dibuat dengan suara sintetis; ayat dibacakan oleh qari.\n\n'
        "#AlQuran #NurAlQuran #TilawahQuran #TerjemahQuran #Quran"
    )


TAGS = ["Al-Qur'an", 'Quran', 'tilawah', 'terjemah Al-Quran', 'Quran translation', 'mushaf Madinah', 'Alafasy',
        'Quran Indonesia', 'Quran English', 'Quran Urdu', 'Kuran meali', 'Coran français', "Nur Al-Qur'an", 'AXTO']
