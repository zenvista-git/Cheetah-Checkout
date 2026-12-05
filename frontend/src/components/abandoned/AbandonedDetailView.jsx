import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Send,
  Wallet,
} from 'lucide-react';
import {
  fetchAbandonedDetails,
  postAbandonedComment,
  sendRecoveryNudge,
} from '../../services/abandonedApi';
import { getSessionStateStyle } from './AbandonedLedger';

function formatMoney(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AbandonedDetailView({
  checkoutKey,
  user,
  onBack,
  onSelectCheckout,
}) {
  const [checkout, setCheckout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCashfreeUrl, setCopiedCashfreeUrl] = useState(false);
  const [nudgeChannel, setNudgeChannel] = useState('WhatsApp');
  const [comment, setComment] = useState('');
  const [posting, setPosting] = useState(false);
  const [sendingNudge, setSendingNudge] = useState(false);
  const [nudgeBanner, setNudgeBanner] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAbandonedDetails(checkoutKey)
      .then((res) => {
        if (active && res?.checkout) setCheckout(res.checkout);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [checkoutKey]);

  const handleCopyCheckoutUrl = async () => {
    if (!checkout?.recoveryUrl) return;
    try {
      await navigator.clipboard.writeText(checkout.recoveryUrl);
    } catch {
      // clipboard fallback when permissions unavailable
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!comment.trim() || !checkout) return;
    setPosting(true);
    try {
      const res = await postAbandonedComment(checkout.id, comment.trim(), user);
      if (res?.event) {
        setCheckout((prev) => ({
          ...prev,
          timeline: [res.event, ...(prev.timeline || [])],
        }));
      }
      setComment('');
    } finally {
      setPosting(false);
    }
  };

  const handleSendNudge = async () => {
    if (!checkout || sendingNudge) return;
    setSendingNudge(true);
    try {
      const res = await sendRecoveryNudge(checkout.id, nudgeChannel, true);
      setCheckout((prev) => ({
        ...prev,
        nudgeInfo: res.nudgeInfo,
        cashfreePaymentLinkUrl: res.paymentLinkUrl || prev.cashfreePaymentLinkUrl || '',
        recoveryUrl: res.recoveryUrl || prev.recoveryUrl,
        timeline: res?.event ? [res.event, ...(prev.timeline || [])] : prev.timeline,
      }));
      setNudgeBanner(
        res.paymentLinkUrl
          ? `${nudgeChannel} recovery + Cashfree Pay Link ready${res.emailSent ? ' (Email Sent)' : ''}!`
          : `${nudgeChannel} recovery link generated${res.emailSent ? ' & emailed' : ''}.`
      );
      setTimeout(() => setNudgeBanner(''), 5000);
    } finally {
      setSendingNudge(false);
    }
  };

  const handleCopyCashfreeUrl = async () => {
    const link = checkout?.cashfreePaymentLinkUrl || checkout?.nudgeInfo?.paymentLinkUrl;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // clipboard fallback
    }
    setCopiedCashfreeUrl(true);
    setTimeout(() => setCopiedCashfreeUrl(false), 2000);
  };

  if (loading && !checkout) {
    return (
      <div className="rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-12 text-center shadow-xs">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#2B1600]/65">
          <RefreshCw className="h-4 w-4 animate-spin text-[#A76F2E]" />
          Loading Abandoned Checkout Details...
        </span>
      </div>
    );
  }

  if (!checkout) return null;

  const userInitials = (user?.name || 'ZS')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const { cls: stateCls, Icon: StateIcon } = getSessionStateStyle(checkout.sessionState);
  const cust = checkout.customerProfile || {};

  return (
    <div className="dash-card-in space-y-5">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 text-sm font-bold text-[#2B1600] transition-all hover:border-[#CFB37F]"
          >
            <ArrowLeft className="h-4 w-4 text-[#A76F2E]" />
            <span className="font-arch text-lg font-black text-[#0284C7]">{checkout.checkoutNumber}</span>
          </button>

          <span
            title={checkout.sessionState}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${stateCls}`}
          >
            <StateIcon className="h-3.5 w-3.5" />
            {checkout.sessionState}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2B1600]/10 bg-white px-3 py-1 font-mono text-xs font-semibold text-[#2B1600]/70">
            <Calendar className="h-3.5 w-3.5 text-[#A76F2E]" />
            {checkout.date}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {checkout.recoveredInfo && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Recovered ({checkout.recoveredInfo.orderNumber})
            </span>
          )}

          <select
            value={nudgeChannel}
            onChange={(e) => setNudgeChannel(e.target.value)}
            className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-2.5 py-2 text-xs font-bold text-[#2B1600] outline-none"
          >
            <option value="WhatsApp">WhatsApp + Cashfree Link</option>
            <option value="Email">Email + Cashfree Link</option>
          </select>

          <button
            type="button"
            disabled={sendingNudge}
            onClick={handleSendNudge}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-3.5 py-2 text-xs font-bold text-[#CFB37F] shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-[-0.125rem_0.125rem_0_0_#A76F2E] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sendingNudge ? 'Generating...' : checkout.nudgeInfo ? 'Resend Recovery Nudge' : 'Send Recovery Nudge'}</span>
          </button>

          <div className="inline-flex items-center overflow-hidden rounded-xl border border-[#2B1600]/12 bg-white">
            <button
              type="button"
              disabled={!checkout.prevCheckoutId}
              onClick={() => checkout.prevCheckoutId && onSelectCheckout(checkout.prevCheckoutId)}
              title="Newer checkout session"
              className="cursor-pointer border-r border-[#2B1600]/10 p-2 text-[#2B1600] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!checkout.nextCheckoutId}
              onClick={() => checkout.nextCheckoutId && onSelectCheckout(checkout.nextCheckoutId)}
              title="Older checkout session"
              className="cursor-pointer p-2 text-[#2B1600] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {nudgeBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {nudgeBanner}
        </div>
      )}

      {(checkout.cashfreePaymentLinkUrl || checkout.nudgeInfo?.paymentLinkUrl) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFB37F]/50 bg-[#FAF8F4] px-4 py-3 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-[#2B1600]">Cashfree Instant Recovery Payment Link</p>
            <p className="truncate font-mono text-[0.6875rem] text-[#A76F2E]">
              {checkout.cashfreePaymentLinkUrl || checkout.nudgeInfo?.paymentLinkUrl}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCashfreeUrl}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/15 bg-white px-3 py-1.5 font-bold text-[#2B1600] hover:border-[#CFB37F]"
            >
              {copiedCashfreeUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#A76F2E]" />}
              <span>{copiedCashfreeUrl ? 'Copied' : 'Copy Pay Link'}</span>
            </button>
            <a
              href={checkout.cashfreePaymentLinkUrl || checkout.nudgeInfo?.paymentLinkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-[#2B1600] px-3 py-1.5 font-bold text-[#CFB37F]"
            >
              <span>Open Cashfree Link</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {checkout.nudgeInfo?.whatsappUrl && (
              <a
                href={checkout.nudgeInfo.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-bold text-white"
              >
                <span>Open WhatsApp</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* 2-Column FlexyPe Cart Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Checkout Items + Checkout Summary + Timeline */}
        <div className="lg:col-span-8 space-y-5">
          {/* Card 1: Checkout Items */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-arch text-base font-black text-[#2B1600]">Checkout Items</h3>

              <button
                type="button"
                onClick={handleCopyCheckoutUrl}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] hover:bg-white"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied checkout url</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#A76F2E]" />
                    <span>Copy checkout url</span>
                  </>
                )}
              </button>
            </div>

            <div className="divide-y divide-[#2B1600]/8">
              {(checkout.items || []).map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3.5">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productTitle}
                        className="h-14 w-14 shrink-0 rounded-xl border border-[#2B1600]/10 object-cover bg-[#FAF8F4]"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] text-[#A76F2E]">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#2B1600] leading-snug">{item.productTitle}</p>
                      {item.variantTitle && (
                        <span className="mt-1.5 inline-block rounded-md border border-[#2B1600]/10 bg-[#FAF8F4] px-2 py-0.5 text-[0.6875rem] font-semibold text-[#2B1600]/75">
                          {item.variantTitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-6 text-right font-mono text-xs sm:text-sm">
                    <span className="text-[#2B1600]/70">
                      {formatMoney(item.unitPrice)} × {item.quantity}
                    </span>
                    <span className="font-bold text-[#2B1600]">{formatMoney(item.lineTotal)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Checkout Summary */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Checkout Summary</h3>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-5 text-[#2B1600]/70 font-medium">Subtotal</span>
                <span className="col-span-4 text-[#2B1600]/65 font-medium">
                  {checkout.summary?.itemCount || 1} Item(s)
                </span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {formatMoney(checkout.summary?.subtotal)}
                </span>
              </div>

              <div className="grid grid-cols-12 items-center">
                <span className="col-span-5 text-[#2B1600]/70 font-medium">Shipping</span>
                <span className="col-span-4 text-[#2B1600]/65 font-medium">
                  {checkout.summary?.shippingFee > 0 ? checkout.summary.shippingMethod : ''}
                </span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {checkout.summary?.shippingFee > 0 ? formatMoney(checkout.summary.shippingFee) : 'Free'}
                </span>
              </div>

              <div className="grid grid-cols-12 items-center">
                <span className="col-span-5 text-[#2B1600]/70 font-medium">Taxes</span>
                <span className="col-span-4 text-[#2B1600]/65 font-medium">
                  {checkout.summary?.taxLabel || 'IGST 18%'}
                </span>
                <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                  {formatMoney(checkout.summary?.taxAmount)}
                </span>
              </div>

              <div className="grid grid-cols-12 items-center border-t border-[#2B1600]/10 pt-3">
                <span className="col-span-9 font-bold text-[#2B1600]">Total</span>
                <span className="col-span-3 text-right font-mono text-base font-black text-[#2B1600]">
                  {formatMoney(checkout.summary?.total)}
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Timeline */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Timeline</h3>

            <form onSubmit={handlePostComment} className="rounded-2xl border border-[#2B1600]/12 bg-[#FAF8F4]/70 overflow-hidden">
              <div className="flex items-start gap-3 p-3.5 bg-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2B1600] text-xs font-bold text-[#CFB37F]">
                  {userInitials}
                </span>
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Leave a comment..."
                  className="w-full resize-none bg-transparent text-xs sm:text-sm text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
                />
              </div>
              <div className="flex items-center justify-end border-t border-[#2B1600]/8 px-3.5 py-2">
                <button
                  type="submit"
                  disabled={!comment.trim() || posting}
                  className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-1.5 text-xs font-bold text-[#CFB37F] transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {posting ? 'Posting...' : 'Post'}
                </button>
              </div>
            </form>

            <p className="text-right text-[0.6875rem] text-[#2B1600]/45 font-medium">
              Only you and other staff can see comments
            </p>

            <div className="space-y-3 border-l-2 border-[#CFB37F]/45 pl-4 ml-2">
              <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#2B1600]/45">Today</p>
              {(checkout.timeline || []).map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#FAF8F4] border border-[#2B1600]/12 text-[0.625rem] font-bold text-[#A76F2E]">
                      {ev.eventType === 'comment' ? ev.authorInitials : 'CC'}
                    </span>
                    <div>
                      <p className="font-semibold text-[#2B1600]">{ev.message}</p>
                      {ev.eventType === 'comment' && (
                        <p className="text-[0.6875rem] text-[#2B1600]/55">by {ev.authorName}</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[0.6875rem] text-[#2B1600]/55">{ev.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Customer + Additional Details + Transactions */}
        <div className="lg:col-span-4 space-y-5">
          {/* Customer Card */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 shadow-xs space-y-4 text-xs sm:text-sm">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Customer</h3>

            <div>
              <p className="font-bold text-[#0284C7]">{cust.name || 'Guest Shopper'}</p>
              <p className="text-xs text-[#2B1600]/55">{cust.orderCountLabel || 'No data available'}</p>
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3 space-y-1.5">
              <p className="text-xs font-bold text-[#2B1600]">Contact information</p>
              {cust.email ? (
                <a
                  href={`mailto:${cust.email}`}
                  className="flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:underline break-all"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>{cust.email}</span>
                </a>
              ) : (
                <p className="text-xs text-[#2B1600]/45">No email captured</p>
              )}
              <a
                href={`tel:${cust.phone}`}
                className="flex items-center gap-1.5 font-mono text-xs font-medium text-[#0284C7] hover:underline"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>{cust.phone}</span>
              </a>
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3 space-y-1">
              <p className="text-xs font-bold text-[#2B1600]">Shipping address</p>
              {cust.shippingAddress ? (
                <div className="flex items-start gap-1.5 text-xs text-[#2B1600]/70 leading-relaxed">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A76F2E]" />
                  <div>
                    <p className="font-semibold text-[#2B1600]">{cust.shippingAddress.fullName}</p>
                    <p>{cust.shippingAddress.line1}</p>
                    <p>
                      {cust.shippingAddress.city}, {cust.shippingAddress.state} - {cust.shippingAddress.postalCode}
                    </p>
                    <p>{cust.shippingAddress.country}</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#2B1600]/50">Address not entered yet (dropped at OTP step).</p>
              )}
            </div>

            <div className="border-t border-[#2B1600]/8 pt-3 space-y-1">
              <p className="text-xs font-bold text-[#2B1600]">Billing address</p>
              <p className="text-xs text-[#2B1600]/65">
                {cust.shippingAddress ? 'Same as shipping address' : 'Not available'}
              </p>
            </div>
          </div>

          {/* Additional details Card */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 shadow-xs space-y-3 text-xs">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Additional details</h3>

            <div className="space-y-2.5">
              <div>
                <p className="font-bold text-[#2B1600]">Landing Page</p>
                <p className="mt-0.5 break-all text-[#2B1600]/65 font-mono text-[0.6875rem]">
                  {checkout.attribution?.landingPage || '/'}
                </p>
              </div>
              <div>
                <p className="font-bold text-[#2B1600]">Orig Referer</p>
                <p className="mt-0.5 break-all text-[#2B1600]/65">{checkout.attribution?.origReferer || 'direct'}</p>
              </div>
              {checkout.attribution?.utmSource && (
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2B1600]/8">
                  <div>
                    <p className="font-bold text-[#2B1600]">UTM Source</p>
                    <p className="text-[#2B1600]/65">{checkout.attribution.utmSource}</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#2B1600]">UTM Medium</p>
                    <p className="text-[#2B1600]/65">{checkout.attribution.utmMedium}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Transactions Card */}
          <div className="rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-5 shadow-xs space-y-3 text-xs">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Transactions</h3>

            {!checkout.transactions || checkout.transactions.length === 0 ? (
              <p className="text-xs text-[#2B1600]/55">
                No transaction data available for this session.
              </p>
            ) : (
              checkout.transactions.map((tx) => (
                <div key={tx.id} className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-bold text-[#2B1600]">
                      <Wallet className="h-3.5 w-3.5 text-[#A76F2E]" />
                      Payment Attempt
                    </span>
                    <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[0.625rem] font-bold text-amber-800">
                      {tx.status}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2B1600]/60">Amount</span>
                    <span className="font-mono font-bold text-[#2B1600]">{formatMoney(tx.amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2B1600]/60">Method</span>
                    <span className="font-semibold text-[#2B1600]">{tx.method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2B1600]/60">Gateway</span>
                    <span className="font-semibold text-[#2B1600]">{tx.gateway}</span>
                  </div>
                  <div className="border-t border-[#2B1600]/8 pt-2 flex justify-between text-[0.6875rem] text-[#2B1600]/55 font-mono">
                    <span>ID: {tx.id}</span>
                    <span>{tx.paidAt}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
