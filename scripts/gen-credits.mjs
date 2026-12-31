// Generates docs/CREDITS.md from src/data/foods.json so attribution always matches the shipped catalogue.
// Run with: node scripts/gen-credits.mjs
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
const FALLBACK = 'food/fallback.svg';

const photos = foods.filter((food) => food.image !== FALLBACK).sort((a, b) => a.nameMs.localeCompare(b.nameMs, 'ms'));
const fallbacks = foods.filter((food) => food.image === FALLBACK).sort((a, b) => a.nameMs.localeCompare(b.nameMs, 'ms'));

const esc = (value) => String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

const lines = [];
lines.push('# Food photo credits / Kredit foto makanan');
lines.push('');
lines.push(
  'Every food photo in MakanApaMY comes from [Wikimedia Commons](https://commons.wikimedia.org/) under a free licence ' +
    '(CC0, public domain, CC BY or CC BY-SA). This file is generated from `src/data/foods.json` by `npm run gen:credits` — ' +
    'the same author, licence and source are shown inside the app on each dish and on the About page.',
);
lines.push('');
lines.push(
  'Dishes without a suitable freely licensed photo use the original neutral illustration `public/food/fallback.svg` ' +
    '(by DanexLab, project licence MIT) instead of an unlicensed image.',
);
lines.push('');
lines.push('Some photos are illustrative: a freely licensed picture of the same dish may show a regional variation or ' +
  'be photographed outside Malaysia. The Wikimedia Commons file page linked in each row is the authoritative source for the image.');
lines.push('');
lines.push(`## Summary`);
lines.push('');
lines.push(`- Total dishes: **${foods.length}**`);
lines.push(`- Dishes with a Wikimedia Commons photo: **${photos.length}**`);
lines.push(`- Dishes using the original fallback illustration: **${fallbacks.length}**`);
lines.push('');
lines.push('## Photos on Wikimedia Commons');
lines.push('');
lines.push('| # | Dish | Author | Licence | Source |');
lines.push('| --- | --- | --- | --- | --- |');
photos.forEach((food, index) => {
  const credit = food.imageCredit;
  lines.push(
    `| ${index + 1} | ${esc(food.nameMs)} (*${esc(food.nameEn)}*) | ${esc(credit.author)} | ` +
      `[${esc(credit.license)}](${credit.licenseUrl}) | [Wikimedia Commons file page](${credit.sourceUrl}) |`,
  );
});
lines.push('');
lines.push('## Original fallback illustration');
lines.push('');
lines.push(
  'The following dishes use `public/food/fallback.svg` — an original neutral bowl illustration created for DanexLab ' +
    'and released under the project MIT licence. No third-party attribution is required.',
);
lines.push('');
for (const food of fallbacks) {
  lines.push(`- ${esc(food.nameMs)} — ${esc(food.nameEn)} (\`${food.id}\`)`);
}
lines.push('');
lines.push('## Reusing or replacing a photo');
lines.push('');
lines.push(
  '- Keep the author, licence and source URL when adding or replacing a photo.\n' +
    '- Accepted licences: CC0, public domain, CC BY, CC BY-SA. Never add NC, ND, "all rights reserved" or unlicensed images.\n' +
    '- Run `npm run audit:images` and `npm run audit:data` after changing any image or credit.\n' +
    '- CC BY-SA images remain under their original licence; the ShareAlike condition applies to adaptations of those photos.',
);
lines.push('');

await writeFile(path.join(root, 'docs', 'CREDITS.md'), `${lines.join('\n')}`, 'utf8');
console.log(`docs/CREDITS.md written: ${photos.length} photo credits, ${fallbacks.length} fallback dishes`);
