/**
 * @fileoverview TradeHub Frontend State & API Synchronization Adapter
 * Bridges legacy browser storage workflows with authenticated /api/state endpoints.
 */

(function () {
  'use strict';

  const API_ROOT = '/api';
  const safeJson = (value, fallback = null) => { try { return value == null ? fallback : JSON.parse(value); } catch { return fallback; } };
  const originalSetItem = Storage.prototype.setItem;
  const originalRemoveItem = Storage.prototype.removeItem;
  const originalGetItem = Storage.prototype.getItem;
  const THEMES = ['midnight', 'light', 'ocean', 'violet', 'sunset', 'emerald', 'rose', 'graphite', 'cyberpunk', 'royal', 'sand', 'forest'];
  const THEME_LABELS = { midnight: 'Midnight', light: 'Light', ocean: 'Ocean', violet: 'Violet', sunset: 'Sunset', emerald: 'Emerald', rose: 'Rose', graphite: 'Graphite', cyberpunk: 'Cyberpunk', royal: 'Royal', sand: 'Sand', forest: 'Forest' };
  const SHARED_KEYS = new Set(['tradehub_products', 'tradehub_coupons', 'tradehub_reviews', 'tradehub_logistics_listings']);
  const RELATED_KEYS_FOR_CLIENT = new Set(['tradehub_orders', 'tradehub_conversations', 'tradehub_logistics_bookings']);
  const USER_KEYS = new Set(['tradehub_cart', 'tradehub_wishlist', 'tradehub_theme', 'tradehub_preferences']);
  const pending = new Map();
  let readyForWrites = false;
  let readyPromise = Promise.resolve(true);
  let stateSyncError = '';
  let config = { googleClientId: '', googleMapsApiKey: '', razorpayKeyId: '', marketProvider: 'Yahoo Finance chart' };

  const getToken = () => localStorage.getItem('tradehub_auth_token') || '';
  const getUser = () => safeJson(localStorage.getItem('tradehub_current_user'));
  const normalizeUser = (user) => {
    if (!user) return null;
    const role = String(user.role || user.type || 'CUSTOMER').toUpperCase();
    return { ...user, id: String(user.id || user._id || ''), type: role.toLowerCase(), role,
      verified: Boolean(user.verified ?? user.isVerified), profileImage: user.profileImage || null };
  };
  const isStateKey = (key) => SHARED_KEYS.has(key) || RELATED_KEYS_FOR_CLIENT.has(key) || USER_KEYS.has(key) || /^tradehub_(cart|wishlist)_(customer|business)_[A-Za-z0-9_-]+$/i.test(key);
  const request = async (path, options = {}) => {
    const headers = { Accept: 'application/json', ...(options.headers || {}) };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetch(`${API_ROOT}${path}`, { ...options, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), credentials: 'same-origin' });
    } catch (error) {
      throw new Error('Cannot reach the TradeHub API. Start the backend with npm start from the backend folder.');
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) throw new Error(payload.message || `Request failed (${response.status})`);
    return payload;
  };
  const idOf = (item) => String(item ? (item.id ?? item._id ?? item.productId ?? item.orderId ?? item.bookingId ?? item.conversationId ?? '') : '');
  const mergeArrays = (localValue, remoteValue) => {
    const local = Array.isArray(localValue) ? localValue : [];
    const remote = Array.isArray(remoteValue) ? remoteValue : [];
    const out = new Map();
    remote.forEach((item, index) => out.set(idOf(item) || `remote:${index}`, item));
    local.forEach((item, index) => out.set(idOf(item) || `local:${index}`, item));
    return [...out.values()];
  };
  const saveLocal = (key, value) => originalSetItem.call(localStorage, key, JSON.stringify(value));
  const statePut = async (key, value, strict = false) => {
    if (!getToken() || !isStateKey(key)) return false;
    try {
      await request(`/state/${encodeURIComponent(key)}`, { method: 'PUT', body: { value }, keepalive: true });
      return true;
    } catch (error) {
      console.warn(`TradeHub could not sync ${key}:`, error.message);
      if (strict) throw error;
      return false;
    }
  };
  const scheduleStatePut = (key) => {
    if (!readyForWrites || !getToken() || !isStateKey(key)) return;
    const snapshot = safeJson(originalGetItem.call(localStorage, key));
    clearTimeout(pending.get(`${key}:timer`));
    const timer = setTimeout(() => {
      const work = (pending.get(key) || Promise.resolve()).catch(() => {}).then(() => statePut(key, snapshot));
      pending.set(key, work);
    }, 90);
    pending.set(`${key}:timer`, timer);
  };

  Storage.prototype.setItem = function (key, value) {
    originalSetItem.call(this, key, value);
    if (this === localStorage && isStateKey(String(key))) scheduleStatePut(String(key));
  };
  Storage.prototype.removeItem = function (key) {
    const before = this === localStorage ? safeJson(originalGetItem.call(localStorage, key)) : null;
    originalRemoveItem.call(this, key);
    if (this === localStorage && isStateKey(String(key)) && readyForWrites && getToken()) {
      statePut(String(key), Array.isArray(before) ? [] : null);
    }
  };

  async function syncLegacyState({ reloadIfNeeded = false } = {}) {
    if (!getToken()) return;
    const current = normalizeUser(getUser());
    if (!current) return;
    const reloadMarker = `tradehub_state_reloaded:${current.id}:${location.pathname}`;
    try {
      const response = await request('/state');
      const serverState = response.data || {};
      let changed = false;
      for (const [key, remoteValue] of Object.entries(serverState)) {
        if (!isStateKey(key)) continue;
        const localValue = safeJson(originalGetItem.call(localStorage, key));
        let merged = remoteValue;
        if (SHARED_KEYS.has(key) || RELATED_KEYS_FOR_CLIENT.has(key)) {
          // The backend is canonical. For products only, preserve locally cached listings
          // owned by this signed-in account if the server doesn't have their IDs yet;
          // the authenticated write below will normalize ownership on the server.
          merged = remoteValue;
          if (key === 'tradehub_products') {
            const remoteProducts = Array.isArray(remoteValue) ? remoteValue : [];
            const localProducts = Array.isArray(localValue) ? localValue : [];
            const knownIds = new Set(remoteProducts.map(idOf).filter(Boolean));
            const actorRefs = new Set([String(current.id || '').toLowerCase(), String(current.email || '').trim().toLowerCase()].filter(Boolean));
            const localOwnedMissing = localProducts.filter(item => {
              const id = idOf(item);
              if (!id || knownIds.has(id) || !item || typeof item !== 'object') return false;
              const refs = [item.businessId, item.sellerId, item.ownerId, item.userId, item.createdBy,
                item.businessEmail, item.sellerEmail, item.ownerEmail, item.email];
              return refs.some(ref => ref != null && actorRefs.has(String(ref).trim().toLowerCase()));
            });
            merged = [...remoteProducts, ...localOwnedMissing];
          }
        } else if (localValue !== null && localValue !== undefined) {
          merged = localValue;
        }
        if (JSON.stringify(localValue) !== JSON.stringify(merged)) {
          saveLocal(key, merged); changed = true;
        }
      }
      readyForWrites = true;
      stateSyncError = '';
      // Send local records (including legacy data created before an account was connected) to their APIs.
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && isStateKey(key)) {
          const value = safeJson(originalGetItem.call(localStorage, key));
          if (value !== null && value !== undefined) await statePut(key, value, key === 'tradehub_products');
        }
      }
      if (reloadIfNeeded && changed && !sessionStorage.getItem(reloadMarker)) {
        sessionStorage.setItem(reloadMarker, '1'); location.reload(); return;
      }
      if (!changed) sessionStorage.removeItem(reloadMarker);
      return true;
    } catch (error) {
      readyForWrites = true;
      stateSyncError = error.message || 'Cloud state sync failed';
      console.warn('TradeHub cloud state sync is unavailable:', error.message);
      return false;
    }
  }

  async function setSession(result) {
    if (!result?.token || !result?.user) throw new Error('The server did not return a valid session.');
    const user = normalizeUser(result.user);
    originalSetItem.call(localStorage, 'tradehub_auth_token', result.token);
    originalSetItem.call(localStorage, 'tradehub_current_user', JSON.stringify(user));
    const toPublic = u => ({ id: String(u.id || u._id || ''), name: u.name || '', email: String(u.email || '').toLowerCase(), type: String(u.type || u.role || 'CUSTOMER').toLowerCase(), businessName: u.businessName || u.name || '', verified: Boolean(u.verified ?? u.isVerified), verificationStatus: u.verificationStatus || '', profileImage: u.profileImage || null });
    const publicUser = toPublic(user);
    // Old browser-only user lists are not authoritative once the backend session is established.
    // For Admin sessions, refresh the local compatibility cache from the protected Users API.
    if (user.role === 'ADMIN') {
      try {
        const response = await request('/admin/users?limit=100');
        const list = (response.data || []).map(toPublic);
        originalSetItem.call(localStorage, 'tradehub_users', JSON.stringify(list));
      } catch {
        originalSetItem.call(localStorage, 'tradehub_users', JSON.stringify([publicUser]));
      }
    } else {
      const cached = safeJson(originalGetItem.call(localStorage, 'tradehub_users'), []);
      const list = Array.isArray(cached) ? cached.map(toPublic).filter(u => u.email && u.email !== publicUser.email) : [];
      list.push(publicUser);
      originalSetItem.call(localStorage, 'tradehub_users', JSON.stringify(list));
    }
    readyPromise = syncLegacyState({ reloadIfNeeded: false });
    await readyPromise;
    return user;
  }
  function clearSession() {
    originalRemoveItem.call(localStorage, 'tradehub_auth_token');
    originalRemoveItem.call(localStorage, 'tradehub_current_user');
    readyForWrites = false;
  }
  function roleDashboard(user = getUser()) {
    const role = String(user?.role || user?.type || '').toUpperCase();
    if (role === 'ADMIN') return '/pages/admin-dashboard.html';
    if (role === 'BUSINESS') return '/pages/business-dashboard.html';
    return '/pages/customer-dashboard.html';
  }

  const pathPrefix = location.pathname.toLowerCase().includes('/pages/') ? '' : 'pages/';
  const homeHref = location.pathname.toLowerCase().includes('/pages/') ? '../index.html' : 'index.html';
  const pageHref = (page) => `${pathPrefix}${page}`;
  const userNow = normalizeUser(getUser());
  const currentRole = String(userNow?.role || '').toUpperCase();
  const dashboardHref = roleDashboard(userNow);
  const nav = document.createElement('header');
  nav.className = 'th-navbar';
  nav.innerHTML = `
    <a class="th-brand" href="${homeHref}" aria-label="TradeHub home"><span class="th-brand-mark">T</span><span>Trade<span class="th-brand-highlight">Hub</span><small>BUY · SELL · TRADE</small></span></a>
    <button class="th-mobile-toggle" type="button" aria-label="Open navigation" aria-expanded="false">☰</button>
    <nav class="th-nav-links" aria-label="Main navigation">
      <a href="${homeHref}">Home</a><a href="${pageHref('products.html')}">Marketplace</a><a href="${pageHref('logistics.html')}">Logistics</a><a href="${pageHref('market.html')}">Live Markets</a>
      ${userNow && currentRole !== 'ADMIN' ? `<a href="${dashboardHref}">Dashboard</a>` : ''}
      ${currentRole === 'ADMIN' ? `<a href="${pageHref('admin-dashboard.html')}">Admin console</a>` : ''}
      ${currentRole === 'BUSINESS' ? `<a href="${pageHref('business-orders.html')}">Orders</a><a href="${pageHref('inventory.html')}">Inventory</a><a href="${pageHref('add-product.html')}">List a product</a>` : ''}
      ${currentRole === 'CUSTOMER' ? `<a href="${pageHref('orders.html')}">My orders</a><a href="${pageHref('wishlist.html')}">Wishlist</a>` : ''}
    </nav>
    <div class="th-nav-actions">
      <label class="th-theme-wrap" title="Change the website theme"><span aria-hidden="true">◐</span><select id="tradehubThemeSelect" aria-label="Website theme">${THEMES.map(theme => `<option value="${theme}">${THEME_LABELS[theme]}</option>`).join('')}</select></label>
      ${userNow ? `<a class="th-account-link" href="${dashboardHref}"><span class="th-avatar">${(userNow.name || 'U').trim().charAt(0).toUpperCase()}</span><span class="th-account-name">${escapeHtml(userNow.name || 'Account')}<small>${escapeHtml(currentRole || 'MEMBER')}</small></span></a><button class="th-login-btn" id="tradehubLogout" type="button">Log out</button>` : `<a class="th-login-link" id="loginBtn" href="${pageHref('login.html')}">Log in</a><a class="th-login-btn" href="${pageHref('register.html')}">Join TradeHub</a>`}
    </div>`;
  const styleLink = document.createElement('link'); styleLink.rel = 'stylesheet'; styleLink.href = location.pathname.toLowerCase().includes('/pages/') ? '../css/platform.css' : 'css/platform.css'; document.head.appendChild(styleLink);
  document.body.insertBefore(nav, document.body.firstChild);
  nav.querySelectorAll('.th-nav-links a').forEach(link => {
    try { if (new URL(link.href, location.href).pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) link.setAttribute('aria-current', 'page'); } catch {}
  });

  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  const applyTheme = (theme) => {
    const selected = THEMES.includes(theme) ? theme : 'midnight';
    document.documentElement.dataset.theme = selected;
    originalSetItem.call(localStorage, 'tradehub_theme', selected);
    const select = document.getElementById('tradehubThemeSelect'); if (select) select.value = selected;
  };
  applyTheme(originalGetItem.call(localStorage, 'tradehub_theme') || 'midnight');
  document.getElementById('tradehubThemeSelect')?.addEventListener('change', event => applyTheme(event.target.value));
  const mobileToggle = nav.querySelector('.th-mobile-toggle');
  mobileToggle.addEventListener('click', () => { const open = nav.classList.toggle('th-menu-open'); mobileToggle.setAttribute('aria-expanded', String(open)); mobileToggle.textContent = open ? '✕' : '☰'; });
  document.getElementById('tradehubLogout')?.addEventListener('click', async () => {
    const button = document.getElementById('tradehubLogout'); button.disabled = true; button.textContent = 'Saving…';
    try { await syncLegacyState({ reloadIfNeeded: false }); } catch {}
    clearSession(); location.href = homeHref;
  });
  document.addEventListener('click', event => {
    if (event.target.closest('.th-nav-links a')) { nav.classList.remove('th-menu-open'); mobileToggle.setAttribute('aria-expanded', 'false'); mobileToggle.textContent = '☰'; }
  });

  const configPromise = request('/config/public').then(payload => { config = { ...config, ...(payload.data || {}) }; return config; }).catch(() => config);
  const api = {
    request,
    get config() { return config; },
    configPromise,
    get currentUser() { return normalizeUser(getUser()); },
    get token() { return getToken(); },
    get ready() { return readyPromise; },
    get stateSyncError() { return stateSyncError; },
    setSession,
    clearSession,
    syncLegacyState,
    async saveState(key, value) { return request(`/state/${encodeURIComponent(String(key).replace(/^tradehub_/, ''))}`, { method: 'PUT', body: { value } }); },
    roleDashboard,
    async createPaymentOrder(amount) { return request('/payments/create-order', { method: 'POST', body: { amount, currency: 'INR' } }); },
    async verifyPayment(payload) { return request('/payments/verify', { method: 'POST', body: payload }); },
    async geocode(address) { return request(`/maps/geocode?q=${encodeURIComponent(address)}`); },
    async getQuotes(symbols) { return request(`/market/quotes?symbols=${encodeURIComponent(symbols.join(','))}`); },
    async getPublicStats() { return request('/public/stats'); },
    async ensureGoogleScript() {
      const conf = await configPromise;
      if (!conf.googleMapsApiKey) return false;
      if (window.google?.maps) return true;
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-tradehub-google-maps]');
        if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
        const script = document.createElement('script'); script.async = true; script.defer = true; script.dataset.tradehubGoogleMaps = '1';
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(conf.googleMapsApiKey)}`;
        script.onload = resolve; script.onerror = () => reject(new Error('Google Maps JavaScript API could not load. Check API key and enabled APIs.')); document.head.appendChild(script);
      });
      return Boolean(window.google?.maps);
    },
  };
  window.TradeHubAPI = api;
  window.TradeHubLogout = () => { clearSession(); location.href = homeHref; };
  window.TradeHubMaps = {
    async geocode(address) { return api.geocode(address); },
    async render(element, address, options = {}) {
      if (!element) throw new Error('Map element is missing.');
      const locations = await api.geocode(address);
      const first = locations.data?.[0];
      if (!first) throw new Error('No matching location was found.');
      try {
        const hasGoogle = await api.ensureGoogleScript();
        if (hasGoogle) {
          const map = new google.maps.Map(element, { center: { lat: first.lat, lng: first.lng }, zoom: options.zoom || 14, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
          new google.maps.Marker({ position: { lat: first.lat, lng: first.lng }, map, title: first.label });
          return { provider: 'Google Maps', location: first };
        }
      } catch (error) { console.warn(error.message); }
      element.innerHTML = `<iframe title="Map for ${escapeHtml(first.label)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" width="100%" height="100%" style="border:0;min-height:300px" src="https://www.openstreetmap.org/export/embed.html?bbox=${first.lng - 0.02}%2C${first.lat - 0.02}%2C${first.lng + 0.02}%2C${first.lat + 0.02}&layer=mapnik&marker=${first.lat}%2C${first.lng}"></iframe>`;
      return { provider: 'OpenStreetMap fallback', location: first };
    },
  };

  async function refreshAdminUserCache() {
    const current = normalizeUser(getUser());
    if (!getToken() || current?.role !== 'ADMIN') return;
    try {
      const response = await request('/admin/users?limit=100');
      const users = (response.data || []).map(u => ({
        id: String(u.id || u._id || ''), name: u.name || '', email: String(u.email || '').toLowerCase(),
        type: String(u.type || u.role || 'CUSTOMER').toLowerCase(), businessName: u.businessName || u.name || '',
        verified: Boolean(u.verified ?? u.isVerified), verificationStatus: u.verificationStatus || '', profileImage: u.profileImage || null,
      }));
      originalSetItem.call(localStorage, 'tradehub_users', JSON.stringify(users));
    } catch (error) { console.warn('TradeHub account cache could not refresh:', error.message); }
  }

  // Restore account-specific state and reconcile legacy user cache with backend truth.
  if (getToken()) {
    readyPromise = (async () => {
      await refreshAdminUserCache();
      return syncLegacyState({ reloadIfNeeded: true });
    })();
  }

  // Queue pending state writes before navigation. keepalive lets the request survive page teardown.
  window.addEventListener('pagehide', () => {
    if (!getToken()) return;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && isStateKey(key)) {
        const value = safeJson(originalGetItem.call(localStorage, key));
        if (value !== null && value !== undefined) statePut(key, value);
      }
    }
  });
})();
