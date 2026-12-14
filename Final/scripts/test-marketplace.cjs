#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { indexUsers, productIsPubliclyAvailable, validOwnedProducts, buildMarketplaceStats, prepareBusinessProductsForWrite } = require('../backend/src/utils/marketplace');

// Regression: business inventory may contain a local/stale owner ID. New listings
// must be stamped with the authenticated MongoDB account before merge/persistence.
const actualBusiness = { _id: 'business-actual', email: 'seller@tradehub.test', name: 'Seller', role: 'BUSINESS', isActive: true };
const staleOwnerProduct = { id: 'p-stale-owner', name: 'GPU', retailPrice: 1000, price: 1000, stock: 5, businessId: 'old-browser-id', status: 'active' };
const preparedNew = prepareBusinessProductsForWrite([], [staleOwnerProduct], actualBusiness, [actualBusiness]);
assert.equal(preparedNew.incoming[0].businessId, 'business-actual', 'new business products must use authenticated MongoDB owner ID');
assert.equal(preparedNew.incoming[0].businessEmail, 'seller@tradehub.test', 'new business products must store canonical seller email');
assert.equal(productIsPubliclyAvailable(preparedNew.incoming[0], indexUsers([actualBusiness])), true, 'newly stamped business listing must be visible publicly');

// Regression: repair an orphaned record with the same product ID, but never steal
// a product that resolves to another real seller account.
const orphan = { id: 'p-orphan', name: 'Monitor', price: 500, stock: 2, businessId: 'deleted-local-id' };
const preparedOrphan = prepareBusinessProductsForWrite([orphan], [{ ...orphan }], actualBusiness, [actualBusiness]);
assert.equal(preparedOrphan.existing[0].businessId, 'business-actual', 'matching orphan product should be repaired');
const otherBusiness = { _id: 'business-other', email: 'other@tradehub.test', role: 'BUSINESS', isActive: true };
const foreign = { id: 'p-foreign', name: 'Camera', price: 300, stock: 1, businessId: 'business-other' };
const preparedForeign = prepareBusinessProductsForWrite([foreign], [{ ...foreign, name: 'Changed name' }], actualBusiness, [actualBusiness, otherBusiness]);
assert.equal(preparedForeign.incoming[0].businessId, 'business-other', 'another valid seller must not be reassigned');
assert.equal(preparedForeign.existing[0].businessId, 'business-other', 'another seller existing record must not be claimed');

const admin = { _id: 'admin-1', email: 'admin@tradehub.test', role: 'ADMIN', isActive: true };
const stale = { id: 'p-old', name: 'Old browser cache item', price: 10, stock: 1, businessId: 'old-local-business' };
let indexes = indexUsers([admin]);
assert.equal(productIsPubliclyAvailable(stale, indexes), false, 'orphaned old browser records must not show as public products');
assert.equal(validOwnedProducts([stale], indexes).length, 0, 'orphaned products must not count in admin totals');
const customer = { _id: 'customer-1', email: 'customer@tradehub.test', role: 'CUSTOMER', isActive: true };
const c2c = { id: 'p-customer', name: 'Used book', price: 150, stock: 1, sourceType: 'customer', sellerId: 'customer-1', category: 'Books' };
indexes = indexUsers([admin, customer]);
assert.equal(productIsPubliclyAvailable(c2c, indexes), true, 'active customer-owned C2C listing should count');
const business = { _id: 'business-1', email: 'business@tradehub.test', role: 'BUSINESS', isActive: true, verificationStatus: 'verified' };
const b2c = { id: 'p-business', name: 'Notebook', retailPrice: 80, stock: 20, businessId: 'business-1', category: 'Stationery' };
indexes = indexUsers([admin, customer, business]);
assert.equal(productIsPubliclyAvailable(b2c, indexes), true, 'verified business-owned listing should count');
assert.equal(validOwnedProducts([stale, c2c, b2c], indexes).length, 2, 'admin product totals should exclude orphaned records');
const pendingBusiness = { ...business, verificationStatus: 'pending' };
indexes = indexUsers([admin, pendingBusiness]);
assert.equal(productIsPubliclyAvailable(b2c, indexes), true, 'pending business listings should remain visible while verification is pending');
const adminOnly = buildMarketplaceStats([admin], [stale]);
assert.equal(adminOnly.products, 0, 'admin-only empty marketplace must report zero products');
assert.equal(adminOnly.customers, 0, 'admin-only marketplace must report zero customers');
assert.equal(adminOnly.businesses, 0, 'admin-only marketplace must report zero business accounts');
assert.equal(adminOnly.totalAccounts, 1, 'admin-only marketplace must report one actual account');
const realStats = buildMarketplaceStats([admin, customer, business], [stale, c2c, b2c]);
assert.equal(realStats.products, 2, 'only valid customer/business-owned marketplace products should count');
assert.equal(realStats.customers, 1, 'customer total should follow backend user accounts');
assert.equal(realStats.businesses, 1, 'business count should reflect active business accounts, regardless of verification status');
assert.equal(realStats.categoryCounts.books, 1, 'category counts should only include public products');
console.log('Marketplace tests passed: stats, visibility, stale-owner normalization, orphan repair, and foreign-seller ownership protection.');
