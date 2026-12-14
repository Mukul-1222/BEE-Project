# TradeHub — Unified Marketplace + Backend

TradeHub brings together the full original multi-page marketplace frontend and the Express/MongoDB backend. It retains the original B2B, B2C and C2C marketplace pages, cart, orders, wishlist, inventory, coupons, messaging, business verification, logistics workflows and customer/business dashboards, with one shared navbar and cross-page theme selector.

## Architecture

- `frontend/` — original static pages/assets/scripts plus the shared responsive navbar/theme shell, Live Markets page, and Admin dashboard.
- `backend/` — Express API, MongoDB models, JWT authentication, role-protected Admin APIs, persistent legacy state adapter, quote/geocoding services and payment integration routes.
- API + frontend are served from the same origin by Express at `http://localhost:5000`.

## Requirements

- Node.js 20+ (Node 22+ recommended)
- MongoDB locally or a MongoDB Atlas connection string
- Internet access for Google Identity/Maps, Razorpay Checkout and third-party quote/geocoding providers when configured

## Run locally

1. Copy `backend/.env.example` to `backend/.env`.
2. Set `MONGO_URI` and a long random `JWT_SECRET`. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` for the first Admin account. Do not commit `.env`.
3. Install dependencies with `npm run setup` from this folder.
4. Create or promote the initial Admin account with `npm run create-admin`.
5. Start the site with `npm start` and open `http://localhost:5000`.

The API health endpoint is `http://localhost:5000/api/health`. The backend must be running for account login/registration, synced marketplace state, Admin controls and payment order creation. Don't open pages via `file://` if you expect APIs to work.

## Integrations

### Authentication

Email/password registration and login call `/api/auth/register` and `/api/auth/login`. Passwords are bcrypt-hashed on the server and JWTs are stored in browser local storage. The public registration path allows `CUSTOMER` and `BUSINESS`; it never allows creating an `ADMIN`. Admins are provisioned through `npm run create-admin`. `/api/auth/me` and `/api/auth/profile` are protected.

Google sign-in is real Google Identity Services with backend credential verification. Set `GOOGLE_CLIENT_ID` to a Google OAuth **Web application** client ID, enable the Google Identity Services flow and add the local/production origin to authorised JavaScript origins. Leave it blank to disable the Google button's real sign-in and show setup guidance.

### Google Maps and delivery geocoding

Set `GOOGLE_MAPS_API_KEY`, enable the Maps JavaScript API and Geocoding API, and restrict the key to allowed websites/APIs. Delivery geocoding uses `/api/maps/geocode`; if no Google key is set, it falls back to OpenStreetMap/Nominatim and the existing Leaflet map remains usable. Do not use an unrestricted key in production.

### Live market quotes

Open **Live Markets** from the shared navbar. Quotes load from `/api/market/quotes` and refresh every 30 seconds. When `FINNHUB_API_KEY` is set the backend uses Finnhub; otherwise it attempts Yahoo Finance chart data without an API key. Free providers may throttle requests, delay quotes, or not cover every symbol. If the provider fails, the API may return a synthetic fallback marked `DEMO · NOT LIVE`; never treat those demo numbers as current market prices. This is informational market data only, not a stock-trading or brokerage integration.

### Razorpay test checkout

Checkout creates a server-side payment order and verifies the HMAC signature after checkout. To use the hosted Razorpay test checkout, add **test credentials only** (`RAZORPAY_KEY_ID=rzp_test_...` and `RAZORPAY_KEY_SECRET=...`). The backend intentionally ignores live `rzp_live_` keys so this project cannot accidentally create live-charge checkouts. With no valid test keys, checkout uses an explicitly labelled demo sandbox flow; no money is charged. Test mode still needs the Razorpay Checkout script to be reachable in the browser.

## Roles and dashboards

- **Customer** — shopping, cart/checkout, orders, wishlist, messages, C2C listing and logistics booking.
- **Business** — product listing/editing, business orders, inventory, coupons, messaging, logistics listings, and submission of business verification details.
- **Admin** — server-protected dashboard with account search, role changes, activation/deactivation, business-verification approve/reject controls, and platform activity counts.

Admin API endpoints require a valid JWT for a user whose database role is `ADMIN`. UI hiding alone is not used as security.

## Data persistence notes

The legacy frontend used browser-local arrays. `frontend/js/platform.js` now synchronizes supported legacy collections through authenticated `/api/state` endpoints to retain compatibility with its existing synchronous page modules. Carts and wishlists are per-account; products, coupons, reviews and logistics listings are shared marketplace state; order/conversation/booking data is filtered to related participants. The adapter preserves the legacy data shape, so it is not a substitute for a full normalized commerce data model. For production, replace it incrementally with transactional Product/Order/Payment/Conversation collections, server-side stock reservation, inventory locking, server-calculated totals, rate limiting, CSRF/session policy as applicable, audit logging and formal access-control tests.

State endpoint details: `GET /api/state`, `PUT /api/state/:key`, and `DELETE /api/state/:key` require JWT authentication. The payload limit is 7 MB per stored state. The client keeps local interaction responsiveness but attempts immediate background persistence; run with MongoDB for durable shared state.

## Quality and security notes

- No uploaded `.env` was carried into the package. Configure secrets locally from `backend/.env.example`.
- Use HTTPS, restricted Google keys, strong JWT/Admin credentials, and a production database configuration before deployment.
- The existing legacy frontend has many inline scripts and synchronous browser-storage interactions. They were preserved to avoid removing working pages; not every legacy feature has been rewritten as a normalized REST resource, and external integrations require your own API credentials/allowed origins.
- A successful code/build check cannot prove external providers are configured in your account. Verify Google OAuth origins, Maps APIs, Finnhub quotas, and Razorpay test checkout in your own environment.
