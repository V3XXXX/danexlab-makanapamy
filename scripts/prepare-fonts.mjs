// Copies self-hosted WOFF2 font subsets and licence texts from Fontsource packages.
// Run with: npm run prepare:fonts
import { copyFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// WOFF2 files live in src/assets/fonts so Vite fingerprints them and emits relative URLs
// that work under any GitHub Pages subpath. Licence texts stay in public/fonts/licenses.
const out = path.join(root, 'src', 'assets', 'fonts');
const licences = path.join(root, 'public', 'fonts', 'licenses');

const files = [
  ['node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2', 'space-grotesk-latin-wght-normal.woff2'],
  ['node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2', 'plus-jakarta-sans-latin-wght-normal.woff2'],
  ['node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-italic.woff2', 'plus-jakarta-sans-latin-wght-italic.woff2'],
  ['node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2', 'ibm-plex-mono-latin-400-normal.woff2'],
  ['node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2', 'ibm-plex-mono-latin-500-normal.woff2'],
  ['node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2', 'ibm-plex-mono-latin-600-normal.woff2'],
  ['node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-italic.woff2', 'ibm-plex-mono-latin-400-italic.woff2'],
];

const licencesToCopy = [
  ['node_modules/@fontsource-variable/space-grotesk/LICENSE', 'Space-Grotesk-OFL.txt'],
  ['node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE', 'Plus-Jakarta-Sans-OFL.txt'],
  ['node_modules/@fontsource/ibm-plex-mono/LICENSE', 'IBM-Plex-Mono-OFL.txt'],
];

await mkdir(out, { recursive: true });
await mkdir(licences, { recursive: true });
for (const [from, to] of files) {
  await access(path.join(root, from));
  await copyFile(path.join(root, from), path.join(out, to));
  console.log(`font  ${to}`);
}
for (const [from, to] of licencesToCopy) {
  await copyFile(path.join(root, from), path.join(licences, to));
  console.log(`ofl   ${to}`);
}
console.log('Fonts ready in src/assets/fonts (+ licences in public/fonts/licenses)');
