const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const stateRoutes = require('./routes/stateRoutes');
const integrationRoutes = require('./routes/integrationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { publicStats, marketplaceProducts } = require('./controllers/publicStatsController');

const app = express();
const allowedOrigin = process.env.CORS_ORIGIN;
app.disable('x-powered-by');
app.use(cors({ origin: allowedOrigin ? allowedOrigin.split(',').map(v => v.trim()) : true, credentials: false }));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({
  success: true,
  message: 'TradeHub API is running',
  build: '2026-10-27-marketplace-persistence-fix',
  routes: { adminProducts: true, marketplaceState: true },
  timestamp: new Date().toISOString()
}));
app.get('/api/config/public', (req, res) => res.json({ success: true, data: {
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  razorpayKeyId: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') ? process.env.RAZORPAY_KEY_ID : '',
  marketProvider: process.env.FINNHUB_API_KEY ? 'Finnhub' : 'Yahoo Finance chart',
  googleSignInMode: process.env.GOOGLE_CLIENT_ID ? 'configured' : 'needs-provider-credentials',
  mapsMode: process.env.GOOGLE_MAPS_API_KEY ? 'google-maps' : 'openstreetmap-demo-fallback',
  paymentMode: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') && process.env.RAZORPAY_KEY_SECRET ? 'razorpay-test' : 'demo-no-charge',
  marketMode: 'live-provider-with-labeled-demo-fallback',
} }));
app.get('/api/public/stats', publicStats);
app.get('/api/marketplace/products', marketplaceProducts);
app.use('/api/auth', authRoutes);
app.use('/api/state', stateRoutes);
// Register specific protected routes before general integration routes.
app.use('/api/admin', adminRoutes);
app.use('/api', integrationRoutes);

const reactDistPath = require('node:path').resolve(__dirname, '../../frontend-react/dist');
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'API endpoint not found.' }));

// React SPA entry point. Existing .html route paths are handled by React Router.
app.use(express.static(reactDistPath, { maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get(/.*/, (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(require('node:path').join(reactDistPath, 'index.html'), (error) => error && next(error));
});
app.use((error, req, res, next) => {
  console.error('TradeHub request failed:', error.message);
  if (res.headersSent) return next(error);
  res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : 'An unexpected server error occurred.' });
});
module.exports = app;
