# TradeHub — Full-Stack B2B & C2C Marketplace

**Buy · Sell · Trade**

TradeHub is a full-stack marketplace platform built with **React, Vite, Node.js, Express.js, and MongoDB**. It brings customers, businesses, and administrators together in one platform to discover products, manage inventory, purchase goods, communicate, and coordinate logistics.

The platform supports both **B2B (Business-to-Business)** and **C2C (Customer-to-Customer)** marketplace workflows, alongside live market information and logistics services.

---

## Key Features

### 1. Customer Marketplace
- Browse products across different categories.
- Search and filter products.
- View detailed product information.
- Add products to cart and wishlist.
- Manage shopping cart and checkout.
- View order history and order details.
- Discover pre-owned products.
- Buy and sell products through the marketplace.
- Manage customer profile and account information.

### 2. Business Dashboard
- Dedicated business dashboard.
- Create, edit, and manage product listings.
- Manage inventory and stock information.
- Track customer orders.
- Manage business coupons.
- Submit business verification requests.
- Access business-related marketplace features.

### 3. Admin Console
- Protected administrator dashboard.
- View marketplace statistics.
- Manage registered users.
- Update user account information.
- Remove inappropriate or unwanted products.
- Manage marketplace administration.
- Review business accounts and verification-related information.

### 4. Logistics Management
- Browse available logistics services.
- List logistics services.
- View logistics details.
- Create and manage logistics bookings.
- Track booking information.
- View individual booking details.

### 5. Messaging System
- Customer and business communication.
- Marketplace messaging workflows.
- Conversation management.

### 6. Live Markets
- Access market quote information.
- View supported financial market data.
- Explore market-related information.
- Provider fallback support when live market credentials are unavailable.

### 7. Authentication & Security
- User registration and login.
- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based authorization.
- Protected Admin APIs.
- Google sign-in integration support.
- User profile management.

### 8. User Interface
- React-based single-page application.
- Responsive marketplace interface.
- Dark theme support and theme selection.
- Reusable React components.
- Dedicated navigation and dashboard experiences.
- Product cards with corrected image and information layout.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite 6 |
| Routing | React Router 7 |
| Styling | CSS, CSS Modules |
| Backend | Node.js |
| Server Framework | Express.js 5 |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JWT |
| Password Security | bcryptjs |
| API Communication | Fetch / REST APIs |
| File Upload Handling | Multer |
| External Integrations | Google APIs, Finnhub, Yahoo Finance, Razorpay |

---

## Project Architecture

TradeHub uses a separated frontend and backend architecture.

```text
TradeHub/
│
├── frontend-react/
│   ├── public/
│   │   └── compat/
│   │       └── js/
│   │
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── .env.example
│   └── package.json
│
├── scripts/
│   ├── test-marketplace.cjs
│   ├── test-react-workflows.cjs
│   ├── check-project.cjs
│   ├── check-react-migration.cjs
│   └── check-react-integration.cjs
│
├── package.json
├── .gitignore
└── README.md
```

**Architecture notes:**
- `frontend-react/` contains the React application and its styles.
- `backend/` contains the Express API and MongoDB integration.
- `scripts/` contains automated project and integration checks.
- The old standalone HTML/CSS frontend has been removed.
- All 29 application routes are rendered through React.
- The compatibility JavaScript layer preserves existing marketplace workflow helpers; it does not render legacy HTML pages.

---

## Installation & Setup

### Prerequisites

Install the following before running the project:

- Node.js 20 or higher (Node.js 22+ recommended).
- npm.
- MongoDB Community Server or MongoDB Atlas.
- Git (optional).

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd TradeHub-Complete
```

Replace the repository URL with your actual GitHub repository URL.

### 2. Configure Environment Variables

Create a `.env` file inside the `backend/` directory.

Copy the example configuration:

**Windows PowerShell:**

```powershell
Copy-Item backend/.env.example backend/.env
```

Configure the following variables:

```env
PORT=5000

MONGO_URI=mongodb://127.0.0.1:27017/tradehub

JWT_SECRET=your_long_random_secret

ADMIN_NAME=TradeHub Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_strong_admin_password

GOOGLE_CLIENT_ID=
GOOGLE_MAPS_API_KEY=

FINNHUB_API_KEY=

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=

