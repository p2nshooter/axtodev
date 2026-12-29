/**
 * Alamat halaman mengikuti bahasa pembaca, sampai ke setiap katanya (pemilik, 29 Des 2026: „Jgn lupa setiap link jg d translate
 * sesuai bahasanya, jgn link make bahasa indonesia, di semua situs jg sama, link di translate mengikuti bahasa yg d pilih“).
 *
 * Di seluruh kode alamat ditulis dalam bentuk Indonesianya (/berita/…, /topik/…, /tentang): al() menerjemahkannya saat ditampilkan,
 * indo() mengembalikan alamat yang diminta pembaca. Berita dalam bahasa lain memakai judul bahasanya dan delapan huruf sidik (kode)
 * yang sama di semua bahasa, jadi tautannya tidak putus walau judulnya disunting. Alamat bentuk lama dialihkan selamanya (index.js).
 *   /berita/angin-kencang-di-pantai-utara · /en/news/strong-winds-on-the-north-coast-4k2m9xq1 · /zh/新闻/北部海岸强风-4k2m9xq1
 */
import { slugify } from './alat.js';
import { KODE } from './bahasa.js';
import { KANAL, namaKanal, namaPenulis } from './kanal.js';

/** Kata tetap di alamat: [Inggris, Mandarin, Spanyol, Arab, Hindi]. Yang sudah tayang jangan diganti: mesin pencari menyimpannya. */
const KATA = {
  berita: ['news', '新闻', 'noticias', 'أخبار', 'समाचार'], topik: ['topics', '话题', 'temas', 'مواضيع', 'विषय'], penulis: ['authors', '作者', 'autores', 'المحررون', 'लेखक'],
  indeks: ['news-index', '新闻目录', 'indice-de-noticias', 'فهرس-الأخبار', 'समाचार-सूची'], video: ['videos', '视频', 'videos', 'فيديو', 'वीडियो'], terpopuler: ['most-read', '热门阅读', 'mas-leidas', 'الأكثر-قراءة', 'सबसे-ज़्यादा-पढ़ी-गई'],
  'info-bahari': ['sea-info', '海洋信息', 'info-del-mar', 'معلومات-البحر', 'समुद्री-जानकारी'], 'info-harian': ['daily-info', '每日信息', 'info-diaria', 'معلومات-يومية', 'दैनिक-जानकारी'], cari: ['search', '搜索', 'buscar', 'بحث', 'खोजें'],
  galeri: ['gallery', '图库', 'galeria', 'معرض-الصور', 'गैलरी'], aplikasi: ['app', '应用', 'aplicacion', 'التطبيق', 'ऐप'], tersimpan: ['for-you', '为您推荐', 'para-usted', 'لك', 'आपके-लिए'],
  dunia: ['world-regions', '全球地区', 'mundo-por-regiones', 'مناطق-العالم', 'दुनिया-के-क्षेत्र'],
  rangkuman: ['briefing', '今日要闻', 'resumen', 'الموجز', 'सारांश'], lapor: ['send-a-story', '投稿', 'enviar-una-noticia', 'أرسل-خبرا', 'खबर-भेजें'], kiriman: ['submission', '来稿状态', 'estado-del-envio', 'حالة-الرسالة', 'भेजी-गई-सामग्री'], karya: ['art', '艺术品', 'obras', 'أعمال-فنية', 'कलाकृतियाँ'],
  tentang: ['about-us', '关于我们', 'quienes-somos', 'من-نحن', 'हमारे-बारे-में'], redaksi: ['newsroom', '编辑部', 'redaccion', 'هيئة-التحرير', 'संपादकीय'], kontak: ['contact', '联系我们', 'contacto', 'اتصل-بنا', 'संपर्क'],
  'pedoman-media-siber': ['cyber-media-guidelines', '网络媒体准则', 'directrices-para-medios-digitales', 'إرشادات-الإعلام-الرقمي', 'डिजिटल-मीडिया-दिशानिर्देश'], koreksi: ['corrections', '更正与答复权', 'correcciones', 'التصحيح-وحق-الرد', 'सुधार'],
  'kecerdasan-buatan': ['how-we-use-ai', '我们如何使用人工智能', 'como-usamos-la-ia', 'كيف-نستخدم-الذكاء-الاصطناعي', 'हम-ai-का-उपयोग-कैसे-करते-हैं'], disclaimer: ['disclaimer', '免责声明', 'aviso-legal', 'إخلاء-المسؤولية', 'अस्वीकरण'],
  syarat: ['terms-of-use', '使用条款', 'condiciones-de-uso', 'شروط-الاستخدام', 'उपयोग-की-शर्तें'], privasi: ['privacy-policy', '隐私政策', 'politica-de-privacidad', 'سياسة-الخصوصية', 'गोपनीयता-नीति'],
};
/** Kawasan dunia (kawasan.js), kata kedua di alamat /dunia/…. */
const WILAYAH = { asia: ['asia', '亚洲', 'asia', 'آسيا', 'एशिया'], 'timur-tengah': ['middle-east', '中东', 'oriente-medio', 'الشرق-الأوسط', 'मध्य-पूर्व'], eropa: ['europe', '欧洲', 'europa', 'أوروبا', 'यूरोप'], amerika: ['americas', '美洲', 'america', 'الأمريكتان', 'अमेरिका-महाद्वीप'], afrika: ['africa', '非洲', 'africa', 'أفريقيا', 'अफ़्रीका'], oseania: ['oceania', '大洋洲', 'oceania', 'أوقيانوسيا', 'ओशिनिया'] };
/** Jangkar di dalam halaman; id elemennya ditulis dengan jk(). */
const JANGKAR = { gempa: ['earthquakes', '地震', 'terremotos', 'الزلازل', 'भूकंप'], peringatan: ['warnings', '预警', 'alertas', 'التحذيرات', 'चेतावनी'], jajak: ['poll', '投票', 'encuesta', 'استطلاع', 'मतदान'], komentar: ['comments', '评论', 'comentarios', 'التعليقات', 'टिप्पणियाँ'], ralat: ['corrections-log', '更正记录', 'registro-de-correcciones', 'سجل-التصحيحات', 'सुधार-सूची'] };
const NO = Object.fromEntries(KODE.map((k) => [k, ['en', 'zh', 'es', 'ar', 'hi'].indexOf(k)])), baku = (x) => x.normalize('NFC');
for (const l of [...Object.values(KATA), ...Object.values(JANGKAR), ...Object.values(WILAYAH)]) l.forEach((x, i) => { l[i] = baku(x); });
const DARI = Object.fromEntries(KODE.map((k) => [k, new Map(Object.entries(KATA).map(([id, l]) => [l[NO[k]], id]))]));
const wilayahDari = (bs, x) => Object.keys(WILAYAH).find((k) => k === x || WILAYAH[k][NO[bs]] === x) || x;
export const kata = (k, bs) => (bs ? KATA[k][NO[bs]] : k);
export const jk = (k, bs) => (bs ? JANGKAR[k][NO[bs]] : k);
export const URUTAN = KODE.map((k) => [k, KATA.berita[NO[k]]]);

