// Curated source list for the MakanApaMY catalogue.
// `node scripts/build-catalogue.mjs` turns this into src/data/foods.json.
// Prices are deliberately coarse, clearly-labelled estimates in MYR (street/kedai level), not verified menu prices.
// Dietary tags describe typical ingredients, never certification.
// `wiki` is verified by scripts/verify-sources.mjs; missing pages fall back to a Wikipedia search link.
import { NASI } from './catalogue/01-nasi.mjs';
import { MI } from './catalogue/02-mi.mjs';
import { ROTI_INDIA } from './catalogue/03-roti-india.mjs';
import { LAUK } from './catalogue/04-lauk.mjs';
import { BORNEO } from './catalogue/05-sabah-sarawak.mjs';
import { SNEK_KUIH } from './catalogue/06-snek-kuih.mjs';
import { MINUMAN } from './catalogue/07-minuman.mjs';
import { ANTARABANGSA } from './catalogue/08-antarabangsa.mjs';

export { STATES } from './catalogue/helpers.mjs';

export const DISHES = [...NASI, ...MI, ...ROTI_INDIA, ...LAUK, ...BORNEO, ...SNEK_KUIH, ...MINUMAN, ...ANTARABANGSA];