CORS_ORIGIN=
```

**Important:** Never upload your actual `.env` file or production credentials to GitHub.

### 3. Install Dependencies

Run this command from the project root:

```bash
npm run setup
```

This installs dependencies for both the backend and React frontend.

### 4. Create the Administrator Account

```bash
npm run create-admin
```

This creates or promotes the configured initial administrator account.

### 5. Start the Backend

Open the first terminal:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### 6. Start the React Frontend

Open another terminal in the project root:

```bash
npm run dev:frontend
```

The frontend runs at:

```text
http://localhost:5173
```

Open the application:

**http://localhost:5173**

### 7. Verify Backend Connectivity

Open:

```text
http://localhost:5000/api/health
```

The API should return a successful health response.

---

## API Integration

The React frontend communicates with the Express backend through REST API endpoints.

During development, Vite proxies `/api` requests to the backend running on port 5000.

In production, Express serves the built React application and API from the same server.

### Main API Groups

| Endpoint | Purpose |
|---|---|
| `/api/health` | Backend health check |
| `/api/config/public` | Public integration configuration |
| `/api/public/stats` | Public marketplace statistics |
| `/api/marketplace/products` | Public marketplace products |
| `/api/auth/register` | User registration |
| `/api/auth/login` | User login |
| `/api/auth/me` | Current authenticated user |
| `/api/auth/profile` | Update user profile |
| `/api/state` | Authenticated application state |
| `/api/admin/overview` | Admin dashboard overview |
| `/api/admin/users` | Admin user management |
| `/api/admin/products` | Admin product management |
| `/api/market/quotes` | Market quote information |
| `/api/maps/geocode` | Geocoding service |
| `/api/payments/create-order` | Create payment order |
| `/api/payments/verify` | Verify payment |

Protected endpoints require a valid JWT and appropriate permissions.

---

## User Roles

### Customer
- Browse and search products.
- Purchase products.
- Manage cart and wishlist.
- View orders.
- Communicate with businesses.
- Access logistics services.
- Manage customer account.

### Business
- Manage product listings.
- Update inventory.
- Manage orders.
- Create coupons.
- Submit verification requests.
- Access business dashboard features.

### Administrator
- Access the protected Admin Console.
- Manage users.
- Manage marketplace products.
- View platform statistics.
- Perform administrative operations.

Administrator access is enforced through backend authentication and role-based authorization, not merely frontend visibility.

---

## External Integrations

### Google Identity Services
Supports Google sign-in when a valid OAuth client ID is configured.

Set:

```env
GOOGLE_CLIENT_ID=your_google_client_id
```

### Google Maps
Google Maps/geocoding integration can be enabled with:

```env
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

An OpenStreetMap fallback is available when Google Maps credentials are not configured.

### Financial Market Data
TradeHub supports:
- Finnhub API.
- Yahoo Finance chart data fallback.

Configure:

```env
FINNHUB_API_KEY=your_finnhub_api_key
```

Fallback or demo market data must not be mistaken for verified live quotes.

### Razorpay
Payment integration supports Razorpay test credentials.

```env
RAZORPAY_KEY_ID=rzp_test_your_key
RAZORPAY_KEY_SECRET=your_test_secret
```

Without valid test credentials, the application uses its labelled demo checkout flow. The demo flow does not charge money.

---

## Production Build & Deployment

### Build React Frontend

From the project root:

```bash
npm run build
```

Vite generates the production build inside:

```text
frontend-react/dist/
```

### Start Production Server

```bash
npm start
```

The root start command builds the React application and starts the Express backend.

Express serves the React production build and API from the same server.

Default production address:

```text
http://localhost:5000
```

For deployment, configure:
- Production MongoDB connection.
- Secure JWT secret.
- Environment variables.
- Allowed CORS origins if using separate origins.
- HTTPS.
- Valid third-party API credentials where required.

---

## Testing & Verification

TradeHub includes automated project checks.

Run the complete automated test suite:

```bash
npm test
```

This executes:

1. Marketplace regression tests.
2. React workflow tests.
3. Project consistency checks.
4. React migration checks.
5. React-backend integration contract checks.

Run individual checks:

```bash
npm run check
```

```bash
npm run check:integration
```

Run the production build:

```bash
npm run build
```

Automated tests verify application contracts and selected workflows. External integrations, database connectivity, payment-provider configuration, and deployment behavior should also be tested in their actual runtime environments.

---

## Security Considerations

- Passwords are hashed using bcryptjs.
- Authentication uses JWT.
- Protected APIs require authentication.
- Administrative endpoints enforce role-based authorization.
- Environment variables are used for sensitive configuration.
- `.env` files should never be committed.
- Production deployments should use HTTPS.
- API keys should be restricted appropriately.
- Production payment credentials should be configured securely.

---

## Current Architecture Notes

The application retains a compatibility state adapter backed by MongoDB's `LegacyState` model for several existing marketplace workflows.

This preserves compatibility with the established application data model. A future production-hardening phase could migrate these workflows into dedicated transactional resources for products, orders, payments, conversations, and inventory.

Payment-provider credentials, Google services, MongoDB, and production hosting must be configured independently.

---

## Future Improvements

Potential areas for further development:

- Dedicated transactional Product and Order models.
- Inventory reservation and stock consistency.
- Server-side pricing and checkout validation.
- Production payment webhook handling.
- Advanced marketplace analytics.
- Product recommendations.
- Enhanced notification system.
- Automated end-to-end browser testing.
- Improved deployment monitoring.

---

## Project Information

**Project:** TradeHub

**Category:** Full-Stack B2B & C2C Marketplace

**Frontend:** React 19 + Vite

**Backend:** Node.js + Express.js

**Database:** MongoDB

**Architecture:** React SPA + REST API

**Authentication:** JWT + bcryptjs

**Status:** React frontend migration and marketplace UI patch prepared; runtime production verification depends on the configured environment.

---

## License

This project is developed for educational and portfolio purposes.

Add an appropriate license file before distributing the project publicly.

---
---

## CE 1 Milestone Scope

- Initial React 19 + Vite frontend scaffolding and routing setup.
- Express.js 5 and MongoDB backend configuration with health and public endpoints.
- Core authentication, marketplace browsing, and foundational UI workflows.


**TradeHub — Buy. Sell. Trade.**
