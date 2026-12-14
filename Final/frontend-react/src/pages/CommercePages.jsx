import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import styles from './CommercePages.module.css';

const money = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const userNow = () => { try { return JSON.parse(localStorage.getItem('tradehub_current_user') || 'null'); } catch { return null; } };
const cartNow = () => window.getCart?.() || [];
const ordersNow = () => window.getOrders?.() || [];
const idOf = o => String(o?.id ?? o?._id ?? '');
const productId = p => String(p?.id ?? p?._id ?? '');
const customerItem = i => i?.sourceType === 'customer' || i?.isUsed === true || i?.isCustomerProduct === true;
const safeDate = d => d ? new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : 'Date unavailable';
const redirectLogin = () => { localStorage.setItem('tradehub_return_url',location.pathname+location.search); location.href='/pages/login.html'; };
const productsNow = () => { try { return window.getProducts?.() || JSON.parse(localStorage.getItem('tradehub_products')||'[]') || []; } catch { return []; } };
const getOrderItems = order => Array.isArray(order?.items) ? order.items : [];
const statusSteps = ['pending','confirmed','packed','shipped','out for delivery','delivered'];
const normalizedStatus = s => {
  const value=String(s||'').trim().toLowerCase();
  if (['payment pending','order placed','pending'].includes(value)) return 'pending';
  return value==='processing'?'packed':value;
};

