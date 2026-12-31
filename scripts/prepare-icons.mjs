// Rasterises original DanexLab brand SVGs into PWA/app icons with Sharp.
// Run with: npm run prepare:icons
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const icons = path.join(pub, 'icons');
await mkdir(icons, { recursive: true });

const iconSvg = await readFile(path.join(pub, 'brand', 'icon-source.svg'));
const maskSvg = await readFile(path.join(pub, 'brand', 'maskable-source.svg'));

const jobs = [
  [iconSvg, 192, path.join(icons, 'icon-192.png')],
  [iconSvg, 512, path.join(icons, 'icon-512.png')],
  [iconSvg, 32, path.join(pub, 'favicon-32.png')],
  [maskSvg, 512, path.join(icons, 'maskable-512.png')],
  [maskSvg, 180, path.join(pub, 'apple-touch-icon.png')],
];

for (const [svg, size, out] of jobs) {
  await sharp(svg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(out);
  console.log(`icon  ${path.relative(root, out)} (${size}px)`);
}
