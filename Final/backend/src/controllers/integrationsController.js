const crypto = require('node:crypto');
const User = require('../models/User');
const { generateToken } = require('../utils/jwt');

const quoteCache = new Map();
const QUOTE_CACHE_MS = 15_000;
const publicConfig = (req, res) => res.json({ success: true, data: {
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  razorpayKeyId: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') ? process.env.RAZORPAY_KEY_ID : '',
  apiBaseUrl: process.env.PUBLIC_API_BASE_URL || '',
  googleSignInMode: process.env.GOOGLE_CLIENT_ID ? 'configured' : 'needs-provider-credentials',
  mapsMode: process.env.GOOGLE_MAPS_API_KEY ? 'google-maps' : 'openstreetmap-demo-fallback',
  paymentMode: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') && process.env.RAZORPAY_KEY_SECRET ? 'razorpay-test' : 'demo-no-charge',
  marketProvider: process.env.FINNHUB_API_KEY ? 'Finnhub' : 'Yahoo Finance chart',
} });

function getJson(url, headers = {}) {
  return fetch(url, { headers: { 'User-Agent': 'TradeHub/1.0 (+market data)', ...headers }, signal: AbortSignal.timeout(12_000) })
    .then(async response => {
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error?.description || payload?.message || `Provider returned HTTP ${response.status}`);
      return payload;
    });
}
function postJson(url, body, headers = {}) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) })
    .then(async response => {
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error?.description || payload?.message || `Provider returned HTTP ${response.status}`);
      return payload;
    });
}
async function verifyGoogleCredential(req, res) {
  const { credential, role } = req.body || {};
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ success: false, message: 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID to backend/.env.' });
  if (!credential || typeof credential !== 'string') return res.status(400).json({ success: false, message: 'A Google credential is required.' });
  try {
    const tokenInfo = await getJson(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (tokenInfo.aud !== clientId || tokenInfo.email_verified !== 'true' || !tokenInfo.email) {
      return res.status(401).json({ success: false, message: 'Google credential could not be verified for this application.' });
    }
    const email = tokenInfo.email.trim().toLowerCase();
    let user = await User.findOne({ email });
    if (user && !user.isActive) return res.status(403).json({ success: false, message: 'This account has been deactivated.' });
    if (!user) {
      // Google users have no local password; the model supports it in the schema below.
      user = await User.create({ name: tokenInfo.name || email.split('@')[0], email, profileImage: tokenInfo.picture || null,
        role: ['CUSTOMER', 'BUSINESS'].includes(role) ? role : 'CUSTOMER', isVerified: false, verificationStatus: role === 'BUSINESS' ? 'pending' : 'not_required', googleSubject: tokenInfo.sub, lastLogin: new Date() });
    } else {
      if (tokenInfo.picture && !user.profileImage) user.profileImage = tokenInfo.picture;
      user.isVerified = true;
      user.lastLogin = new Date();
      await user.save();
    }
    const token = generateToken(user);
    return res.json({ success: true, message: 'Google sign-in successful', data: { user: user.toJSON(), token } });
  } catch (error) {
    console.error('Google sign-in error:', error.message);
    return res.status(401).json({ success: false, message: 'Google sign-in could not be verified. Check the OAuth client configuration and try again.' });
  }
}


async function listBusinesses(req, res, next) {
  try {
    const query = String(req.query.q || '').trim().slice(0, 80);
    const filter = { role: 'BUSINESS', isActive: { $ne: false } };
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { businessName: { $regex: escaped, $options: 'i' } }];
    }
    const users = await User.find(filter).select('name businessName role verificationStatus isVerified profileImage').sort({ businessName: 1, name: 1 }).limit(100).lean();
    const data = users.filter(user => String(user._id) !== String(req.user._id)).map(user => ({
      id: String(user._id), name: user.name || 'Business', businessName: user.businessName || user.name || 'Business',
      type: 'business', role: 'BUSINESS', verificationStatus: user.verificationStatus || 'pending',
      verified: Boolean(user.isVerified), profileImage: user.profileImage || null,
    }));
    return res.json({ success: true, data });
  } catch (error) { return next(error); }
}