/* ── dua alat berikut juga disisipkan ke situs.js (buat.mjs), jadi tidak boleh memakai apa pun dari luar dirinya ── */
/** Judul menjadi potongan alamat dalam aksaranya sendiri; dipotong di batas kata. */
export const slugU = (s, bs) => { const n = { zh: 32, ar: 52, hi: 52 }[bs] || 70, t = String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u0652\u0670\u200b-\u200f'’ʼ]/g, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''); if (t.length <= n) return t; const x = t.slice(0, n + 1), i = x.lastIndexOf('-'); return x.slice(0, i > n / 2 ? i : n); };
/** Sidik pendek sebuah berita dari alamat Indonesianya: tetap sama selamanya dan di semua bahasa. */
export const kode = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0').slice(-8); };

/* ── kanal dan halaman buatan redaksi: katanya mengikuti nama di portal ── */
let cfg = {}, peta = {}, ingat = new Map();
export function aturAlamat(c) { if (c.cats === cfg.cats && c.kanal_info === cfg.kanal_info && c.hal === cfg.hal) return; cfg = c; peta = {}; ingat = new Map(); }
function petaKanal(bs) {
  if (peta[bs]) return peta[bs];
  const ke = new Map(), dari = new Map(), pakai = (id, nama) => { let x = slugU(nama || '', bs) || id; if (DARI[bs].has(x) || dari.has(x)) x = id; ke.set(id, x); dari.set(x, id); };
  for (const c of cfg.cats || []) pakai(slugify(c), namaKanal(slugify(c), c, bs));
  for (const x of cfg.hal || []) pakai(x[0], bs === 'en' ? x[2] : '');
  // nama bawaan tetap dikenali sesudah redaksi menggantinya
  for (const id of ke.keys()) { const x = KANAL[id] && slugU(bs === 'en' ? KANAL[id][0] : '', bs); if (x && !dari.has(x)) dari.set(x, id); }
  return (peta[bs] = { ke, dari });
}
const PENULIS = ['Redaksi', 'Redaksi AI'], penulisKe = (bs, s) => { const n = PENULIS.find((x) => slugify(x) === s); return n ? slugU(namaPenulis(n, bs), bs) : s; }, penulisDari = (bs, s) => { const n = PENULIS.find((x) => slugU(namaPenulis(x, bs), bs) === s); return n ? slugify(n) : s; };

/** Alamat satu berita; judul = judulnya dalam bahasa itu. Tanpa judul alamatnya tetap benar dan dialihkan ke bentuk lengkapnya. */
export const alBerita = (bs, slug, judul) => (bs ? encodeURI(`/${bs}/${kata('berita', bs)}/${[slugU(judul || '', bs), kode(slug)].filter(Boolean).join('-')}`) : `/berita/${slug}`);
export const alTopik = (bs, s, nama) => (bs ? encodeURI(`/${bs}/${kata('topik', bs)}/${slugU(nama || '', bs) || s}`) : `/topik/${s}`);
/** Alamat halaman yang sama dalam bahasa lain: bs = '' (Indonesia, tanpa awalan), en, zh, es, ar, atau hi. */
export function al(bs, j) {
  if (!bs) return j;
  const k = `${bs}${j}`; let r = ingat.get(k); if (r) return r;
  const [, jalan, tanya, jangkar] = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(j), [, a, b] = jalan.split('/'), ekor = (tanya || '').replace(/([?&])hal=/, '$1page=') + (jangkar ? encodeURI(`#${JANGKAR[jangkar.slice(1)]?.[NO[bs]] || jangkar.slice(1)}`) : '');
  if (jalan === '/') r = `/${bs}`;
  else if (jalan.includes('.')) { const f = /^\/feed\/([\w-]+)\.xml$/.exec(jalan); r = f ? encodeURI(`/${bs}/feed/${petaKanal(bs).ke.get(f[1]) || f[1]}.xml`) : `/${bs}${jalan}`; } else if (a === 'berita' && b) r = alBerita(bs, b);
  else if (a === 'topik' && b) r = alTopik(bs, b);
  else r = encodeURI(`/${bs}/${KATA[a]?.[NO[bs]] || petaKanal(bs).ke.get(a) || a}${b ? `/${a === 'penulis' ? penulisKe(bs, b) : a === 'dunia' ? WILAYAH[b]?.[NO[bs]] || b : b}` : ''}`);
  r += ekor; if (ingat.size > 3000) ingat.clear(); ingat.set(k, r); return r;
}
/** Alamat dari teks redaksi atau catatan lama, apa pun awalan bahasanya, menjadi bentuk Indonesianya. */
export const lepas = (l) => l.replace(/^\/(?:en|zh|es|ar|hi)(?=\/|$)/, '') || '/';
/** Bentuk baku sebuah alamat, supaya %e6 dan %E6 dianggap sama. */
export const bakukan = (p) => { try { return encodeURI(baku(decodeURI(p))); } catch { return p; } };
/**
 * Alamat yang diminta (sudah tanpa awalan bahasa) kembali ke bentuk Indonesianya: { j }, ditambah kode (berita) atau topik (nama topik
 * dalam bahasa itu) yang masih harus dicari. Kata Indonesia tetap dikenali supaya tautan lama tidak mati. null = alamatnya rusak.
 */
export function indo(bs, p) {
  let x; try { x = baku(decodeURI(p)); } catch { return null; }
  if (x === '/' || !bs) return { j: x };
  const kanal = (s) => petaKanal(bs).dari.get(s) || s;
  if (x.includes('.')) { const f = /^\/feed\/([^/]+)\.xml$/.exec(x); return { j: f ? `/feed/${kanal(f[1])}.xml` : x }; }
  const [, a, b, ...sisa] = x.split('/'); if (sisa.length) return { j: x };
  const w = DARI[bs].get(a) || (KATA[a] ? a : kanal(a)); if (b === undefined) return { j: `/${w}` };
  if (w === 'berita' && a !== 'berita') return { j: `/berita/${b}`, kode: (/(?:^|-)([0-9a-z]{8})$/.exec(b) || [])[1] || '-' };
  if (w === 'topik' && a !== 'topik') return { j: `/topik/${b}`, topik: b };
  return { j: `/${w}/${w === 'penulis' ? penulisDari(bs, b) : w === 'dunia' ? wilayahDari(bs, b) : b}` };
}
