function indexUsers(users) {
  const byId = new Map();
  const byEmail = new Map();
  for (const user of users || []) {
    byId.set(String(user._id || user.id), user);
    if (user.email) byEmail.set(String(user.email).trim().toLowerCase(), user);
  }
  return { byId, byEmail };
}
function accountForProduct(product, indexes) {
  const refs = [product?.businessId, product?.sellerId, product?.ownerId, product?.userId,
    product?.createdBy, product?.customerId, product?.businessEmail, product?.sellerEmail,
    product?.ownerEmail, product?.email].filter(value => value !== undefined && value !== null && String(value).trim());
  for (const ref of refs) {
    const value = String(ref).trim();
    const found = indexes.byId.get(value) || indexes.byEmail.get(value.toLowerCase());
    if (found) return found;
  }
  return null;
}
function productHasOwnerAccount(product, indexes) {
  const owner = accountForProduct(product, indexes);
  if (!owner || owner.isActive === false) return false;
  const customerListing = product?.sourceType === 'customer' || product?.isUsed === true || product?.isCustomerProduct === true;
  return customerListing ? owner.role === 'CUSTOMER' : owner.role === 'BUSINESS';
}
function productIsPubliclyAvailable(product, indexes) {
  if (!product || typeof product !== 'object' || !productHasOwnerAccount(product, indexes)) return false;
  const owner = accountForProduct(product, indexes);
  const customerListing = product.sourceType === 'customer' || product.isUsed === true || product.isCustomerProduct === true;
  // Listings from active businesses are visible while verification is pending; verification is a trust badge, not a publishing lock.
  const title = String(product.name || product.title || product.productName || '').trim();
  const price = Number(product.retailPrice ?? product.price ?? product.sellingPrice);
  const stock = Number(product.stock);
  const status = String(product.status || '').toLowerCase();
  return Boolean(title) && Number.isFinite(price) && price > 0 && Number.isFinite(stock) && stock > 0 &&
    product.sold !== true && !['sold', 'deleted', 'draft', 'hidden', 'inactive', 'removed'].includes(status) &&
    product.isPublished !== false && product.deleted !== true;
}
function validOwnedProducts(products, indexes) {
  return (Array.isArray(products) ? products : []).filter(product => {
    if (!product || typeof product !== 'object' || !productHasOwnerAccount(product, indexes)) return false;
    return product.deleted !== true && !['deleted', 'removed'].includes(String(product.status || '').toLowerCase());
  });
}

function stampBusinessProduct(product, user) {
  return {
    ...product,
    businessId: String(user._id || user.id),
    sellerId: String(user._id || user.id),
    ownerId: String(user._id || user.id),
    userId: String(user._id || user.id),
    businessEmail: String(user.email || '').trim().toLowerCase(),
    sellerEmail: String(user.email || '').trim().toLowerCase(),
    businessName: product.businessName || user.businessName || user.name || '',
    status: ['draft', 'hidden', 'inactive', 'deleted', 'removed', 'sold'].includes(String(product.status || '').toLowerCase())
      ? product.status : 'active',
    isPublished: product.isPublished === false ? false : true,
  };
}

/**
 * Normalize business listings against the authenticated MongoDB account.
 * New IDs are owned by the authenticated seller. Existing records are only
 * repaired if orphaned or already owned by this seller; a listing belonging
 * to another valid account is never reassigned.
 */
function prepareBusinessProductsForWrite(existingValue, incomingValue, user, users) {
  const existing = Array.isArray(existingValue) ? existingValue : [];
  const incoming = Array.isArray(incomingValue) ? incomingValue : [];
  const indexes = indexUsers(users);
  const existingById = new Map(existing.filter(x => idOfProduct(x)).map(x => [idOfProduct(x), x]));
  const incomingById = new Map(incoming.filter(x => idOfProduct(x)).map(x => [idOfProduct(x), x]));
  const actorId = String(user._id || user.id);

  const normalizedIncoming = incoming.map(item => {
    if (!item || typeof item !== 'object' || !idOfProduct(item)) return item;
    const old = existingById.get(idOfProduct(item));
    if (!old) return stampBusinessProduct(item, user);
    const owner = accountForProduct(old, indexes);
    if (!owner || String(owner._id || owner.id) === actorId) return stampBusinessProduct(item, user);
    return item;
  });

  const repairedExisting = existing.map(item => {
    const id = idOfProduct(item);
    if (!id || !incomingById.has(id)) return item;
    const owner = accountForProduct(item, indexes);
    if (!owner) return stampBusinessProduct(item, user);
    return item;
  });

  return { existing: repairedExisting, incoming: normalizedIncoming };
}

function idOfProduct(item) {
  return String(item?._id ?? item?.id ?? item?.productId ?? '');
}

function buildMarketplaceStats(users, rawProducts) {
  const list = Array.isArray(users) ? users : [];
  const activeUsers = list.filter(user => user.isActive !== false);
  const indexes = indexUsers(list);
  const products = (Array.isArray(rawProducts) ? rawProducts : []).filter(product => productIsPubliclyAvailable(product, indexes));
  const categoryCounts = {};
  for (const product of products) {
    const category = String(product.category || '').trim().toLowerCase();
    if (category) categoryCounts[category] = (categoryCounts[category] || 0) + 1;
  }
  return {
    products: products.length,
    customers: activeUsers.filter(user => user.role === 'CUSTOMER').length,
    businesses: activeUsers.filter(user => user.role === 'BUSINESS').length,
    totalAccounts: activeUsers.length,
    categoryCounts,
  };
}
module.exports = { indexUsers, accountForProduct, productHasOwnerAccount, productIsPubliclyAvailable, validOwnedProducts, buildMarketplaceStats, stampBusinessProduct, prepareBusinessProductsForWrite };