async function yahooQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1m`;
  const data = await getJson(url);
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error(data?.chart?.error?.description || 'No quote was returned');
  const meta = result.meta || {};
  const q = result.indicators?.quote?.[0] || {};
  const closes = (q.close || []).filter(v => Number.isFinite(v));
  const last = closes.length ? closes[closes.length - 1] : meta.regularMarketPrice;
  const previousClose = Number.isFinite(meta.chartPreviousClose) ? meta.chartPreviousClose : meta.previousClose;
  if (!Number.isFinite(last)) throw new Error('This symbol has no current quote');
  const change = Number.isFinite(meta.regularMarketChange) ? meta.regularMarketChange : (Number.isFinite(previousClose) ? last - previousClose : null);
  const changePercent = Number.isFinite(meta.regularMarketChangePercent) ? meta.regularMarketChangePercent : (Number.isFinite(previousClose) && previousClose ? (change / previousClose) * 100 : null);
  return { symbol: meta.symbol || symbol, name: meta.longName || meta.shortName || meta.symbol || symbol,
    price: last, currency: meta.currency || 'USD', exchange: meta.fullExchangeName || meta.exchangeName || '',
    change, changePercent,
    marketState: meta.marketState || 'UNKNOWN', provider: 'Yahoo Finance chart',
    marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : (result.timestamp?.length ? new Date(result.timestamp[result.timestamp.length - 1] * 1000).toISOString() : null) };
}
async function finnhubQuote(symbol) {
  const token = process.env.FINNHUB_API_KEY;
  const quote = await getJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(token)}`);
  if (!Number.isFinite(quote.c) || quote.c <= 0) throw new Error(`No quote for ${symbol}`);
  return { symbol, name: symbol, price: quote.c, currency: null, exchange: '', change: quote.d,
    changePercent: quote.dp, marketState: 'PROVIDER', provider: 'Finnhub', marketTime: quote.t ? new Date(quote.t * 1000).toISOString() : null };
}

function demoQuote(symbol) {
  // Stable synthetic values for UI/demo testing only; these are not live market prices.
  const known = {
    '^NSEI': { price: 24850.00, change: 42.50, currency: 'INR', name: 'NIFTY 50' },
    '^BSESN': { price: 81420.00, change: -36.20, currency: 'INR', name: 'SENSEX' },
    'RELIANCE.NS': { price: 1435.00, change: 8.75, currency: 'INR', name: 'Reliance Industries' },
    'TCS.NS': { price: 3280.00, change: -12.40, currency: 'INR', name: 'Tata Consultancy Services' },
    'INFY.NS': { price: 1540.00, change: 5.60, currency: 'INR', name: 'Infosys' },
    'AAPL': { price: 231.25, change: 1.20, currency: 'USD', name: 'Apple Inc.' },
    'MSFT': { price: 512.40, change: 2.15, currency: 'USD', name: 'Microsoft Corporation' },
    'NVDA': { price: 184.65, change: -0.85, currency: 'USD', name: 'NVIDIA Corporation' },
    'TSLA': { price: 341.30, change: 3.05, currency: 'USD', name: 'Tesla Inc.' },
    'GOOGL': { price: 252.10, change: 0.60, currency: 'USD', name: 'Alphabet Inc.' },
  };
  let item = known[symbol];
  if (!item) {
    let hash = 0;
    for (const char of symbol) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    const inr = symbol.endsWith('.NS') || symbol.startsWith('^');
    item = { price: Number((((hash % 250000) / 100) + 25).toFixed(2)), change: Number((((hash % 401) - 200) / 100).toFixed(2)), currency: inr ? 'INR' : 'USD', name: symbol };
  }
  const pct = item.price ? (item.change / (item.price - item.change)) * 100 : 0;
  return { symbol, name: item.name || symbol, price: item.price, currency: item.currency, exchange: 'Demo data', change: item.change,
    changePercent: Number(pct.toFixed(2)), marketState: 'DEMO · NOT LIVE', provider: 'TradeHub demo quotes', marketTime: null, demo: true };
}

