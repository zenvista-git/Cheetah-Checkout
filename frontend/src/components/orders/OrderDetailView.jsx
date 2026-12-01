import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Edit3,
  MessageSquare,
  Package,
  RefreshCw,
} from 'lucide-react';
import {
  fetchOrderDetails,
  postOrderComment,
  updateOrderStatus,
} from '../../services/ordersApi';
import EditOrderModal from './EditOrderModal';

function formatMoney(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function OrderDetailView({
  orderKey,
  initialSummary,
  user,
  onBack,
  onSelectOrder,
  onOrderUpdated,
}) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showFulfillMenu, setShowFulfillMenu] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const data = await fetchOrderDetails(orderKey);
        if (active && data?.order) {
          setOrder(data.order);
        }
      } catch (err) {
        console.error('Order details load error:', err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [orderKey]);

  const handleCopy = (key, text) => {
    navigator.clipboard?.writeText(String(text || ''));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !order) return;
    setPostingComment(true);
    try {
      const data = await postOrderComment(order.id, commentText.trim());
      if (data?.event) {
        setOrder((prev) => ({
          ...prev,
          timeline: [data.event, ...(prev.timeline || [])],
        }));
        setCommentText('');
      }
    } catch (err) {
      console.error('Comment post error:', err.message);
    } finally {
      setPostingComment(false);
    }
  };

  const handleToggleFulfillment = async (nextStatus) => {
    if (!order) return;
    setSavingStatus(true);
    try {
      await updateOrderStatus(order.id, { fulfillmentStatus: nextStatus });
      setOrder((prev) => ({
        ...prev,
        fulfillmentStatus: nextStatus,
        items: (prev.items || []).map((it) => ({ ...it, fulfillmentStatus: nextStatus })),
      }));
      setShowFulfillMenu(false);
      onOrderUpdated?.();
    } catch (err) {
      console.error('Update status failed:', err.message);
    } finally {
      setSavingStatus(false);
    }
  };

  const staffInitials = (user?.name || 'ZS')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (loading || !order) {
    return (
      <div className="dash-card-in flex min-h-[24rem] items-center justify-center rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-8">
        <div className="flex items-center gap-3 text-sm font-bold text-[#2B1600]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#A76F2E]" />
          <span>Loading Order {initialSummary?.orderNumber || orderKey}...</span>
        </div>
      </div>
    );
  }

  const isPaid = order.paymentStatus === 'Paid' || order.paymentStatus === 'Settled';
  const isFulfilled = order.fulfillmentStatus === 'Fulfilled';

  return (
    <div className="dash-card-in space-y-6">
      {/* Top Order Detail Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#2B1600]/12 bg-white text-[#2B1600] shadow-2xs transition-all hover:-translate-x-0.5 hover:border-[#CFB37F]"
            title="Back to Orders"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <h2 className="font-arch text-2xl sm:text-3xl font-black text-[#2B1600]">
            Order {order.orderNumber}
          </h2>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
              isPaid
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                : 'bg-amber-100 text-amber-800 border border-amber-200'
            }`}
          >
            <Check className="h-3 w-3" />
            {order.paymentStatus}
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFulfillMenu((v) => !v)}
              title="Click to change fulfillment status"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-all hover:opacity-90 ${
                isFulfilled
                  ? 'bg-sky-100 text-sky-800 border border-sky-200'
                  : 'bg-[#F3ECE0] text-[#A76F2E] border border-[#CFB37F]/50'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${isFulfilled ? 'bg-sky-600' : 'bg-[#A76F2E]'}`} />
              {order.fulfillmentStatus}
            </button>

            {showFulfillMenu && (
              <div className="absolute left-0 top-9 z-30 w-44 rounded-2xl border border-[#2B1600]/12 bg-white p-1.5 shadow-xl text-xs">
                {['Unfulfilled', 'Fulfilled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={savingStatus}
                    onClick={() => handleToggleFulfillment(st)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 font-bold transition-colors ${
                      order.fulfillmentStatus === st
                        ? 'bg-[#2B1600] text-[#CFB37F]'
                        : 'text-[#2B1600] hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <span>{st}</span>
                    {order.fulfillmentStatus === st && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B1600]/60">
            <Calendar className="h-3.5 w-3.5 text-[#A76F2E]" />
            {order.createdAt}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600] shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-[#FAF8F4]"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#A76F2E]" />
            <span>Edit</span>
          </button>

          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/12 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              disabled={!order.prevOrderId}
              onClick={() => order.prevOrderId && onSelectOrder(order.prevOrderId)}
              title="Newer order"
              className="cursor-pointer rounded-lg p-1.5 text-[#2B1600] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!order.nextOrderId}
              onClick={() => order.nextOrderId && onSelectOrder(order.nextOrderId)}
              title="Older order"
              className="cursor-pointer rounded-lg p-1.5 text-[#2B1600] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 12-Col Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Order Items */}
          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)]">
            <div className="flex items-center gap-3 pb-4 border-b border-[#2B1600]/8">
              <h3 className="font-arch text-lg font-black text-[#2B1600]">Order Items</h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                  isFulfilled ? 'bg-sky-100 text-sky-800' : 'bg-[#F3ECE0] text-[#A76F2E]'
                }`}
              >
                {order.fulfillmentStatus}
              </span>
            </div>

            <div className="divide-y divide-[#2B1600]/8">
              {(order.items || []).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productTitle}
                        className="h-14 w-14 shrink-0 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] text-[#A76F2E]">
                        <Package className="h-6 w-6" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#2B1600] leading-snug">
                        {item.productTitle}
                      </p>
                      {item.variantTitle && (
                        <span className="mt-1.5 inline-block rounded-lg bg-[#FAF8F4] border border-[#2B1600]/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#2B1600]/75">
                          {item.variantTitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6 font-mono text-xs sm:text-sm">
                    <span className="text-[#2B1600]/70">
                      {formatMoney(item.unitPrice)} × {item.quantity}
                    </span>
                    <span className="font-bold text-[#2B1600]">{formatMoney(item.lineTotal)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Order Summary */}
          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)]">
            <div className="flex items-center gap-3 pb-4 border-b border-[#2B1600]/8">
              <h3 className="font-arch text-lg font-black text-[#2B1600]">Order Summary</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-800">
                <Check className="h-3 w-3" />
                {order.paymentStatus}
              </span>
            </div>

            <div className="mt-4 space-y-3 text-xs sm:text-sm">
              <div className="grid grid-cols-12 items-center text-[#2B1600]/80">
                <span className="col-span-4 font-semibold">Subtotal</span>
                <span className="col-span-5 text-[#2B1600]/60">{order.summary.itemCount} item(s)</span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {formatMoney(order.summary.subtotal)}
                </span>
              </div>

              <div className="grid grid-cols-12 items-center text-[#2B1600]/80">
                <span className="col-span-4 font-semibold">Shipping</span>
                <span className="col-span-5 text-[#2B1600]/60">{order.summary.shippingMethod}</span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {formatMoney(order.summary.shippingFee)}
                </span>
              </div>

              <div className="grid grid-cols-12 items-center text-[#2B1600]/80">
                <span className="col-span-4 font-semibold">Taxes</span>
                <span className="col-span-5 text-[#2B1600]/60">{order.summary.taxLabel}</span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {formatMoney(order.summary.taxAmount)}
                </span>
              </div>

              {order.summary.discount > 0 && (
                <div className="grid grid-cols-12 items-center text-emerald-700">
                  <span className="col-span-4 font-semibold">Coupon Discount</span>
                  <span className="col-span-5">Applied at checkout</span>
                  <span className="col-span-3 text-right font-mono font-bold">
                    -{formatMoney(order.summary.discount)}
                  </span>
                </div>
              )}

              <div className="border-t border-[#2B1600]/10 pt-3 grid grid-cols-12 items-center font-bold text-[#2B1600]">
                <span className="col-span-9 text-sm">Total</span>
                <span className="col-span-3 text-right font-mono text-base font-black">
                  {formatMoney(order.summary.total)}
                </span>
              </div>

              <div className="border-t border-[#2B1600]/8 pt-3 grid grid-cols-12 items-center text-[#2B1600]/85">
                <span className="col-span-9 font-semibold">Paid</span>
                <span className="col-span-3 text-right font-mono font-bold text-emerald-700">
                  {formatMoney(order.summary.paid)}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Timeline */}
          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)]">
            <h3 className="font-arch text-lg font-black text-[#2B1600]">Timeline</h3>

            <form
              onSubmit={handlePostComment}
              className="mt-4 rounded-2xl border border-[#2B1600]/12 bg-[#FAF8F4] p-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2B1600] text-xs font-black text-[#CFB37F]">
                  {staffInitials}
                </span>
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Leave a comment..."
                  className="w-full resize-none bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
                />
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-[#2B1600]/8 pt-2.5">
                <span className="text-[0.6875rem] text-[#2B1600]/50">
                  Only you and other staff can see comments
                </span>
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="cursor-pointer rounded-xl bg-[#CFB37F] px-4 py-1.5 text-xs font-bold text-[#2B1600] transition-all hover:bg-[#2B1600] hover:text-[#CFB37F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {postingComment ? 'Posting...' : 'Post'}
                </button>
              </div>
            </form>

            <div className="mt-5 space-y-4 border-l-2 border-[#CFB37F]/45 pl-4 ml-4">
              {(order.timeline || []).map((ev) => (
                <div key={ev.id} className="relative flex items-start justify-between gap-4 text-xs sm:text-sm">
                  <span
                    className={`absolute -left-[1.3125rem] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                      ev.eventType === 'comment' ? 'bg-[#0284C7]' : 'bg-emerald-600'
                    }`}
                  />
                  <p className="font-semibold text-[#2B1600]">
                    {ev.eventType === 'comment' ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 text-[#0284C7]" />
                        <strong>{ev.authorName}:</strong> {ev.message}
                      </span>
                    ) : (
                      ev.message
                    )}
                  </p>
                  <span className="shrink-0 font-mono text-[0.6875rem] text-[#2B1600]/50">
                    {ev.time}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLS */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)] space-y-4">
            <h3 className="font-arch text-lg font-black text-[#2B1600]">Customer</h3>
            <div>
              <p className="text-sm font-bold text-[#0284C7]">{order.customer.name}</p>
              <p className="text-xs text-[#2B1600]/60">
                {order.customer.orderCount} {order.customer.orderCount === 1 ? 'order' : 'orders'}
              </p>
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3.5 space-y-1.5">
              <p className="text-xs font-bold text-[#2B1600]">Contact information</p>
              <button
                type="button"
                onClick={() => handleCopy('email', order.customer.email)}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
              >
                <span>{order.customer.email}</span>
                {copiedKey === 'email' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('phone', order.customer.phone)}
                className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0284C7] hover:underline cursor-pointer"
              >
                <span>{order.customer.phone}</span>
                {copiedKey === 'phone' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3.5 text-xs leading-relaxed text-[#2B1600]/75">
              <p className="font-bold text-[#2B1600] mb-1">Shipping address</p>
              <p>{order.customer.shippingAddress.fullName}</p>
              <p>{order.customer.shippingAddress.line1}</p>
              <p>
                {order.customer.shippingAddress.city}, {order.customer.shippingAddress.state} -{' '}
                {order.customer.shippingAddress.postalCode}
              </p>
              <p>{order.customer.shippingAddress.country}</p>
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3.5 text-xs text-[#2B1600]/75">
              <p className="font-bold text-[#2B1600] mb-1">Billing address</p>
              <p>{order.customer.billingSameAsShipping ? 'Same as shipping address' : 'Custom billing address'}</p>
            </div>
          </section>

          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)] space-y-3 text-xs">
            <h3 className="font-arch text-lg font-black text-[#2B1600]">Additional details</h3>
            {[
              ['Landing Page', order.attribution.landingPage],
              ['Orig Referer', order.attribution.origReferer],
              ['UTM Medium', order.attribution.utmMedium],
              ['UTM Content', order.attribution.utmContent],
              ['UTM Campaign', order.attribution.utmCampaign],
              ['UTM Source', order.attribution.utmSource],
            ].map(([label, val]) => (
              <div key={label}>
                <p className="font-bold text-[#2B1600]">{label}</p>
                <p className="mt-0.5 break-all text-[#2B1600]/65 font-mono text-[0.6875rem]">
                  {val || '—'}
                </p>
              </div>
            ))}
          </section>

          <section className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_2rem_-0.75rem_rgba(43,22,0,0.06)] space-y-4">
            <h3 className="font-arch text-lg font-black text-[#2B1600]">Transactions</h3>
            {(order.transactions || []).map((tx) => (
              <div
                key={tx.id}
                className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#2B1600]">
                    <CreditCard className="h-3.5 w-3.5 text-[#A76F2E]" />
                    Payment
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-800">
                    <Check className="h-3 w-3" />
                    {tx.status}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#2B1600]/60">Amount</span>
                  <span className="font-mono font-bold text-[#2B1600]">{formatMoney(tx.amount)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#2B1600]/60">Method</span>
                  <span className="font-bold text-[#2B1600]">{tx.method}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#2B1600]/60">Gateway</span>
                  <span className="font-bold text-[#0284C7]">{tx.gateway}</span>
                </div>

                <div className="flex items-center justify-between border-t border-[#2B1600]/8 pt-2 text-[0.6875rem] text-[#2B1600]/65">
                  <button
                    type="button"
                    onClick={() => handleCopy('txid', tx.id)}
                    className="inline-flex items-center gap-1 font-mono hover:text-[#2B1600] cursor-pointer"
                  >
                    <span>ID: {tx.id}</span>
                    {copiedKey === 'txid' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  </button>
                  <span>{tx.paidAt}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      {showEditModal && (
        <EditOrderModal
          order={order}
          onClose={() => setShowEditModal(false)}
          onSaved={(updatedOrder) => {
            setOrder(updatedOrder);
            setShowEditModal(false);
            onOrderUpdated?.();
          }}
        />
      )}
    </div>
  );
}
