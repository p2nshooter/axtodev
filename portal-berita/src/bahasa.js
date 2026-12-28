import { KAMUS, URUT } from './kamus.js';

/** Enam bahasa situs: ['' = Indonesia, alamat tanpa awalan] → [kode hreflang, nama, og:locale]. */
export const BAHASA = { '': ['id', 'Indonesia', 'id_ID'], en: ['en', 'English', 'en_US'], zh: ['zh', '中文', 'zh_CN'], es: ['es', 'Español', 'es_ES'], ar: ['ar', 'العربية', 'ar_AR'], hi: ['hi', 'हिन्दी', 'hi_IN'] };
export const KODE = Object.keys(BAHASA).filter(Boolean);
/** Teks tanpa padanan memakai Inggris; uji/uji.mjs memastikan tidak ada satu pun yang tersisa. */
const kurang = (en) => { globalThis.__kurang?.add(en); return en; };
/** Padanan teks Inggris dalam satu bahasa, atau undefined. */
export const padan = (bs, en) => (bs === 'en' ? en : KAMUS[en]?.[URUT[bs]]);
/** Pilih teks antarmuka: Indonesia, Inggris, atau padanan teks Inggrisnya di KAMUS. {nama} diisi dari argumen ketiga. */
export const pl = (bs) => (id, en, isi) => { const s = !bs ? id : bs === 'en' ? en : KAMUS[en]?.[URUT[bs]] || kurang(en); return isi ? s.replace(/\{(\w+)\}/g, (_, k) => isi[k] ?? '') : s; };