async function getQuotes(req, res) {
  const symbols = String(req.query.symbols || 'AAPL,MSFT,GOOGL,NVDA,RELIANCE.NS,TCS.NS').split(',')
    .map(s => s.trim().toUpperCase()).filter(s => /^[A-Z0-9^=.-]{1,24}$/.test(s)).slice(0, 12);
  if (!symbols.length) return res.status(400).json({ success: false, message: 'Provide at least one valid stock symbol.' });
  const quotes = await Promise.all(symbols.map(async symbol => {
    const cached = quoteCache.get(symbol);
    if (cached && Date.now() - cached.at < QUOTE_CACHE_MS) return cached.data;
    try {
      let data;
      if (process.env.FINNHUB_API_KEY) {
        try { data = await finnhubQuote(symbol); }
        catch { data = await yahooQuote(symbol); }
      } else {
        data = await yahooQuote(symbol);
      }
      quoteCache.set(symbol, { at: Date.now(), data });
      return data;
    } catch (error) {
      const demo = demoQuote(symbol);
      demo.fallbackReason = error.message || 'Live quote unavailable';
      quoteCache.set(symbol, { at: Date.now(), data: demo });
      return demo;
    }
  }));
  const hasQuote = quotes.some(q => Number.isFinite(q.price));
  const hasDemo = quotes.some(q => q.demo === true);
  const provider = hasDemo ? (quotes.some(q => q.demo !== true) ? 'Mixed live + demo fallback' : 'TradeHub demo quotes (not live)') : (process.env.FINNHUB_API_KEY ? 'Finnhub' : 'Yahoo Finance chart');
  res.status(hasQuote ? 200 : 502).json({ success: hasQuote, provider, mode: hasDemo ? 'demo-fallback' : 'live-provider', fetchedAt: new Date().toISOString(), data: quotes,
    message: hasDemo ? 'Synthetic demo values are shown for symbols the live provider could not quote. Demo values are not live prices.' : undefined });
}

async function geocode(req, res) {
  const query = String(req.query.q || '').trim();
  if (query.length < 3 || query.length > 250) return res.status(400).json({ success: false, message: 'Enter an address between 3 and 250 characters.' });
  try {
    if (process.env.GOOGLE_MAPS_API_KEY) {
      const data = await getJson(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(process.env.GOOGLE_MAPS_API_KEY)}`);
      if (data.status !== 'OK' || !data.results?.length) return res.status(404).json({ success: false, message: data.error_message || 'Address not found.' });
      return res.json({ success: true, provider: 'Google Maps Geocoding', data: data.results.slice(0, 5).map(r => ({ label: r.formatted_address, lat: r.geometry.location.lat, lng: r.geometry.location.lng })) });
    }
    const data = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`, { 'Accept-Language': 'en', 'User-Agent': 'TradeHub local development marketplace contact: admin@tradehub.local' });
    return res.json({ success: true, provider: 'OpenStreetMap Nominatim (Google Maps key not configured)', data: data.map(r => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) })) });
  } catch (error) { return res.status(502).json({ success: false, message: `Location lookup failed: ${error.message}` }); }
}

async function createPaymentOrder(req, res) {
  const amount = Number(req.body?.amount);
  const currency = String(req.body?.currency || 'INR').toUpperCase();
  if (!Number.isFinite(amount) || amount <= 0 || amount > 500000 || !['INR'].includes(currency)) {
    return res.status(400).json({ success: false, message: 'Enter a valid INR amount (up to ₹5,00,000).' });
  }
  const amountPaise = Math.round(amount * 100);
  const receipt = `th_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  if (String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') && process.env.RAZORPAY_KEY_SECRET) {
    try {
      const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const order = await postJson('https://api.razorpay.com/v1/orders', { amount: amountPaise, currency, receipt, notes: { userId: String(req.user._id), source: 'TradeHub checkout' } }, { Authorization: `Basic ${auth}` });
      return res.status(201).json({ success: true, mode: 'razorpay-test', data: { id: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID } });
    } catch (error) { return res.status(502).json({ success: false, message: `Razorpay could not create an order: ${error.message}` }); }
  }
  return res.status(201).json({ success: true, mode: 'demo', data: { id: `demo_order_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, amount: amountPaise, currency, keyId: '', message: 'Sandbox demo only; no money will be charged.' } });
}
async function verifyPayment(req, res) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, demoOrderId, demoSuccess } = req.body || {};
  const razorpayTestConfigured = String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') && Boolean(process.env.RAZORPAY_KEY_SECRET);
  if (demoOrderId && String(demoOrderId).startsWith('demo_order_')) {
    if (razorpayTestConfigured) return res.status(400).json({ success: false, message: 'Demo-order verification is disabled while Razorpay test checkout is configured.' });
    return res.json({ success: true, mode: 'demo', data: { verified: demoSuccess !== false, paymentId: `DEMO-${Date.now()}`, status: demoSuccess === false ? 'failed' : 'captured' } });
  }
  if (!process.env.RAZORPAY_KEY_SECRET || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Razorpay payment verification details are incomplete.' });
  }
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected); const b = Buffer.from(String(razorpay_signature));
  const verified = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!verified) return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
  return res.json({ success: true, mode: 'razorpay', data: { verified: true, paymentId: razorpay_payment_id, status: 'captured' } });
}

module.exports = { publicConfig, verifyGoogleCredential, listBusinesses, getQuotes, geocode, createPaymentOrder, verifyPayment };
