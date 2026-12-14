import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import styles from './Auth.module.css';

function AuthShell({ title, subtitle, error, children, footer, mode }) {
  return <main className={styles.page}><section className={styles.card}>
    <Link to="/" className={styles.logo}><span>T</span>Trade<strong>Hub</strong></Link>
    <h1>{title}</h1><p className={styles.subtitle}>{subtitle}</p>
    {error && <div className={styles.error} role="alert">{error}</div>}
    {children}
    <div className={styles.divider}><span>OR</span></div>
    <div id={mode === 'register' ? 'googleRegister' : 'googleLogin'} className={styles.googleHost} />
    <p className={styles.switch}>{footer}</p>
    <Link to="/" className={styles.backHome}>← Back to TradeHub</Link>
  </section></main>;
}

function getApi() { return window.TradeHubAPI; }
async function completeSignIn(result, navigate, location) {
  const api = getApi();
  if (!api?.setSession) throw new Error('TradeHub authentication is not initialized. Refresh the page and try again.');
  const user = await api.setSession(result.data || result);
  const params = new URLSearchParams(location.search);
  const storedReturn = localStorage.getItem('tradehub_return_url');
  const returnUrl = storedReturn || params.get('returnUrl');
  if (storedReturn) localStorage.removeItem('tradehub_return_url');
  const safeReturn = returnUrl && /^\/(pages\/|index\.html)/i.test(returnUrl) && !/login\.html|register\.html/i.test(returnUrl);
  navigate(safeReturn ? returnUrl : api.roleDashboard(user), { replace: true });
}

function useGoogleAuth(mode, setError, navigate, location, role) {
  useEffect(() => {
    let alive = true;
    const hostId = mode === 'register' ? 'googleRegister' : 'googleLogin';
    const init = async () => {
      const api = getApi();
      if (!api) return;
      const config = await api.configPromise;
      if (!alive) return;
      const host = document.getElementById(hostId);
      if (!host) return;
      if (!config.googleClientId) {
        host.innerHTML = '<button type="button" class="tradehub-google-fallback">🔵 Continue with Google</button>';
        host.querySelector('button')?.addEventListener('click', () => setError('Google sign-in needs GOOGLE_CLIENT_ID in backend/.env and the matching origin enabled in Google Cloud Console. Email/password sign-in is available now.'));
        return;
      }
      try {
        await new Promise((resolve, reject) => {
          if (window.google?.accounts?.id) return resolve();
          const existing = document.querySelector('script[data-tradehub-google-identity]');
          if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
          const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.defer = true; script.dataset.tradehubGoogleIdentity = '1'; script.onload = resolve; script.onerror = () => reject(new Error('Google sign-in library could not load.')); document.head.appendChild(script);
        });
        if (!alive || !window.google?.accounts?.id) return;
        host.innerHTML = '';
        window.google.accounts.id.initialize({ client_id: config.googleClientId, callback: async (response) => {
          try {
            setError('');
            const selectedRole = role || 'CUSTOMER';
            const result = await api.request('/auth/google', { method: 'POST', body: { credential: response.credential, role: selectedRole } });
            await completeSignIn(result, navigate, location);
          } catch (error) { setError(error.message || 'Google sign-in failed.'); }
        } });
        window.google.accounts.id.renderButton(host, { type: 'standard', theme: document.documentElement.dataset.theme === 'light' ? 'outline' : 'filled_blue', size: 'large', shape: 'rectangular', text: mode === 'register' ? 'signup_with' : 'signin_with', width: 290 });
      } catch (error) { if (alive) setError(error.message || 'Google sign-in unavailable.'); }
    };
    init();
    return () => { alive = false; };
  }, [mode, navigate, location, role, setError]);
}

export function Login() {
  const navigate = useNavigate(); const location = useLocation();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useGoogleAuth('login', setError, navigate, location, 'CUSTOMER');
  useEffect(() => { const api = getApi(); if (api?.currentUser) navigate(api.roleDashboard(api.currentUser), { replace: true }); }, [navigate]);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { const api = getApi(); if (!api) throw new Error('TradeHub API is not initialized. Refresh the page and try again.'); const result = await api.request('/auth/login', { method: 'POST', body: { email: email.trim(), password } }); await completeSignIn(result, navigate, location); }
    catch (err) { setError(err.message || 'Login failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <AuthShell title="Welcome back" subtitle="Login to continue to TradeHub" error={error} mode="login" footer={<>Don't have an account? <Link to="/pages/register.html">Create Account</Link></>}>
    <form className={styles.form} onSubmit={submit}>
      <label>Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required /></label>
      <button className={styles.submit} type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
    </form>
  </AuthShell>;
}

export function Register() {
  const navigate = useNavigate(); const location = useLocation();
  const [role, setRole] = useState('CUSTOMER'); const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useGoogleAuth('register', setError, navigate, location, role);
  useEffect(() => { const api = getApi(); if (api?.currentUser) navigate(api.roleDashboard(api.currentUser), { replace: true }); }, [navigate]);
  async function submit(event) {
    event.preventDefault(); setError('');
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    if (password !== confirm) return setError('Your passwords do not match.');
    setBusy(true);
    try { const api = getApi(); if (!api) throw new Error('TradeHub API is not initialized. Refresh the page and try again.'); const result = await api.request('/auth/register', { method: 'POST', body: { name: name.trim(), email: email.trim(), password, role } }); await completeSignIn(result, navigate, location); }
    catch (err) { setError(err.message || 'Registration failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <AuthShell title="Create account" subtitle="Join the TradeHub marketplace" error={error} mode="register" footer={<>Already have an account? <Link to="/pages/login.html">Login</Link></>}>
    <form className={styles.form} onSubmit={submit}>
      <fieldset className={styles.rolePicker}><legend>Register as</legend>
        <label className={role === 'CUSTOMER' ? styles.selectedRole : ''}><input type="radio" name="role" value="CUSTOMER" checked={role === 'CUSTOMER'} onChange={() => setRole('CUSTOMER')} /><span>👤</span>Customer</label>
        <label className={role === 'BUSINESS' ? styles.selectedRole : ''}><input type="radio" name="role" value="BUSINESS" checked={role === 'BUSINESS'} onChange={() => setRole('BUSINESS')} /><span>🏢</span>Business</label>
      </fieldset>
      <label>Full Name<input type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required minLength={2} /></label>
      <label>Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      <label>Password<input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8} /></label>
      <label>Confirm Password<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm your password" required /></label>
      <button className={styles.submit} type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create Account'}</button>
    </form>
  </AuthShell>;
}
