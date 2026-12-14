import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import styles from './ProductPages.module.css';

const categories = ['Electronics','Fashion','Groceries','Home & Kitchen','Beauty','Sports','Industrial','Wholesale','Automotive','Stationery','Other'];
const readUser = () => { try { return JSON.parse(localStorage.getItem('tradehub_current_user') || 'null'); } catch { return null; } };
const readProducts = () => { try { const value = JSON.parse(localStorage.getItem('tradehub_products') || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const saveProducts = (items) => localStorage.setItem('tradehub_products', JSON.stringify(items));
const idOf = p => String(p?.id ?? p?._id ?? p?.productId ?? '');
const priceOf = p => Number(p?.retailPrice ?? p?.price ?? 0);
const money = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const isUsed = p => p?.sourceType === 'customer' || p?.isUsed === true || p?.isCustomerProduct === true;
const isOwner = (p, u) => {
  if (!p || !u) return false;
  const mine = [u.id, u._id, u.email].filter(Boolean).map(v => String(v).toLowerCase());
  const owner = [p.businessId,p.sellerId,p.ownerId,p.userId,p.createdBy,p.businessEmail,p.sellerEmail,p.ownerEmail,p.email].filter(Boolean).map(v => String(v).toLowerCase());
  return owner.some(v => mine.includes(v));
};
const goLogin = () => { localStorage.setItem('tradehub_return_url', location.pathname + location.search); location.href = '/pages/login.html'; };
const getPrice = (p,u) => {
  const verified = String(u?.role || u?.type || '').toUpperCase() === 'BUSINESS' && (u?.verificationStatus === 'verified' || u?.businessVerified === true || u?.verified === true);
  return verified ? Number(p?.wholesalePrice ?? priceOf(p)) : priceOf(p);
};

function ProductCard({ product, user }) {
  const navigate = useNavigate();
  const [saved, setSaved] = useState(() => {
    try { return (window.getWishlist?.() || []).map(String).includes(idOf(product)); } catch { return false; }
  });
  return <article className={styles.productCard}>
    <button className={styles.imageButton} onClick={() => navigate(`/pages/product-details.html?id=${encodeURIComponent(idOf(product))}`)} aria-label={`View ${product.name}`}>
      {product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <span className={styles.placeholder}>📦</span>}
    </button>
    <div className={styles.productInfo}>
      <span className={styles.tag}>{isUsed(product) ? 'PRE-OWNED' : product.category || 'PRODUCT'}</span>
      <h3><Link to={`/pages/product-details.html?id=${encodeURIComponent(idOf(product))}`}>{product.name || 'Untitled product'}</Link></h3>
      <p>{product.brand || product.businessName || product.sellerName || 'TradeHub seller'}</p>
      <strong>{money(getPrice(product,user))}</strong>
      <small>{Number(product.stock ?? 0) > 0 ? `${product.stock} in stock` : 'Stock availability not listed'}</small>
      <div className={styles.cardActions}>
        <Link className={styles.primarySmall} to={`/pages/product-details.html?id=${encodeURIComponent(idOf(product))}`}>View details</Link>
        <button className={styles.iconButton} aria-label="Toggle wishlist" onClick={() => {
          if (!user) return goLogin();
          const result = window.toggleWishlist?.(idOf(product));
          if (result !== false) setSaved(v => !v);
        }}>{saved ? '♥' : '♡'}</button>
      </div>
    </div>
  </article>;
}

export function Products() {
  const [params] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(params.get('search') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [sort, setSort] = useState('newest');
  const [market, setMarket] = useState(params.get('market') || 'all');
  const user = readUser();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await window.TradeHubAPI?.ready;
        const response = await window.TradeHubAPI?.request('/marketplace/products');
        const remote = Array.isArray(response?.data) ? response.data : [];
        const local = readProducts();
        const merged = new Map();
        remote.forEach(p => merged.set(idOf(p), p));
        local.forEach(p => { if (idOf(p) && !merged.has(idOf(p))) merged.set(idOf(p), p); });
        const all = [...merged.values()];
        if (alive) { setProducts(all); setLoading(false); }
      } catch (e) {
        if (alive) { setProducts(readProducts()); setError('Showing locally available listings. Live marketplace data could not be loaded.'); setLoading(false); }
      }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    let list = products.filter(p => {
      const hay = `${p.name || ''} ${p.brand || ''} ${p.description || ''} ${p.category || ''}`.toLowerCase();
      if (search && !hay.includes(search.toLowerCase())) return false;
      if (category && String(p.category || '').toLowerCase() !== category.toLowerCase()) return false;
      const price = priceOf(p);
      if (min !== '' && price < Number(min)) return false;
      if (max !== '' && price > Number(max)) return false;
      if (market === 'c2c' && !isUsed(p)) return false;
      if (market === 'b2c' && isUsed(p)) return false;
      if (market === 'b2b') {
        if (isUsed(p)) return false;
        const retail=Number(p.retailPrice??p.price??0),wholesale=Number(p.wholesalePrice??0),minimum=Number(p.minimumWholesaleQuantity??1);
        if (!(wholesale>0 && (wholesale<retail || minimum>1))) return false;
      }
      return true;
    });
    if (sort === 'price-low') list.sort((a,b) => priceOf(a)-priceOf(b));
    if (sort === 'price-high') list.sort((a,b) => priceOf(b)-priceOf(a));
    if (sort === 'name') list.sort((a,b) => String(a.name).localeCompare(String(b.name)));
    return list;
  }, [products, search, category, min, max, sort, market]);

  return <main className={styles.page}>
    <header className={styles.heading}><span className={styles.eyebrow}>TRADEHUB MARKETPLACE</span><h1>Discover <em>products</em></h1><p>Explore business listings, wholesale offers and pre-owned products.</p></header>
    {market!=='all'&&<div className={styles.notice}>{market==='b2b'?'B2B · Showing business products with wholesale pricing or bulk minimums.':market==='b2c'?'B2C · Showing business listings for retail customers.':'C2C · Showing customer-listed pre-owned products.'}</div>}
    <section className={styles.filters} aria-label="Marketplace filters">
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products, brands..." aria-label="Search products" />
      <select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
      <input type="number" min="0" value={min} onChange={e=>setMin(e.target.value)} placeholder="Min ₹" aria-label="Minimum price" />
      <input type="number" min="0" value={max} onChange={e=>setMax(e.target.value)} placeholder="Max ₹" aria-label="Maximum price" />
      <select value={market} onChange={e=>setMarket(e.target.value)} aria-label="Marketplace type"><option value="all">All markets</option><option value="b2c">B2C</option><option value="b2b">B2B</option><option value="c2c">C2C</option></select>
      <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort products"><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select>
      <button onClick={()=>{setSearch('');setCategory('');setMin('');setMax('');setMarket('all');setSort('newest');}}>Clear filters</button>
    </section>
    {error && <p className={styles.notice}>{error}</p>}
    <div className={styles.resultLine}>{loading ? 'Loading marketplace…' : `${filtered.length} product${filtered.length===1?'':'s'} found`}</div>
    {loading ? <div className={styles.empty}>Loading products…</div> : filtered.length ? <section className={styles.grid}>{filtered.map(p=><ProductCard key={idOf(p)} product={p} user={user}/>)}</section> : <div className={styles.empty}>No products match these filters. Try changing your search.</div>}
  </main>;
}

export function ProductDetails() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get('id') || '';
  const [product, setProduct] = useState(() => readProducts().find(p => idOf(p) === id) || null);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [reviews,setReviews]=useState([]),[reviewRating,setReviewRating]=useState(0),[reviewText,setReviewText]=useState(''),[reviewFiles,setReviewFiles]=useState([]),[reviewMessage,setReviewMessage]=useState(''),[reviewBusy,setReviewBusy]=useState(false);
  const user = readUser();
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await window.TradeHubAPI?.ready;
        const response = await window.TradeHubAPI?.request('/marketplace/products');
        const found = (response?.data || []).find(p => idOf(p) === id) || readProducts().find(p => idOf(p) === id) || null;
        if (alive && found) setProduct(found);
        if (alive) setReviews(window.getProductReviews?.(id)||[]);
      } catch { if (alive) { const cached=readProducts().find(p=>idOf(p)===id)||null;if(cached)setProduct(cached);setReviews(window.getProductReviews?.(id)||[]); } }
    })();
    return () => { alive = false; };
  }, [id]);
  if (!product) return <main className={styles.page}><div className={styles.empty}>Product not found or no longer available. <Link to="/pages/products.html">Return to marketplace</Link></div></main>;
  const price = getPrice(product,user);
  const stock = Number(product.stock || 0);
  function contactSeller() {
    if (!user) return goLogin();
    if (isUsed(product)) {
      if (String(user.type || user.role).toLowerCase() !== 'customer') {
        setMessage('Business accounts cannot contact customer sellers.');
        return;
      }
      if (product.status === 'sold' || product.sold === true || stock <= 0) {
        setMessage('This product has already been sold.');
        return;
      }
      const sellerId = product.sellerId;
      if (!sellerId || String(sellerId) === String(user.id)) {
        setMessage(sellerId ? 'This is your own listing. You cannot contact yourself.' : 'Seller information is not available.');
        return;
      }
      const seller = { id: String(sellerId), type: 'customer', name: product.sellerName || product.sellerEmail || 'Seller' };
      if (window.canCustomerContactCustomer?.(user, seller, product) === false) {
        setMessage('You cannot contact this seller through this product.');
        return;
      }
      const conversation = window.createCustomerConversation?.(seller, user, product);
      if (!conversation) { setMessage('Unable to start the conversation.'); return; }
      navigate(`/pages/messages.html?id=${encodeURIComponent(conversation.id)}`);
      return;
    }
    if (String(user.type || user.role).toLowerCase() !== 'customer') {
      setMessage('Business accounts can use Messages to contact another business.');
      return;
    }
    const businessId = product.businessId;
    if (!businessId || String(businessId) === String(user.id)) {
      setMessage(businessId ? 'You cannot contact your own business.' : 'Business information is not available.');
      return;
    }
    const business = { id: String(businessId), type: 'business', businessName: product.businessName || 'Business', name: product.businessName || 'Business' };
    if (window.canCustomerContactBusiness?.(user, business, product) === false) {
      setMessage('You cannot contact this business through this product.');
      return;
    }
    const conversation = window.createConversation?.(user, business, product);
    if (!conversation) { setMessage('Unable to start the conversation.'); return; }
    navigate(`/pages/messages.html?id=${encodeURIComponent(conversation.id)}`);
  }
  async function submitReview(event) {
    event.preventDefault();setReviewMessage('');
    if(!user){setReviewMessage('Please log in as a customer to leave a review.');return;}
    if(reviewRating<1||reviewRating>5){setReviewMessage('Please select a rating from 1 to 5 stars.');return;}
    const files=Array.from(reviewFiles||[]).slice(0,5);
    if(files.some(file=>!file.type.startsWith('image/'))){setReviewMessage('Only image files can be attached.');return;}
    if(files.some(file=>file.size>1024*1024)||files.reduce((n,file)=>n+file.size,0)>3*1024*1024){setReviewMessage('Keep each photo under 1 MB and all photos together under 3 MB.');return;}
    setReviewBusy(true);
    try{
      await window.TradeHubAPI?.ready;
      const photos=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('A review photo could not be read.'));reader.readAsDataURL(file);} )));
      const result=window.addProductReview?.(user,product,reviewRating,reviewText,photos);
      if(!result?.success){setReviewMessage(result?.message||'Review could not be submitted.');return;}
      setReviews(window.getProductReviews?.(product.id)||[]);setReviewRating(0);setReviewText('');setReviewFiles([]);setReviewMessage('Your verified-purchase review was submitted.');
    }catch(error){setReviewMessage(error.message||'Review could not be submitted.');}
    finally{setReviewBusy(false);}
  }
  const reviewSummary=window.getProductRating?.(product.id)||{average:reviews.length?reviews.reduce((n,r)=>n+Number(r.rating||0),0)/reviews.length:0,count:reviews.length};
  const reviewEligibility=user?.type==='customer'?window.getReviewEligibility?.(user.id,product.id):null;
  const hasReviewed=!!(user&&window.hasUserReviewedProduct?.(user.id,product.id));
  const canReview=!!(user?.type==='customer'&&!hasReviewed&&(window.canReviewProduct?.(user,product.id)??false));
  return <main className={styles.page}>
    <div className={styles.breadcrumb}><Link to="/pages/products.html">Marketplace</Link> / {product.name}</div>
    <section className={styles.detail}>
      <div className={styles.detailImage}>{product.image ? <img src={product.image} alt={product.name}/> : <span>📦</span>}</div>
      <div className={styles.detailCopy}><span className={styles.eyebrow}>{isUsed(product)?'PRE-OWNED LISTING':product.category || 'PRODUCT'}</span><h1>{product.name}</h1><p className={styles.muted}>{product.brand || product.businessName || product.sellerName || 'TradeHub seller'}</p><strong className={styles.price}>{money(price)}</strong><p>{product.description || 'No description provided.'}</p><dl><div><dt>Availability</dt><dd>{stock > 0 ? `${stock} units` : 'Contact seller'}</dd></div><div><dt>Seller</dt><dd>{product.businessName || product.sellerName || 'TradeHub seller'}</dd></div><div><dt>Condition</dt><dd>{product.condition || (isUsed(product)?'Pre-owned':'New')}</dd></div></dl>
      <label className={styles.quantity}>Quantity <input type="number" min="1" max={stock || undefined} value={quantity} onChange={e=>setQuantity(Math.max(1,Number(e.target.value)||1))}/></label>
      <div className={styles.detailActions}><button className={styles.primary} disabled={stock<=0} onClick={()=>{if(!user)return goLogin(); const ok=window.addToCart?.(product,quantity,price); setMessage(ok===false?'Could not add this product to cart.':'Cart updated.');}}>Add to cart</button><button className={styles.secondary} onClick={()=>{if(!user)return goLogin(); const ok=window.toggleWishlist?.(id); setMessage(ok===false?'Could not update wishlist.':'Wishlist updated.');}}>♡ Wishlist</button><button className={styles.secondary} onClick={contactSeller}>💬 Contact {isUsed(product)?'Seller':'Business'}</button></div>
      {message && <p className={styles.notice} role="status">{message}</p>}
    </div></section>
    <section className={styles.reviewSection}>
      <header className={styles.reviewHeader}><div><span className={styles.eyebrow}>CUSTOMER FEEDBACK</span><h2>Product Reviews</h2><p>See what verified customers think about this product.</p></div><div className={styles.reviewScore}><strong>{reviewSummary.count?Number(reviewSummary.average).toFixed(1):'—'}</strong><span>{'★'.repeat(Math.round(reviewSummary.average||0))}{'☆'.repeat(5-Math.round(reviewSummary.average||0))}</span><small>{reviewSummary.count} review{reviewSummary.count===1?'':'s'}</small></div></header>
      {reviews.length?<div className={styles.reviewList}>{[...reviews].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).map(r=><article className={styles.reviewCard} key={r.id}><div className={styles.reviewMeta}><div><strong>{r.userName||'Customer'}</strong><span>{'★'.repeat(Number(r.rating)||0)}{'☆'.repeat(5-(Number(r.rating)||0))}</span>{r.verifiedPurchase&&<small>✓ Verified Purchase</small>}</div><time>{r.createdAt?new Date(r.createdAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''}</time></div><p>{r.text}</p>{Array.isArray(r.photos)&&r.photos.length>0&&<div className={styles.reviewPhotos}>{r.photos.map((photo,i)=><img key={`${r.id}-${i}`} src={photo} alt="Customer review" loading="lazy"/>)}</div>}</article>)}</div>:<div className={styles.noReviews}><span>⭐</span><strong>No reviews yet</strong><p>Be the first customer to share your experience.</p></div>}
      <div className={styles.writeReview}><h3>Write a Review</h3>{!user?<p>Please <Link to="/pages/login.html">log in</Link> as a customer to leave a verified review.</p>:user.type!=='customer'?<p>Only customer accounts can leave product reviews.</p>:hasReviewed?<p>✓ You have already reviewed this product. Only one review per customer is allowed.</p>:canReview?<form onSubmit={submitReview}><label>Your rating</label><div className={styles.ratingPicker}>{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={`${n} star${n===1?'':'s'}`} aria-pressed={reviewRating===n} onClick={()=>setReviewRating(n)}>{n<=reviewRating?'★':'☆'}</button>)}</div><label htmlFor="tradehubReviewText">Your review</label><textarea id="tradehubReviewText" value={reviewText} onChange={e=>setReviewText(e.target.value)} rows="4" maxLength={1000} minLength={3} required placeholder="What did you think about this product?"/><label htmlFor="tradehubReviewPhotos">Add photos (optional, up to 5)</label><input id="tradehubReviewPhotos" type="file" accept="image/*" multiple onChange={e=>setReviewFiles(Array.from(e.target.files||[]).slice(0,5))}/>{reviewFiles.length>0&&<small>{reviewFiles.length} photo(s) selected</small>}<button className={styles.primary} disabled={reviewBusy}>{reviewBusy?'Submitting…':'⭐ Submit Review'}</button></form>:<p>{reviewEligibility?.reason==='not-delivered'?'You can review this product after your order is delivered.':'Purchase and receive this product first to leave a verified review.'}</p>}{reviewMessage&&<p className={styles.notice} role="status">{reviewMessage}</p>}</div>
    </section>
  </main>;
}

