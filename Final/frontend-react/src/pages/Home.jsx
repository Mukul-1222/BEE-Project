import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import styles from './Home.module.css';

const categories = [
  ['📱', 'Electronics'], ['👕', 'Fashion'], ['🏠', 'Home & Kitchen'], ['🍎', 'Groceries'],
  ['⚽', 'Sports'], ['💄', 'Beauty'], ['🔧', 'Industrial'], ['📦', 'Wholesale'],
];

export default function Home() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ products: 0, businesses: 0, customers: 0, categoryCounts: {} });
  const [search, setSearch] = useState('');
  const [statsState, setStatsState] = useState('loading');
  const user = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('tradehub_current_user') || 'null'); }
    catch { return null; }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const api = window.TradeHubAPI;
        if (!api?.getPublicStats) throw new Error('TradeHub API is not initialized');
        const response = await api.getPublicStats();
        if (active) { setStats({ products: 0, businesses: 0, customers: 0, categoryCounts: {}, ...(response.data || {}) }); setStatsState('ready'); }
      } catch { if (active) setStatsState('unavailable'); }
    };
    load();
    return () => { active = false; };
  }, []);

  function goSearch(category) {
    const params = new URLSearchParams();
    const term = category || search.trim();
    if (term) params.set(category ? 'category' : 'search', term);
    navigate(`/pages/products.html${params.size ? `?${params.toString()}` : ''}`);
  }

  function goMarket(mode) {
    navigate(`/pages/products.html?market=${encodeURIComponent(mode)}`);
  }

  function startSelling() {
    if (!user) return navigate('/pages/login.html');
    const role = String(user.role || user.type || '').toUpperCase();
    navigate(role === 'BUSINESS' ? '/pages/add-product.html' : role === 'CUSTOMER' ? '/pages/sell-used-product.html' : '/pages/admin-dashboard.html');
  }

  const countFor = (name) => {
    const counts = stats.categoryCounts || {};
    return counts[name.toLowerCase()] ?? counts[name] ?? 0;
  };

  return <main className={styles.home}>
    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}><i /> India's Smart Marketplace</span>
          <h1>Buy. <span>Sell.</span><br />Trade.</h1>
          <p>A unified marketplace connecting customers, businesses and suppliers — all in one place.</p>
          <form className={styles.search} onSubmit={(event) => { event.preventDefault(); goSearch(); }}>
            <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Search products, brands or categories..." aria-label="Search products" />
            <button type="submit">Search</button>
          </form>
          <div className={styles.heroActions}>
            <button type="button" className={styles.primary} onClick={() => navigate('/pages/products.html')}>Explore Products <span>→</span></button>
            <button type="button" className={styles.secondary} onClick={startSelling}>Start Selling</button>
          </div>
          <div className={styles.stats} aria-live="polite">
            <div><strong>{statsState === 'loading' ? '—' : stats.products.toLocaleString('en-IN')}</strong><span>Products</span></div>
            <div><strong>{statsState === 'loading' ? '—' : stats.businesses.toLocaleString('en-IN')}</strong><span>Businesses</span></div>
            <div><strong>{statsState === 'loading' ? '—' : stats.customers.toLocaleString('en-IN')}</strong><span>Customers</span></div>
          </div>
          {statsState === 'unavailable' && <small className={styles.statsNote}>Live marketplace statistics are temporarily unavailable.</small>}
        </div>
        <div className={styles.heroVisual} aria-label="TradeHub marketplace illustration">
          <div className={`${styles.floatCard} ${styles.cardOne}`}><span>📦</span><div><b>Inventory</b><small>Live tracking</small></div></div>
          <div className={`${styles.floatCard} ${styles.cardTwo}`}><span>🚚</span><div><b>Delivery</b><small>On the way</small></div></div>
          <div className={styles.orbit}><div><b>TH</b><small>TRADE HUB</small></div></div>
          <div className={styles.orbitRing} />
        </div>
      </div>
    </section>

    <section className={styles.section}>
      <div className={styles.sectionHeading}><span className={styles.sectionLabel}>MARKETPLACE</span><h2>One platform. <em>Every transaction.</em></h2><p>Whether you're buying for yourself, supplying your store, or selling your own products — TradeHub connects you.</p></div>
      <div className={styles.marketGrid}>
        <button className={styles.marketCard} onClick={() => goMarket('b2c')}><span className={styles.marketIcon}>🛍️</span><small>B2C</small><h3>Business → Customer</h3><p>Discover products from verified businesses and purchase them directly.</p><span className={styles.cardArrow}>Explore marketplace →</span></button>
        <button className={`${styles.marketCard} ${styles.featured}`} onClick={() => goMarket('b2b')}><span className={styles.marketIcon}>🏢</span><small>B2B</small><h3>Business → Business</h3><p>Buy products in bulk at wholesale prices for your business or store.</p><span className={styles.cardArrow}>Explore wholesale →</span></button>
        <button className={styles.marketCard} onClick={() => goMarket('c2c')}><span className={styles.marketIcon}>🔄</span><small>C2C</small><h3>Customer → Customer</h3><p>Sell products you no longer need and discover great deals from others.</p><span className={styles.cardArrow}>Explore listings →</span></button>
      </div>
    </section>

    <section className={`${styles.section} ${styles.categorySection}`}>
      <div className={styles.sectionHeading}><span className={styles.sectionLabel}>CATEGORIES</span><h2>Explore by <em>category</em></h2><p>Find what you need across popular marketplace categories.</p></div>
      <div className={styles.categoryGrid}>{categories.map(([icon, name]) => <button key={name} className={styles.categoryCard} onClick={() => goSearch(name)}><span>{icon}</span><b>{name}</b><small>{countFor(name)} products</small></button>)}</div>
    </section>

    <section className={styles.bottomCta}><div><span className={styles.sectionLabel}>READY TO GET STARTED?</span><h2>Your next opportunity starts here.</h2><p>Join a marketplace built for customers, businesses and growing suppliers.</p></div><div className={styles.ctaActions}><Link to="/pages/register.html" className={styles.primary}>Create an account</Link><Link to="/pages/products.html" className={styles.secondary}>Browse products</Link></div></section>
    <footer className={styles.footer}><Link to="/" className={styles.footerBrand}>Trade<span>Hub</span></Link><p>Buy · Sell · Trade — all in one place.</p><div><Link to="/pages/products.html">Marketplace</Link><Link to="/pages/logistics.html">Logistics</Link><Link to="/pages/market.html">Live Markets</Link><Link to="/pages/login.html">Account</Link></div><small>© {new Date().getFullYear()} TradeHub. All rights reserved.</small></footer>
  </main>;
}
