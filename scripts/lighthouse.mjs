// Runs Lighthouse (mobile, simulated throttling) against the production build served at the
// GitHub Pages subpath. Reports are written to docs_dev/lighthouse/ (gitignored); scores are
// recorded honestly in docs/QA_REPORT.md. Usage: node scripts/lighthouse.mjs [--no-build]
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { startSubpathServer } from './serve-subpath.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.LIGHTHOUSE_PORT || 4188);
const extraHash = process.env.LIGHTHOUSE_HASH || '';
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

if (!process.argv.includes('--no-build')) {
  console.log('Building production bundle before Lighthouse…');
  const build = spawnSync('npm run build', { cwd: root, shell: true, stdio: 'inherit' });
  if (build.status !== 0) {
    console.error('npm run build failed; Lighthouse was not run.');
    process.exit(build.status ?? 1);
  }
}

const server = await startSubpathServer({ port });
const url = `${server.url}${extraHash}`;
let chrome;
try {
  chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const flags = {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    formFactor: 'mobile',
    screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    throttlingMethod: 'simulate',
    locale: 'ms-MY',
  };
  console.log(`Running Lighthouse (mobile) against ${url} …`);
  const runnerResult = await lighthouse(url, flags);
  if (!runnerResult || !runnerResult.lhr) throw new Error('Lighthouse returned no result');
  const { lhr } = runnerResult;

  const outDir = path.join(root, 'docs_dev', 'lighthouse');
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'lighthouse-mobile.json'), JSON.stringify(lhr, null, 2), 'utf8');
  await writeFile(path.join(outDir, 'lighthouse-mobile.html'), runnerResult.report, 'utf8').catch(() => undefined);

  console.log(`Lighthouse mobile report for ${lhr.finalDisplayedUrl || url}`);
  const summary = { url, fetchedAt: new Date().toISOString(), lighthouseVersion: lhr.lighthouseVersion, categories: {}, metrics: {} };
  for (const [key, category] of Object.entries(lhr.categories)) {
    const score = category.score == null ? null : Math.round(category.score * 100);
    summary.categories[key] = score;
    console.log(`  ${category.title}: ${score ?? 'n/a'}`);
  }
  for (const auditId of ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index']) {
    const audit = lhr.audits[auditId];
    if (audit) {
      summary.metrics[auditId] = { displayValue: audit.displayValue, numericValue: audit.numericValue, score: audit.score };
      console.log(`  ${audit.title}: ${audit.displayValue} (score ${audit.score == null ? 'n/a' : Math.round(audit.score * 100)})`);
    }
  }
  const failed = Object.values(lhr.categories)
    .flatMap((category) => (category.auditRefs || []).filter((ref) => ref.weight > 0).map((ref) => lhr.audits[ref.id]))
    .filter((audit) => audit && audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== 'informative')
    .map((audit) => `${audit.id}: ${audit.title} (${audit.displayValue ?? audit.score})`);
  if (failed.length > 0) {
    console.log('  Weighted audits below 100:');
    for (const line of [...new Set(failed)].slice(0, 14)) console.log(`    - ${line}`);
  }
  await writeFile(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');
} finally {
  if (chrome) {
    try {
      await chrome.kill();
    } catch {
      // Chrome may already have exited.
    }
  }
  await server.close();
}
