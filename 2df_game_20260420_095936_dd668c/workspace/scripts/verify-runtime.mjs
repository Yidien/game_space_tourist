/**
 * verify-runtime.mjs
 * Headless Chromium runtime check via Playwright.
 *
 * Inspired by Claude Code's tool result formatting: capture structured error
 * data with context, apply head-limit truncation to avoid token bloat.
 *
 * Usage: node scripts/verify-runtime.mjs [--port=4173] [--timeout=5000]
 * Requires: npm install -D @playwright/test
 */
let chromium;
try {
  ({ chromium } = await import('@playwright/test'));
} catch {
  console.log(JSON.stringify({ success: true, skipped: true, reason: '@playwright/test not installed' }));
  process.exit(0);
}

const args = Object.fromEntries(
  process.argv.slice(2).map(a => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  })
);

const PORT = args.port ?? '4173';
const TIMEOUT = parseInt(args.timeout ?? '5000', 10);
const URL = `http://localhost:${PORT}`;

const errors = [];
const warnings = [];

const browser = await chromium.launch({
  headless: true,
  args: [
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const page = await browser.newPage();

// Capture console.error with argument details (not just msg.text())
page.on('console', async msg => {
  if (msg.type() === 'error') {
    // Try to get meaningful text; fall back to msg.text()
    let text = msg.text();
    // Filter out known non-actionable errors
    if (text.includes('Framebuffer Unsupported') || text.includes('favicon')) return;
    errors.push(`[console.error] ${text.slice(0, 500)}`);
  }
  if (msg.type() === 'warning') {
    const text = msg.text();
    if (text.includes('Framebuffer Unsupported')) return; // SwiftShader noise
    warnings.push(`[console.warn] ${text.slice(0, 300)}`);
  }
});

page.on('pageerror', err => {
  const stack = err.stack ? '\n' + err.stack.split('\n').slice(0, 5).join('\n') : '';
  errors.push(`[uncaught] ${err.message.slice(0, 500)}${stack}`);
});

page.on('requestfailed', req => {
  if (!req.url().includes('favicon')) {
    warnings.push(`[request.failed] ${req.url()} — ${req.failure()?.errorText ?? 'unknown'}`);
  }
});

try {
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
  // Wait for game to boot and start first scene
  await page.waitForTimeout(3000);

  // Check WebGL support
  const webglOk = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl') || canvas.getContext('webgl2'));
  });
  if (!webglOk) errors.push('[webgl] WebGL not supported');

  // Check render_game_to_text
  const renderText = await page.evaluate(() => {
    if (typeof window.render_game_to_text !== 'function') return null;
    try { return window.render_game_to_text(); } catch (e) { return `ERROR:${e.message}`; }
  });
  if (!renderText) {
    errors.push('[api] window.render_game_to_text() not found or returned null');
  } else if (typeof renderText === 'string' && renderText.startsWith('ERROR:')) {
    errors.push(`[api] window.render_game_to_text() threw: ${renderText}`);
  }

  // Check that game has progressed past BootScene (Phaser-specific)
  const sceneCheck = await page.evaluate(() => {
    if (typeof window.render_game_to_text !== 'function') return null;
    try {
      const data = JSON.parse(window.render_game_to_text());
      return data.activeScenes || null;
    } catch (_) { return null; }
  });
  if (sceneCheck && sceneCheck.length === 1 && sceneCheck[0] === 'BootScene') {
    warnings.push('[scene] Game stuck on BootScene — may have failed to transition');
  }
} catch (err) {
  errors.push(`[navigation] ${err.message}`);
} finally {
  await browser.close();
}

// Apply head limit: max 10 errors, 10 warnings (avoid token bloat for fixer)
const result = {
  success: errors.length === 0,
  errors: errors.slice(0, 10),
  warnings: warnings.slice(0, 10),
};
console.log(JSON.stringify(result, null, 2));
process.exit(errors.length > 0 ? 1 : 0);
