import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import styles from './Navbar.module.css';

const themes = ['midnight', 'light', 'ocean', 'violet', 'sunset', 'emerald', 'rose', 'graphite', 'cyberpunk', 'royal', 'sand', 'forest'];
function readUser() {
  try { return JSON.parse(localStorage.getItem('tradehub_current_user') || 'null'); }
  catch { return null; }
}

export default function Navbar() {
  const [user, setUser] = useState(readUser);
  const [theme, setTheme] = useState(() => localStorage.getItem('tradehub_theme') || 'midnight');
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const role = String(user?.role || user?.type || '').toUpperCase();
  const dashboard = role === 'ADMIN' ? '/pages/admin-dashboard.html' : role === 'BUSINESS' ? '/pages/business-dashboard.html' : '/pages/customer-dashboard.html';

  useEffect(() => { setUser(readUser()); setMenuOpen(false); }, [location.pathname]);
  useEffect(() => { const refreshUser=()=>setUser(readUser()); window.addEventListener('tradehubUserUpdated',refreshUser); return()=>window.removeEventListener('tradehubUserUpdated',refreshUser); }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('tradehub_theme', theme);
  }, [theme]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try { await window.TradeHubAPI?.syncLegacyState?.({ reloadIfNeeded: false }); } catch { /* preserve local logout */ }
    if (window.TradeHubLogout) window.TradeHubLogout();
    else { localStorage.removeItem('tradehub_auth_token'); localStorage.removeItem('tradehub_current_user'); setUser(null); window.location.assign('/'); }
    setLoggingOut(false);
  }

  const navItems = [
    ['/', 'Home'], ['/pages/products.html', 'Marketplace'], ['/pages/logistics.html', 'Logistics'], ['/pages/market.html', 'Live Markets'],
  ];
  if (user && role !== 'ADMIN') navItems.push([dashboard, 'Dashboard'], ['/pages/logistics-bookings.html', 'Logistics bookings'], ['/pages/list-logistics.html', 'List logistics'], ['/pages/messages.html', 'Messages']);
  if (role === 'ADMIN') navItems.push(['/pages/messages.html', 'Messages']);
  if (role === 'ADMIN') navItems.push(['/pages/admin-dashboard.html', 'Admin console']);
  if (role === 'BUSINESS') navItems.push(['/pages/business-orders.html', 'Orders'], ['/pages/inventory.html', 'Inventory'], ['/pages/add-product.html', 'List a product']);
  if (role === 'CUSTOMER') navItems.push(['/pages/orders.html', 'My orders'], ['/pages/wishlist.html', 'Wishlist']);

  return (
    <header className={`${styles.navbar} ${menuOpen ? styles.menuOpen : ''}`}>
      <a className={styles.brand} href="/" aria-label="TradeHub home">
        <span className={styles.brandMark}>T</span><span>Trade<span className={styles.brandHighlight}>Hub</span><small>BUY · SELL · TRADE</small></span>
      </a>
      <button className={styles.mobileToggle} type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? '✕' : '☰'}</button>
      <nav className={styles.links} aria-label="Main navigation">
        {navItems.map(([to, label]) => <a key={`${to}-${label}`} href={to} aria-current={location.pathname === to ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{label}</a>)}
      </nav>
      <div className={styles.actions}>
        <label className={styles.themeWrap} title="Change the website theme"><span aria-hidden="true">◐</span>
          <select className={styles.themeSelect} value={theme} onChange={(event) => setTheme(event.target.value)} aria-label="Website theme">
            {themes.map((item) => <option value={item} key={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
          </select>
        </label>
        {user ? <>
          <a className={styles.account} href={dashboard}><span className={styles.avatar}>{String(user.name || 'U').trim().charAt(0).toUpperCase()}</span><span className={styles.accountName}>{user.name || 'Account'}<small>{role || 'MEMBER'}</small></span></a>
          <button className={styles.loginButton} id="tradehubLogout" type="button" disabled={loggingOut} onClick={logout}>{loggingOut ? 'Saving…' : 'Log out'}</button>
        </> : <>
          <a className={styles.loginLink} id="loginBtn" href="/pages/login.html">Log in</a>
          <a className={styles.loginButton} href="/pages/register.html">Join TradeHub</a>
        </>}
      </div>
    </header>
  );
}
