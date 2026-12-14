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

## Verification checks

Run `npm test` from the project root to check marketplace statistics rules and syntax-check backend/frontend JavaScript and inline scripts across the HTML pages. These checks do not start MongoDB or prove every end-to-end browser flow. The Admin dashboard now includes protected account and product deletion actions; destructive actions require confirmation and the backend prevents deleting the current Admin or the last active Admin. After configuring `backend/.env`, run the app locally and test login, each role dashboard, product CRUD, orders, and demo checkout. Full provider-level Google and Razorpay checks require credentials issued by those providers.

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
- **Admin** — server-protected dashboard with account search, role changes, activation/deactivation, account deletion (with owned marketplace records cleanup), product moderation/deletion, business-verification approve/reject controls, and platform activity counts.

Admin API endpoints require a valid JWT for a user whose database role is `ADMIN`. UI hiding alone is not used as security.

## Data persistence notes

The legacy frontend used browser-local arrays. `frontend/js/platform.js` now synchronizes supported legacy collections through authenticated `/api/state` endpoints to retain compatibility with its existing synchronous page modules. Carts and wishlists are per-account; products, coupons, reviews and logistics listings are shared marketplace state; order/conversation/booking data is filtered to related participants. The adapter preserves the legacy data shape, so it is not a substitute for a full normalized commerce data model. For production, replace it incrementally with transactional Product/Order/Payment/Conversation collections, server-side stock reservation, inventory locking, server-calculated totals, rate limiting, CSRF/session policy as applicable, audit logging and formal access-control tests.

State endpoint details: `GET /api/state`, `PUT /api/state/:key`, and `DELETE /api/state/:key` require JWT authentication. The payload limit is 7 MB per stored state. The client keeps local interaction responsiveness but attempts immediate background persistence; run with MongoDB for durable shared state.

## Quality and security notes

- No uploaded `.env` was carried into the package. Configure secrets locally from `backend/.env.example`.
- Use HTTPS, restricted Google keys, strong JWT/Admin credentials, and a production database configuration before deployment.
- The existing legacy frontend has many inline scripts and synchronous browser-storage interactions. They were preserved to avoid removing working pages; not every legacy feature has been rewritten as a normalized REST resource, and external integrations require your own API credentials/allowed origins.
- A successful code/build check cannot prove external providers are configured in your account. Verify Google OAuth origins, Maps APIs, Finnhub quotas, and Razorpay test checkout in your own environment.


## Demo integrations and dashboard counts

TradeHub does not ship fake Google, Maps, Finnhub, or Razorpay provider credentials. Those credentials are issued to an account owner by each service and cannot be safely invented. With keys absent:

- **Razorpay:** checkout uses a server-created TradeHub demo order and no money is charged. Add `rzp_test_` credentials to test Razorpay Checkout itself.
- **Maps:** geocoding uses OpenStreetMap/Nominatim and the map view falls back to OpenStreetMap. This is usable in local demo mode without a Google key.
- **Market quotes:** the backend first attempts provider data (Yahoo Finance when no Finnhub key is present). Any unavailable symbols fall back to synthetic values clearly tagged `DEMO · NOT LIVE`; they must never be treated as prices for decisions.
- **Google sign-in:** disabled until a real Google OAuth web client ID is configured. Email/password login remains available. Fake client IDs do not enable Google sign-in.

The home-page statistics now come from `/api/public/stats`, not leftover localStorage data. Customer and business totals reflect actual active backend accounts; the public business total counts verified accounts only. A product is counted only when it is available, has valid listing fields, and belongs to a real active customer/business account (business listings also need verification). This prevents orphaned records left by an earlier frontend-only session from appearing as live marketplace totals.


### Run local consistency checks

Run `npm test` from the project root. This checks marketplace count rules (including orphaned local-cache entries) and parses every JavaScript file and inline page script. It does not replace live API tests requiring MongoDB/provider accounts.

## Marketplace persistence and publishing notes

- Products and logistics records are persisted through the authenticated `/api/state/:key` API into MongoDB (including MongoDB Atlas when `MONGO_URI` points to Atlas).
- Product creation waits for the API write to complete before navigating to the marketplace, so the browser does not leave before the write is attempted.
- Business listings may appear while verification is pending; the verification status remains visible as a trust signal and does not silently hide newly added inventory.
- Homepage business totals count active business accounts, not only verified businesses. Product totals count valid, active, in-stock listings.
- Admin account deletion removes the account's associated shared marketplace, order, review, and logistics records as well as account-scoped legacy state.
- Google sign-in still requires a real Google OAuth client ID and the authorized origin configured in Google Cloud. The CSS updates improve the host/button presentation but do not replace provider credentials.

### Marketplace publishing reliability fix

New business listings are now stamped by the authenticated backend with the business account's MongoDB user ID and email when first persisted. The add-product page then reloads the canonical `/api/state` product list and confirms that the new listing was returned before reporting success. This avoids publishing a listing under a stale browser-only user ID, which caused the backend's ownership validation to hide it from marketplace results.

## Marketplace persistence and Atlas troubleshooting (2026-10-27)

- The public Marketplace now loads its listings from `GET /api/marketplace/products`, which reads the canonical products document from MongoDB and applies account, status, price, and stock validation.
- Business product writes are normalized to the authenticated MongoDB user ID/email. Matching orphaned listings are repaired only when no valid seller account owns them; existing products belonging to another valid seller are not reassigned.
- Inventory and Marketplace wait for the shared state synchronization before rendering, preventing a stale browser cache from making a product appear only in Inventory.
- The Admin products API is `GET /api/admin/products` and is registered before the general integration routes. `/api/health` includes a build marker: `2026-10-27-marketplace-persistence-fix`.
- If Admin shows `API endpoint not found`, the process serving port 5000 is likely an older build. Stop it and restart from this project's root with `npm start`, then verify `http://localhost:5000/api/health` shows the build marker above.
- The submitted `backend/.env` configured Atlas host `tradehub.fo50loo.mongodb.net` and database `TradeHub`. This distributable intentionally excludes `.env` and `node_modules`; copy your private `backend/.env` into this project to use the same credentials. The example file contains a placeholder username/password only.
