import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Package, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { fetchProductCatalog, updateOrderStatus } from '../../services/ordersApi';

function formatMoney(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function EditOrderModal({ order, onClose, onSaved }) {
  const [items, setItems] = useState(() =>
    (order?.items || []).map((it) => ({
      ...it,
      discountAmount: Number(it.discountAmount || 0),
    }))
  );
  const [shippingMethod, setShippingMethod] = useState(order?.summary?.shippingMethod || 'Standard');
  const [shippingFee, setShippingFee] = useState(Number(order?.summary?.shippingFee || 0));
  const [editingShipping, setEditingShipping] = useState(false);

  const [discountEditorId, setDiscountEditorId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBrowse, setShowBrowse] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [reason, setReason] = useState('');
  const [sendInvoice, setSendInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const paidByCustomer = Number(order?.summary?.paid || 0);
  const initialTaxRate =
    order?.summary?.subtotal > 0 ? Number(order.summary.taxAmount || 0) / Number(order.summary.subtotal) : 0.18;

  const updatedItemsSubtotal = items.reduce(
    (sum, it) => sum + Math.max(0, Number(it.unitPrice) * Number(it.quantity) - Number(it.discountAmount || 0)),
    0
  );
  const computedTax = Number((updatedItemsSubtotal * initialTaxRate).toFixed(2));
  const grandTotal = Number((updatedItemsSubtotal + Number(shippingFee || 0) + computedTax).toFixed(2));
  const amountToCollect = Number((grandTotal - paidByCustomer).toFixed(2));

  const hasChanges =
    JSON.stringify(items.map((i) => [i.sku, i.quantity, i.discountAmount])) !==
      JSON.stringify((order?.items || []).map((i) => [i.sku, i.quantity, Number(i.discountAmount || 0)])) ||
    Number(shippingFee) !== Number(order?.summary?.shippingFee || 0) ||
    shippingMethod !== (order?.summary?.shippingMethod || 'Standard') ||
    reason.trim().length > 0;

  useEffect(() => {
    if (!showBrowse && !searchQuery.trim()) return;
    let active = true;
    setLoadingCatalog(true);
    fetchProductCatalog(searchQuery.trim())
      .then((res) => {
        if (active && Array.isArray(res?.products)) setCatalog(res.products);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [showBrowse, searchQuery]);

  const updateQty = (id, delta) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, quantity: Math.max(1, Number(it.quantity) + delta) } : it
      )
    );
  };

  const updateDiscount = (id, val) => {
    const clean = Math.max(0, Number(val) || 0);
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const maxDisc = Number(it.unitPrice) * Number(it.quantity);
        return { ...it, discountAmount: Math.min(maxDisc, clean) };
      })
    );
  };

  const removeItem = (id) => {
    if (items.length <= 1) {
      setError('An order must contain at least 1 line item.');
      return;
    }
    setError('');
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const addCatalogProduct = (prod) => {
    setError('');
    setItems((prev) => {
      const existing = prev.find((p) => p.sku === prod.sku);
      if (existing) {
        return prev.map((p) =>
          p.sku === prod.sku ? { ...p, quantity: Number(p.quantity) + 1 } : p
        );
      }
      return [
        ...prev,
        {
          id: `new-${prod.sku}-${Date.now()}`,
          sku: prod.sku,
          productTitle: prod.productTitle,
          variantTitle: prod.variantTitle,
          imageUrl: prod.imageUrl,
          unitPrice: Number(prod.unitPrice),
          quantity: 1,
          discountAmount: 0,
          lineTotal: Number(prod.unitPrice),
        },
      ];
    });
    setShowBrowse(false);
    setSearchQuery('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasChanges || saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await updateOrderStatus(order.id, {
        items: items.map((it) => ({
          ...it,
          lineTotal: Math.max(0, Number(it.unitPrice) * Number(it.quantity) - Number(it.discountAmount || 0)),
        })),
        shippingMethod,
        shippingFee: Number(shippingFee || 0),
        taxLabel: order?.summary?.taxLabel || 'IGST 18%',
        taxAmount: computedTax,
        reason: reason.trim(),
        sendInvoice,
      });

      if (res?.order) {
        onSaved(res.order);
      } else {
        onSaved({
          ...order,
          items: items.map((it) => ({
            ...it,
            lineTotal: Math.max(0, Number(it.unitPrice) * Number(it.quantity) - Number(it.discountAmount || 0)),
          })),
          summary: {
            ...order.summary,
            itemCount: items.reduce((s, x) => s + Number(x.quantity), 0),
            subtotal: updatedItemsSubtotal,
            shippingMethod,
            shippingFee: Number(shippingFee || 0),
            taxAmount: computedTax,
            total: grandTotal,
          },
        });
      }
    } catch (err) {
      setError(err.message || 'Could not update order.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/50 p-4 backdrop-blur-xs"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="dash-card-in flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[1.75rem] border border-[#2B1600]/15 bg-[#FAF8F4] shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-[#2B1600]/10 bg-white px-6 py-4">
          <h2 className="font-arch text-xl font-black text-[#2B1600]">Edit Order</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1600]/60 transition-colors hover:bg-[#FAF8F4] hover:text-[#2B1600]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT 7 COLS: Search Products + Line Items List */}
            <div className="lg:col-span-7 rounded-2xl border border-[#2B1600]/10 bg-white p-5 shadow-2xs space-y-5">
              <div className="relative">
                <div className="flex items-center gap-2.5">
                  <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2 text-xs sm:text-sm focus-within:border-[#CFB37F] focus-within:bg-white">
                    <Search className="h-4 w-4 text-[#A76F2E]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Products..."
                      className="w-full bg-transparent text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBrowse((v) => !v)}
                    className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#2B1600] transition-colors hover:border-[#CFB37F] hover:bg-[#FAF8F4]"
                  >
                    {showBrowse ? 'Close' : 'Browse'}
                  </button>
                </div>

                {/* Inline Product Catalog Dropdown */}
                {(showBrowse || searchQuery.trim().length > 0) && (
                  <div className="absolute left-0 right-0 top-12 z-30 max-h-60 overflow-y-auto rounded-2xl border border-[#2B1600]/15 bg-white p-2 shadow-xl">
                    {loadingCatalog ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#2B1600]/60">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#A76F2E]" />
                        <span>Loading store catalog...</span>
                      </div>
                    ) : catalog.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#2B1600]/55">No matching products found.</p>
                    ) : (
                      catalog.map((prod) => (
                        <button
                          key={prod.sku}
                          type="button"
                          onClick={() => addCatalogProduct(prod)}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-[#FAF8F4]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={prod.imageUrl}
                              alt={prod.productTitle}
                              className="h-10 w-10 rounded-lg border border-[#2B1600]/10 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#2B1600]">{prod.productTitle}</p>
                              <p className="text-[0.6875rem] text-[#2B1600]/55">{prod.variantTitle}</p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-bold text-[#0284C7]">
                            + {formatMoney(prod.unitPrice)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Order Items Rows */}
              <div className="divide-y divide-[#2B1600]/8">
                {items.map((item) => {
                  const lineTotal = Math.max(
                    0,
                    Number(item.unitPrice) * Number(item.quantity) - Number(item.discountAmount || 0)
                  );

                  return (
                    <div key={item.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.productTitle}
                              className="h-13 w-13 shrink-0 rounded-xl border border-[#2B1600]/10 object-cover"
                            />
                          ) : (
                            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] text-[#A76F2E]">
                              <Package className="h-5 w-5" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#2B1600] leading-snug">
                              {item.productTitle}
                            </p>
                            {item.variantTitle && (
                              <span className="mt-1 inline-block rounded-lg bg-[#FAF8F4] border border-[#2B1600]/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-[#2B1600]/75">
                                {item.variantTitle}
                              </span>
                            )}
                            <p className="mt-1 font-mono text-xs text-[#2B1600]/65">
                              {item.quantity} × {formatMoney(item.unitPrice)}
                              {Number(item.discountAmount) > 0 && (
                                <span className="ml-2 font-bold text-emerald-700">
                                  (-{formatMoney(item.discountAmount)} off)
                                </span>
                              )}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setDiscountEditorId(discountEditorId === item.id ? null : item.id)
                              }
                              className="mt-1 cursor-pointer text-xs font-bold text-[#0284C7] hover:underline"
                            >
                              {discountEditorId === item.id ? 'Close discount' : 'Apply discount'}
                            </button>

                            {discountEditorId === item.id && (
                              <div className="mt-2 flex items-center gap-2">
                                <span className="text-xs font-semibold text-[#2B1600]/65">Discount ₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.discountAmount || ''}
                                  onChange={(e) => updateDiscount(item.id, e.target.value)}
                                  placeholder="0"
                                  className="w-24 rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4] px-2.5 py-1 font-mono text-xs font-bold text-[#2B1600] outline-none focus:border-[#CFB37F]"
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs sm:text-sm font-bold text-[#2B1600]">
                            {formatMoney(lineTotal)}
                          </span>

                          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]">
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="cursor-pointer px-2 py-1.5 text-[#2B1600]/70 hover:text-[#2B1600]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[1.5rem] text-center font-mono text-xs font-bold text-[#2B1600]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, 1)}
                              aria-label="Increase quantity"
                              className="cursor-pointer px-2 py-1.5 text-[#2B1600]/70 hover:text-[#2B1600]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label="Remove item"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#2B1600]/12 bg-white text-[#2B1600]/60 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT 5 COLS: Live Summary + Reason + Invoice Checkbox + Update Order */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-5 shadow-2xs space-y-3 text-xs sm:text-sm">
                <h3 className="font-arch text-base font-black text-[#2B1600]">Summary</h3>

                <div className="flex items-center justify-between text-[#2B1600]/80">
                  <span>Updated total</span>
                  <span className="font-mono font-bold text-[#2B1600]">{formatMoney(updatedItemsSubtotal)}</span>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-12 items-center text-[#2B1600]/80">
                    <button
                      type="button"
                      onClick={() => setEditingShipping((v) => !v)}
                      className="col-span-5 text-left font-bold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Edit shipping fees
                    </button>
                    <span className="col-span-4 text-xs text-[#2B1600]/60">{shippingMethod}</span>
                    <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                      {formatMoney(shippingFee)}
                    </span>
                  </div>

                  {editingShipping && (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-2.5 text-xs">
                      <input
                        type="text"
                        value={shippingMethod}
                        onChange={(e) => setShippingMethod(e.target.value)}
                        placeholder="Method (e.g. Express)"
                        className="rounded-lg border border-[#2B1600]/15 bg-white px-2.5 py-1.5 text-[#2B1600] outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={shippingFee}
                        onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value) || 0))}
                        placeholder="Fee ₹"
                        className="rounded-lg border border-[#2B1600]/15 bg-white px-2.5 py-1.5 font-mono text-[#2B1600] outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-12 items-center text-[#2B1600]/80">
                  <span className="col-span-5">Taxes</span>
                  <span className="col-span-4 text-xs text-[#2B1600]/60">{order?.summary?.taxLabel || 'IGST 18%'}</span>
                  <span className="col-span-3 text-right font-mono font-semibold text-[#2B1600]">
                    {formatMoney(computedTax)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#2B1600]/80">
                  <span>Paid by customer</span>
                  <span className="font-mono font-semibold text-[#2B1600]">{formatMoney(paidByCustomer)}</span>
                </div>

                <div className="border-t border-[#2B1600]/10 pt-3 flex items-center justify-between font-bold text-[#2B1600]">
                  <span>{amountToCollect < 0 ? 'Refund due' : 'Amount to Collect'}</span>
                  <span className="font-mono text-base font-black text-[#2B1600]">
                    {formatMoney(Math.abs(amountToCollect))}
                  </span>
                </div>
              </div>

              {/* Reason for Edit */}
              <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-5 shadow-2xs space-y-2.5">
                <label className="block font-arch text-sm font-black text-[#2B1600]">
                  Reason for edit
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Customer added extra bottle or changed shipping"
                  className="w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 text-xs sm:text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none focus:border-[#CFB37F] focus:bg-white"
                />
              </div>

              {/* Send Invoice Checkbox + Submit Button */}
              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sendInvoice}
                    onChange={(e) => setSendInvoice(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#2B1600]/25 accent-[#2B1600]"
                  />
                  <span className="text-xs leading-snug text-[#2B1600]/80">
                    <strong className="block text-[#2B1600]">Send invoice to customer</strong>
                    {sendInvoice
                      ? 'An updated payment invoice summary will be generated for the customer.'
                      : "Your customer won't be notified of these changes."}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={!hasChanges || saving}
                  className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all duration-300 ${
                    hasChanges && !saving
                      ? 'bg-[#CFB37F] text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]'
                      : 'cursor-not-allowed bg-[#2B1600]/15 text-[#2B1600]/45'
                  }`}
                >
                  {saving ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Updating Order...</span>
                    </>
                  ) : (
                    <span>Update Order</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
