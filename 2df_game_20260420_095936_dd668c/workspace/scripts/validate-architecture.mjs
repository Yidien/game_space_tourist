/**
 * validate-architecture.mjs
 * Validates that the game follows EventBus/GameState/Constants architecture.
 * Usage: node scripts/validate-architecture.mjs [--src=src]
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const rootDir = resolve(__dirname, '..');

const args = Object.fromEntries(
  process.argv.slice(2).map(a => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  })
);

const SRC_DIR = resolve(rootDir, args.src ?? 'src');

const violations = [];
const magicNumbers = [];

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      walk(full);
    } else if (e.isFile() && e.name.endsWith('.js')) {
      checkFile(full);
    }
  }
}

function checkFile(filePath) {
  const rel = filePath.replace(rootDir + '/', '');
  const src = readFileSync(filePath, 'utf-8');
  const lines = src.split('\n');

  const isCoreFile = rel.includes('/core/');

  // Check for magic numbers (bare numeric literals > 1 in non-constant context)
  lines.forEach((line, i) => {
    if (isCoreFile) return;
    const stripped = line.replace(/\/\/.*/g, '').replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '""');
    const matches = stripped.match(/\b([2-9]\d{1,4}|[1-9]\d{2,})\b/g);
    if (matches) {
      matches.forEach(n => {
        // Ignore version numbers and common patterns
        if (!stripped.includes('version') && !stripped.includes('0x')) {
          magicNumbers.push(`${rel}:${i + 1} magic number ${n}`);
        }
      });
    }
  });

  // Scenes must not import directly from other scenes
  if (rel.includes('/scenes/')) {
    if (/from\s+['"]\.\.\/scenes\//.test(src)) {
      violations.push(`${rel}: scenes must not import directly from other scenes (use EventBus)`);
    }
  }

  // Entities must not import from scenes
  if (rel.includes('/entities/')) {
    if (/from\s+['"]\.\.\/scenes\//.test(src)) {
      violations.push(`${rel}: entities must not import from scenes`);
    }
  }
}

// Check required core files exist
const REQUIRED_CORE = ['EventBus.js', 'GameState.js', 'Constants.js'];
for (const f of REQUIRED_CORE) {
  try {
    statSync(join(SRC_DIR, 'core', f));
  } catch {
    violations.push(`missing required core file: src/core/${f}`);
  }
}

walk(SRC_DIR);

// ── Asset consistency checks ──────────────────────────────────────────────
// Collect actual files in public/assets/
const assetsDir = resolve(rootDir, 'public', 'assets');
const realAssets = new Set();
if (existsSync(assetsDir)) {
  try {
    for (const f of readdirSync(assetsDir)) realAssets.add(f);
  } catch { /* skip */ }
}
const hasAtlas = [...realAssets].some(f => f.endsWith('.atlas'));

// Re-walk src for asset-level checks (collect all JS content)
const allJsSrc = new Map();
function collectJs(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) collectJs(full);
    else if (e.isFile() && e.name.endsWith('.js')) {
      allJsSrc.set(full.replace(rootDir + '\\', '').replace(rootDir + '/', ''), readFileSync(full, 'utf-8'));
    }
  }
}
collectJs(SRC_DIR);

// Compute project-wide Spine usage — the spine import might live in GameConfig.js
// while the wrong cache manipulation appears in BootScene.js (different files).
const projectUsesSpine = [...allJsSrc.values()].some(c =>
  c.includes('@esotericsoftware/spine-phaser') ||
  c.includes('SpinePlugin') ||
  /this\.add\.spine\(/.test(c) ||
  /scene\.add\.spine\(/.test(c)
);

for (const [filePath, code] of allJsSrc) {
  // Rule A: Spine usage without .atlas assets (per-file detection)
  const usesSpine =
    code.includes('@esotericsoftware/spine-phaser') ||
    code.includes('SpineHelper.js') ||
    code.includes('createSpineObject') ||
    code.includes('loadSpineBundle') ||
    /scene\.add\.spine\(/.test(code) ||
    /this\.add\.spine\(/.test(code) ||
    /SpinePlugin/.test(code);

  if (usesSpine && !hasAtlas) {
    // Warn instead of violating — user may be about to upload Spine assets
    console.warn(
      `[warn] ${filePath}: uses SpinePlugin/Spine API but no .atlas file exists in public/assets/ yet. ` +
      `Ensure Spine assets (.json, .atlas, .png) are uploaded before building.`
    );
  }

  // Rule A2: wrong Spine loading pattern — use project-wide detection because
  // the SpinePlugin registration is often in GameConfig.js while the wrong
  // this.cache.text.add() / this.load.text() hack appears in BootScene.js.
  if (projectUsesSpine) {
    if (/this\.load\.(text|json)\([^)]*['"]\/?\.?assets\/[^'"]*\.(atlas|json)['"]/g.test(code) ||
        /this\.cache\.(text|json)\.add\(/.test(code)) {
      violations.push(
        `${filePath}: uses wrong Spine loading approach (this.load.text/json + manual cache). ` +
        `Use ONLY this.load.spineAtlas('key', 'assets/hero.atlas') and this.load.spineJson('key', 'assets/hero.json').`
      );
    }
  }

  // Rule B: hallucinated asset file references
  const loadPattern = /this\.load\.\w+\([^)]*['"]\/?\.?assets\/([^'"]+)['"]/g;
  for (const m of code.matchAll(loadPattern)) {
    const fileName = m[1];
    if (fileName.endsWith('.atlas') || fileName.endsWith('.json')) continue; // Spine raw loaders
    if (!realAssets.has(fileName)) {
      violations.push(
        `${filePath}: loads 'assets/${fileName}' but this file does not exist in public/assets/. ` +
        `Only reference files provided via [已附加资源], or generate all visuals programmatically.`
      );
    }
  }
}

const result = {
  success: violations.length === 0,
  violations,
  magic_numbers: magicNumbers,
};

console.log(JSON.stringify(result, null, 2));
process.exit(violations.length > 0 ? 1 : 0);
