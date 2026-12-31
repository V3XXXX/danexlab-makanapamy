// Dev helper: builds labelled contact sheets from fetched food photos for visual QA.
// Usage: node scripts/contact-sheet.mjs [outDir]
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foodDir = path.join(root, 'public', 'food');
const outDir = path.join(root, process.argv[2] || 'docs_dev/_review');
const credits = JSON.parse(await readFile(path.join(foodDir, '_credits.json'), 'utf8'));
const files = (await readdir(foodDir)).filter((f) => f.endsWith('.webp')).sort();

const COLS = 4;
const ROWS = 5;
const TW = 320;
const TH = 240;
const LABEL = 28;
const PER = COLS * ROWS;
await mkdir(outDir, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let sheetNo = 0;
for (let i = 0; i < files.length; i += PER) {
  sheetNo += 1;
  const slice = files.slice(i, i + PER);
  const W = COLS * TW;
  const H = Math.ceil(slice.length / COLS) * (TH + LABEL);
  const composites = [];
  for (let j = 0; j < slice.length; j++) {
    const id = slice[j].replace(/\.webp$/, '');
    const col = j % COLS;
    const row = Math.floor(j / COLS);
    const x = col * TW;
    const y = row * (TH + LABEL);
    const img = await sharp(path.join(foodDir, slice[j])).resize(TW, TH, { fit: 'cover' }).jpeg({ quality: 72 }).toBuffer();
    composites.push({ input: img, left: x, top: y });
    const title = credits[id]?.title ? credits[id].title.replace(/^File:/, '').slice(0, 38) : '';
    const svg = Buffer.from(
      `<svg width="${TW}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg">` +
        `<rect width="100%" height="100%" fill="#141613"/>` +
        `<text x="8" y="19" font-family="Arial" font-size="15" font-weight="bold" fill="#D4FA45">${esc(id)}</text>` +
        `<text x="${TW - 8}" y="19" text-anchor="end" font-family="Arial" font-size="11" fill="#F5F2E9">${esc(title)}</text>` +
        `</svg>`,
    );
    composites.push({ input: svg, left: x, top: y + TH });
  }
  const out = path.join(outDir, `contact-${sheetNo}.jpg`);
  await sharp({ create: { width: W, height: H, channels: 3, background: '#141613' } })
    .composite(composites)
    .jpeg({ quality: 76 })
    .toFile(out);
  console.log(path.relative(root, out), slice.length, 'images');
}
await writeFile(path.join(outDir, 'index.txt'), files.join('\n'));
