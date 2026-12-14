/**
 * @fileoverview Frontend Authentication & Session Handler
 * Manages user login, registration, JWT token storage, and role-based access redirects.
 */

(function () {
  'use strict';
  const api = window.TradeHubAPI;
  const safeUserList = (users) => (Array.isArray(users) ? users : []).map(user => ({
    id: String(user.id || user._id || ''), name: user.name || '', email: String(user.email || '').toLowerCase(),
    type: String(user.type || user.role || 'CUSTOMER').toLowerCase(), businessName: user.businessName || '',
    verified: Boolean(user.verified ?? user.isVerified), verificationStatus: user.verificationStatus || '', profileImage: user.profileImage || null,
  })).filter(user => user.id || user.email);
  function showError(id, message) {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = message;
    node.style.display = 'block';
    node.setAttribute('role', 'alert');
  }
  function clearError(id) {
    const node = document.getElementById(id);
    if (node) { node.textContent = ''; node.style.display = 'none'; }
  }
  async function signedIn(result) {
    const user = await api.setSession(result.data || result);
    const query = new URLSearchParams(location.search);
    const returnUrl = localStorage.getItem('tradehub_return_url') || query.get('returnUrl');
    if (localStorage.getItem('tradehub_return_url')) localStorage.removeItem('tradehub_return_url');
    const allowedReturn = returnUrl && /^\/(pages\/|index\.html)/i.test(returnUrl) && !returnUrl.includes('login.html') && !returnUrl.includes('register.html');
    location.href = allowedReturn ? returnUrl : api.roleDashboard(user);
  }
  function setBusy(form, busy, label) {
    const button = form?.querySelector('button[type="submit"]');
    if (!button) return;
    if (busy) { button.dataset.oldText = button.textContent; button.disabled = true; button.textContent = label || 'Please wait…'; }
    else { button.disabled = false; button.textContent = button.dataset.oldText || button.textContent; }
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) registerForm.addEventListener('submit', async event => {
    event.preventDefault(); clearError('registerError');
    const name = document.getElementById('registerName')?.value.trim() || '';
    const email = document.getElementById('registerEmail')?.value.trim() || '';
    const password = document.getElementById('registerPassword')?.value || '';
    const confirm = document.getElementById('registerConfirmPassword')?.value || '';
    const selected = document.querySelector('input[name="userType"]:checked');
    if (!selected) return showError('registerError', 'Choose Customer or Business to continue.');
    if (password.length < 8) return showError('registerError', 'Use a password with at least 8 characters.');
    if (password !== confirm) return showError('registerError', 'Your passwords do not match.');
    setBusy(registerForm, true, 'Creating account…');
    try {
      const result = await api.request('/auth/register', { method: 'POST', body: { name, email, password, role: selected.value.toUpperCase() } });
      await signedIn(result);
    } catch (error) { showError('registerError', error.message); }
    finally { setBusy(registerForm, false); }
  });

  const loginForm = document.getElementById('loginForm');
  if (loginForm) loginForm.addEventListener('submit', async event => {
    event.preventDefault(); clearError('loginError'); setBusy(loginForm, true, 'Signing in…');
    try {
      const result = await api.request('/auth/login', { method: 'POST', body: {
        email: document.getElementById('loginEmail')?.value.trim() || '',
        password: document.getElementById('loginPassword')?.value || '',
      } });
      await signedIn(result);
    } catch (error) { showError('loginError', error.message); }
    finally { setBusy(loginForm, false); }
  });

  async function setupGoogleButton(id) {
    const host = document.getElementById(id);
    if (!host) return;
    const originalLabel = host.textContent || 'Continue with Google';
    const config = await api.configPromise;
    if (!config.googleClientId) {
      host.textContent = originalLabel;
      host.addEventListener('click', () => showError(id === 'googleRegister' ? 'registerError' : 'loginError', 'Google sign-in needs GOOGLE_CLIENT_ID in backend/.env and the matching origin enabled in Google Cloud Console. Email/password sign-in is available now.'));
      return;
    }
    try {
      await new Promise((resolve, reject) => {
        if (window.google?.accounts?.id) return resolve();
        const existing = document.querySelector('script[data-tradehub-google-identity]');
        if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
        const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.defer = true; script.dataset.tradehubGoogleIdentity = '1';
        script.onload = resolve; script.onerror = () => reject(new Error('Google sign-in library could not load.')); document.head.appendChild(script);
      });
      host.innerHTML = '';
      window.google.accounts.id.initialize({ client_id: config.googleClientId, callback: async response => {
        clearError('loginError'); clearError('registerError');
        try {
          const selectedRole = document.querySelector('input[name="userType"]:checked')?.value?.toUpperCase() || 'CUSTOMER';
          const result = await api.request('/auth/google', { method: 'POST', body: { credential: response.credential, role: selectedRole } });
          await signedIn(result);
        } catch (error) { showError(document.getElementById('registerForm') ? 'registerError' : 'loginError', error.message); }
      } });
      window.google.accounts.id.renderButton(host, { type: 'standard', theme: document.documentElement.dataset.theme === 'light' ? 'outline' : 'filled_blue', size: 'large', shape: 'rectangular', text: id === 'googleRegister' ? 'signup_with' : 'signin_with', width: 290 });
    } catch (error) { host.textContent = 'Google sign-in unavailable'; showError(id === 'googleRegister' ? 'registerError' : 'loginError', error.message); }
  }
  setupGoogleButton('googleLogin');
  setupGoogleButton('googleRegister');

  const current = api.currentUser;
  if (current && (loginForm || registerForm)) location.replace(api.roleDashboard(current));

  // The old pages called logout() inline; retain that compatibility while using JWT sessions.
  window.logout = function () { if (window.TradeHubLogout) window.TradeHubLogout(); else { localStorage.removeItem('tradehub_auth_token'); localStorage.removeItem('tradehub_current_user'); location.href = '../index.html'; } };
})();
