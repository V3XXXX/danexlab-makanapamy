// Pre-release repository audit: credentials, private data, machine paths, agent config, community files,
// licence/attribution documents, social preview dimensions and git hygiene.
// Run with: node scripts/audit-repo.mjs
import { readFile, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (message) => errors.push(message);
const exists = (file) => stat(path.join(root, file)).then((info) => info.isFile()).catch(() => false);

const TEXT_EXT = new Set([
  '.md', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.html', '.css', '.yml', '.yaml', '.txt',
  '.svg', '.toml', '.webmanifest', '.example', '.xml', '.sh', '.ps1',
]);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results', 'docs_dev', '.lighthouseci']);

async function walk(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      await walk(path.join(dir, entry.name), out);
    } else if (entry.isFile()) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

const files = await walk(root);
const rel = (file) => path.relative(root, file).replace(/\\/g, '/');

// ── 1. No .env files ──────────────────────────────────────────────────────────
for (const file of files) {
  const base = path.basename(file);
  if (/^\.env(\.|$)/.test(base) || base === '.env') fail(`environment file must not be in the repository: ${rel(file)}`);
}

// ── 2. Secret / credential patterns ──────────────────────────────────────────
const sep = String.fromCharCode(92);
const SECRET_PATTERNS = [
  ['OpenAI-style key', new RegExp('s' + 'k-[A-Za-z0-9_-]{20,}')],
  ['GitHub classic token', new RegExp('gh' + 'p_[A-Za-z0-9]{20,}')],
  ['GitHub fine-grained token', new RegExp('github' + '_pat_[A-Za-z0-9_]{20,}')],
  ['AWS access key id', new RegExp('AK' + 'IA[0-9A-Z]{16}')],
  ['Slack token', new RegExp('xo' + 'x[baprs]-[A-Za-z0-9-]{10,}')],
  ['Google API key', new RegExp('AI' + 'za[0-9A-Za-z_-]{30,}')],
  ['private key block', new RegExp('-----BEGIN ' + '(?:[A-Z]+ )*PRIVATE KEY-----')],
  ['bearer token', new RegExp('Authori' + 'zation:\\s*Bearer\\s+[A-Za-z0-9._-]{10,}')],
  ['hard-coded password', new RegExp('(?:pass' + 'word|passwd|pwd)\\s*[:=]\\s*["\'][^"\']{6,}["\']', 'i')],
];
const MACHINE_PATH = new RegExp(
  `[A-Za-z]:${sep}${sep}Users${sep}${sep}[A-Za-z0-9._-]+|/${'Users'}/[A-Za-z0-9._-]+|/${'home'}/[A-Za-z0-9._-]+`,
);
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

let scanned = 0;
for (const file of files) {
  const name = rel(file);
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file);
  if (base === 'package-lock.json') continue; // registry metadata only; not app text
  if (!TEXT_EXT.has(ext) && base !== '.gitignore' && base !== '.nojekyll' && base !== 'LICENSE') continue;
  const info = await stat(file);
  if (info.size > 2 * 1024 * 1024) continue;
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    continue;
  }
  scanned += 1;
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    for (const [label, pattern] of SECRET_PATTERNS) {
      if (pattern.test(line)) fail(`${name}:${index + 1}: possible secret (${label})`);
    }
    if (MACHINE_PATH.test(line)) fail(`${name}:${index + 1}: machine-specific absolute path`);
    if (EMAIL.test(line) && !line.includes('@supports') && !/^\s*@/.test(line)) {
      // Allow scoped npm package names like @scope/pkg (no dot in TLD position), but flag real email addresses.
      const email = line.match(EMAIL)[0];
      if (!/\.(png|jpe?g|webp|svg|woff2?|tsx?|jsx?|mjs|json|md|css|html|yml|yaml)$/i.test(email)) {
        fail(`${name}:${index + 1}: personal email address found (${email}) — use GitHub issues for contact`);
      }
    }
  }
}

