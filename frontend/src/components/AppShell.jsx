'use client';

import Link from 'next/link';
import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import Navbar from './Navbar';
import AnnouncementBar from './AnnouncementBar';
import SiteFooter from './SiteFooter';
import VisitTracker from './VisitTracker';
import { X, Plus, Minus, ShoppingBag, Trash2, Truck, Lock, ShieldCheck, TicketPercent } from 'lucide-react';
import axios from 'axios';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import { getApiUrl } from '../utils/api';
import { trackAdd, trackCheckout, trackPurchase } from '../lib/track';
import { deliveryCharge, freeOnEveryOrder, FREE_DELIVERY_FROM } from '../data/delivery';
import { RETURNS_SHORT } from '../data/returns';

// The help buttons load once the page is ready, so they don't slow its first view.
const Chatbot = dynamic(() => import('./Chatbot'), { ssr: false });
const VoiceCall = dynamic(() => import('./VoiceCall'), { ssr: false });

const AppContext = createContext();

export function useApp() {
  return useContext(AppContext);
}

// Global axios interceptor setup for Client Component lifecycle
if (typeof window !== 'undefined') {
  axios.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      if (config.url) {
        const protocolParts = config.url.split('://');
        if (protocolParts.length === 2) {
          config.url = protocolParts[0] + '://' + protocolParts[1].replace(/\/+/g, '/');
        } else {
          config.url = config.url.replace(/\/+/g, '/');
        }
      }
      return config;
    },
    (error) => Promise.reject(error)
  );
}

