#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = require('node:os').tmpdir();
const errors = [];
let checked = 0;
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
const app = fs.readFileSync(path.join(root, 'backend/src/app.js'), 'utf8');
if (app.indexOf("app.use('/api/admin', adminRoutes)") > app.indexOf("app.use('/api', integrationRoutes)")) errors.push('Admin routes must precede general integration routes.');
if (!app.includes("app.get('/api/marketplace/products', marketplaceProducts)")) errors.push('Canonical marketplace products endpoint missing.');
if (app.includes("app.use('/legacy'") || app.includes("../../frontend'")) errors.push('Backend still serves the retired static frontend.');
for (const dir of ['backend/src', 'frontend-react/src', 'frontend-react/public/compat/js']) {
  for (const file of walk(path.join(root, dir)).filter(f => /\.(cjs|mjs|js|jsx)$/.test(f))) {
    const source = fs.readFileSync(file, 'utf8');
    if (file.endsWith('.jsx')) continue;
    const out = path.join(temp, `tradehub-check-${checked++}.js`);
    fs.writeFileSync(out, source);
    const result = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
    if (result.status !== 0) errors.push(`${path.relative(root, file)}: ${result.stderr || result.stdout}`);
  }
}
for (const required of ['frontend-react/src/pages/CustomerDashboard.jsx','frontend-react/src/pages/CustomerDashboard.module.css','frontend-react/public/compat/js/platform.js','backend/.env.example']) {
  if (!fs.existsSync(path.join(root, required))) errors.push(`Missing required file: ${required}`);
}
if (fs.existsSync(path.join(root, 'frontend'))) errors.push('Retired frontend/ directory still exists.');
if (fs.existsSync(path.join(root, 'backend/.env'))) errors.push('Local backend/.env must not be included in the distributable project.');
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`Project audit passed: ${checked} JavaScript files syntax-checked; no retired frontend or embedded .env.`);
