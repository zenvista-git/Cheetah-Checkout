export function buildStorefrontLauncherScript({ apiBaseUrl = '' } = {}) {
  const escapedApiBase = JSON.stringify(String(apiBaseUrl || '').replace(/\/+$/, ''));

  return `/* CheetahCheckout 1-Click Storefront Engine */
(function () {
  if (window.__CheetahCheckoutLoaded) return;
  window.__CheetahCheckoutLoaded = true;

  var DEFAULT_API_BASE = ${escapedApiBase};

  function resolveApiBase() {
    if (window.CheetahCheckoutConfig && window.CheetahCheckoutConfig.apiBase) {
      return String(window.CheetahCheckoutConfig.apiBase).replace(/\\/+$/, '');
    }
    var scripts = document.querySelectorAll('script[src*="cheetah-launcher"], script[src*="/api/checkout/launcher.js"]');
    for (var i = 0; i < scripts.length; i++) {
      try {
        var u = new URL(scripts[i].src);
        if (u.origin) return u.origin;
      } catch (e) {}
    }
    return DEFAULT_API_BASE;
  }

  function resolveShopDomain() {
    if (window.CheetahCheckoutConfig && window.CheetahCheckoutConfig.shop) {
      return String(window.CheetahCheckoutConfig.shop).trim().toLowerCase();
    }
    var scripts = document.querySelectorAll('script[src*="launcher.js"]');
    for (var i = 0; i < scripts.length; i++) {
      try {
        var u = new URL(scripts[i].src);
        var s = u.searchParams.get('shop');
        if (s) return s.trim().toLowerCase();
      } catch (e) {}
    }
    if (window.Shopify && window.Shopify.shop) {
      return String(window.Shopify.shop).trim().toLowerCase();
    }
    return window.location.hostname.toLowerCase();
  }

  var API_BASE = resolveApiBase();
  var SHOP = resolveShopDomain();

  var state = {
    open: false,
    step: 'login', // 'login' | 'address' | 'payments' | 'success'
    loading: false,
    error: '',
    sessionId: null,
    converted: false,
    store: {},
    customization: {},
    items: [],
    upsells: [],
    availableCoupons: [],
    quote: null,
    couponCode: '',
    paymentMethod: 'upi',
    shopper: { name: '', phone: '', email: '' },
    otpSent: false,
    challengeToken: '',
    otpValue: '',
    devTestOtp: '',
    savedAddresses: [],
    shippingAddress: {
      fullName: '',
      line1: '',
      line2: '',
      city: '',
      state: 'Maharashtra',
      postalCode: '',
      countryCode: 'IN',
      phone: '',
    },
    shippingRateId: '',
    orderResult: null,
  };

  function getUtm() {
    var params = new URLSearchParams(window.location.search || '');
    return {
      source: params.get('utm_source') || 'direct',
      medium: params.get('utm_medium') || '',
      campaign: params.get('utm_campaign') || '',
    };
  }

  async function api(path, options) {
    var res = await fetch(API_BASE + path, {
      method: (options && options.method) || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: options && options.body ? JSON.stringify(options.body) : undefined,
    });
    var json = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      throw new Error(json.message || 'Request failed (' + res.status + ')');
    }
    return json;
  }

  async function readShopifyCartOrProduct(overrideItems) {
    if (Array.isArray(overrideItems) && overrideItems.length > 0) {
      return overrideItems;
    }
    try {
      var cartRes = await fetch('/cart.js', { credentials: 'same-origin' });
      if (cartRes.ok) {
        var cart = await cartRes.json();
        if (Array.isArray(cart.items) && cart.items.length > 0) {
          return cart.items.map(function (it) {
            return {
              variantId: String(it.variant_id || it.id),
              productId: String(it.product_id || ''),
              title: it.product_title || it.title,
              variantTitle: it.variant_title || '',
              quantity: Number(it.quantity || 1),
              unitPrice: Number(it.price || 0) / 100,
              imageUrl: it.image || '',
              sku: it.sku || '',
            };
          });
        }
      }
    } catch (e) {}

    // Product page Buy Now fallback
    var idInput = document.querySelector('form[action*="/cart/add"] [name="id"]');
    var qtyInput = document.querySelector('form[action*="/cart/add"] [name="quantity"]');
    if (idInput && idInput.value) {
      return [{ variantId: String(idInput.value), quantity: Number((qtyInput && qtyInput.value) || 1) }];
    }
    return [];
  }

  var host = null;
  var shadow = null;

  function ensureMount() {
    if (host && shadow) return;
    host = document.createElement('div');
    host.id = 'cheetah-checkout-root';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:none;';
    shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
  }

  function fmt(num) {
    var sym = state.store && state.store.currency === 'USD' ? '$' : '₹';
    return sym + Number(num || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function markAbandonedIfNeeded(reasonText) {
    if (!state.sessionId || state.converted) return;
    try {
      var payload = JSON.stringify({
        shop: SHOP,
        sessionId: state.sessionId,
        funnelStage: state.step === 'success' ? 'payment' : state.step,
        reason: reasonText || 'Shopper closed checkout before payment completion',
        shopper: state.shopper,
        shippingAddress: state.shippingAddress,
        cartItems: state.items,
        couponCode: state.couponCode,
        paymentMethod: state.paymentMethod,
      });
      if (navigator.sendBeacon) {
        var blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(API_BASE + '/api/checkout/abandon', blob);
      } else {
        fetch(API_BASE + '/api/checkout/abandon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        });
      }
    } catch (e) {}
  }

  function ensureCashfreeSdk() {
    if (typeof window.Cashfree === 'function') return Promise.resolve(window.Cashfree);
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src*="sdk.cashfree.com/js/v3/cashfree.js"]');
      if (existing) {
        var poll = function () {
          if (typeof window.Cashfree === 'function') resolve(window.Cashfree);
          else setTimeout(poll, 60);
        };
        poll();
        return;
      }
      var s = document.createElement('script');
      s.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      s.async = true;
      s.onload = function () {
        if (typeof window.Cashfree === 'function') resolve(window.Cashfree);
        else reject(new Error('Cashfree SDK unavailable.'));
      };
      s.onerror = function () {
        reject(new Error('Unable to load Cashfree SDK.'));
      };
      document.head.appendChild(s);
    });
  }

  window.addEventListener('beforeunload', markAbandonedIfNeeded);

  function closeDrawer() {
    if (!state.converted) markAbandonedIfNeeded();
    state.open = false;
    if (host) host.style.display = 'none';
  }

  async function refreshQuote() {
    if (!state.items.length) return;
    var q = await api('/api/checkout/quote', {
      method: 'POST',
      body: {
        shop: SHOP,
        sessionId: state.sessionId,
        cartItems: state.items,
        couponCode: state.couponCode,
        paymentMethod: state.paymentMethod,
        shippingAddress: state.shippingAddress,
        shippingRateId: state.shippingRateId,
        shopper: state.shopper,
      },
    });
    state.quote = q;
    state.items = q.items || state.items;
    if (q.availableCoupons) state.availableCoupons = q.availableCoupons;
  }

  async function openDrawer(overrideItems) {
    ensureMount();
    state.open = true;
    state.error = '';
    state.converted = false;
    state.orderResult = null;
    state.step = 'login';
    state.loading = true;
    host.style.display = 'block';
    render();

    try {
      var cartItems = await readShopifyCartOrProduct(overrideItems);
      if (!cartItems.length) {
        throw new Error('Your cart is empty. Add a product before checking out.');
      }
      state.items = cartItems;
      var res = await api('/api/checkout/session', {
        method: 'POST',
        body: {
          shop: SHOP,
          funnelStage: 'started',
          cartItems: cartItems,
          utm: getUtm(),
        },
      });
      state.sessionId = res.session && res.session.id;
      state.store = res.store || {};
      state.customization = res.customization || {};
      state.upsells = res.upsells || [];
      state.availableCoupons = res.availableCoupons || [];
      if (res.session && Array.isArray(res.session.cart_items) && res.session.cart_items.length) {
        state.items = res.session.cart_items;
      }
      await refreshQuote();
    } catch (err) {
      state.error = err.message || 'Unable to initialize CheetahCheckout.';
    } finally {
      state.loading = false;
      render();
    }
  }

  async function handleSendOtp() {
    var phone = String(state.shopper.phone || '').replace(/\\D/g, '');
    if (phone.length < 10 && !state.shopper.email) {
      state.error = 'Enter a valid 10-digit mobile number or email.';
      render();
      return;
    }
    state.loading = true;
    state.error = '';
    render();
    try {
      var res = await api('/api/checkout/otp/send', {
        method: 'POST',
        body: {
          shop: SHOP,
          sessionId: state.sessionId,
          phone: phone,
          email: state.shopper.email,
        },
      });
      state.otpSent = true;
      state.challengeToken = res.challengeToken;
      state.devTestOtp = res.devTestOtp || '';
      if (res.devTestOtp) state.otpValue = res.devTestOtp;
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function handleVerifyOtpOrContinue() {
    state.loading = true;
    state.error = '';
    render();
    try {
      if (state.otpSent && state.otpValue) {
        var vRes = await api('/api/checkout/otp/verify', {
          method: 'POST',
          body: {
            shop: SHOP,
            sessionId: state.sessionId,
            phone: state.shopper.phone,
            email: state.shopper.email,
            otp: state.otpValue,
            challengeToken: state.challengeToken,
          },
        });
        if (vRes.customerLookup) {
          state.savedAddresses = vRes.customerLookup.addresses || [];
          if (vRes.customerLookup.name && !state.shopper.name) state.shopper.name = vRes.customerLookup.name;
          if (state.savedAddresses.length > 0 && !state.shippingAddress.line1) {
            state.shippingAddress = Object.assign({}, state.shippingAddress, state.savedAddresses[0], { countryCode: 'IN' });
          }
        }
      } else {
        await api('/api/checkout/session', {
          method: 'POST',
          body: {
            shop: SHOP,
            sessionId: state.sessionId,
            funnelStage: 'login',
            shopper: state.shopper,
          },
        });
      }
      state.step = 'address';
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function handleContinueToPayments() {
    var a = state.shippingAddress;
    if (!a.line1 || !a.city || !(a.postalCode || '').trim()) {
      state.error = 'Enter street address, city, and 6-digit PIN code.';
      render();
      return;
    }
    state.loading = true;
    state.error = '';
    render();
    try {
      await api('/api/checkout/session', {
        method: 'POST',
        body: {
          shop: SHOP,
          sessionId: state.sessionId,
          funnelStage: 'address',
          shopper: state.shopper,
          shippingAddress: state.shippingAddress,
        },
      });
      await refreshQuote();
      if (state.quote && state.quote.codEligibility && !state.quote.codEligibility.allowed && state.paymentMethod === 'cod') {
        state.paymentMethod = 'upi';
        await refreshQuote();
      }
      state.step = 'payments';
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function handleCompletePayment() {
    state.loading = true;
    state.error = '';
    render();
    try {
      var initRes = await api('/api/checkout/payment/initiate', {
        method: 'POST',
        body: {
          shop: SHOP,
          sessionId: state.sessionId,
          cartItems: state.items,
          couponCode: state.couponCode,
          paymentMethod: state.paymentMethod,
          shippingAddress: state.shippingAddress,
          shippingRateId: state.shippingRateId,
          shopper: state.shopper,
        },
      });

      if (initRes.mode === 'cashfree_pg' && initRes.paymentSessionId) {
        var CfCtor = await ensureCashfreeSdk();
        var cf = CfCtor({ mode: initRes.environment === 'PRODUCTION' ? 'production' : 'sandbox' });
        var cfResult = await cf.checkout({
          paymentSessionId: initRes.paymentSessionId,
          redirectTarget: '_modal',
        });
        if (cfResult && cfResult.error) {
          var dropMsg = cfResult.error.message || 'Payment window closed in Cashfree.';
          markAbandonedIfNeeded(dropMsg);
          throw new Error(dropMsg);
        }
      }

      var verifyPayload = {
        shop: SHOP,
        sessionId: state.sessionId,
        cartItems: state.items,
        couponCode: state.couponCode,
        paymentMethod: state.paymentMethod,
        gateway: initRes.gateway,
        gatewayOrderId: initRes.gatewayOrderId,
        gatewayPaymentId: initRes.suggestedPaymentId || '',
        signature: initRes.sandboxSignature || initRes.confirmationToken || '',
        confirmationToken: initRes.confirmationToken || '',
        codConfirmed: state.paymentMethod === 'cod',
        initiatedAtMs: initRes.initiatedAtMs,
        shippingAddress: state.shippingAddress,
        shippingRateId: state.shippingRateId,
        shopper: state.shopper,
      };

      var verifyRes = await api('/api/checkout/payment/verify', {
        method: 'POST',
        body: verifyPayload,
      });

      state.converted = true;
      state.orderResult = verifyRes;
      state.step = 'success';
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  function render() {
    if (!shadow) return;
    var g = (state.customization && state.customization.general) || {};
    var primary = g.primaryColor || '#2B1600';
    var accent = g.textColor || '#CFB37F';
    var q = state.quote;
    var totals = (q && q.totals) || { subtotal: 0, totalDiscount: 0, shippingFee: 0, taxAmount: 0, grandTotal: 0, payableNow: 0 };
    var codOk = !q || !q.codEligibility || q.codEligibility.allowed;

    var html = ''
      + '<style>'
      + ':host{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#2B1600;}'
      + '.cc-backdrop{position:fixed;inset:0;background:rgba(20,10,0,.62);backdrop-filter:blur(4px);display:flex;justify-content:flex-end;}'
      + '.cc-drawer{width:100%;max-width:430px;height:100%;background:#FAF8F4;display:flex;flex-direction:column;box-shadow:-12px 0 40px rgba(0,0,0,.28);}'
      + '.cc-head{background:#fff;padding:14px 18px;border-bottom:1px solid rgba(43,22,0,.1);display:flex;align-items:center;justify-content:space-between;}'
      + '.cc-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px;}'
      + '.cc-close{background:#FAF8F4;border:1px solid rgba(43,22,0,.15);border-radius:10px;padding:6px 10px;cursor:pointer;font-weight:700;color:#2B1600;}'
      + '.cc-steps{display:flex;gap:8px;padding:10px 18px;background:#fff;border-bottom:1px solid rgba(43,22,0,.08);font-size:12px;font-weight:700;}'
      + '.cc-step{opacity:.45;cursor:pointer;} .cc-step.active{opacity:1;color:' + primary + ';text-decoration:underline;}'
      + '.cc-body{flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:12px;}'
      + '.cc-card{background:#fff;border:1px solid rgba(43,22,0,.12);border-radius:14px;padding:13px;}'
      + '.cc-row{display:flex;align-items:center;justify-content:space-between;gap:10px;}'
      + '.cc-input{width:100%;box-sizing:border-box;border:1px solid rgba(43,22,0,.18);border-radius:10px;padding:9px 11px;font-size:13px;background:#FAF8F4;outline:none;margin-top:5px;}'
      + '.cc-btn{width:100%;border:none;border-radius:12px;padding:13px 16px;font-size:14px;font-weight:800;cursor:pointer;background:' + primary + ';color:' + accent + ';}'
      + '.cc-btn:disabled{opacity:.55;cursor:not-allowed;}'
      + '.cc-err{background:#FFF1F2;border:1px solid #FECDD3;color:#9F1239;padding:10px 12px;border-radius:10px;font-size:12px;font-weight:700;}'
      + '.cc-pm{border:2px solid rgba(43,22,0,.12);border-radius:12px;padding:11px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;background:#fff;margin-top:8px;}'
      + '.cc-pm.sel{border-color:' + primary + ';background:#FAF8F4;}'
      + '.cc-pm.dis{opacity:.48;cursor:not-allowed;}'
      + '.cc-foot{background:#fff;padding:14px 18px;border-top:1px solid rgba(43,22,0,.1);}'
      + '</style>'
      + '<div class="cc-backdrop">'
      + '  <div class="cc-drawer">'
      + '    <div class="cc-head">'
      + '      <div class="cc-brand">'
      + (g.logoDataUrl ? '<img src="' + esc(g.logoDataUrl) + '" style="height:26px;object-fit:contain;"/>' : '<span style="background:' + primary + ';color:' + accent + ';width:28px;height:28px;border-radius:99px;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">C</span>')
      + '        <span>' + esc(state.store.storeName || '1-Click Checkout') + '</span>'
      + '      </div>'
      + '      <button type="button" class="cc-close" id="cc-close-btn">✕ Close</button>'
      + '    </div>'
      + '    <div class="cc-steps">'
      + '      <span class="cc-step ' + (state.step === 'login' ? 'active' : '') + '">1. Summary & Login</span> › '
      + '      <span class="cc-step ' + (state.step === 'address' ? 'active' : '') + '">2. Address</span> › '
      + '      <span class="cc-step ' + (state.step === 'payments' ? 'active' : '') + '">3. Payment</span>'
      + '    </div>'
      + '    <div class="cc-body">'
      + (state.error ? '<div class="cc-err">' + esc(state.error) + '</div>' : '');

    if (state.step === 'login') {
      html += '<div class="cc-card">'
        + '<div class="cc-row" style="font-weight:800;font-size:13px;margin-bottom:8px;"><span>Order Summary</span><span>' + fmt(totals.grandTotal) + '</span></div>'
        + state.items.map(function (it, idx) {
            return '<div class="cc-row" style="font-size:12px;padding:6px 0;border-top:1px solid rgba(43,22,0,.06);">'
              + '<div style="display:flex;align-items:center;gap:8px;min-width:0;">'
              + (it.imageUrl ? '<img src="' + esc(it.imageUrl) + '" style="width:36px;height:36px;border-radius:8px;object-fit:cover;"/>' : '')
              + '<div><div style="font-weight:700;">' + esc(it.title) + '</div>'
              + (it.variantTitle ? '<div style="opacity:.65;font-size:11px;">' + esc(it.variantTitle) + '</div>' : '')
              + '</div></div>'
              + '<div style="text-align:right;white-space:nowrap;">'
              + '<div style="font-weight:800;">' + fmt(it.lineTotal) + '</div>'
              + '<div style="font-size:11px;">'
              + '<button type="button" data-qty="' + idx + ':-1" style="border:1px solid #ccc;background:#fff;border-radius:5px;padding:1px 6px;cursor:pointer;">−</button> '
              + '<span>' + it.quantity + '</span> '
              + '<button type="button" data-qty="' + idx + ':1" style="border:1px solid #ccc;background:#fff;border-radius:5px;padding:1px 6px;cursor:pointer;">+</button>'
              + '</div></div></div>';
          }).join('')
        + '</div>'
        + '<div class="cc-card">'
        + '<div style="font-weight:800;font-size:12px;margin-bottom:6px;">Coupons &amp; Discounts</div>'
        + '<div style="display:flex;gap:6px;">'
        + '<input class="cc-input" style="margin-top:0;" id="cc-coupon-inp" placeholder="Enter Shopify coupon code" value="' + esc(state.couponCode) + '"/>'
        + '<button type="button" id="cc-apply-coupon" style="border-radius:10px;border:none;padding:0 14px;background:' + primary + ';color:' + accent + ';font-weight:800;cursor:pointer;">Apply</button>'
        + '</div>'
        + (q && q.coupon && q.coupon.reason ? '<div style="font-size:11px;color:#B91C1C;margin-top:5px;">' + esc(q.coupon.reason) + '</div>' : '')
        + (q && q.coupon && q.coupon.applied ? '<div style="font-size:11px;color:#047857;font-weight:700;margin-top:5px;">✓ ' + esc(q.coupon.code) + ' saved ' + fmt(q.coupon.discountAmount) + '</div>' : '')
        + '</div>'
        + '<div class="cc-card">'
        + '<div style="font-weight:800;font-size:13px;margin-bottom:4px;">1-Click Mobile Login</div>'
        + '<label style="font-size:11px;font-weight:700;">Mobile Number (+91)<input class="cc-input" id="cc-phone" placeholder="10-digit mobile" value="' + esc(state.shopper.phone) + '"/></label>'
        + '<label style="font-size:11px;font-weight:700;display:block;margin-top:8px;">Email (for order receipt)<input class="cc-input" id="cc-email" type="email" placeholder="you@example.com" value="' + esc(state.shopper.email) + '"/></label>'
        + (state.otpSent
            ? '<div style="margin-top:8px;"><label style="font-size:11px;font-weight:700;">Enter 6-digit OTP ' + (state.devTestOtp ? '(Test OTP: ' + esc(state.devTestOtp) + ')' : '') + '<input class="cc-input" id="cc-otp" value="' + esc(state.otpValue) + '"/></label></div>'
            : '<button type="button" id="cc-send-otp" style="margin-top:8px;border:1px solid ' + primary + ';background:#fff;color:' + primary + ';border-radius:8px;padding:6px 10px;font-size:11px;font-weight:800;cursor:pointer;">Send Verification OTP</button>')
        + '</div>';
    } else if (state.step === 'address') {
      html += '<div class="cc-card">'
        + '<div style="font-weight:800;font-size:13px;margin-bottom:6px;">Delivery Address</div>'
        + '<label style="font-size:11px;font-weight:700;">Full Name<input class="cc-input" id="cc-addr-name" value="' + esc(state.shippingAddress.fullName || state.shopper.name) + '"/></label>'
        + '<label style="font-size:11px;font-weight:700;display:block;margin-top:8px;">Address Line 1<input class="cc-input" id="cc-addr-line1" value="' + esc(state.shippingAddress.line1) + '"/></label>'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">'
        + '<label style="font-size:11px;font-weight:700;">City<input class="cc-input" id="cc-addr-city" value="' + esc(state.shippingAddress.city) + '"/></label>'
        + '<label style="font-size:11px;font-weight:700;">PIN Code<input class="cc-input" id="cc-addr-pin" value="' + esc(state.shippingAddress.postalCode) + '"/></label>'
        + '</div>'
        + '<label style="font-size:11px;font-weight:700;display:block;margin-top:8px;">State<input class="cc-input" id="cc-addr-state" value="' + esc(state.shippingAddress.state) + '"/></label>'
        + '</div>';
    } else if (state.step === 'payments') {
      var methods = [
        { id: 'upi', label: 'UPI / QR Instant Pay', sub: q && q.offersByMethod && q.offersByMethod.upi ? q.offersByMethod.upi.title : 'Zero Fee' },
        { id: 'card', label: 'Credit / Debit Card', sub: q && q.offersByMethod && q.offersByMethod.card ? q.offersByMethod.card.title : 'Visa / Mastercard / RuPay' },
        { id: 'netbanking', label: 'NetBanking', sub: 'All major Indian banks' },
        { id: 'cod', label: 'Cash on Delivery', sub: codOk ? 'Pay on delivery' : (q.codEligibility.reasons[0] || 'Unavailable'), disabled: !codOk },
      ];
      if (q && q.partialCod && q.partialCod.eligible) {
        methods.splice(3, 0, {
          id: 'partial_cod',
          label: 'Partial COD (Pay ' + fmt(q.partialCod.upfrontAmount) + ' now)',
          sub: 'Balance ' + fmt(q.partialCod.codBalanceAmount) + ' on delivery',
        });
      }
      html += '<div class="cc-card">'
        + '<div style="font-weight:800;font-size:13px;">Price &amp; Tax Breakdown</div>'
        + '<div class="cc-row" style="font-size:12px;margin-top:6px;"><span>Subtotal</span><span>' + fmt(totals.subtotal) + '</span></div>'
        + (totals.totalDiscount > 0 ? '<div class="cc-row" style="font-size:12px;color:#047857;"><span>Savings (Coupon/Offer)</span><span>−' + fmt(totals.totalDiscount) + '</span></div>' : '')
        + '<div class="cc-row" style="font-size:12px;"><span>Shipping</span><span>' + (totals.shippingFee ? fmt(totals.shippingFee) : 'FREE') + '</span></div>'
        + (q && q.gst ? '<div class="cc-row" style="font-size:11px;opacity:.75;"><span>' + esc(q.gst.taxType) + ' (' + q.gst.ratePct + '% ' + (q.gst.taxesIncluded ? 'Incl.' : 'Excl.') + ')</span><span>' + fmt(q.gst.taxAmount) + '</span></div>' : '')
        + '<div class="cc-row" style="font-size:14px;font-weight:900;border-top:1px solid rgba(43,22,0,.1);margin-top:6px;padding-top:6px;"><span>Payable Now</span><span>' + fmt(totals.payableNow) + '</span></div>'
        + '</div>'
        + '<div class="cc-card"><div style="font-weight:800;font-size:13px;">Select Payment Method</div>'
        + methods.map(function (m) {
            var cls = 'cc-pm' + (state.paymentMethod === m.id ? ' sel' : '') + (m.disabled ? ' dis' : '');
            return '<div class="' + cls + '" data-pm="' + m.id + '" data-dis="' + (m.disabled ? '1' : '0') + '">'
              + '<div><div style="font-weight:800;font-size:12px;">' + esc(m.label) + '</div><div style="font-size:11px;opacity:.68;">' + esc(m.sub) + '</div></div>'
              + '<span style="font-size:11px;font-weight:800;">' + (state.paymentMethod === m.id ? '● Selected' : 'Select') + '</span>'
              + '</div>';
          }).join('')
        + '</div>';
    } else if (state.step === 'success' && state.orderResult) {
      var ord = state.orderResult.order || {};
      html += '<div class="cc-card" style="text-align:center;padding:24px 16px;">'
        + '<div style="font-size:32px;">✅</div>'
        + '<div style="font-weight:900;font-size:18px;margin-top:6px;">Order Confirmed!</div>'
        + '<div style="font-family:monospace;font-size:14px;font-weight:800;color:' + primary + ';margin-top:4px;">Shopify Order ' + esc(ord.name || '') + '</div>'
        + '<div style="font-size:12px;opacity:.75;margin-top:8px;">Gateway: ' + esc(state.orderResult.gateway) + ' • Auth Latency: ' + esc(state.orderResult.authLatencyMs) + 'ms</div>'
        + '<div style="font-size:13px;font-weight:800;margin-top:10px;">Total: ' + fmt(ord.totalAmount || totals.grandTotal) + '</div>'
        + '</div>';
    }

    html += '    </div>'
      + '    <div class="cc-foot">';
    if (state.step === 'login') {
      html += '<button type="button" class="cc-btn" id="cc-next-login" ' + (state.loading ? 'disabled' : '') + '>' + (state.loading ? 'Loading...' : 'Continue to Address →') + '</button>';
    } else if (state.step === 'address') {
      html += '<button type="button" class="cc-btn" id="cc-next-addr" ' + (state.loading ? 'disabled' : '') + '>' + (state.loading ? 'Calculating Quotes...' : 'Continue to Payments →') + '</button>';
    } else if (state.step === 'payments') {
      html += '<button type="button" class="cc-btn" id="cc-pay-btn" ' + (state.loading ? 'disabled' : '') + '>' + (state.loading ? 'Verifying & Placing Order...' : 'Complete Order (' + fmt(totals.payableNow) + ')') + '</button>';
    } else if (state.step === 'success') {
      html += '<button type="button" class="cc-btn" id="cc-done-btn">Done</button>';
    }
    html += '      <div style="text-align:center;font-size:10px;opacity:.55;margin-top:6px;">Powered by <b>CheetahCheckout</b> 1-Click Engine</div>'
      + '    </div>'
      + '  </div>'
      + '</div>';

    shadow.innerHTML = html;

    var closeEl = shadow.getElementById('cc-close-btn');
    if (closeEl) closeEl.onclick = closeDrawer;
    var doneEl = shadow.getElementById('cc-done-btn');
    if (doneEl) doneEl.onclick = closeDrawer;

    shadow.querySelectorAll('[data-qty]').forEach(function (btn) {
      btn.onclick = async function () {
        var parts = btn.getAttribute('data-qty').split(':');
        var idx = Number(parts[0]);
        var delta = Number(parts[1]);
        state.items[idx].quantity = Math.max(1, Number(state.items[idx].quantity || 1) + delta);
        await refreshQuote();
        render();
      };
    });

    var couponBtn = shadow.getElementById('cc-apply-coupon');
    if (couponBtn) {
      couponBtn.onclick = async function () {
        state.couponCode = (shadow.getElementById('cc-coupon-inp').value || '').trim().toUpperCase();
        await refreshQuote();
        render();
      };
    }

    var phoneInp = shadow.getElementById('cc-phone');
    if (phoneInp) phoneInp.oninput = function (e) { state.shopper.phone = e.target.value; };
    var emailInp = shadow.getElementById('cc-email');
    if (emailInp) emailInp.oninput = function (e) { state.shopper.email = e.target.value; };
    var otpInp = shadow.getElementById('cc-otp');
    if (otpInp) otpInp.oninput = function (e) { state.otpValue = e.target.value; };

    var sendOtpBtn = shadow.getElementById('cc-send-otp');
    if (sendOtpBtn) sendOtpBtn.onclick = handleSendOtp;
    var nextLogin = shadow.getElementById('cc-next-login');
    if (nextLogin) nextLogin.onclick = handleVerifyOtpOrContinue;

    var bindAddr = function (id, key) {
      var el = shadow.getElementById(id);
      if (el) el.oninput = function (e) { state.shippingAddress[key] = e.target.value; };
    };
    bindAddr('cc-addr-name', 'fullName');
    bindAddr('cc-addr-line1', 'line1');
    bindAddr('cc-addr-city', 'city');
    bindAddr('cc-addr-pin', 'postalCode');
    bindAddr('cc-addr-state', 'state');

    var nextAddr = shadow.getElementById('cc-next-addr');
    if (nextAddr) nextAddr.onclick = handleContinueToPayments;

    shadow.querySelectorAll('[data-pm]').forEach(function (card) {
      card.onclick = async function () {
        if (card.getAttribute('data-dis') === '1') return;
        state.paymentMethod = card.getAttribute('data-pm');
        await refreshQuote();
        render();
      };
    });

    var payBtn = shadow.getElementById('cc-pay-btn');
    if (payBtn) payBtn.onclick = handleCompletePayment;
  }

  // Intercept Cart Checkout, Form Submits & Product Buy Now triggers cleanly (including Horizon dynamic checkout)
  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest
      ? ev.target.closest('[data-cheetah-buy-now], [data-cheetah-checkout], button[name="checkout"], input[name="checkout"], a[href="/checkout"], a[href*="/checkout?"], .shopify-payment-button, .shopify-payment-button__button, shopify-accelerated-checkout, shopify-buy-it-now-button')
      : null;
    if (!target) return;

    var cfg = window.CheetahCheckoutConfig || {};
    if (cfg.enabled === false) return;

    ev.preventDefault();
    ev.stopPropagation();

    var explicitVar = target.getAttribute('data-cheetah-variant-id');
    if (explicitVar) {
      openDrawer([{ variantId: explicitVar, quantity: 1 }]);
    } else {
      openDrawer();
    }
  }, true);

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    var submitter = ev.submitter;
    var action = String((form && form.getAttribute && form.getAttribute('action')) || '');
    var isCheckoutSubmit =
      (submitter && submitter.name === 'checkout') ||
      action === '/checkout' ||
      action.indexOf('/checkouts') !== -1 ||
      (form && form.querySelector && form.querySelector('[name="checkout"]') && submitter && submitter.name !== 'update');

    if (!isCheckoutSubmit) return;
    var cfg = window.CheetahCheckoutConfig || {};
    if (cfg.enabled === false) return;

    ev.preventDefault();
    ev.stopPropagation();
    openDrawer();
  }, true);

  window.CheetahCheckout = {
    open: function () { return openDrawer(); },
    openWithItems: function (items) { return openDrawer(items); },
    close: closeDrawer,
  };
})();
`;
}