function PageHeader({ eyebrow, title, description }) {
  return <header className={styles.header}><span>{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</header>;
}

export function Cart() {
  const [cart,setCart] = useState([]);
  const [tick,setTick] = useState(0);
  const user = userNow();
  const navigate = useNavigate();
  const refresh = () => { window.refreshCartPrices?.(); setCart(cartNow()); setTick(v=>v+1); };
  useEffect(() => { let alive=true; (async()=>{ if (!user) { redirectLogin(); return; } try { await window.TradeHubAPI?.ready; } catch {} if(alive) refresh(); })(); return ()=>{alive=false;}; }, []);
  const subtotal = useMemo(()=>cart.reduce((sum,i)=>sum+(Number(i.price)||0)*(Number(i.quantity)||0),0),[cart,tick]);
  if (!user) return null;
  return <main className={styles.page}>
    <PageHeader eyebrow="YOUR SHOPPING BAG" title="Shopping Cart" description="Review your items and quantities before checkout."/>
    {cart.length === 0 ? <div className={styles.empty}><div>🛒</div><h2>Your cart is empty</h2><p>Discover products and add something you love.</p><Link className={styles.primary} to="/pages/products.html">Explore marketplace</Link></div> :
    <div className={styles.cartLayout}>
      <section className={styles.panel}>
        {cart.map(item=><article className={styles.cartItem} key={item.productId}>
          <div className={styles.thumb}>{item.image?<img src={item.image} alt={item.name}/>:<span>📦</span>}</div>
          <div className={styles.itemMain}><h3>{item.name}</h3><p>{item.brand || 'TradeHub seller'} {customerItem(item) && <span className={styles.pill}>Pre-owned</span>}</p><strong>{money(item.price)}</strong><small>Unit price</small></div>
          <div className={styles.quantity}><label>Qty</label><input aria-label={`Quantity for ${item.name}`} type="number" min="1" value={item.quantity} onChange={e=>{window.updateCartQuantity?.(item.productId,Number(e.target.value));refresh();}}/></div>
          <div className={styles.itemTotal}><strong>{money((Number(item.price)||0)*(Number(item.quantity)||0))}</strong><button className={styles.textButton} onClick={()=>{window.removeFromCart?.(item.productId);refresh();}}>Remove</button></div>
        </article>)}
      </section>
      <aside className={styles.summary}><h2>Order summary</h2><div className={styles.summaryRow}><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div className={styles.summaryRow}><span>Delivery</span><strong>{subtotal>=1000?'FREE':'₹50'}</strong></div><div className={styles.total}><span>Estimated total</span><strong>{money(subtotal+(subtotal>=1000?0:50))}</strong></div><p className={styles.muted}>Delivery is free on orders of ₹1,000 or more.</p><button className={styles.primary} onClick={()=>navigate('/pages/checkout.html')}>Proceed to checkout</button><Link className={styles.secondary} to="/pages/products.html">Continue shopping</Link></aside>
    </div>}
  </main>;
}

export function Wishlist() {
  const [ids,setIds] = useState([]);
  const [products,setProducts] = useState([]);
  const user = userNow();
  const refresh = () => {
    const saved = window.getWishlist?.() || [];
    const all = productsNow();
    setIds(saved.map(String));
    setProducts(saved.map(id=>all.find(p=>productId(p)===String(id))).filter(Boolean));
  };
  useEffect(()=>{let alive=true;(async()=>{if(!user){redirectLogin();return;}try{await window.TradeHubAPI?.ready;}catch{}if(alive)refresh();})();return()=>{alive=false;};},[]);
  if(!user) return null;
  return <main className={styles.page}><PageHeader eyebrow="SAVED FOR LATER" title="My Wishlist" description="Your favourite products, all in one place."/>
    {!products.length ? <div className={styles.empty}><div>♡</div><h2>Your wishlist is empty</h2><p>Save products to find them here later.</p><Link className={styles.primary} to="/pages/products.html">Browse products</Link></div> :
      <div className={styles.productGrid}>{products.map(p=><article className={styles.productCard} key={productId(p)}><Link to={`/pages/product-details.html?id=${encodeURIComponent(productId(p))}`} className={styles.productImage}>{p.image?<img src={p.image} alt={p.name}/>:<span>📦</span>}</Link><div className={styles.productInfo}><span className={styles.pill}>{p.category || (customerItem(p)?'Pre-owned':'Product')}</span><h3>{p.name}</h3><p>{p.brand || p.businessName || p.sellerName || 'TradeHub seller'}</p><strong>{money(p.retailPrice ?? p.price)}</strong><div className={styles.actions}><Link className={styles.primarySmall} to={`/pages/product-details.html?id=${encodeURIComponent(productId(p))}`}>View product</Link><button className={styles.textButton} onClick={()=>{window.removeFromWishlist?.(productId(p));refresh();}}>Remove</button></div></div></article>)}</div>}
  </main>;
}

export function Checkout() {
  const navigate=useNavigate();
  const user=userNow();
  const [cart,setCart]=useState([]);
  const [form,setForm]=useState({name:'',phone:'',address:'',city:'',pin:''});
  const [payment,setPayment]=useState('UPI');
  const [couponCode,setCouponCode]=useState('');
  const [coupon,setCoupon]=useState(null);
  const [discount,setDiscount]=useState(0);
  const [couponMessage,setCouponMessage]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState(null);
  const [paymentOpen,setPaymentOpen]=useState(false);

  useEffect(()=>{
    let alive=true;
    (async()=>{
      if(!user){redirectLogin();return;}
      try{await window.TradeHubAPI?.ready;}catch{}
      if(!alive)return;
      window.refreshCartPrices?.();
      const current=cartNow(); setCart(current);
      if(!current.length){navigate('/pages/cart.html',{replace:true});return;}
      setForm(v=>({...v,name:user.name||user.businessName||''}));
    })();
    return()=>{alive=false;};
  },[]);
  const subtotal=cart.reduce((sum,i)=>sum+(Number(i.price)||0)*(Number(i.quantity)||0),0);
  const delivery=subtotal>=1000?0:50;
  const total=Math.max(0,subtotal-Math.min(discount,subtotal)+delivery);
  const setField=e=>setForm(v=>({...v,[e.target.name]:e.target.value}));
  function applyCoupon(){
    const code=couponCode.trim().toUpperCase();
    if(!code){setCouponMessage('Please enter a coupon code.');return;}
    const result=window.validateCoupon?.(code,cart,subtotal);
    if(!result?.valid){setCoupon(null);setDiscount(0);setCouponMessage(result?.message||'This coupon is not valid.');return;}
    setCoupon(result.coupon);setDiscount(Number(result.discount)||0);setCouponMessage(`Coupon applied! You saved ${money(result.discount)}.`);
  }
  function removeCoupon(){setCoupon(null);setDiscount(0);setCouponCode('');setCouponMessage('');}
  function createOrderData(){
    const items=cart.map(item=>{
      const p=window.getCartProduct?.(item);
      return {productId:item.productId,name:item.name,brand:item.brand,price:Number(item.price)||0,quantity:Number(item.quantity)||1,businessId:item.businessId,businessName:item.businessName,image:item.image,retailPrice:Number(p?.retailPrice??item.retailPrice)||0,wholesalePrice:Number(p?.wholesalePrice??item.wholesalePrice)||0,sourceType:p?.sourceType||item.sourceType||null,isUsed:p?.isUsed===true||item.isUsed===true,isCustomerProduct:p?.isCustomerProduct===true||item.isCustomerProduct===true,sellerId:p?.sellerId||item.sellerId||null,sellerName:p?.sellerName||item.sellerName||null,productAge:p?.productAge||item.productAge||null,productAgeUnit:p?.productAgeUnit||item.productAgeUnit||null,condition:p?.condition||item.condition||null};
    });
    return {id:`TH-${Date.now()}`,customerId:user.id,customerName:user.name||user.businessName,customerType:user.type,items,subtotal,discount:Math.min(discount,subtotal),coupon:coupon?{id:coupon.id,code:coupon.code,businessId:coupon.businessId,businessName:coupon.businessName,discountType:coupon.discountType,discountValue:coupon.discountValue}:null,deliveryFee:delivery,total,delivery:{name:form.name.trim(),phone:form.phone.trim(),address:form.address.trim(),city:form.city.trim(),pin:form.pin.trim()},paymentMethod:payment,paymentStatus:'Pending',paymentReference:null,paymentProvider:payment==='COD'?'Cash on Delivery':null,status:'Payment Pending',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  }
  function finalizeOrder(order,paid=false,provider=null,reference=null,mode=null){
    if(paid){order.paymentStatus='Paid';order.paymentReference=reference||`DEMO-${Date.now()}`;order.paymentProvider=provider;order.paymentMode=mode;order.status='Order Placed';order.updatedAt=new Date().toISOString();}
    else if(order.paymentMethod==='COD'){order.paymentStatus='Pending';order.paymentProvider='Cash on Delivery';order.status='Order Placed';order.updatedAt=new Date().toISOString();}
    window.createOrder?.(order);
    if(coupon) window.useCoupon?.(coupon.id);
    const all=productsNow();
    let changed=false;
    order.items.forEach(item=>{
      const p=all.find(x=>productId(x)===String(item.productId));
      if(!p||!customerItem(p)||String(p.sellerId)===String(order.customerId)) return;
      Object.assign(p,{status:'sold',sold:true,stock:0,soldAt:new Date().toISOString(),buyerId:order.customerId,buyerName:order.customerName,buyerType:order.customerType,buyerPhone:order.delivery.phone,buyerAddress:order.delivery.address,buyerCity:order.delivery.city,buyerPin:order.delivery.pin,orderId:order.id,updatedAt:new Date().toISOString()});changed=true;
    });
    if(changed) localStorage.setItem('tradehub_products',JSON.stringify(all));
    window.decreaseInventory?.(order.items);
    window.clearCart?.();
    navigate(`/pages/orders.html?id=${encodeURIComponent(order.id)}`);
  }
  async function submit(e){
    e.preventDefault();setError('');
    if(!user)return redirectLogin();
    const validation=window.validateCart?.()||{valid:true,errors:[]};
    if(!validation.valid){setError(validation.errors.join(' '));return;}
    if(!/^[0-9]{10}$/.test(form.phone)){setError('Please enter a valid 10 digit phone number.');return;}
    if(!/^[0-9]{6}$/.test(form.pin)){setError('Please enter a valid 6 digit PIN code.');return;}
    if(!form.name.trim()||!form.address.trim()||!form.city.trim()){setError('Please complete all delivery details.');return;}
    const order=createOrderData();
    if(payment==='COD'){setBusy(true);try{finalizeOrder(order,false);}catch(err){setError(err.message||'Unable to place order.');}finally{setBusy(false);}return;}
    setPending(order);setPaymentOpen(true);
  }
  async function confirmPayment(){
    if(!pending)return;setBusy(true);setError('');
    try{
      const api=window.TradeHubAPI;
      if(!api?.createPaymentOrder||!api?.verifyPayment) throw new Error('Payment service is unavailable. Please try again later.');
      const response=await api.createPaymentOrder(pending.total);
      const providerOrder=response.data;
      const finish=(verified,provider,reference,mode)=>{if(!verified)throw new Error('Payment could not be verified. Your order has not been marked as paid.');finalizeOrder(pending,true,provider,reference,mode);};
      if(response.mode==='demo'){
        const verified=await api.verifyPayment({demoOrderId:providerOrder.id,demoSuccess:true});
        finish(Boolean(verified.data?.verified),'TradeHub Razorpay Demo Sandbox',verified.data?.paymentId,'demo');return;
      }
      await new Promise((resolve,reject)=>{if(window.Razorpay)return resolve();const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=resolve;script.onerror=()=>reject(new Error('Razorpay Checkout could not load.'));document.head.appendChild(script);});
      setPaymentOpen(false);
      const widget=new window.Razorpay({key:providerOrder.keyId,amount:providerOrder.amount,currency:providerOrder.currency||'INR',name:'TradeHub',description:`Order ${pending.id}`,order_id:providerOrder.id,prefill:{name:api.currentUser?.name||'',email:api.currentUser?.email||''},theme:{color:'#18c995'},handler:async response=>{try{const verified=await api.verifyPayment(response);finish(Boolean(verified.data?.verified),'Razorpay',verified.data?.paymentId,'razorpay');}catch(err){setError(`Payment verification failed: ${err.message}`);}},modal:{ondismiss:()=>setBusy(false)}});
      widget.on('payment.failed',r=>setError(r.error?.description||'Payment failed.'));
      widget.open();
    }catch(err){setError(err.message||'Payment could not be completed.');}
    finally{setBusy(false);}
  }
  if(!user)return null;
  return <main className={styles.page}><PageHeader eyebrow="SECURE CHECKOUT" title="Complete your order" description="Enter your delivery details and choose a payment method."/>
    <div className={styles.checkoutLayout}><form className={styles.panel} onSubmit={submit}>
      <h2>Delivery details</h2>
      <div className={styles.formGrid}>
        <label>Full name<input name="name" value={form.name} onChange={setField} required/></label>
        <label>Phone number<input name="phone" type="tel" inputMode="numeric" maxLength="10" placeholder="10 digit mobile number" value={form.phone} onChange={setField} required/></label>
        <label className={styles.full}>Address<textarea name="address" rows="3" value={form.address} onChange={setField} required/></label>
        <label>City<input name="city" value={form.city} onChange={setField} required/></label>
        <label>PIN code<input name="pin" inputMode="numeric" maxLength="6" value={form.pin} onChange={setField} required/></label>
      </div>
      <section className={styles.couponBox}><h3>🎟️ Apply coupon</h3><div className={styles.couponRow}><input value={couponCode} onChange={e=>setCouponCode(e.target.value)} placeholder="Enter coupon code"/><button type="button" className={styles.secondary} onClick={applyCoupon}>Apply</button></div>{couponMessage&&<p className={styles.muted}>{couponMessage}</p>}{coupon&&<button type="button" className={styles.textButton} onClick={removeCoupon}>Remove {coupon.code}</button>}</section>
      <h2>Payment method</h2>
      <div className={styles.paymentOptions}>{[['UPI','Google Pay / PhonePe / Paytm'],['CARD','Debit / Credit Card'],['COD','Cash on Delivery']].map(([v,d])=><label key={v} className={styles.paymentOption}><input type="radio" name="payment" value={v} checked={payment===v} onChange={()=>setPayment(v)}/><span><strong>{v==='CARD'?'Debit / Credit Card':v}</strong><small>{d}</small></span></label>)}</div>
      {error&&<p className={styles.error} role="alert">{error}</p>}
      <button className={styles.primary} disabled={busy}>{busy?'Processing…':'Place order →'}</button>
    </form>
    <aside className={styles.summary}><h2>Order summary</h2>{cart.map(i=><div className={styles.summaryItem} key={i.productId}><span>{i.name} × {i.quantity}</span><strong>{money(i.price*i.quantity)}</strong></div>)}<div className={styles.summaryRow}><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{coupon&&<div className={styles.summaryRow}><span>Coupon ({coupon.code})</span><strong>−{money(Math.min(discount,subtotal))}</strong></div>}<div className={styles.summaryRow}><span>Delivery</span><strong>{delivery===0?'FREE':money(delivery)}</strong></div><div className={styles.total}><span>Total</span><strong>{money(total)}</strong></div></aside></div>
    {paymentOpen&&<div className={styles.overlay} role="dialog" aria-modal="true"><div className={styles.modal}><button className={styles.modalClose} onClick={()=>setPaymentOpen(false)}>×</button><span className={styles.eyebrow}>TRADEHUB PAYMENT</span><h2>Confirm payment</h2><strong className={styles.modalAmount}>{money(total)}</strong><p>Payment method: {payment}</p><p className={styles.muted}>You will be redirected to the configured payment provider. Demo mode does not charge real money.</p>{error&&<p className={styles.error}>{error}</p>}<div className={styles.actions}><button className={styles.secondary} onClick={()=>setPaymentOpen(false)}>Cancel</button><button className={styles.primary} disabled={busy} onClick={confirmPayment}>{busy?'Connecting…':'Continue to payment'}</button></div></div></div>}
  </main>;
}

export function Orders() {
  const user=userNow();
  const [orders,setOrders]=useState([]);
  useEffect(()=>{let alive=true;(async()=>{if(!user){redirectLogin();return;}try{await window.TradeHubAPI?.ready;}catch{}if(!alive)return;const list=window.getCustomerOrders?.(user.id)||ordersNow().filter(o=>String(o.customerId)===String(user.id));setOrders([...list].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)));})();return()=>{alive=false;};},[]);
  if(!user)return null;
  return <main className={styles.page}><PageHeader eyebrow="YOUR ACCOUNT" title="My Orders" description="Track purchases and review your order history."/>
    {!orders.length?<div className={styles.empty}><div>📦</div><h2>No orders yet</h2><p>Your purchases will appear here.</p><Link className={styles.primary} to="/pages/products.html">Start shopping</Link></div>:<div className={styles.orderList}>{orders.map(order=><article className={styles.orderCard} key={idOf(order)}><header><div><small>ORDER ID</small><strong>{order.id}</strong></div><span className={styles.status}>{order.status||'Processing'}</span></header><div className={styles.orderMeta}><span>{safeDate(order.createdAt)}</span><span>{getOrderItems(order).length} item(s)</span><strong>{money(order.total)}</strong></div><div className={styles.orderProducts}>{getOrderItems(order).slice(0,3).map((item,i)=><div key={`${item.productId}-${i}`}><span>{item.name}</span><small>× {item.quantity}</small></div>)}</div><footer><span>Payment: {order.paymentStatus||'Pending'} · {order.paymentMethod||'Not specified'}</span><Link className={styles.primarySmall} to={`/pages/order-details.html?id=${encodeURIComponent(order.id)}`}>View order details</Link></footer></article>)}</div>}
  </main>;
}

