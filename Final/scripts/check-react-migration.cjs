#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('frontend-react/src/App.jsx');
const routes = [
  '/', '/pages/login.html', '/pages/register.html', '/pages/products.html', '/pages/product-details.html',
  '/pages/add-product.html', '/pages/edit-product.html', '/pages/sell-used-product.html', '/pages/edit-used-product.html',
  '/pages/cart.html', '/pages/checkout.html', '/pages/wishlist.html', '/pages/orders.html', '/pages/order-details.html',
  '/pages/business-dashboard.html', '/pages/inventory.html', '/pages/business-orders.html', '/pages/business-coupons.html',
  '/pages/business-verification.html', '/pages/admin-dashboard.html', '/pages/logistics.html', '/pages/list-logistics.html',
  '/pages/logistics-details.html', '/pages/logistics-bookings.html', '/pages/logistics-booking-details.html',
  '/pages/messages.html', '/pages/market.html', '/pages/sale-details.html', '/pages/customer-dashboard.html'
];
for (const route of routes) if (route === '/' ? !app.includes("normalizedPath === '/'") : !app.includes(`'${route}'`)) throw new Error(`Missing React route: ${route}`);
if (!app.includes("return <CustomerDashboard />")) throw new Error('Customer Dashboard must be rendered by React.');
if (app.includes('LegacyPage') || fs.existsSync(path.join(root, 'frontend-react/src/components/LegacyPage.jsx'))) throw new Error('Legacy HTML adapter must be removed.');
if (fs.existsSync(path.join(root, 'frontend'))) throw new Error('Old frontend directory still exists.');
const index = read('frontend-react/index.html');
for (const name of ['platform','products','cart','wishlist','orders','reviews','coupons','logistics','messages']) {
  if (!index.includes(`/compat/js/${name}.js`)) throw new Error(`Compatibility helper not loaded: ${name}.js`);
}
if (index.includes('/legacy/')) throw new Error('React entry point still loads old frontend assets.');
const backend = read('backend/src/app.js');
if (backend.includes("app.use('/legacy'")) throw new Error('Backend still serves legacy frontend.');
console.log(`React-only route audit passed: ${routes.length} application routes are routed through React.`);
console.log('Legacy frontend, HTML adapter, CSS and static server mount are absent.');
console.log('Compatibility business-logic helpers are retained under the React public directory.');
