import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import styles from './CustomerDashboard.module.css';

const readUser = () => { try { return JSON.parse(localStorage.getItem('tradehub_current_user') || 'null'); } catch { return null; } };
const readProducts = () => { try { const value = JSON.parse(localStorage.getItem('tradehub_products') || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const isCustomerProduct = product => product?.sourceType === 'customer' || product?.isUsed === true || product?.isCustomerProduct === true;
const isSold = product => product?.status === 'sold' || product?.sold === true || Number(product?.stock) <= 0;

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const user = useMemo(readUser, []);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cartCount, setCartCount] = useState(0);
  const [notice, setNotice] = useState('');

  const refresh = () => {
    const all = readProducts();
    setProducts(all.filter(product => isCustomerProduct(product) && String(product.sellerId) === String(user?.id)));
    setOrders(window.getOrders?.() || []);
    setCartCount((window.getCart?.() || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0));
  };

  useEffect(() => {
    let active = true;
    if (!user || String(user.type || user.role || '').toLowerCase() !== 'customer') {
      localStorage.setItem('tradehub_return_url', '/pages/customer-dashboard.html');
      navigate('/pages/login.html', { replace: true });
      return () => { active = false; };
    }
    (async () => {
      try { await window.TradeHubAPI?.ready; } catch { /* cached state remains available */ }
      if (active) refresh();
    })();
    const onStorage = () => active && refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('tradehubStateUpdated', onStorage);
    return () => { active = false; window.removeEventListener('storage', onStorage); window.removeEventListener('tradehubStateUpdated', onStorage); };
  }, []);

  const activeCount = products.filter(product => !isSold(product)).length;
  const soldCount = products.length - activeCount;
  const sales = useMemo(() => products.filter(isSold).map(product => ({
    product,
    sale: window.getBuyerDetailsForSale?.(user?.id, product.id) || null,
  })), [products, user]);

  function removeListing(productId) {
    const ok = window.deleteProduct?.(productId);
    if (ok === false) { setNotice('This listing could not be removed.'); return; }
    refresh(); setNotice('Listing removed.');
  }

  if (!user || String(user.type || user.role || '').toLowerCase() !== 'customer') return null;

  return <main className={styles.page}>
    <section className={styles.hero}>
      <div><span className={styles.eyebrow}>CUSTOMER DASHBOARD</span><h1>Welcome, {user.name || 'Customer'}</h1><p>Your marketplace activity, orders and pre-owned listings in one place.</p>
        <div className={styles.actions}><Link className={styles.primary} to="/pages/products.html">Continue shopping <span>→</span></Link><Link className={styles.secondary} to="/pages/sell-used-product.html">♻️ Sell a used product</Link></div>
      </div>
      <div className={styles.avatar}>{String(user.name || 'C').trim().charAt(0).toUpperCase()}</div>
    </section>

    <section className={styles.stats} aria-label="Account overview">
      <article><span>🛍️</span><strong>{orders.length}</strong><small>Orders</small></article>
      <article><span>🛒</span><strong>{cartCount}</strong><small>Items in cart</small></article>
      <article><span>♻️</span><strong>{activeCount}</strong><small>Active listings</small></article>
      <article><span>✓</span><strong>{soldCount}</strong><small>Sold listings</small></article>
    </section>

    <section className={styles.shortcuts}><header><div><span className={styles.eyebrow}>YOUR TRADEHUB</span><h2>Quick access</h2></div></header>
      <div className={styles.shortcutGrid}>
        <Link to="/pages/orders.html"><span>📦</span><b>My orders</b><small>Track purchases and deliveries</small></Link>
        <Link to="/pages/cart.html"><span>🛒</span><b>Shopping cart</b><small>Review items before checkout</small></Link>
        <Link to="/pages/wishlist.html"><span>♡</span><b>Wishlist</b><small>Products saved for later</small></Link>
        <Link to="/pages/messages.html"><span>💬</span><b>Messages</b><small>Talk to sellers and buyers</small></Link>
        <Link to="/pages/logistics-bookings.html"><span>🚚</span><b>Logistics</b><small>Manage your delivery bookings</small></Link>
        <Link to="/pages/sell-used-product.html"><span>♻️</span><b>Sell used product</b><small>List something you no longer need</small></Link>
      </div>
    </section>

    <section className={styles.listings}>
      <header><div><span className={styles.eyebrow}>C2C MARKETPLACE</span><h2>My used products</h2><p>Manage the second-hand products you have listed on TradeHub.</p></div><Link className={styles.secondary} to="/pages/sell-used-product.html">+ Add listing</Link></header>
      {!products.length ? <div className={styles.empty}><span>♻️</span><h3>You haven't listed anything yet</h3><p>Sell an unused product and connect with other customers.</p><Link className={styles.primary} to="/pages/sell-used-product.html">Sell your first product</Link></div> :
        <div className={styles.productGrid}>{products.map(product => {
          const sold = isSold(product);
          const sale = sales.find(item => String(item.product.id) === String(product.id))?.sale;
          return <article className={styles.product} key={String(product.id)}>
            <Link className={styles.image} to={`/pages/product-details.html?id=${encodeURIComponent(product.id)}`}>{product.image ? <img src={product.image} alt={product.name || 'Product'} /> : <span>♻️</span>}</Link>
            <div className={styles.productBody}><span className={styles.pill}>PRE-OWNED</span><h3>{product.name}</h3><strong>{money(product.retailPrice ?? product.price)}</strong>
              <small className={sold ? styles.sold : styles.active}>{sold ? '● SOLD' : '● ACTIVE'}</small>
              <p>Condition: {product.condition || 'Not specified'}</p><p>Age: {product.productAge ? `${product.productAge} ${product.productAgeUnit || 'years'}` : 'Not specified'}</p>
              {sold && <div className={styles.saleInfo}><b>Sale details</b><p>Buyer: {sale?.buyerName || 'Information unavailable'}</p>{sale?.createdAt && <p>Sold: {new Date(sale.createdAt).toLocaleDateString('en-IN')}</p>}{sale?.orderId && <Link to={`/pages/sale-details.html?id=${encodeURIComponent(sale.orderId)}`}>View sale →</Link>}{sale?.buyerId && <button onClick={() => navigate(`/pages/messages.html?userId=${encodeURIComponent(sale.buyerId)}&userName=${encodeURIComponent(sale.buyerName || 'Customer')}`)}>Contact buyer</button>}</div>}
              <div className={styles.productActions}><Link to={`/pages/product-details.html?id=${encodeURIComponent(product.id)}`}>View</Link>{!sold && <Link to={`/pages/edit-used-product.html?id=${encodeURIComponent(product.id)}`}>Edit</Link>}<button onClick={() => removeListing(product.id)}>Remove</button></div>
            </div>
          </article>;
        })}</div>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
    </section>
  </main>;
}