// ── 3. Required public-facing files ──────────────────────────────────────────
const REQUIRED = [
  'LICENSE', 'README.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', 'ROADMAP.md',
  'BRANDING.md', 'THIRD_PARTY_NOTICES.md', 'AGENTS.md',
  'docs/CREDITS.md', 'docs/QA_REPORT.md', 'docs/RELEASE_CHECKLIST.md', 'docs/AI_DISCLOSURE.md',
  'docs/REPO_METADATA.md', 'docs/LICENCE_INVENTORY.md', 'docs/social-preview.png',
  '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
  '.github/ISSUE_TEMPLATE/data_correction.yml', '.github/ISSUE_TEMPLATE/config.yml',
  '.github/pull_request_template.md', '.github/labels.yml',
  '.github/workflows/ci.yml', '.github/workflows/pages.yml',
  '.opencode/opencode.json',
];
for (const file of REQUIRED) {
  if (!(await exists(file))) fail(`required public-release file is missing: ${file}`);
}

// ── 4. .gitignore coverage ───────────────────────────────────────────────────
const gitignore = await readFile(path.join(root, '.gitignore'), 'utf8').catch(() => '');
for (const needle of ['.env', 'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results', 'docs_dev']) {
  if (!gitignore.includes(needle)) fail(`.gitignore does not exclude ${needle}`);
}

// ── 5. Local agent configuration contains no secrets or machine paths ────────
const agentFiles = await walk(path.join(root, '.opencode')).catch(() => []);
if (agentFiles.length === 0) fail('.opencode/ local agent configuration is missing');
for (const file of agentFiles) {
  const name = rel(file);
  const text = await readFile(file, 'utf8').catch(() => '');
  for (const [label, pattern] of SECRET_PATTERNS) if (pattern.test(text)) fail(`${name}: possible secret (${label})`);
  if (MACHINE_PATH.test(text)) fail(`${name}: machine-specific path in agent configuration`);
  if (/api[_-]?key|token|secret/i.test(text) && /(?:"|=)\s*["'][A-Za-z0-9_-]{16,}["']/.test(text)) {
    fail(`${name}: provider credential-looking value in agent configuration`);
  }
}

// ── 6. Attribution document covers every photo ──────────────────────────────
const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
const creditsDoc = await readFile(path.join(root, 'docs', 'CREDITS.md'), 'utf8').catch(() => '');
// Markdown tables escape literal pipes in author names (e.g. "Depok \| Jakarta").
const creditsDocPlain = creditsDoc.replace(/\\\|/g, '|');
const photos = foods.filter((food) => food.image !== 'food/fallback.svg');
if (photos.length === 0) fail('no photos found in foods.json');
for (const food of photos) {
  if (!creditsDocPlain.includes(food.imageCredit.sourceUrl)) fail(`docs/CREDITS.md is missing source for ${food.id}`);
  if (!creditsDocPlain.includes(food.imageCredit.author)) fail(`docs/CREDITS.md is missing author for ${food.id}`);
}
if (/unsplash|shutterstock|gettyimages|istockphoto|pexels/i.test(creditsDoc)) fail('docs/CREDITS.md references a non-approved stock image source');
if (!/Wikimedia Commons/.test(creditsDoc)) fail('docs/CREDITS.md does not mention Wikimedia Commons');

// ── 7. Social preview dimensions ─────────────────────────────────────────────
try {
  const meta = await sharp(path.join(root, 'docs', 'social-preview.png')).metadata();
  if (meta.width !== 1280 || meta.height !== 640) fail(`docs/social-preview.png must be 1280×640 (found ${meta.width}×${meta.height})`);
} catch {
  fail('docs/social-preview.png is missing or unreadable');
}

