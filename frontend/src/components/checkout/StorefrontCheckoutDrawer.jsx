import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Percent,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  fetchCheckoutQuote,
  initiateCheckoutPayment,
  recordCheckoutAbandonment,
  sendCheckoutOtp,
  upsertCheckoutSession,
  verifyCheckoutOtp,
  verifyCheckoutPayment,
} from '../../services/checkoutApi';

let cashfreeSdkPromise = null;
function loadCashfreeSdk() {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return Promise.resolve(window.Cashfree);
  }
  if (!cashfreeSdkPromise) {
    cashfreeSdkPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src*="sdk.cashfree.com/js/v3/cashfree.js"]');
      if (existing) {
        const waitReady = () =>
          typeof window.Cashfree === 'function'
            ? resolve(window.Cashfree)
            : setTimeout(waitReady, 60);
        waitReady();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.async = true;
      script.onload = () => {
        if (typeof window.Cashfree === 'function') resolve(window.Cashfree);
        else reject(new Error('Cashfree SDK loaded without window.Cashfree.'));
      };
      script.onerror = () => reject(new Error('Failed to load Cashfree Checkout SDK.'));
      document.head.appendChild(script);
    });
  }
  return cashfreeSdkPromise;
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export default function StorefrontCheckoutDrawer({
  open,
  shop,
  initialItems = [],
  recoveryData = null,
  onClose,
  onOrderComplete,
}) {
  const [step, setStep] = useState('login'); // 'login' | 'address' | 'payments' | 'success'
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');

  const [sessionId, setSessionId] = useState(null);
  const [converted, setConverted] = useState(false);
  const [storeInfo, setStoreInfo] = useState({});
  const [customization, setCustomization] = useState({});
  const [items, setItems] = useState([]);
  const [upsells, setUpsells] = useState([]);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [quote, setQuote] = useState(null);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [shippingRateId, setShippingRateId] = useState('');

  const [shopper, setShopper] = useState({ name: '', phone: '', email: '' });
  const [otpState, setOtpState] = useState({ sent: false, challengeToken: '', otp: '', devTestOtp: '' });
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Maharashtra',
    postalCode: '',
    countryCode: 'IN',
    phone: '',
  });
  const [orderResult, setOrderResult] = useState(null);

  const sym = storeInfo?.currency === 'USD' ? '$' : '₹';
  const fmt = (val) =>
    `${sym}${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const runQuote = async (overrides = {}) => {
    const nextItems = overrides.items || items;
    if (!nextItems.length) return null;
    const q = await fetchCheckoutQuote({
      shop,
      sessionId: overrides.sessionId ?? sessionId,
      cartItems: nextItems,
      couponCode: overrides.couponCode !== undefined ? overrides.couponCode : appliedCouponCode,
      paymentMethod: overrides.paymentMethod || paymentMethod,
      shippingAddress: overrides.shippingAddress || shippingAddress,
      shippingRateId: overrides.shippingRateId !== undefined ? overrides.shippingRateId : shippingRateId,
      shopper: overrides.shopper || shopper,
    });
    setQuote(q);
    if (Array.isArray(q.items) && q.items.length) setItems(q.items);
    if (q.availableCoupons) setAvailableCoupons(q.availableCoupons);
    return q;
  };

  useEffect(() => {
    if (!open || !shop || !initialItems.length) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      setStep(recoveryData?.shippingAddress ? 'payments' : 'login');
      setConverted(false);
      setOrderResult(null);
      setOtpState({ sent: false, challengeToken: '', otp: '', devTestOtp: '' });
      setSavedAddresses([]);

      const initialShopper = recoveryData?.shopper || { name: '', phone: '', email: '' };
      const initialAddr = recoveryData?.shippingAddress
        ? {
            fullName: recoveryData.shippingAddress.fullName || initialShopper.name || '',
            line1: recoveryData.shippingAddress.line1 || '',
            line2: recoveryData.shippingAddress.line2 || '',
            city: recoveryData.shippingAddress.city || '',
            state: recoveryData.shippingAddress.state || 'Maharashtra',
            postalCode: recoveryData.shippingAddress.postalCode || '',
            countryCode: recoveryData.shippingAddress.countryCode || 'IN',
            phone: recoveryData.shippingAddress.phone || initialShopper.phone || '',
          }
        : shippingAddress;
      const initialCoupon = recoveryData?.couponCode || '';
      const initialPm = recoveryData?.paymentMethod || paymentMethod;

      if (recoveryData) {
        setShopper(initialShopper);
        setShippingAddress(initialAddr);
        setAppliedCouponCode(initialCoupon);
        setCouponInput(initialCoupon);
        setPaymentMethod(initialPm);
      }

      try {
        const res = await upsertCheckoutSession({
          shop,
          sessionId: recoveryData?.sessionId || undefined,
          funnelStage: recoveryData?.shippingAddress ? 'payment' : 'started',
          cartItems: initialItems,
          shopper: initialShopper,
          shippingAddress: recoveryData?.shippingAddress || undefined,
          couponCode: initialCoupon,
          utm: {
            source: new URLSearchParams(window.location.search).get('utm_source') || 'direct',
          },
        });
        if (!active) return;
        setSessionId(res.session?.id || recoveryData?.sessionId || null);
        setStoreInfo(res.store || {});
        setCustomization(res.customization || {});
        setUpsells(res.upsells || []);
        setAvailableCoupons(res.availableCoupons || []);
        const hydrated = res.session?.cart_items?.length ? res.session.cart_items : initialItems;
        setItems(hydrated);

        const q = await fetchCheckoutQuote({
          shop,
          sessionId: res.session?.id || recoveryData?.sessionId,
          cartItems: hydrated,
          couponCode: initialCoupon,
          paymentMethod: initialPm,
          shippingAddress: initialAddr,
          shopper: initialShopper,
        });
        if (!active) return;
        if (q && q.codEligibility?.allowed === false && initialPm === 'cod') {
          setPaymentMethod('upi');
          const nextQ = await fetchCheckoutQuote({
            shop,
            sessionId: res.session?.id || recoveryData?.sessionId,
            cartItems: hydrated,
            couponCode: initialCoupon,
            paymentMethod: 'upi',
            shippingAddress: initialAddr,
            shopper: initialShopper,
          });
          if (!active) return;
          setQuote(nextQ);
          if (nextQ.items?.length) setItems(nextQ.items);
        } else {
          setQuote(q);
          if (q.items?.length) setItems(q.items);
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to launch 1-Click Checkout.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [open, shop, initialItems, recoveryData]);

  const handleClose = () => {
    if (sessionId && !converted) {
      recordCheckoutAbandonment({
        shop,
        sessionId,
        funnelStage: step === 'success' ? 'payment' : step,
        reason: 'Shopper closed 1-Click Checkout drawer before payment confirmation',
        shopper,
        shippingAddress,
        cartItems: items,
        couponCode: appliedCouponCode,
        paymentMethod,
      }).catch(() => {});
    }
    onClose?.();
  };

  const updateItemQty = async (idx, delta) => {
    const next = items.map((it, i) =>
      i === idx ? { ...it, quantity: Math.max(1, Number(it.quantity || 1) + delta) } : it
    );
    setItems(next);
    setBusyAction('quote');
    try {
      await runQuote({ items: next });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleAddUpsell = async (up) => {
    const existingIdx = items.findIndex((it) => it.variantId === up.variantId);
    const next =
      existingIdx >= 0
        ? items.map((it, i) => (i === existingIdx ? { ...it, quantity: it.quantity + 1 } : it))
        : [...items, { ...up, quantity: 1 }];
    setItems(next);
    setBusyAction('quote');
    try {
      await runQuote({ items: next });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleApplyCoupon = async (codeOverride) => {
    const code = String(codeOverride !== undefined ? codeOverride : couponInput).trim().toUpperCase();
    setCouponInput(code);
    setAppliedCouponCode(code);
    setBusyAction('coupon');
    setError('');
    try {
      await runQuote({ couponCode: code });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setBusyAction('otp');
    try {
      const res = await sendCheckoutOtp({
        shop,
        sessionId,
        phone: shopper.phone,
        email: shopper.email,
      });
      setOtpState({
        sent: true,
        challengeToken: res.challengeToken,
        otp: res.devTestOtp || '',
        devTestOtp: res.devTestOtp || '',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleContinueFromLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusyAction('login');
    try {
      if (otpState.sent && otpState.otp.trim()) {
        const verified = await verifyCheckoutOtp({
          shop,
          sessionId,
          phone: shopper.phone,
          email: shopper.email,
          otp: otpState.otp.trim(),
          challengeToken: otpState.challengeToken,
        });
        if (verified.customerLookup) {
          const addrs = verified.customerLookup.addresses || [];
          setSavedAddresses(addrs);
          if (verified.customerLookup.name && !shopper.name) {
            setShopper((p) => ({ ...p, name: verified.customerLookup.name }));
          }
          if (addrs.length > 0 && !shippingAddress.line1) {
            setShippingAddress((p) => ({ ...p, ...addrs[0], countryCode: 'IN' }));
          }
        }
      } else {
        await upsertCheckoutSession({
          shop,
          sessionId,
          funnelStage: 'login',
          shopper,
        });
      }
      setStep('address');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleContinueFromAddress = async (e) => {
    e.preventDefault();
    if (!shippingAddress.line1.trim() || !shippingAddress.city.trim() || !shippingAddress.postalCode.trim()) {
      setError('Street address, city, and PIN code are required.');
      return;
    }
    setError('');
    setBusyAction('address');
    try {
      const mergedShopper = {
        ...shopper,
        name: shippingAddress.fullName || shopper.name,
        phone: shippingAddress.phone || shopper.phone,
      };
      setShopper(mergedShopper);
      await upsertCheckoutSession({
        shop,
        sessionId,
        funnelStage: 'address',
        shopper: mergedShopper,
        shippingAddress,
      });
      const q = await runQuote({ shopper: mergedShopper, shippingAddress });
      if (q && !q.codEligibility?.allowed && paymentMethod === 'cod') {
        setPaymentMethod('upi');
        await runQuote({ paymentMethod: 'upi', shopper: mergedShopper, shippingAddress });
      }
      setStep('payments');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleSelectPaymentMethod = async (nextPm) => {
    setPaymentMethod(nextPm);
    setBusyAction('quote');
    setError('');
    try {
      await runQuote({ paymentMethod: nextPm });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleSelectShipping = async (rateId) => {
    setShippingRateId(rateId);
    setBusyAction('quote');
    try {
      await runQuote({ shippingRateId: rateId });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handlePayNow = async () => {
    setError('');
    setBusyAction('pay');
    try {
      const initRes = await initiateCheckoutPayment({
        shop,
        sessionId,
        abandonedCheckoutId: recoveryData?.recoverId || '',
        cartItems: items,
        couponCode: appliedCouponCode,
        paymentMethod,
        shippingAddress,
        shippingRateId,
        shopper,
      });

      if (initRes.mode === 'cashfree_pg' && initRes.paymentSessionId) {
        const CashfreeCtor = await loadCashfreeSdk();
        const cashfree = CashfreeCtor({
          mode: initRes.environment === 'PRODUCTION' ? 'production' : 'sandbox',
        });

        const cfResult = await cashfree.checkout({
          paymentSessionId: initRes.paymentSessionId,
          redirectTarget: '_modal',
        });

        if (cfResult?.error) {
          const dropReason =
            cfResult.error.message || 'Payment window closed or cancelled in Cashfree.';
          await recordCheckoutAbandonment({
            shop,
            sessionId,
            gatewayOrderId: initRes.gatewayOrderId,
            funnelStage: 'payment',
            reason: dropReason,
            shopper,
            shippingAddress,
            cartItems: items,
            couponCode: appliedCouponCode,
            paymentMethod,
          }).catch(() => {});
          setError(dropReason);
          return;
        }
      }

      const verifyRes = await verifyCheckoutPayment({
        shop,
        sessionId,
        recoverId: recoveryData?.recoverId || '',
        cartItems: items,
        couponCode: appliedCouponCode,
        paymentMethod,
        gateway: initRes.gateway,
        gatewayOrderId: initRes.gatewayOrderId,
        gatewayPaymentId: initRes.suggestedPaymentId || '',
        signature: initRes.sandboxSignature || initRes.confirmationToken || '',
        confirmationToken: initRes.confirmationToken || '',
        codConfirmed: paymentMethod === 'cod',
        initiatedAtMs: initRes.initiatedAtMs,
        shippingAddress,
        shippingRateId,
        shopper,
      });

      setConverted(true);
      setOrderResult(verifyRes);
      setStep('success');
      onOrderComplete?.(verifyRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  if (!open) return null;

  const g = customization.general || {};
  const primaryColor = g.primaryColor || '#2B1600';
  const textColor = g.textColor || '#CFB37F';
  const totals = quote?.totals || {
    subtotal: 0,
    couponDiscount: 0,
    paymentOfferDiscount: 0,
    totalDiscount: 0,
    shippingFee: 0,
    taxAmount: 0,
    grandTotal: 0,
    payableNow: 0,
  };
  const codAllowed = quote?.codEligibility?.allowed !== false;
  const partialCod = quote?.partialCod || { enabled: false, eligible: false };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex justify-end bg-[#140A00]/65 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-[28rem] flex-col bg-[#FAF8F4] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2B1600]/10 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {g.logoDataUrl ? (
              <img src={g.logoDataUrl} alt={storeInfo.storeName} className="h-7 max-w-[7rem] object-contain" />
            ) : (
              <span
                style={{ backgroundColor: primaryColor, color: textColor }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-script text-base font-bold"
              >
                C
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-arch text-sm font-black text-[#2B1600]">
                {storeInfo.storeName || 'CheetahCheckout'}
              </p>
              <p className="flex items-center gap-1 text-[0.625rem] font-semibold text-emerald-700">
                <Zap className="h-3 w-3" /> 1-Click Checkout Live
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] p-2 text-[#2B1600] hover:bg-white"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        {step !== 'success' && (
          <div className="flex items-center justify-center gap-3 border-b border-[#2B1600]/8 bg-white px-5 py-2.5 text-xs font-bold">
            {[
              { id: 'login', label: '1. Summary & Login' },
              { id: 'address', label: '2. Address' },
              { id: 'payments', label: '3. Payment' },
            ].map((s, idx) => (
              <div key={s.id} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={step === 'login' && s.id !== 'login'}
                  onClick={() => {
                    if (s.id === 'login' || (s.id === 'address' && step === 'payments')) setStep(s.id);
                  }}
                  className={`cursor-pointer ${
                    step === s.id
                      ? 'text-[#2B1600] underline font-black'
                      : 'text-[#2B1600]/45 hover:text-[#2B1600]'
                  }`}
                >
                  {s.label}
                </button>
                {idx < 2 && <ChevronRight className="h-3.5 w-3.5 text-[#2B1600]/30" />}
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-xs font-bold text-[#2B1600]/65">
              <Loader2 className="h-7 w-7 animate-spin text-[#A76F2E]" />
              <span>Initializing live Shopify session &amp; quotes...</span>
            </div>
          ) : (
            <>
              {step === 'login' && (
                <form id="cc-login-form" onSubmit={handleContinueFromLogin} className="space-y-3.5">
                  {/* Order Summary */}
                  <div className="rounded-2xl border border-[#2B1600]/12 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
                      <span>Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)</span>
                      <span className="font-mono text-sm font-black">{fmt(totals.grandTotal)}</span>
                    </div>

                    <div className="divide-y divide-[#2B1600]/8">
                      {items.map((it, idx) => (
                        <div key={`${it.variantId}-${idx}`} className="flex items-center justify-between gap-2.5 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {it.imageUrl && (
                              <img
                                src={it.imageUrl}
                                alt={it.title}
                                className="h-10 w-10 shrink-0 rounded-lg border border-[#2B1600]/10 object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#2B1600]">{it.title}</p>
                              {it.variantTitle && (
                                <p className="truncate text-[0.6875rem] text-[#2B1600]/55">{it.variantTitle}</p>
                              )}
                              <p className="font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                                {fmt(it.unitPrice)}
                              </p>
                            </div>
                          </div>

                          <div className="inline-flex items-center rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4]">
                            <button
                              type="button"
                              onClick={() => updateItemQty(idx, -1)}
                              className="cursor-pointer p-1.5 hover:bg-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2 font-mono text-xs font-bold">{it.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(idx, 1)}
                              className="cursor-pointer p-1.5 hover:bg-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Coupons */}
                  <div className="rounded-2xl border border-emerald-200 bg-white p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                      <Percent className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Coupons &amp; Discounts</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Enter Shopify discount code"
                        className="flex-1 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 font-mono text-xs font-bold uppercase outline-none focus:border-[#CFB37F]"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyCoupon()}
                        disabled={busyAction === 'coupon'}
                        style={{ backgroundColor: primaryColor, color: textColor }}
                        className="cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
                      >
                        {busyAction === 'coupon' ? '...' : 'Apply'}
                      </button>
                    </div>
                    {quote?.coupon?.reason && (
                      <p className="text-[0.6875rem] font-bold text-rose-600">{quote.coupon.reason}</p>
                    )}
                    {quote?.coupon?.applied && (
                      <p className="text-[0.6875rem] font-bold text-emerald-700">
                        ✓ Applied {quote.coupon.code} — Saved {fmt(quote.coupon.discountAmount)}
                      </p>
                    )}
                    {availableCoupons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {availableCoupons.slice(0, 4).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleApplyCoupon(c.code)}
                            className="cursor-pointer rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-[0.625rem] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            {c.code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Upsells */}
                  {upsells.length > 0 && (
                    <div
                      style={{ backgroundColor: g.upsellBgColor || '#F3ECE0' }}
                      className="rounded-2xl border border-[#CFB37F]/45 p-3.5 space-y-2"
                    >
                      <p className="flex items-center gap-1.5 text-[0.6875rem] font-black uppercase tracking-wider text-[#2B1600]">
                        <Sparkles className="h-3.5 w-3.5 text-[#A76F2E]" />
                        {g.upsellTitle || 'Frequently Bought Together'}
                      </p>
                      <div className="space-y-2">
                        {upsells.slice(0, 2).map((u) => (
                          <div
                            key={u.variantId}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white p-2 border border-[#2B1600]/8"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {u.imageUrl && (
                                <img src={u.imageUrl} alt={u.title} className="h-8 w-8 rounded-lg object-cover" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#2B1600]">{u.title}</p>
                                <p className="font-mono text-[0.6875rem] font-bold text-[#A76F2E]">{fmt(u.unitPrice)}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddUpsell(u)}
                              className="cursor-pointer rounded-lg border border-[#CFB37F] bg-[#FAF8F4] px-2.5 py-1 text-[0.6875rem] font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 1-Click Login + OTP */}
                  <div className="rounded-2xl border border-[#2B1600]/12 bg-white p-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                      <User className="h-3.5 w-3.5 text-[#A76F2E]" />
                      <span>1-Click Mobile / Email Login</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 text-xs">
                      <label className="font-bold text-[#2B1600]">
                        Mobile Number (+91)
                        <input
                          type="tel"
                          required={!shopper.email}
                          value={shopper.phone}
                          onChange={(e) => setShopper((p) => ({ ...p, phone: e.target.value }))}
                          placeholder="9811010042"
                          className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 font-mono outline-none focus:border-[#CFB37F]"
                        />
                      </label>
                      <label className="font-bold text-[#2B1600]">
                        Email (Receipt &amp; Shopify Match)
                        <input
                          type="email"
                          value={shopper.email}
                          onChange={(e) => setShopper((p) => ({ ...p, email: e.target.value }))}
                          placeholder="shopper@example.com"
                          className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 outline-none focus:border-[#CFB37F]"
                        />
                      </label>
                    </div>

                    {!otpState.sent ? (
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={busyAction === 'otp'}
                        className="cursor-pointer rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:bg-white"
                      >
                        {busyAction === 'otp' ? 'Sending OTP...' : 'Verify via OTP (Autofill Saved Address)'}
                      </button>
                    ) : (
                      <label className="block text-xs font-bold text-[#2B1600]">
                        Enter 6-Digit OTP{' '}
                        {otpState.devTestOtp && (
                          <span className="font-mono text-emerald-700">(Test OTP: {otpState.devTestOtp})</span>
                        )}
                        <input
                          type="text"
                          value={otpState.otp}
                          onChange={(e) => setOtpState((p) => ({ ...p, otp: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-emerald-400 bg-emerald-50/40 px-3 py-2 font-mono font-bold outline-none"
                        />
                      </label>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> 100% Secure Checkout
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-800">
                        <Lock className="h-3 w-3" /> Verified GST Invoice
                      </span>
                    </div>
                  </div>
                </form>
              )}

              {step === 'address' && (
                <form id="cc-address-form" onSubmit={handleContinueFromAddress} className="space-y-3.5">
                  {savedAddresses.length > 0 && (
                    <div className="rounded-2xl border border-[#CFB37F]/50 bg-white p-4 space-y-2">
                      <p className="text-xs font-bold text-[#A76F2E]">Saved Shopify Customer Addresses</p>
                      {savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setShippingAddress((p) => ({ ...p, ...addr, countryCode: 'IN' }))}
                          className="w-full cursor-pointer rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] p-3 text-left text-xs hover:border-[#2B1600]"
                        >
                          <p className="font-bold text-[#2B1600]">{addr.fullName}</p>
                          <p className="text-[#2B1600]/75">
                            {addr.line1}, {addr.city}, {addr.state} - {addr.postalCode}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="rounded-2xl border border-[#2B1600]/12 bg-white p-4 space-y-3 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#2B1600]">
                      <MapPin className="h-4 w-4 text-[#A76F2E]" />
                      <span>Delivery Address</span>
                    </div>

                    <label className="block font-bold text-[#2B1600]">
                      Full Name
                      <input
                        type="text"
                        required
                        value={shippingAddress.fullName}
                        onChange={(e) => setShippingAddress((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Aarav Sharma"
                        className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 outline-none"
                      />
                    </label>
                    <label className="block font-bold text-[#2B1600]">
                      Street Address / House / Flat
                      <input
                        type="text"
                        required
                        value={shippingAddress.line1}
                        onChange={(e) => setShippingAddress((p) => ({ ...p, line1: e.target.value }))}
                        placeholder="B-42, Sector 18"
                        className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 outline-none"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block font-bold text-[#2B1600]">
                        City
                        <input
                          type="text"
                          required
                          value={shippingAddress.city}
                          onChange={(e) => setShippingAddress((p) => ({ ...p, city: e.target.value }))}
                          placeholder="Mumbai"
                          className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 outline-none"
                        />
                      </label>
                      <label className="block font-bold text-[#2B1600]">
                        PIN Code (RTO Check)
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={shippingAddress.postalCode}
                          onChange={(e) => setShippingAddress((p) => ({ ...p, postalCode: e.target.value }))}
                          placeholder="400001"
                          className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 font-mono outline-none"
                        />
                      </label>
                    </div>
                    <label className="block font-bold text-[#2B1600]">
                      State (IGST / CGST+SGST Rule)
                      <select
                        value={shippingAddress.state}
                        onChange={(e) => setShippingAddress((p) => ({ ...p, state: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2 font-semibold outline-none"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </form>
              )}

              {step === 'payments' && quote && (
                <div className="space-y-3.5">
                  {/* Shipping Option Selector */}
                  {quote.shipping?.options?.length > 0 && (
                    <div className="rounded-2xl border border-[#2B1600]/12 bg-white p-4 space-y-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                        <Truck className="h-3.5 w-3.5 text-[#A76F2E]" />
                        <span>Shipping Method</span>
                      </p>
                      {quote.shipping.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectShipping(opt.id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                            quote.shipping.selectedRateId === opt.id
                              ? 'border-[#2B1600] bg-[#FAF8F4] font-bold'
                              : 'border-[#2B1600]/10 hover:bg-[#FAF8F4]'
                          }`}
                        >
                          <div>
                            <p className="text-[#2B1600]">{opt.name}</p>
                            <p className="text-[0.625rem] text-[#2B1600]/55">{opt.estimatedTime}</p>
                          </div>
                          <span className="font-mono font-bold text-[#2B1600]">
                            {opt.charge > 0 ? fmt(opt.charge) : 'FREE'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Price & GST Summary */}
                  <div className="rounded-2xl border border-[#CFB37F]/50 bg-white p-4 space-y-1.5 text-xs">
                    <p className="font-arch text-sm font-black text-[#2B1600] mb-1">Price &amp; Tax Summary</p>
                    <div className="flex justify-between text-[#2B1600]/75">
                      <span>Subtotal</span>
                      <span className="font-mono">{fmt(totals.subtotal)}</span>
                    </div>
                    {totals.couponDiscount > 0 && (
                      <div className="flex justify-between font-bold text-emerald-700">
                        <span>Coupon ({quote.coupon.code})</span>
                        <span className="font-mono">−{fmt(totals.couponDiscount)}</span>
                      </div>
                    )}
                    {totals.paymentOfferDiscount > 0 && (
                      <div className="flex justify-between font-bold text-emerald-700">
                        <span>Payment Offer ({quote.paymentOffer.title})</span>
                        <span className="font-mono">−{fmt(totals.paymentOfferDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#2B1600]/75">
                      <span>Shipping</span>
                      <span className="font-mono">{totals.shippingFee > 0 ? fmt(totals.shippingFee) : 'FREE'}</span>
                    </div>
                    <div className="flex justify-between text-[0.6875rem] text-[#2B1600]/65">
                      <span>
                        GST ({quote.gst.taxType} {quote.gst.ratePct}%{' '}
                        {quote.gst.taxesIncluded ? 'Included' : 'Extra'})
                      </span>
                      <span className="font-mono">{fmt(quote.gst.taxAmount)}</span>
                    </div>
                    {quote.gst.taxType === 'CGST+SGST' && (
                      <div className="flex justify-between text-[0.625rem] text-[#2B1600]/50">
                        <span>CGST: {fmt(quote.gst.cgstAmount)}</span>
                        <span>SGST: {fmt(quote.gst.sgstAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#2B1600]/10 pt-2 text-sm font-black text-[#2B1600]">
                      <span>Order Total</span>
                      <span className="font-mono">{fmt(totals.grandTotal)}</span>
                    </div>
                  </div>

                  {/* Payment Options */}
                  <div className="rounded-2xl border border-[#2B1600]/12 bg-white p-4 space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                      <CreditCard className="h-3.5 w-3.5 text-[#A76F2E]" />
                      <span>Choose Payment Mode</span>
                    </p>

                    {[
                      {
                        id: 'upi',
                        title: 'UPI / QR Code Instant Pay',
                        badge: quote.offersByMethod?.upi
                          ? `${quote.offersByMethod.upi.title} (-${fmt(quote.offersByMethod.upi.discountAmount)})`
                          : 'Zero Fee',
                        disabled: false,
                      },
                      {
                        id: 'card',
                        title: 'Debit / Credit Cards',
                        badge: quote.offersByMethod?.card
                          ? `${quote.offersByMethod.card.title} (-${fmt(quote.offersByMethod.card.discountAmount)})`
                          : 'Visa / Mastercard / RuPay',
                        disabled: false,
                      },
                      {
                        id: 'netbanking',
                        title: 'NetBanking',
                        badge: 'All Major Banks',
                        disabled: false,
                      },
                      ...(partialCod.enabled && partialCod.eligible
                        ? [
                            {
                              id: 'partial_cod',
                              title: `Partial COD — Pay ${fmt(partialCod.upfrontAmount)} now`,
                              badge: `Balance ${fmt(partialCod.codBalanceAmount)} on delivery`,
                              disabled: false,
                            },
                          ]
                        : []),
                      {
                        id: 'cod',
                        title: 'Cash on Delivery (COD)',
                        badge: codAllowed
                          ? 'Pay Cash / UPI on Delivery'
                          : quote.codEligibility?.reasons?.[0] || 'Blocked by RTO Rules',
                        disabled: !codAllowed,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => handleSelectPaymentMethod(opt.id)}
                        className={`flex w-full items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left text-xs transition-all ${
                          opt.disabled
                            ? 'cursor-not-allowed border-rose-200 bg-rose-50/50 opacity-70'
                            : paymentMethod === opt.id
                            ? 'cursor-pointer border-[#2B1600] bg-[#FAF8F4]'
                            : 'cursor-pointer border-[#2B1600]/10 bg-white hover:border-[#CFB37F]'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-[#2B1600]">{opt.title}</p>
                          <p
                            className={`text-[0.6875rem] ${
                              opt.disabled ? 'font-semibold text-rose-700' : 'text-emerald-700 font-semibold'
                            }`}
                          >
                            {opt.badge}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-black text-[#2B1600]">
                          {opt.id === 'cod'
                            ? '₹0.00'
                            : opt.id === 'partial_cod'
                            ? fmt(partialCod.upfrontAmount)
                            : fmt(totals.grandTotal)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 'success' && orderResult && (
                <div className="rounded-2xl border border-emerald-300 bg-white p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="font-arch text-xl font-black text-[#2B1600]">Shopify Order Confirmed!</h3>
                  <p className="font-mono text-base font-black text-[#A76F2E]">
                    Order {orderResult.order?.name}
                  </p>
                  <div className="rounded-xl bg-[#FAF8F4] p-3 text-xs space-y-1 text-left">
                    <div className="flex justify-between">
                      <span className="text-[#2B1600]/65">Gateway Verified</span>
                      <span className="font-bold uppercase text-[#2B1600]">{orderResult.gateway}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#2B1600]/65">Payment Mode</span>
                      <span className="font-bold uppercase text-[#2B1600]">{orderResult.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#2B1600]/65">Auth Latency</span>
                      <span className="font-mono font-bold text-emerald-700">{orderResult.authLatencyMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#2B1600]/65">Financial Status</span>
                      <span className="font-bold text-[#2B1600]">{orderResult.order?.financialStatus}</span>
                    </div>
                  </div>
                  <p className="text-[0.6875rem] text-[#2B1600]/60">
                    Checkout session converted &amp; live order created on {storeInfo.shopifyDomain}. Check your Dashboard
                    → Orders!
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom CTA */}
        <div className="border-t border-[#2B1600]/10 bg-white px-5 py-3.5 space-y-2">
          {step === 'login' && (
            <button
              type="submit"
              form="cc-login-form"
              disabled={loading || busyAction !== ''}
              style={{ backgroundColor: primaryColor, color: textColor }}
              className="w-full cursor-pointer rounded-xl py-3 text-xs sm:text-sm font-black shadow-xs disabled:opacity-55"
            >
              {busyAction === 'login' ? 'Verifying...' : 'Continue to Address →'}
            </button>
          )}
          {step === 'address' && (
            <button
              type="submit"
              form="cc-address-form"
              disabled={loading || busyAction !== ''}
              style={{ backgroundColor: primaryColor, color: textColor }}
              className="w-full cursor-pointer rounded-xl py-3 text-xs sm:text-sm font-black shadow-xs disabled:opacity-55"
            >
              {busyAction === 'address' ? 'Applying Shipping, GST & RTO Rules...' : 'Continue to Payments →'}
            </button>
          )}
          {step === 'payments' && (
            <button
              type="button"
              onClick={handlePayNow}
              disabled={loading || busyAction !== ''}
              style={{ backgroundColor: primaryColor, color: textColor }}
              className="w-full cursor-pointer rounded-xl py-3 text-xs sm:text-sm font-black shadow-xs disabled:opacity-55"
            >
              {busyAction === 'pay'
                ? 'Verifying PG & Creating Shopify Order...'
                : paymentMethod === 'cod'
                ? 'Confirm COD Order'
                : `Pay ${fmt(totals.payableNow)} & Place Order`}
            </button>
          )}
          {step === 'success' && (
            <button
              type="button"
              onClick={handleClose}
              style={{ backgroundColor: primaryColor, color: textColor }}
              className="w-full cursor-pointer rounded-xl py-3 text-xs sm:text-sm font-black"
            >
              Done
            </button>
          )}
          <p className="text-center text-[0.625rem] text-[#2B1600]/55">
            Powered by <strong className="font-script text-sm text-[#2B1600]">CheetahCheckout</strong> 1-Click Engine
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
