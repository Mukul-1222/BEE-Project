const User = require('../models/User');
const LegacyState = require('../models/LegacyState');
const { indexUsers, validOwnedProducts } = require('../utils/marketplace');

async function overview(req, res, next) {
  try {
    const [users, productsDoc, ordersDoc, listingsDoc] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      LegacyState.findOne({ key: 'products', scope: 'global', owner: 'global' }).lean(),
      LegacyState.findOne({ key: 'orders', scope: 'global', owner: 'global' }).lean(),
      LegacyState.findOne({ key: 'logistics_listings', scope: 'global', owner: 'global' }).lean(),
    ]);
    const allAccounts = await User.find({}, 'email role isActive isVerified verificationStatus').lean();
    const productIndexes = indexUsers(allAccounts);
    const products = validOwnedProducts(Array.isArray(productsDoc?.value) ? productsDoc.value : [], productIndexes);
    const orders = Array.isArray(ordersDoc?.value) ? ordersDoc.value : [];
    const listings = Array.isArray(listingsDoc?.value) ? listingsDoc.value : [];
    res.json({ success: true, data: { users: users.reduce((a, x) => (a[x._id] = x.count, a), {}), totalUsers: users.reduce((s, x) => s + x.count, 0), totalProducts: products.length, totalOrders: orders.length, totalListings: listings.length, lowStock: products.filter(p => Number(p.stock) <= 10 && Number(p.stock) > 0).length } });
  } catch (error) { next(error); }
}
async function listUsers(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const [users, total] = await Promise.all([User.find().select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments()]);
    res.json({ success: true, data: users, pagination: { page, limit, total } });
  } catch (error) { next(error); }
}
async function updateUser(req, res, next) {
  try {
    const { role, isActive, verificationStatus } = req.body || {};
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    const updates = {};
    if (role !== undefined) {
      if (!['ADMIN', 'BUSINESS', 'CUSTOMER'].includes(role)) return res.status(400).json({ success: false, message: 'Invalid account role.' });
      const isSelf = String(req.user._id) === String(target._id);
      if (isSelf && role !== 'ADMIN') return res.status(400).json({ success: false, message: 'You cannot remove your own Admin role.' });
      updates.role = role;
      if (role === 'BUSINESS' && target.role !== 'BUSINESS') {
        updates.verificationStatus = 'pending';
        updates.isVerified = false;
      } else if (role !== 'BUSINESS') {
        updates.verificationStatus = 'not_required';
        updates.isVerified = false;
      }
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return res.status(400).json({ success: false, message: 'isActive must be true or false.' });
      if (String(req.user._id) === String(target._id) && !isActive) return res.status(400).json({ success: false, message: 'You cannot deactivate your own admin account.' });
      updates.isActive = isActive;
    }
    if (verificationStatus !== undefined) {
      if (!['pending', 'submitted', 'verified', 'rejected'].includes(verificationStatus)) return res.status(400).json({ success: false, message: 'Invalid business verification status.' });
      const effectiveRole = updates.role || target.role;
      if (effectiveRole !== 'BUSINESS') return res.status(400).json({ success: false, message: 'Only business accounts can have a verification status.' });
      updates.verificationStatus = verificationStatus;
      updates.isVerified = verificationStatus === 'verified';
    }
    const user = await User.findByIdAndUpdate(target._id, { $set: updates }, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, data: user.toJSON() });
  } catch (error) { next(error); }
}

async function deleteUser(req, res, next) {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
    if (String(target._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete the Admin account you are currently using.' });
    }
    if (target.role === 'ADMIN') {
      const adminCount = await User.countDocuments({ role: 'ADMIN', isActive: { $ne: false } });
      if (adminCount <= 1) return res.status(400).json({ success: false, message: 'The last active Admin account cannot be deleted.' });
    }

    const identity = new Set([String(target._id), String(target.email || '').trim().toLowerCase()]);
    const referencesTarget = value => {
      if (value == null) return false;
      if (Array.isArray(value)) return value.some(referencesTarget);
      if (typeof value === 'object') {
        return ['id', '_id', 'userId', 'ownerId', 'businessId', 'sellerId', 'createdBy',
          'providerId', 'renterId', 'customerId', 'buyerId', 'sellerCustomerId', 'buyerCustomerId',
          'senderBusinessId', 'targetBusinessId', 'email', 'businessEmail', 'sellerEmail',
          'providerEmail', 'renterEmail', 'customerEmail', 'ownerEmail'].some(key => {
          const candidate = value[key];
          return candidate != null && identity.has(String(candidate).trim().toLowerCase());
        });
      }
      return identity.has(String(value).trim().toLowerCase());
    };

    // Remove owned records and records that reference this account from every shared collection.
    // These collections are MongoDB-backed LegacyState documents.
    const sharedKeys = ['products', 'coupons', 'reviews', 'logistics_listings', 'orders',
      'conversations', 'logistics_bookings'];
    const docs = await LegacyState.find({ scope: 'global', owner: 'global', key: { $in: sharedKeys } });
    for (const doc of docs) {
      if (!Array.isArray(doc.value)) continue;
      doc.value = doc.value.filter(record => !referencesTarget(record));
      await doc.save();
    }
    await LegacyState.deleteMany({ scope: 'user', owner: String(target._id) });
    // Also clean account-scoped legacy keys that older builds may have stored with an email suffix.
    const escapedEmail = String(target.email || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (escapedEmail) {
      await LegacyState.deleteMany({ scope: 'user', key: { $regex: escapedEmail, $options: 'i' } });
    }
    await User.deleteOne({ _id: target._id });
    res.json({ success: true, message: 'Account deleted and associated marketplace, order, review, and logistics records cleaned up.', data: { id: String(target._id) } });
  } catch (error) { next(error); }
}

async function listProducts(req, res, next) {
  try {
    const doc = await LegacyState.findOne({ key: 'products', scope: 'global', owner: 'global' }).lean();
    // Admin inventory includes every stored listing, including inactive or pending-review
    // listings that should not be public but may still need moderation/removal.
    const products = Array.isArray(doc?.value) ? doc.value : [];
    res.json({ success: true, data: products });
  } catch (error) { next(error); }
}
async function deleteProduct(req, res, next) {
  try {
    const doc = await LegacyState.findOne({ key: 'products', scope: 'global', owner: 'global' });
    if (!doc || !Array.isArray(doc.value)) return res.status(404).json({ success: false, message: 'Product not found.' });
    const before = doc.value.length;
    doc.value = doc.value.filter(item => String(item?._id ?? item?.id ?? item?.productId ?? '') !== String(req.params.id));
    if (doc.value.length === before) return res.status(404).json({ success: false, message: 'Product not found.' });
    await doc.save();
    res.json({ success: true, message: 'Product removed from the marketplace.' });
  } catch (error) { next(error); }
}

module.exports = { overview, listUsers, updateUser, deleteUser, listProducts, deleteProduct };