// ── 8. README honesty checks ─────────────────────────────────────────────────
const readme = await readFile(path.join(root, 'README.md'), 'utf8').catch(() => '');
if (readme) {
  if (!/Danish Asyraf/.test(readme)) fail('README.md must credit Danish Asyraf as creator and maintainer');
  if (!/MakanApaMY/.test(readme) || !/DanexLab/.test(readme)) fail('README.md must describe MakanApaMY by DanexLab');
  if (/(?:stars?|downloads?)\s*:\s*\d+/i.test(readme)) fail('README.md appears to contain invented statistics');
  if (/demo\s*[:：]\s*https?:\/\/(?!localhost|127\.0\.0\.1)/i.test(readme)) fail('README.md lists a live demo URL — only add one after verified deployment with owner approval');
  if (!/docs\/QA_REPORT\.md/.test(readme)) fail('README.md should link to docs/QA_REPORT.md for test evidence');
  if (!/AI-assisted|AI assistance|AI-assisted development/i.test(readme)) fail('README.md should include the AI-assisted development disclosure');
}

// ── 9. No oversized binaries in the release candidate ────────────────────────
for (const file of files) {
  const info = await stat(file);
  if (info.size > 2 * 1024 * 1024 && !/\.(png|woff2?)$/.test(file)) fail(`unexpected large file (${Math.round(info.size / 1024)} KB): ${rel(file)}`);
}

// ── 10. Git hygiene (if git is initialised) ──────────────────────────────────
const gitDir = await stat(path.join(root, '.git')).then(() => true).catch(() => false);
let gitSummary = 'git not initialised yet';
if (gitDir) {
  const git = (args) => {
    try {
      return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    } catch {
      return '';
    }
  };
  // Published repositories and CI checkouts legitimately have an `origin` remote.
  // Set RELEASE_LOCAL_ONLY=true before an owner-approved push to enforce a remote-free local release candidate.
  const requireLocalOnly = process.env.RELEASE_LOCAL_ONLY === 'true';
  const remotes = git(['remote']);
  const remotesList = git(['branch', '-r']);
  if (requireLocalOnly) {
    if (remotes) fail(`git remote is configured (${remotes.replace(/\s+/g, ', ')}) — RELEASE_LOCAL_ONLY forbids remotes`);
    if (remotesList) fail('remote-tracking branches exist — RELEASE_LOCAL_ONLY forbids pushed branches');
  }
  const tracked = git(['ls-files']);
  if (tracked) {
    const trackedFiles = tracked.split(/\r?\n/).filter(Boolean);
    for (const file of trackedFiles) {
      if (/(^|\/)\.env(\.|$)/.test(file)) fail(`tracked environment file: ${file}`);
      if (file.startsWith('docs_dev/') || file.startsWith('dist/') || file.startsWith('node_modules/')) fail(`tracked internal/build folder: ${file}`);
    }
    const remoteNames = remotes ? remotes.replace(/\s+/g, ', ') : 'none';
    gitSummary = `${trackedFiles.length} tracked files, remotes: ${remoteNames}${remotesList ? ' (remote-tracking branches present)' : ''}`;
  } else {
    gitSummary = 'git initialised, nothing committed yet';
  }
}

if (errors.length > 0) {
  console.error(`audit:repo FAILED with ${errors.length} problem(s):`);
  for (const error of errors.slice(0, 50)) console.error(`  - ${error}`);
  if (errors.length > 50) console.error(`  … and ${errors.length - 50} more`);
  process.exit(1);
}

console.log('audit:repo passed');
console.log(`  scanned ${scanned} text files for secrets, emails and machine-specific paths: 0 findings`);
console.log(`  required community/release files: ${REQUIRED.length}/${REQUIRED.length} present`);
console.log(`  .opencode/ local agent files: ${agentFiles.length} (no secrets or machine paths)`);
console.log(`  docs/CREDITS.md covers all ${photos.length} photos; docs/social-preview.png is 1280×640`);
console.log(`  git: ${gitSummary}${process.env.RELEASE_LOCAL_ONLY === 'true' ? ' (RELEASE_LOCAL_ONLY enforced)' : ''}`);
