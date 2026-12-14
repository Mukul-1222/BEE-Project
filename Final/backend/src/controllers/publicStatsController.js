const User = require('../models/User');
const LegacyState = require('../models/LegacyState');
const { buildMarketplaceStats, indexUsers, productIsPubliclyAvailable } = require('../utils/marketplace');

async function publicStats(req, res, next) {
  try {
    const [users, productsDoc] = await Promise.all([
      User.find({}, 'email role isActive isVerified verificationStatus').lean(),
      LegacyState.findOne({ key: 'products', scope: 'global', owner: 'global' }).lean(),
    ]);
    const stats = buildMarketplaceStats(users, Array.isArray(productsDoc?.value) ? productsDoc.value : []);
    return res.json({ success: true, data: { ...stats, source: 'backend', updatedAt: new Date().toISOString() } });
  } catch (error) { return next(error); }
}

async function marketplaceProducts(req, res, next) {
  try {
    const [users, productsDoc] = await Promise.all([
      User.find({}, 'email role isActive isVerified verificationStatus').lean(),
      LegacyState.findOne({ key: 'products', scope: 'global', owner: 'global' }).lean(),
    ]);
    const indexes = indexUsers(users);
    const products = (Array.isArray(productsDoc?.value) ? productsDoc.value : [])
      .filter(product => productIsPubliclyAvailable(product, indexes));
    return res.json({ success: true, data: products, source: 'mongodb', updatedAt: new Date().toISOString() });
  } catch (error) { return next(error); }
}

module.exports = { publicStats, marketplaceProducts };
