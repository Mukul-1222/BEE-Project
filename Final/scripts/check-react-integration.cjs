#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const checks=[];
function requireText(rel,patterns,label){const source=read(rel);for(const pattern of patterns){if(!source.includes(pattern))throw new Error(`${label}: missing ${pattern} in ${rel}`);}checks.push(label);}
requireText('frontend-react/index.html',['/compat/js/platform.js','/compat/js/products.js','/compat/js/cart.js','/compat/js/wishlist.js','/compat/js/orders.js','/compat/js/reviews.js','/compat/js/coupons.js','/compat/js/logistics.js','/compat/js/messages.js'],'Global compatibility helpers loaded once');
requireText('frontend-react/public/compat/js/platform.js',["request('/auth/me')","window.dispatchEvent(new Event('tradehubUserUpdated'))"],'Session profile and verification refresh');
requireText('frontend-react/src/pages/CustomerDashboard.jsx',['getBuyerDetailsForSale','getOrders','sell-used-product.html','sale-details.html'],'Customer dashboard native React workflow');
requireText('frontend-react/src/pages/ProductPages.jsx',['createCustomerConversation','createConversation','addProductReview','getProductReviews','minimumWholesaleQuantity','B2B'],'Product contact, reviews and B2B filtering');
requireText('frontend-react/src/pages/CommercePages.jsx',['createPaymentOrder','verifyPayment','Cash on Delivery','TradeHubMaps.render','await window.TradeHubAPI?.ready'],'Checkout, cloud hydration and delivery map');
requireText('frontend-react/src/pages/LogisticsPages.jsx',['createLogisticsListing','createLogisticsBooking','updateLogisticsBookingStatus','getMyLogisticsBookings','getReceivedLogisticsBookings','/directory/businesses'],'Logistics booking lifecycle and business chat directory');
requireText('frontend-react/src/pages/BusinessAdminPages.jsx',["const submitted=status==='submitted'","const rejected=status==='rejected'","verificationStatus:'submitted'"],'Business verification submission and resubmission flow');
requireText('frontend-react/src/pages/MarketSalePages.jsx',['updateCustomerSaleStatus','createCustomerConversation','SALE_UPDATE_STATUSES','getQuotes'],'C2C sale status, buyer contact and live markets');
requireText('backend/src/routes/integrationRoutes.js',["router.get('/market/quotes'","router.get('/maps/geocode'","router.post('/payments/create-order'","router.post('/payments/verify'","router.get('/directory/businesses'"],'Market, maps, payment and directory API routes');
requireText('backend/src/routes/authRoutes.js',['router.patch("/profile", authenticate, updateProfile)'],'Business verification profile API');
requireText('backend/src/routes/adminRoutes.js',["router.use(authenticate, authorizeRoles('ADMIN'))", "router.patch('/users/:id'", "router.delete('/products/:id'"],'Admin APIs remain role-protected');
requireText('backend/src/controllers/adminController.js',['renterId','sellerCustomerId','buyerCustomerId','senderBusinessId','targetBusinessId'],'Admin account deletion cleans related logistics and conversation records');
requireText('backend/src/controllers/stateController.js',['item?.sellerCustomerId','item?.buyerCustomerId','item?.senderBusinessId','item?.targetBusinessId','item?.renterId'],'Cross-account conversation and logistics state ownership');
requireText('frontend-react/public/compat/js/orders.js',['String(productId)','item.productId'],'String-based product IDs in verified purchase eligibility');
requireText('frontend-react/public/compat/js/reviews.js',['String(review.productId)','String(productId)'],'String-based product IDs in reviews');
console.log(`React integration contract audit passed: ${checks.length} workflow groups checked.`);
for(const label of checks)console.log(`  ✓ ${label}`);