export function OrderDetails() {
  const user=userNow();
  const [params]=useSearchParams();
  const orderId=params.get('id');
  const [order,setOrder]=useState(null);
  const [loadError,setLoadError]=useState('');
  const [mapStatus,setMapStatus]=useState('Preparing delivery location…');
  const mapRef=useRef(null);

  useEffect(()=>{
    let alive=true;
    (async()=>{
      if(!user){redirectLogin();return;}
      try{await window.TradeHubAPI?.ready;}catch{}
      if(!alive)return;
      const found=(window.getOrderById?.(orderId))||ordersNow().find(o=>String(o.id)===String(orderId));
      if(!found){setLoadError('Order not found. It may have been removed or is not available to this account.');return;}
      const isCustomer=String(found.customerId)===String(user.id);
      const isBusiness=String(user.type).toLowerCase()==='business'&&getOrderItems(found).some(i=>String(i.businessId)===String(user.id));
      if(!isCustomer&&!isBusiness){setLoadError('You do not have permission to view this order.');return;}
      setOrder(found);
    })();
    return()=>{alive=false;};
  },[orderId]);

  const delivery=order?.delivery||{};
  useEffect(()=>{
    if(!order||!mapRef.current)return;
    const address=[delivery.pin,delivery.city,delivery.address,'India'].filter(Boolean).join(', ');
    if(!delivery.pin&&!delivery.city&&!delivery.address){setMapStatus('No delivery address is available for this order.');return;}
    let alive=true;
    setMapStatus('Looking up the delivery address…');
    if(!window.TradeHubMaps?.render){setMapStatus('Map service is not loaded. Check the TradeHub API connection.');return;}
    window.TradeHubMaps.render(mapRef.current,address,{zoom:14})
      .then(result=>{if(alive)setMapStatus(`Destination shown using ${result?.provider||'map provider'}. This is not live courier GPS.`);})
      .catch(error=>{if(alive)setMapStatus(error?.message||'Could not load the delivery map.');});
    return()=>{alive=false;if(mapRef.current)mapRef.current.innerHTML='';};
  },[order?.id,delivery.pin,delivery.city,delivery.address]);

  if(!user)return null;
  if(!order)return <main className={styles.page}><div className={styles.empty}><h2>{loadError||'Loading order details…'}</h2><Link to={user.type==='business'?'/pages/business-orders.html':'/pages/orders.html'}>Back to orders</Link></div></main>;

  const isCustomer=String(order.customerId)===String(user.id);
  const deliveryPartner=order.deliveryPartner;
  const status=normalizedStatus(order.status);
  const currentIndex=statusSteps.indexOf(status);
  return <main className={styles.page}>
    <PageHeader eyebrow="ORDER TRACKING" title={`Order ${order.id}`} description={`Placed ${safeDate(order.createdAt)} · ${order.status||'Pending'}`}/>
    <div className={styles.detailsLayout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}><h2>Order progress</h2><span className={styles.status}>{order.status||'Pending'}</span></div>
        <div className={styles.timeline}>{['Order placed','Confirmed','Packed','Shipped','Out for delivery','Delivered'].map((step,i)=><div className={`${styles.timelineStep} ${i<=currentIndex?'completed':''} ${i===currentIndex?'current':''}`} key={step}><span>{i<=currentIndex?'✓':i+1}</span><strong>{step}</strong></div>)}</div>
        <h2>Products ordered</h2>
        {getOrderItems(order).map((item,i)=><div className={styles.cartItem} key={`${item.productId}-${i}`}><div className={styles.thumb}>{item.image?<img src={item.image} alt={item.name}/>:<span>📦</span>}</div><div className={styles.itemMain}><h3>{item.name}</h3><p>{item.brand||'TradeHub'} · Qty {item.quantity}</p>{customerItem(item)&&<span className={styles.pill}>Pre-owned · {item.condition||'Condition not specified'}</span>}</div><strong>{money(item.price*item.quantity)}</strong></div>)}
      </section>
      <aside className={styles.summary}>
        <h2>Payment summary</h2><div className={styles.summaryRow}><span>Subtotal</span><strong>{money(order.subtotal)}</strong></div><div className={styles.summaryRow}><span>Delivery</span><strong>{Number(order.deliveryFee)===0?'FREE':money(order.deliveryFee)}</strong></div>{Number(order.discount)>0&&<div className={styles.summaryRow}><span>Discount</span><strong>−{money(order.discount)}</strong></div>}<div className={styles.total}><span>Total</span><strong>{money(order.total)}</strong></div>
        <p>Payment method: <strong>{order.paymentMethod||'Not specified'}</strong></p><p>Payment status: <strong>{order.paymentStatus||'Pending'}</strong></p><hr/><h3>Delivery address</h3><p>{delivery.name}<br/>{delivery.phone}<br/>{delivery.address}<br/>{delivery.city} – {delivery.pin}</p><hr/>
        <h3>Delivery partner</h3>{deliveryPartner?<p>{deliveryPartner.name}<br/>⭐ {deliveryPartner.rating||'—'}<br/>{deliveryPartner.vehicle||''} {deliveryPartner.vehicleNumber||''}<br/>{deliveryPartner.phone&&<a href={`tel:${deliveryPartner.phone}`}>Call delivery partner</a>}</p>:<p className={styles.muted}>A delivery partner will be assigned after your order is shipped.</p>}
        <Link className={styles.secondary} to={isCustomer?'/pages/orders.html':'/pages/business-orders.html'}>Back to orders</Link>
      </aside>
    </div>
    <section className={styles.panel} style={{marginTop:24}}>
      <div className={styles.sectionHeading}><h2>Delivery location</h2><span className={styles.status}>Address map</span></div>
      <div ref={mapRef} style={{width:'100%',height:300,minHeight:300,borderRadius:12,overflow:'hidden',background:'var(--th-bg,#0d1625)'}} aria-label="Map showing the order delivery destination"/>
      <p className={styles.trackingNote} aria-live="polite">{mapStatus} The map marks the delivery destination only; it does not track a courier in real time.</p>
    </section>
  </main>;
}
