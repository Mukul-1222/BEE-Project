# TradeHub React frontend

React 19 + Vite + React Router single-page application. All 29 routes, including Customer Dashboard, are native React-rendered pages. The former static HTML/CSS frontend and its legacy HTML injection adapter have been removed.

`public/compat/js/` contains the existing browser-side marketplace workflow helpers (API/session sync, cart, products, orders, wishlist, reviews, coupons, logistics and messaging). These are loaded once by the React entry page because several existing React workflows still use their synchronous helper API. They do not render HTML pages.

From the project root, run `npm run setup`, start the API using `npm run dev`, and start Vite using `npm run dev:frontend`. Build production assets using `npm run build`; Express serves `frontend-react/dist` in production.
