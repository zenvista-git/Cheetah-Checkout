import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, ShoppingBag, ShoppingCart, Sparkles, Zap } from 'lucide-react';
import StorefrontCheckoutDrawer from '../components/checkout/StorefrontCheckoutDrawer';
import {
  fetchCheckoutRecoverySnapshot,
  fetchStorefrontCatalog,
  verifyCashfreePaymentLink,
  verifyCheckoutPayment,
} from '../services/checkoutApi';
import { useAuth } from '../context/AuthContext';

export default function StorefrontCheckoutPage() {
  const { shop: shopParam } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const resolvedShop = shopParam || searchParams.get('shop') || user?.store_domain || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cashfreeReturnNotice, setCashfreeReturnNotice] = useState(null);
  const [storeName, setStoreName] = useState('Shopify Store');
  const [currency, setCurrency] = useState('INR');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerItems, setDrawerItems] = useState([]);
  const [recoveryData, setRecoveryData] = useState(null);

  useEffect(() => {
    if (!resolvedShop) {
      setLoading(false);
      setError('No Shopify store domain specified.');
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchStorefrontCatalog(resolvedShop);
        if (!active) return;
        setStoreName(res.storeName || resolvedShop);
        setCurrency(res.currency || 'INR');
        setProducts(res.products || []);

        const params = new URLSearchParams(location.search);
        const cfOrderId = params.get('cf_order_id');
        const cfSessionId = params.get('session_id') || '';
        const cfLinkPaid = params.get('cf_link_paid');
        const recoverId = params.get('recover');
        const rt = params.get('rt') || '';

        if (cfOrderId) {
          try {
            const verifyRes = await verifyCheckoutPayment({
              shop: resolvedShop,
              sessionId: cfSessionId,
              gateway: 'cashfree',
              gatewayOrderId: cfOrderId,
            });
            if (!active) return;
            setCashfreeReturnNotice({
              type: 'success',
              text: `Cashfree payment verified! Shopify order ${verifyRes.order?.name || ''} confirmed.`,
            });
          } catch (vErr) {
            if (active) {
              setCashfreeReturnNotice({
                type: 'error',
                text: vErr.message || 'Cashfree payment was not completed. Click 1-Click Buy Now to retry.',
              });
            }
          }
          window.history.replaceState({}, '', location.pathname);
        } else if (cfLinkPaid) {
          try {
            const linkRes = await verifyCashfreePaymentLink({
              shop: resolvedShop,
              linkId: cfLinkPaid,
              recoverId: recoverId || '',
            });
            if (!active) return;
            if (linkRes.verified) {
              setCashfreeReturnNotice({
                type: 'success',
                text: `Abandoned cart recovered via Cashfree! Shopify order ${linkRes.order?.name || ''} created.`,
              });
            } else {
              setCashfreeReturnNotice({
                type: 'error',
                text: linkRes.message || 'Cashfree payment link has not been paid yet.',
              });
            }
          } catch (lErr) {
            if (active) setCashfreeReturnNotice({ type: 'error', text: lErr.message });
          }
          window.history.replaceState({}, '', location.pathname);
        } else if (recoverId) {
          try {
            const rec = await fetchCheckoutRecoverySnapshot(recoverId, resolvedShop, rt);
            if (!active) return;
            if (rec.recovered) {
              setCashfreeReturnNotice({
                type: 'success',
                text: `This cart is already recovered (${rec.orderNumber || 'Order confirmed'}).`,
              });
            } else if (rec.items?.length) {
              setRecoveryData(rec);
              setDrawerItems(rec.items);
              setDrawerOpen(true);
            }
          } catch (rErr) {
            if (active) setError(rErr.message || 'Recovery link expired or invalid.');
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load Shopify storefront catalog.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [resolvedShop, location.search]);

  const sym = currency === 'USD' ? '$' : '₹';

  const handleBuyNow = (prod) => {
    setDrawerItems([{ ...prod, quantity: 1 }]);
    setDrawerOpen(true);
  };

  const handleAddToCart = (prod) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.variantId === prod.variantId);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + 1 } : x));
      }
      return [...prev, { ...prod, quantity: 1 }];
    });
  };

  const handleOpenCartCheckout = () => {
    const itemsToLaunch = cart.length ? cart : products.slice(0, 1).map((p) => ({ ...p, quantity: 1 }));
    if (!itemsToLaunch.length) return;
    setDrawerItems(itemsToLaunch);
    setDrawerOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#2B1600]">
      <header className="sticky top-0 z-30 border-b border-[#CFB37F]/40 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/settings/store"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
            <div>
              <h1 className="font-arch text-base sm:text-lg font-black text-[#2B1600]">{storeName}</h1>
              <p className="font-mono text-[0.6875rem] text-[#A76F2E]">
                Live Storefront • {resolvedShop || 'Not specified'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenCartCheckout}
            disabled={!products.length && !cart.length}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F] disabled:opacity-50"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>1-Click Cart Checkout ({cart.reduce((s, c) => s + c.quantity, 0)})</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFB37F]/50 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
            <Sparkles className="h-4 w-4 text-[#A76F2E]" />
            <span>
              Click <strong>1-Click Buy Now</strong> on any live Shopify product below to test full Session → Coupons →
              RTO → Payment Verification → Live Shopify Order Creation.
            </span>
          </div>
        </div>

        {cashfreeReturnNotice && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-5 py-4 text-xs sm:text-sm font-bold ${
              cashfreeReturnNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {cashfreeReturnNotice.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{cashfreeReturnNotice.text}</span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-xs font-bold text-[#2B1600]/65">
            <Loader2 className="h-5 w-5 animate-spin text-[#A76F2E]" />
            <span>Loading live products from Shopify...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((prod) => (
              <div
                key={prod.productId}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#CFB37F]/40 bg-white shadow-xs"
              >
                <div className="aspect-[4/3] w-full bg-[#FAF8F4] overflow-hidden">
                  {prod.imageUrl ? (
                    <img src={prod.imageUrl} alt={prod.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#A76F2E]">
                      <ShoppingBag className="h-10 w-10" />
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    <h2 className="font-arch text-sm font-black text-[#2B1600] line-clamp-1">{prod.title}</h2>
                    {prod.variantTitle && (
                      <p className="text-xs text-[#2B1600]/55">{prod.variantTitle}</p>
                    )}
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-mono text-base font-black text-[#2B1600]">
                        {sym}
                        {Number(prod.unitPrice || 0).toLocaleString('en-IN')}
                      </span>
                      {prod.compareAtPrice && (
                        <span className="font-mono text-xs line-through text-[#2B1600]/40">
                          {sym}
                          {Number(prod.compareAtPrice).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddToCart(prod)}
                      className="flex-1 cursor-pointer rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] py-2 text-xs font-bold text-[#2B1600] hover:bg-white"
                    >
                      + Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBuyNow(prod)}
                      className="flex-[1.5] inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2B1600] py-2 text-xs font-bold text-[#CFB37F] hover:opacity-95"
                    >
                      <Zap className="h-3.5 w-3.5" /> 1-Click Buy Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <StorefrontCheckoutDrawer
        open={drawerOpen}
        shop={resolvedShop}
        initialItems={drawerItems}
        recoveryData={recoveryData}
        onClose={() => {
          setDrawerOpen(false);
          setRecoveryData(null);
        }}
      />
    </div>
  );
}
