// Halaman Facebook yang cocok untuk setiap berita, memakai aturan topik yang sama dengan situs: node halaman.mjs < berita.json
import { readFileSync } from 'node:fs';
import { halamanUntuk } from '../portal-berita/src/topik-fb.js';
process.stdout.write(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map((x) => halamanUntuk({ ...x, tg: x.tg || [] }))));