export default function AppShell({ children, offer = null, products = [], minOrder: pageMinOrder = null }) {
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  // The page can be a minute old, so the number the server sends with the bill wins.
  const [liveMinOrder, setLiveMinOrder] = useState(null);
  const minOrder = liveMinOrder || pageMinOrder;
  const alwaysFree = freeOnEveryOrder(minOrder, products);
  const [checkoutStep, setCheckoutStep] = useState('idle'); // 'idle' | 'processing' | 'success'
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState(''); // the code applied to this cart
  const [couponError, setCouponError] = useState('');
  const [quote, setQuote] = useState(null); // { key, bill } from the server
  const [cartError, setCartError] = useState('');

  const apiURL = getApiUrl();
  const pathname = usePathname();
  const [helpReady, setHelpReady] = useState(false);
  useEffect(() => {
    const show = () => setHelpReady(true);
    if (!window.requestIdleCallback) { const t = setTimeout(show, 1500); return () => clearTimeout(t); }
    const id = window.requestIdleCallback(show, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }, []);
  const isAdminRoute = pathname === '/admin' || pathname?.startsWith('/admin/');
  const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

  // Autofill email when user state changes
  useEffect(() => {
    if (user) {
      setEmail(user.email || '');
    } else {
      setEmail('');
    }
  }, [user]);

  // Auto-detect City and State using Indian Postal PIN code API
  useEffect(() => {
    const fetchCityState = async () => {
      if (pincode.length === 6) {
        setPincodeLoading(true);
        try {
          const res = await axios.get(`https://api.postalpincode.in/pincode/${pincode}`);
          if (res.data && res.data[0] && res.data[0].Status === 'Success') {
            const postOffices = res.data[0].PostOffice;
            if (postOffices && postOffices.length > 0) {
              setCity(postOffices[0].District);
              setStateVal(postOffices[0].State);
            }
          }
        } catch (err) {
          console.error('Error fetching pincode details:', err);
        } finally {
          setPincodeLoading(false);
        }
      }
    };
    fetchCityState();
  }, [pincode]);

  // Check login authentication session status on mount
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        // Sign-in is a saved token. Without one there is nothing to ask the server.
        if (!localStorage.getItem('token')) {
          setUser(null);
          return;
        }
        const res = await axios.get(
          `${apiURL}/auth/current_user`,
          { withCredentials: true }
        );
        setUser(res.data);
      } catch (err) {
        setUser(null); // Not authenticated
      } finally {
        setAuthLoading(false);
      }
    };
    checkAuthStatus();
  }, [apiURL]);

  // Load cart from localStorage on mount
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('fff_cart');
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch (e) {
      console.warn('Failed to load cart from localStorage:', e);
    }
  }, []);

  // Save cart to localStorage whenever cart changes
  useEffect(() => {
    try {
      localStorage.setItem('fff_cart', JSON.stringify(cart));
    } catch (e) {
      console.warn('Failed to save cart to localStorage:', e);
    }
  }, [cart]);

  const addToCart = (product, weight, price, count = 1) => {
    if (!product) return;
    const finalPrice = typeof price === 'number' && !isNaN(price) ? price : (product.price || 199);
    const finalWeight = weight || '100g';

    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === product.id && item.weight === finalWeight);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === product.id && item.weight === finalWeight 
            ? { ...item, quantity: item.quantity + count, price: finalPrice }
            : item
        );
      }
      return [...prevCart, { ...product, weight: finalWeight, price: finalPrice, quantity: count }];
    });
    trackAdd({ id: product.slug || product.id, name: product.name, weight: finalWeight, price: finalPrice, quantity: count });

    // Cart item added silently without opening drawer
  };

  const updateQuantity = (id, weight, delta) => {
    setCart(prevCart => 
      prevCart.map(item => {
        if (item.id === id && item.weight === weight) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      }).filter(Boolean)
    );
  };

  const removeFromCart = (id, weight) => {
    setCart(prevCart => prevCart.filter(item => !(item.id === id && item.weight === weight)));
  };

  // The "Add 3" button in the cart, for a cart below the minimum order.
  const addMissingPacks = () => {
    const last = cart[cart.length - 1];
    updateQuantity(last.id, last.weight, missingPacks);
    trackAdd({ id: last.slug || last.id, name: last.name, weight: last.weight, price: last.price, quantity: missingPacks });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const missingPacks = minOrder > 1 ? Math.max(0, minOrder - cartCount) : 0;
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const orderLines = cart.map(({ slug, name, weight, quantity }) => ({ slug, name, weight, quantity }));

  // The server works out the bill (live prices, coupon, delivery), so the cart shows
  // what will be charged. Until it answers, the same delivery rule is applied here.
  const quoteKey = JSON.stringify([orderLines, couponCode, user?._id || '']);
  const isPricing = quote?.key !== quoteKey;
  const priced = !isPricing && quote.bill
    ? quote.bill
    : { subtotal: cartTotal, discount: 0, delivery: deliveryCharge(cartTotal), total: cartTotal + deliveryCharge(cartTotal), coupon: null };
  // A cart still below the minimum order can't be bought, so don't show a charge no order will have.
  const bill = alwaysFree && missingPacks > 0 ? { ...priced, delivery: 0, total: priced.total - priced.delivery } : priced;
  const awaitingCoupon = !!couponCode && isPricing;

  useEffect(() => {
    if (!isCartOpen || cart.length === 0 || authLoading) return undefined;
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const { data } = await axios.post(`${apiURL}/payment/quote`, { cartItems: orderLines, couponCode: couponCode || undefined }, { withCredentials: true });
        if (stale) return;
        setCartError('');
        if (data.couponError) {
          setCouponError(data.couponError);
          setCouponCode('');
        }
        setLiveMinOrder(data.minOrderPacks || null);
        setQuote({ key: quoteKey, bill: data });
      } catch (err) {
        if (stale) return;
        const message = err.response?.data?.message;
        setCartError(err.response?.status === 400 && message ? message : '');
        if (couponCode) {
          setCouponError('We could not check this code. Please try again.');
          setCouponCode('');
        }
        setQuote({ key: quoteKey, bill: null });
      }
    }, 250);
    return () => { stale = true; clearTimeout(t); };
    // quoteKey covers the cart, the code and the customer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey, isCartOpen, authLoading]);

  const applyCoupon = (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponError('');
    setCouponCode(code);
  };

  const removeCoupon = () => {
    setCouponCode('');
    setCouponInput('');
    setCouponError('');
  };

  // Dynamically load Razorpay SDK Script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // The items as the server priced them, for the shop events. It answers in the order of the cart.
  const eventItems = (items) => cart.map((c, n) => ({ id: c.slug || c.id, name: c.name, weight: c.weight, quantity: c.quantity, price: items?.[n]?.price ?? c.price }));
  const startedCart = useRef(''); // closing the payment window and trying again is still one checkout

  const finishOrder = (order, paid) => {
    trackPurchase(paid.orderId, paid.total ?? (order.amount ? order.amount / 100 : bill.total), eventItems(paid.items));
    startedCart.current = '';
    setCheckoutStep('success');
    setTimeout(() => {
      setCart([]);
      removeCoupon();
      setPhone('');
      setEmail('');
      setAddressLine1('');
      setAddressLine2('');
      setPincode('');
      setCity('');
      setStateVal('');
      setIsCartOpen(false);
      setCheckoutStep('idle');
    }, 2000);
  };

  // The money is already taken here, so a dropped connection or a server hiccup is retried.
  const confirmPayment = async (body) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await axios.post(`${apiURL}/payment/verify`, body, { withCredentials: true });
      } catch (err) {
        if (attempt === 4 || (err.response && err.response.status < 500 && err.response.status !== 429)) throw err;
        await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
      }
    }
  };

  const handleCheckout = async () => {
    if (!email || !phone || !addressLine1 || !pincode || !city || !stateVal) {
      alert('Please fill out all mandatory fields (Email, Mobile, Address Line 1, PIN code, City, and State) before checking out.');
      return;
    }

    const shippingInfo = { email, phone, addressLine1, addressLine2, city, state: stateVal, pincode };

    try {
      setCheckoutStep('processing');
      
      // Handle Online Payment (Razorpay) Flow
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert('Razorpay SDK failed to load. Please check your internet connection.');
        setCheckoutStep('idle');
        return;
      }

      const orderResponse = await axios.post(
        `${apiURL}/payment/order`, 
        { 
          cartItems: orderLines,
          couponCode: couponCode || undefined,
          phone: phone ? phone.trim() : undefined,
          pincode: pincode ? pincode.trim() : undefined,
          address: addressLine1 ? addressLine1.trim() : undefined,
          shippingInfo
        },
        { withCredentials: true }
      );
      
      const order = orderResponse.data;
      // An earlier payment for this cart had gone through without being confirmed: it is now
      if (order.alreadyPaid) {
        finishOrder(order, order);
        return;
      }
      let paid = false;
      
      // Clean Razorpay options (order_id automatically provides amount & currency on Razorpay servers)
      const options = {
        key: order.key || razorpayKey,
        order_id: order.id,
        name: 'FreshFromFarms',
        description: 'Makhana order',
        image: typeof window !== 'undefined' ? `${window.location.origin}/makhana_favicon.png` : undefined,
        modal: {
          ondismiss: function () {
            setCheckoutStep('idle');
            // Frees a limited coupon, so the customer can change the cart and try again
            if (couponCode && !paid) axios.post(`${apiURL}/payment/release`, { orderId: order.id }, { withCredentials: true }).catch(() => {});
          }
        },
        ...(order.timeout ? { timeout: order.timeout } : {}),
        handler: async function (response) {
          paid = true;
          setCheckoutStep('processing');
          try {
            const verifyRes = await confirmPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              cartItems: orderLines,
              shippingInfo
            });
            
            if (verifyRes.status === 200) {
              finishOrder(order, verifyRes.data);
            } else {
              alert('Payment signature verification failed.');
              setCheckoutStep('idle');
            }
          } catch (err) {
            console.error('Payment Verification Error:', err);
            alert(`Your payment (${response.razorpay_payment_id}) went through, but we could not confirm the order. Please do not pay again. Contact us with this payment ID.`);
            setCheckoutStep('idle');
          }
        },
        prefill: {
          name: user ? (user.displayName || user.name) : '',
          email: email || (user ? user.email : ''),
          contact: phone || ''
        },
        theme: {
          color: '#0c3823'
        }
      };

      setCheckoutStep('idle');
      const rzp = new window.Razorpay(options);
      rzp.open();
      const thisCart = JSON.stringify(orderLines);
      if (startedCart.current !== thisCart) {
        startedCart.current = thisCart;
        trackCheckout(order.amount / 100, eventItems(order.items));
      }

    } catch (err) {
      console.error('Checkout Error:', err);
      if (err.response && err.response.status === 401) {
        alert('Please login using your account to proceed to checkout!');
        setIsCartOpen(false);
        window.location.href = '/login';
      } else {
        if (err.response?.data?.minOrderPacks) setLiveMinOrder(err.response.data.minOrderPacks);
        if (err.response?.data?.couponError) {
          setCouponError(err.response.data.message);
          setCouponCode('');
        }
        const errorMsg = err.response?.data?.message || err.response?.data?.error || err.message || 'Error creating transaction order.';
        alert(`Checkout Error: ${errorMsg}`);
      }
      setCheckoutStep('idle');
    }
  };

  const ctx = { cart, addToCart, updateQuantity, removeFromCart, user, setUser, authLoading, offer, minOrder, alwaysFree };

  // The admin console has its own layout: no store header, cart or chat there.
  if (isAdminRoute) {
    return <AppContext.Provider value={ctx}>{children}</AppContext.Provider>;
  }

  return (
    <AppContext.Provider value={ctx}>
      <VisitTracker pathname={pathname} />
      <AnnouncementBar offer={offer} alwaysFree={alwaysFree} />
      <Navbar cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} user={user} setUser={setUser} authLoading={authLoading} />
      
      {children}
      {pathname !== '/login-success' && <SiteFooter products={products} />}

      {/* Slide-out Cart Drawer */}
      <aside className={`cart-drawer ffc ${isCartOpen ? 'open' : ''}`} aria-label="Your cart" aria-hidden={!isCartOpen}>
        <div className="ffc-head">
          <div className="ffc-head-title">
            <span className="ffc-head-icon"><ShoppingBag size={18} /></span>
            <div>
              <h3>Your cart</h3>
              <p>{cartCount} {cartCount === 1 ? 'pack' : 'packs'}</p>
            </div>
          </div>
          <button className="ffc-close" onClick={() => setIsCartOpen(false)} aria-label="Close cart">
            <X size={20} />
          </button>
        </div>

        <div className="ffc-body">
          {cart.length === 0 ? (
            <div className="ffc-empty">
              <span className="ffc-empty-icon"><ShoppingBag size={30} /></span>
              <h4>Your cart is empty</h4>
              <p>Farm-fresh makhana is just a tap away.</p>
              <button className="ffc-cta" onClick={() => setIsCartOpen(false)}>Shop makhana</button>
            </div>
          ) : (
            <>
              <ul className="ffc-items">
                {cart.map(item => (
                  <li key={`${item.id}-${item.weight}`} className="ffc-item">
                    <div className="ffc-thumb">
                      <img src={item.image || '/makhana.webp'} alt="" loading="lazy" />
                    </div>
                    <div className="ffc-info">
                      <div className="ffc-info-top">
                        <h4>{item.name}</h4>
                        <button className="ffc-remove" onClick={() => removeFromCart(item.id, item.weight)} aria-label={`Remove ${item.name} ${item.weight}`}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="ffc-meta">
                        <span className="ffc-chip">{item.weight}</span>
                        <span className="ffc-each">₹{item.price} each</span>
                      </div>
                      <div className="ffc-info-bottom">
                        <div className="ffc-stepper">
                          <button onClick={() => updateQuantity(item.id, item.weight, -1)} aria-label="Decrease quantity"><Minus size={14} /></button>
                          <span>{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, item.weight, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                        </div>
                        <strong className="ffc-line">₹{item.price * item.quantity}</strong>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <section className="ffc-form">
                <h4><Truck size={16} /> Delivery details</h4>
                <label className="ffc-field">
                  <span>Email *</span>
                  <input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
                </label>
                <label className="ffc-field">
                  <span>Mobile phone *</span>
                  <input type="tel" placeholder="10-digit mobile number" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" />
                </label>
                <label className="ffc-field">
                  <span>House / Flat / Building / Street *</span>
                  <input type="text" placeholder="Flat 12, Green Residency, MG Road" value={addressLine1} onChange={e => setAddressLine1(e.target.value)} autoComplete="address-line1" />
                </label>
                <label className="ffc-field">
                  <span>Landmark / Sector (optional)</span>
                  <input type="text" placeholder="Near City Mall" value={addressLine2} onChange={e => setAddressLine2(e.target.value)} autoComplete="address-line2" />
                </label>
                <div className="ffc-row">
                  <label className="ffc-field">
                    <span>PIN code *{pincodeLoading && <em> Detecting...</em>}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="6 digits"
                      value={pincode}
                      maxLength={6}
                      onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                      autoComplete="postal-code"
                    />
                  </label>
                  <label className="ffc-field">
                    <span>City *</span>
                    <input type="text" value={city} onChange={e => setCity(e.target.value)} autoComplete="address-level2" />
                  </label>
                </div>
                <label className="ffc-field">
                  <span>State *</span>
                  <input type="text" value={stateVal} onChange={e => setStateVal(e.target.value)} autoComplete="address-level1" />
                </label>
              </section>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="ffc-foot">
            {couponCode && !awaitingCoupon ? (
              <div className="ffc-coupon-on">
                <TicketPercent size={16} />
                <span><strong>{couponCode}</strong> applied</span>
                <button type="button" onClick={removeCoupon} aria-label={`Remove coupon ${couponCode}`}>Remove</button>
              </div>
            ) : (
              <form className="ffc-coupon" onSubmit={applyCoupon}>
                <input
                  type="text"
                  aria-label="Coupon code"
                  placeholder="Coupon code"
                  value={couponInput}
                  maxLength={20}
                  autoComplete="off"
                  onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(''); }}
                />
                <button type="submit" disabled={!couponInput.trim() || awaitingCoupon}>{awaitingCoupon ? 'Checking…' : 'Apply'}</button>
              </form>
            )}
            {couponError && <p className="ffc-error" role="alert">{couponError}</p>}
            <div className="ffc-sum" aria-live="polite">
              <div><span>Subtotal</span><span>₹{bill.subtotal}</span></div>
              {bill.discount > 0 && <div className="ffc-free"><span>Discount</span><span>-₹{bill.discount}</span></div>}
              <div><span>Delivery</span>{bill.delivery > 0 ? <span>₹{bill.delivery}</span> : <span className="ffc-free">Free</span>}</div>
              {bill.delivery > 0 && <p className="ffc-nudge">Add ₹{FREE_DELIVERY_FROM - bill.subtotal} more for free delivery</p>}
              <div className="ffc-total"><span>Total</span><span>{awaitingCoupon ? '…' : `₹${bill.total}`}</span></div>
            </div>
            {cartError && <p className="ffc-error" role="alert">{cartError}</p>}
            {missingPacks > 0 && (
              <div className="ffc-min" role="status">
                <span>Minimum order is {minOrder} packs. Add {missingPacks} more to check out.</span>
                <button type="button" onClick={addMissingPacks}>Add {missingPacks}</button>
              </div>
            )}
            <button
              className="ffc-checkout"
              onClick={handleCheckout}
              disabled={checkoutStep === 'processing' || awaitingCoupon || missingPacks > 0}
            >
              <Lock size={16} />
              {checkoutStep === 'processing' ? 'Processing...' : 'Proceed to Checkout'}
            </button>
            <p className="ffc-secure"><ShieldCheck size={14} /> Secure payment by Razorpay</p>
            <p className="ffc-policy">{RETURNS_SHORT} <Link href="/returns" onClick={() => setIsCartOpen(false)}>See policy</Link><br />By ordering you agree to our <Link href="/terms" onClick={() => setIsCartOpen(false)}>terms</Link> and <Link href="/privacy" onClick={() => setIsCartOpen(false)}>privacy policy</Link>.</p>
          </div>
        )}
      </aside>
      
      {/* Checkout Processing / Success Overlay Modal */}
      {checkoutStep !== 'idle' && (
        <div className="checkout-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(12, 56, 35, 0.55)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 10000
        }}>
          <div className="glass-panel" style={{
            padding: '2.5rem 3rem',
            textAlign: 'center',
            maxWidth: '420px',
            background: '#ffffff',
            borderRadius: '16px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.2)'
          }}>
            {checkoutStep === 'processing' && (
              <>
                <div className="spinner" style={{ margin: '0 auto 1.5rem' }}></div>
                <h3 style={{ color: 'var(--primary-color)', margin: '0 0 0.5rem 0', fontWeight: 800 }}>Connecting Payment Gateway</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>Securing transaction details with Razorpay...</p>
              </>
            )}
            {checkoutStep === 'success' && (
              <>
                <div style={{ fontSize: '3.5rem', color: '#40916c', marginBottom: '1rem', animation: 'popIn 0.3s ease' }}>✓</div>
                <h3 style={{ color: 'var(--primary-color)', margin: '0 0 0.5rem 0', fontWeight: 800 }}>Payment Successful!</h3>
                <p style={{ color: 'var(--text-dark)', fontSize: '0.95rem', margin: 0 }}>Your order has been verified and placed. Check your email for details!</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Overlay background for open cart */}
      {isCartOpen && <div className="cart-backdrop ffc-backdrop" onClick={() => setIsCartOpen(false)}></div>}

      {helpReady && <><VoiceCall /><Chatbot /></>}
    </AppContext.Provider>
  );
}
