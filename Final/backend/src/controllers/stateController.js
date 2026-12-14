const LegacyState = require('../models/LegacyState');
const User = require('../models/User');
const { indexUsers, productHasOwnerAccount, prepareBusinessProductsForWrite } = require('../utils/marketplace');

const GLOBAL_KEYS = new Set(['products', 'coupons', 'reviews', 'logistics_listings']);
const RELATED_KEYS = new Set(['orders', 'conversations', 'logistics_bookings']);
const USER_KEYS = new Set(['cart', 'wishlist', 'preferences', 'theme']);
const isUserScopedKey = (key) => USER_KEYS.has(key) || /^(cart|wishlist)_(customer|business)_[A-Za-z0-9_-]+$/i.test(key);
const isAllowedKey = (key) => GLOBAL_KEYS.has(key) || RELATED_KEYS.has(key) || isUserScopedKey(key);
const idOf = (x) => String(x?._id ?? x?.id ?? x?.productId ?? x?.orderId ?? x?.bookingId ?? x?.conversationId ?? '');

function actorIds(user) {
  return new Set([String(user._id), String(user.id ?? ''), String(user.email ?? '').toLowerCase()].filter(Boolean));
}
function includesActor(value, ids) {
  if (value == null) return false;
  if (Array.isArray(value)) return value.some(v => includesActor(v, ids));
  if (typeof value === 'object') return [value.id, value._id, value.userId, value.email].some(v => v != null && ids.has(String(v).toLowerCase()));
  return ids.has(String(value).toLowerCase());
}
function recordOwnerFields(item) {
  return [item?.businessId, item?.sellerId, item?.ownerId, item?.userId, item?.createdBy,
    item?.providerId, item?.customerId, item?.buyerId, item?.businessEmail, item?.sellerEmail,
    item?.providerEmail, item?.customerEmail, item?.email];
}
function owns(item, user) {
  if (user.role === 'ADMIN') return true;
  const ids = actorIds(user);
  return recordOwnerFields(item).some(v => includesActor(v, ids));
}
function relatedTo(item, user, key) {
  if (user.role === 'ADMIN') return true;
  const ids = actorIds(user);
  if (key === 'orders') {
    return [item?.customerId, item?.buyerId, item?.userId, item?.businessId, item?.sellerId,
      ...(Array.isArray(item?.items) ? item.items.flatMap(i => [i?.businessId, i?.sellerId, i?.customerSellerId]) : [])]
      .some(v => includesActor(v, ids));
  }
  if (key === 'conversations') {
    return [item?.customerId, item?.businessId, item?.buyerId, item?.sellerId, item?.userId,
      item?.sellerCustomerId, item?.buyerCustomerId, item?.senderBusinessId, item?.targetBusinessId,
      item?.participants, item?.members].some(v => includesActor(v, ids));
  }
  if (key === 'logistics_bookings') {
    return [item?.customerId, item?.renterId, item?.providerId, item?.businessId, item?.userId, item?.createdBy,
      item?.renterEmail, item?.providerEmail].some(v => includesActor(v, ids));
  }
  return owns(item, user);
}
function safeProductSaleUpdate(oldItem, newItem) {
  const allowed = ['stock', 'status', 'sold', 'soldAt', 'buyerId', 'buyerName', 'buyerType', 'buyerPhone', 'buyerAddress', 'buyerCity', 'buyerPin', 'orderId', 'updatedAt'];
  const result = { ...oldItem };
  for (const key of allowed) if (Object.hasOwn(newItem, key)) result[key] = newItem[key];
  return result;
}
function mergeOwnedArray(existingValue, incomingValue, key, user) {
  const existing = Array.isArray(existingValue) ? existingValue : [];
  const incoming = Array.isArray(incomingValue) ? incomingValue : null;
  if (!incoming) {
    const error = new Error('This resource must be sent as an array.'); error.statusCode = 400; throw error;
  }
  const existingMap = new Map(existing.filter(x => idOf(x)).map(x => [idOf(x), x]));
  const incomingMap = new Map(incoming.filter(x => idOf(x)).map(x => [idOf(x), x]));
  const result = new Map();
  for (const [id, oldItem] of existingMap) {
    if (incomingMap.has(id)) {
      const next = incomingMap.get(id);
      if (user.role === 'ADMIN' || (RELATED_KEYS.has(key) ? relatedTo(oldItem, user, key) : owns(oldItem, user))) result.set(id, { ...oldItem, ...next });
      else if (key === 'products' && user.role === 'CUSTOMER') result.set(id, safeProductSaleUpdate(oldItem, next));
      else result.set(id, oldItem);
    } else if (!(RELATED_KEYS.has(key) ? relatedTo(oldItem, user, key) : owns(oldItem, user))) {
      result.set(id, oldItem);
    }
    // Missing records owned by the current actor are treated as deletions.
  }
  for (const [id, item] of incomingMap) {
    if (!existingMap.has(id) && (user.role === 'ADMIN' || (RELATED_KEYS.has(key) ? relatedTo(item, user, key) : owns(item, user)) || (key === 'reviews' && relatedTo(item, user, 'reviews')))) {
      result.set(id, item);
    }
  }
  // Existing global records that don't have an identifiable owner are retained unless admin removes them.
  for (const item of existing) {
    const id = idOf(item);
    if (!id && (user.role === 'ADMIN' || incoming.includes(item))) result.set(`anonymous:${result.size}`, item);
  }
  return [...result.values()];
}

