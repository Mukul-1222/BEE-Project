import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Home from './pages/Home.jsx';
import { Login, Register } from './pages/Auth.jsx';
import { Products, ProductDetails, AddProduct, EditProduct, SellUsedProduct, EditUsedProduct } from './pages/ProductPages.jsx';
import { Cart, Checkout, Wishlist, Orders, OrderDetails } from './pages/CommercePages.jsx';
import { BusinessDashboard, Inventory, BusinessOrders, BusinessCoupons, BusinessVerification, AdminDashboard } from './pages/BusinessAdminPages.jsx';
import { LogisticsMarketplace, ListLogistics, LogisticsDetails, LogisticsBookings, LogisticsBookingDetails, Messages } from './pages/LogisticsPages.jsx';
import { LiveMarkets, SaleDetails } from './pages/MarketSalePages.jsx';
import CustomerDashboard from './pages/CustomerDashboard.jsx';

function PageRoutes() {
  const location = useLocation();
  const normalizedPath = location.pathname === '/index.html' ? '/' : location.pathname;
  if (normalizedPath === '/') return <Home />;
  if (normalizedPath === '/pages/login.html') return <Login />;
  if (normalizedPath === '/pages/register.html') return <Register />;
  if (normalizedPath === '/pages/products.html') return <Products />;
  if (normalizedPath === '/pages/product-details.html') return <ProductDetails />;
  if (normalizedPath === '/pages/add-product.html') return <AddProduct />;
  if (normalizedPath === '/pages/edit-product.html') return <EditProduct />;
  if (normalizedPath === '/pages/sell-used-product.html') return <SellUsedProduct />;
  if (normalizedPath === '/pages/edit-used-product.html') return <EditUsedProduct />;
  if (normalizedPath === '/pages/cart.html') return <Cart />;
  if (normalizedPath === '/pages/checkout.html') return <Checkout />;
  if (normalizedPath === '/pages/wishlist.html') return <Wishlist />;
  if (normalizedPath === '/pages/orders.html') return <Orders />;
  if (normalizedPath === '/pages/order-details.html') return <OrderDetails />;
  if (normalizedPath === '/pages/business-dashboard.html') return <BusinessDashboard />;
  if (normalizedPath === '/pages/inventory.html') return <Inventory />;
  if (normalizedPath === '/pages/business-orders.html') return <BusinessOrders />;
  if (normalizedPath === '/pages/business-coupons.html') return <BusinessCoupons />;
  if (normalizedPath === '/pages/business-verification.html') return <BusinessVerification />;
  if (normalizedPath === '/pages/admin-dashboard.html') return <AdminDashboard />;
  if (normalizedPath === '/pages/logistics.html') return <LogisticsMarketplace />;
  if (normalizedPath === '/pages/list-logistics.html') return <ListLogistics />;
  if (normalizedPath === '/pages/logistics-details.html') return <LogisticsDetails />;
  if (normalizedPath === '/pages/logistics-bookings.html') return <LogisticsBookings />;
  if (normalizedPath === '/pages/logistics-booking-details.html') return <LogisticsBookingDetails />;
  if (normalizedPath === '/pages/messages.html') return <Messages />;
  if (normalizedPath === '/pages/market.html') return <LiveMarkets />;
  if (normalizedPath === '/pages/sale-details.html') return <SaleDetails />;
  if (normalizedPath === '/pages/customer-dashboard.html') return <CustomerDashboard />;
  return <Navigate to="/" replace />;
}

export default function App() {
  const location = useLocation();
  const isAuthPage = ['/pages/login.html', '/pages/register.html'].includes(location.pathname);
  return <>{!isAuthPage && <Navbar />}<Routes><Route path="*" element={<PageRoutes />} /></Routes></>;
}
