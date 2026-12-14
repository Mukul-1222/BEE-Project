#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'tradehub-check-'));
const errors = [];
let checkedJs = 0;
let checkedInline = 0;

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
function checkJavaScript(file, source, inline = false) {
  const out = path.join(temporary, `${checkedJs + checkedInline}.js`);
  fs.writeFileSync(out, source, 'utf8');
  const result = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
  if (inline) checkedInline += 1; else checkedJs += 1;
  if (result.status !== 0) errors.push(`${path.relative(root, file)}${inline ? ' (inline script)' : ''}:\n${result.stderr || result.stdout}`);
}
try {
  const appSource = fs.readFileSync(path.join(root, 'backend/src/app.js'), 'utf8');
  const adminMount = appSource.indexOf("app.use('/api/admin', adminRoutes)");
  const integrationMount = appSource.indexOf("app.use('/api', integrationRoutes)");
  if (adminMount < 0 || integrationMount < 0 || adminMount > integrationMount) {
    errors.push('backend/src/app.js: protected Admin routes must be registered before general integration routes.');
  }
  if (!appSource.includes("app.get('/api/marketplace/products', marketplaceProducts)")) {
    errors.push('backend/src/app.js: canonical MongoDB marketplace products endpoint is missing.');
  }
  const adminRoutesSource = fs.readFileSync(path.join(root, 'backend/src/routes/adminRoutes.js'), 'utf8');
  if (!adminRoutesSource.includes("router.get('/products', c.listProducts)")) {
    errors.push('backend/src/routes/adminRoutes.js: Admin product listing endpoint is missing.');
  }
  for (const directory of ['backend/src', 'frontend/js']) {
    for (const file of walk(path.join(root, directory)).filter(file => file.endsWith('.js'))) {
      checkJavaScript(file, fs.readFileSync(file, 'utf8'));
    }
  }
  const pages = [path.join(root, 'frontend/index.html'), ...walk(path.join(root, 'frontend/pages')).filter(file => file.endsWith('.html'))];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const titleOpen = [...html.matchAll(/<title\b[^>]*>/gi)].length;
    const titleClose = [...html.matchAll(/<\/title\s*>/gi)].length;
    if (titleOpen !== titleClose) errors.push(`${path.relative(root, file)}: mismatched <title> opening/closing tags (${titleOpen}/${titleClose}).`);
    if (!html.includes('js/platform.js')) errors.push(`${path.relative(root, file)}: shared TradeHub navbar/theme/API shell is not included.`);
    const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    for (const match of html.matchAll(scriptPattern)) {
      if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
      checkJavaScript(file, match[2], true);
    }
  }
  if (errors.length) {
    console.error(errors.join('\n\n'));
    process.exitCode = 1;
  } else {
    console.log(`JavaScript syntax check passed: ${checkedJs} files + ${checkedInline} inline scripts in ${pages.length} HTML pages.`);
  }
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
