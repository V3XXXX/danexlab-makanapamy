// Runs Lighthouse (mobile, simulated throttling) against the production build served at the
// GitHub Pages subpath. Three scenarios are measured:
//   fresh-home       first paint for a new visitor (onboarding gate, empty LocalStorage)
//   returning-home   `/` for a returning user (seeded onboarding, location, preference)
//   returning-nearby `/berdekatan` for a returning user (seeded profile)
// Seeding is done through the Chrome DevTools Protocol before Lighthouse navigates, and
// `disableStorageReset` keeps that seeded LocalStorage for the measured navigation. This does
// not modify the production app. Reports are written to docs_dev/lighthouse/ (gitignored).
// Usage: node scripts/lighthouse.mjs [--no-build] [--scenario fresh-home|returning-home|returning-nearby]
/* global window */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { chromium } from '@playwright/test';
import { startSubpathServer } from './serve-subpath.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.LIGHTHOUSE_PORT || 4188);
const CHROME_CANDIDATES = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));

const STORAGE_PREFIX = 'danex.makanapamy.v1.';
const RETURNING_PROFILE = {
  'onboarding.v2': { completed: true, version: 2, completedAt: 1_700_000_000_000 },
  'dietaryPreference.v2': 'halal',
  'allowReportedHalal.v2': true,
  'location.v2': {
    source: 'manual', label: 'Kuala Lumpur', lat: 3.14, lon: 101.69,
    state: 'kuala_lumpur', locationId: 'kuala-lumpur', savedAt: 1_700_000_000_000,
  },
};

const SCENARIOS = [
  { id: 'fresh-home', hash: '#/', seeded: false },
  { id: 'returning-home', hash: '#/', seeded: true },
  { id: 'returning-nearby', hash: '#/berdekatan', seeded: true },
];
const requested = (() => {
  const index = process.argv.indexOf('--scenario');
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1].split(',');
  return SCENARIOS.map((scenario) => scenario.id);
})();
const selected = SCENARIOS.filter((scenario) => requested.includes(scenario.id));
if (selected.length === 0) {
  console.error(`Unknown scenario. Choose from: ${SCENARIOS.map((scenario) => scenario.id).join(', ')}`);
  process.exit(1);
}

if (!process.argv.includes('--no-build')) {
  console.log('Building production bundle before Lighthouse…');
  const build = spawnSync('npm run build', { cwd: root, shell: true, stdio: 'inherit' });
  if (build.status !== 0) {
    console.error('npm run build failed; Lighthouse was not run.');
    process.exit(build.status ?? 1);
  }
}

const server = await startSubpathServer({ port });
const outDir = path.join(root, 'docs_dev', 'lighthouse');
await mkdir(outDir, { recursive: true });
const summaryPath = path.join(outDir, 'summary.json');
const summary = existsSync(summaryPath)
  ? JSON.parse(await readFile(summaryPath, 'utf8'))
  : { scenarios: {} };
summary.scenarios = summary.scenarios || {};

async function seedProfile(chromePort, targetUrl) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${chromePort}`);
  try {
    const context = browser.contexts()[0];
    if (!context) throw new Error('No Chrome context available over CDP for seeding');
    const page = await context.newPage();
    // Navigate to the origin first so localStorage is writable for it; the app may show
    // onboarding, which is fine because we overwrite the keys right after.
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.evaluate(({ prefix, values }) => {
      for (const [key, value] of Object.entries(values)) {
        window.localStorage.setItem(prefix + key, JSON.stringify(value));
      }
    }, { prefix: STORAGE_PREFIX, values: RETURNING_PROFILE });
    const stored = await page.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)), STORAGE_PREFIX);
    if (!stored.includes(`${STORAGE_PREFIX}onboarding.v2`)) throw new Error('Seeding LocalStorage failed');
    await page.close();
  } finally {
    await browser.close().catch(() => undefined);
  }
}

async function stopChrome(instance) {
  if (!instance) return;
  try {
    await instance.kill();
  } catch {
    // Chrome may already have exited.
  }
}

let chrome;
try {
  for (const scenario of selected) {
    const url = `${server.url}${scenario.hash}`;
    chrome = await chromeLauncher.launch({
      chromePath,
      chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    });
    if (scenario.seeded) {
      await seedProfile(chrome.port, `${server.url}#/`);
      // Let the seeded page settle and ensure no in-flight request from seeding interferes.
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    const flags = {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      formFactor: 'mobile',
      screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
      throttlingMethod: 'simulate',
      locale: 'ms-MY',
      disableStorageReset: scenario.seeded,
      maxWaitForLoad: 60_000,
    };
    console.log(`\nRunning Lighthouse (mobile, ${scenario.id}) against ${url}${scenario.seeded ? ' [seeded returning profile]' : ' [fresh profile]'} …`);
    const runnerResult = await lighthouse(url, flags);
    if (!runnerResult || !runnerResult.lhr) throw new Error('Lighthouse returned no result');
    const { lhr } = runnerResult;

    await writeFile(path.join(outDir, `lighthouse-${scenario.id}.json`), JSON.stringify(lhr, null, 2), 'utf8');
    if (runnerResult.report) {
      await writeFile(path.join(outDir, `lighthouse-${scenario.id}.html`), runnerResult.report, 'utf8').catch(() => undefined);
    }

    console.log(`Lighthouse report [${scenario.id}] for ${lhr.finalDisplayedUrl || url}`);
    const row = {
      url,
      finalUrl: lhr.finalDisplayedUrl || url,
      seed: scenario.seeded ? 'returning profile (onboarding complete, halal preference, Kuala Lumpur)' : 'none (fresh visit)',
      fetchedAt: new Date().toISOString(),
      lighthouseVersion: lhr.lighthouseVersion,
      categories: {},
      metrics: {},
    };
    for (const [key, category] of Object.entries(lhr.categories)) {
      const score = category.score == null ? null : Math.round(category.score * 100);
      row.categories[key] = score;
      console.log(`  ${category.title}: ${score ?? 'n/a'}`);
    }
    for (const auditId of ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index']) {
      const audit = lhr.audits[auditId];
      if (audit) {
        row.metrics[auditId] = { displayValue: audit.displayValue, numericValue: audit.numericValue, score: audit.score };
        console.log(`  ${audit.title}: ${audit.displayValue} (score ${audit.score == null ? 'n/a' : Math.round(audit.score * 100)})`);
      }
    }
    const failed = Object.values(lhr.categories)
      .flatMap((category) => (category.auditRefs || []).filter((ref) => ref.weight > 0).map((ref) => lhr.audits[ref.id]))
      .filter((audit) => audit && audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== 'informative')
      .map((audit) => `${audit.id}: ${audit.title} (${audit.displayValue ?? audit.score})`);
    if (failed.length > 0) {
      row.weightedBelow100 = [...new Set(failed)].slice(0, 14);
      console.log('  Weighted audits below 100:');
      for (const line of row.weightedBelow100) console.log(`    - ${line}`);
    }
    summary.scenarios[scenario.id] = row;
    summary.generatedAt = new Date().toISOString();
    await writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf8');

    await stopChrome(chrome);
    chrome = undefined;
  }
} finally {
  await stopChrome(chrome);
  await server.close();
}