const emptyForm = { name:'', brand:'', category:'', description:'', retailPrice:'', wholesalePrice:'', minimumWholesaleQuantity:'1', stock:'1', sku:'', image:'', price:'', age:'', ageUnit:'years', condition:'', sellingReason:'', sellerLocation:'' };
function FormField({ label, name, value, onChange, type='text', required=true, min, step, options, placeholder }) {
  return <label className={styles.field}>{label}{options ? <select name={name} value={value} onChange={onChange} required={required}><option value="">Select {label}</option>{options.map(o=><option key={o}>{o}</option>)}</select> : type==='textarea' ? <textarea name={name} value={value} onChange={onChange} required={required} rows="5" placeholder={placeholder}/> : <input name={name} type={type} value={value} onChange={onChange} required={required} min={min} step={step} placeholder={placeholder}/>}</label>;
}

function ListingForm({ mode='business', edit=false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = readUser();
  const id = params.get('id') || '';
  const business = mode === 'business';
  const [form,setForm] = useState(emptyForm);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [loaded,setLoaded] = useState(!edit);
  useEffect(() => {
    let alive=true;
    (async()=>{
    if (!user || String(user.role || user.type || '').toUpperCase() !== (business?'BUSINESS':'CUSTOMER')) {
      navigate('/pages/login.html', { replace:true }); return;
    }
    try { await window.TradeHubAPI?.ready; } catch {}
    if(!alive || !edit) return;
    const product = readProducts().find(p => idOf(p) === id);
    const validType = product && (business ? !isUsed(product) : isUsed(product));
    if (!validType || !isOwner(product,user) || (isUsed(product) && (product.status === 'sold' || product.sold === true || Number(product.stock) <= 0))) {
      setError('Product not found, unavailable, or you do not have permission to edit it.'); setLoaded(true); return;
    }
    setForm({...emptyForm, ...product, retailPrice:String(product.retailPrice ?? product.price ?? ''), wholesalePrice:String(product.wholesalePrice ?? product.price ?? ''), price:String(product.price ?? product.retailPrice ?? ''), age:String(product.productAge ?? product.age ?? ''), ageUnit:product.productAgeUnit || product.ageUnit || 'years'});
    setLoaded(true);
    })();
    return()=>{alive=false;};
  }, [user?.id, id, edit, business, navigate]);

  function update(e) { const {name,value }=e.target; setForm(old=>({...old,[name]:value})); }
  async function submit(e) {
    e.preventDefault(); setError('');
    if (!user) return goLogin();
    if (business && Number(form.wholesalePrice) > Number(form.retailPrice)) return setError('Wholesale price cannot be higher than retail price.');
    setBusy(true);
    try {
      const all = readProducts();
      const existing = edit ? all.find(p=>idOf(p)===id) : null;
      if (edit && (!existing || !isOwner(existing,user))) throw new Error('You can only edit your own listing.');
      const common = business ? {
        name:form.name.trim(), brand:form.brand.trim(), category:form.category, description:form.description.trim(),
        retailPrice:Number(form.retailPrice), price:Number(form.retailPrice), wholesalePrice:Number(form.wholesalePrice),
        minimumWholesaleQuantity:Number(form.minimumWholesaleQuantity || 1), stock:Number(form.stock), sku:form.sku.trim(), image:form.image.trim(),
        businessId:String(user.id || user._id), businessName:user.businessName || user.name || 'Business', sellerId:String(user.id || user._id),
        sourceType:'business', updatedAt:new Date().toISOString()
      } : {
        name:form.name.trim(), brand:form.brand.trim(), category:form.category, description:form.description.trim(), price:Number(form.price),
        retailPrice:Number(form.price), stock:1, productAge:Number(form.age), productAgeUnit:form.ageUnit, condition:form.condition,
        sellingReason:form.sellingReason.trim(), sellerLocation:form.sellerLocation.trim(), image:form.image.trim(),
        sellerId:String(user.id || user._id), sellerName:user.name || 'Customer', sourceType:'customer', isUsed:true, isCustomerProduct:true, updatedAt:new Date().toISOString()
      };
      if (!common.name || !common.brand || !common.description || !common.category) throw new Error('Please complete all required fields.');
      if (business && (!(common.retailPrice > 0) || !(common.wholesalePrice > 0) || common.stock < 0)) throw new Error('Enter valid prices and stock.');
      if (!business && (!(common.price > 0) || common.productAge < 0 || !common.condition || !common.sellingReason || !common.sellerLocation)) throw new Error('Please enter valid price, age, condition, reason and location.');
      if (edit) {
        const index = all.findIndex(p=>idOf(p)===id);
        all[index] = {...all[index],...common};
        saveProducts(all);
      } else {
        const newProduct = {...common,id:`${business?'biz':'used'}_${Date.now()}`,createdAt:new Date().toISOString(),status:'active'};
        all.unshift(newProduct);
        saveProducts(all);
      }
      await window.TradeHubAPI?.ready;
      navigate(business ? '/pages/inventory.html' : '/pages/customer-dashboard.html');
    } catch(err) { setError(err.message || 'Unable to save listing.'); }
    finally { setBusy(false); }
  }

  if (!loaded) return <main className={styles.page}><div className={styles.empty}>Loading listing…</div></main>;
  return <main className={styles.page}><header className={styles.heading}><span className={styles.eyebrow}>{business?'BUSINESS MARKETPLACE':'CUSTOMER MARKETPLACE'}</span><h1>{edit?'Edit':'Create'} <em>{business?'product':'used listing'}</em></h1><p>{business?'Manage your business product catalogue.':'List a pre-owned product for other customers.'}</p></header>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {(!edit || !error) && <form className={styles.form} onSubmit={submit}>
      <div className={styles.formGrid}>
        <FormField label="Product name" name="name" value={form.name} onChange={update}/>
        <FormField label="Brand" name="brand" value={form.brand} onChange={update}/>
        <FormField label="Category" name="category" value={form.category} onChange={update} options={categories}/>
        <FormField label="Product photo URL" name="image" value={form.image} onChange={update} required={false} type="url" placeholder="https://example.com/product.jpg"/>
        <div className={styles.full}><FormField label="Description" name="description" value={form.description} onChange={update} type="textarea"/></div>
        {business ? <>
          <FormField label="Retail price (₹)" name="retailPrice" value={form.retailPrice} onChange={update} type="number" min="0.01" step="0.01"/>
          <FormField label="Wholesale price (₹)" name="wholesalePrice" value={form.wholesalePrice} onChange={update} type="number" min="0.01" step="0.01"/>
          <FormField label="Minimum wholesale quantity" name="minimumWholesaleQuantity" value={form.minimumWholesaleQuantity} onChange={update} type="number" min="1" step="1"/>
          <FormField label="Stock" name="stock" value={form.stock} onChange={update} type="number" min="0" step="1"/>
          <FormField label="SKU" name="sku" value={form.sku} onChange={update} required={false}/>
        </> : <>
          <FormField label="Selling price (₹)" name="price" value={form.price} onChange={update} type="number" min="1" step="0.01"/>
          <FormField label="Product age" name="age" value={form.age} onChange={update} type="number" min="0" step="0.1"/>
          <FormField label="Age unit" name="ageUnit" value={form.ageUnit} onChange={update} options={['years','months']}/>
          <FormField label="Condition" name="condition" value={form.condition} onChange={update} options={['Like New','Excellent','Good','Fair','Heavily Used']}/>
          <FormField label="Reason for selling" name="sellingReason" value={form.sellingReason} onChange={update}/>
          <FormField label="Seller location" name="sellerLocation" value={form.sellerLocation} onChange={update}/>
        </>}
      </div>
      <div className={styles.formActions}><button className={styles.primary} disabled={busy}>{busy?'Saving…':edit?'Save changes':'Publish listing'}</button><button type="button" className={styles.secondary} onClick={()=>navigate(-1)}>Cancel</button></div>
    </form>}
  </main>;
}
export const AddProduct = () => <ListingForm mode="business"/>;
export const EditProduct = () => <ListingForm mode="business" edit/>;
export const SellUsedProduct = () => <ListingForm mode="customer"/>;
export const EditUsedProduct = () => <ListingForm mode="customer" edit/>;