async function getState(req, res, next) {
  try {
    const userId = String(req.user._id);
    const docs = await LegacyState.find({ $or: [
      { scope: 'global', owner: 'global', key: { $in: [...GLOBAL_KEYS, ...RELATED_KEYS] } },
      { scope: 'user', owner: userId },
    ] }).lean();
    const byKey = new Map(docs.map(doc => [doc.key, doc]));
    const result = {};
    // Return an explicit empty array for missing global datasets so stale localStorage fixtures
    // don't get silently imported into the connected backend on the next login.
    for (const key of [...GLOBAL_KEYS, ...RELATED_KEYS]) {
      const doc = byKey.get(key);
      let value = Array.isArray(doc?.value) ? doc.value : [];
      if (key === 'products' && value.length) {
        const users = await User.find({}, 'email role isActive isVerified verificationStatus').lean();
        const indexes = indexUsers(users);
        value = value.filter(item => productHasOwnerAccount(item, indexes));
      }
      if (RELATED_KEYS.has(key)) value = value.filter(item => relatedTo(item, req.user, key));
      result[`tradehub_${key}`] = value;
    }
    for (const doc of docs) {
      if (doc.scope === 'user' && doc.owner === userId) result[`tradehub_${doc.key}`] = doc.value;
    }
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
}
async function putState(req, res, next) {
  try {
    const key = String(req.params.key || '').replace(/^tradehub_/, '');
    if (!isAllowedKey(key)) return res.status(400).json({ success: false, message: 'This app state key is not supported.' });
    const raw = JSON.stringify(req.body?.value);
    if (!raw || raw.length > 7 * 1024 * 1024) return res.status(413).json({ success: false, message: 'The state payload is empty or too large (7 MB maximum).' });
    const global = GLOBAL_KEYS.has(key) || RELATED_KEYS.has(key);
    const scope = global ? 'global' : 'user';
    const owner = global ? 'global' : String(req.user._id);
    const doc = await LegacyState.findOne({ key, scope, owner });
    let value = req.body.value;
    let existingValueForMerge = doc?.value;
    if (key === 'products' && Array.isArray(value) && req.user.role === 'BUSINESS') {
      // Resolve ownership using MongoDB accounts, not IDs cached by an old browser session.
      // This also safely repairs matching orphan listings while refusing to reassign another
      // valid seller's product.
      const users = await User.find({}, 'email role isActive isVerified verificationStatus').lean();
      const prepared = prepareBusinessProductsForWrite(doc?.value, value, req.user, users);
      existingValueForMerge = prepared.existing;
      value = prepared.incoming;
    }
    if (global && Array.isArray(value)) {
      value = mergeOwnedArray(existingValueForMerge, value, key, req.user);
    } else if (RELATED_KEYS.has(key) && Array.isArray(value)) {
      const incomingAllowed = value.filter(item => relatedTo(item, req.user, key));
      value = mergeOwnedArray(doc?.value, incomingAllowed, key, req.user);
    }
    const saved = await LegacyState.findOneAndUpdate({ key, scope, owner }, { $set: { value } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    res.json({ success: true, key: `tradehub_${key}`, updatedAt: saved.updatedAt });
  } catch (error) { next(error); }
}
async function deleteState(req, res, next) {
  try {
    const key = String(req.params.key || '').replace(/^tradehub_/, '');
    if (!isAllowedKey(key)) return res.status(400).json({ success: false, message: 'This app state key is not supported.' });
    const global = GLOBAL_KEYS.has(key) || RELATED_KEYS.has(key);
    if (global) {
      const doc = await LegacyState.findOne({ key, scope: 'global', owner: 'global' });
      if (doc) {
        const keep = (Array.isArray(doc.value) ? doc.value : []).filter(item => !owns(item, req.user));
        doc.value = keep; await doc.save();
      }
    } else {
      await LegacyState.deleteOne({ key, scope: 'user', owner: String(req.user._id) });
    }
    res.json({ success: true });
  } catch (error) { next(error); }
}
module.exports = { getState, putState, deleteState, relatedTo, includesActor, mergeOwnedArray };
