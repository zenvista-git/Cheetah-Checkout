import { apiRequest } from './api';

export function formatCouponDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatCouponMoney(val) {
  const num = Number(val || 0);
  if (num === 0) return '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function describeCouponSummary(c) {
  const valueLabel =
    c.discountType === 'percentage'
      ? `${c.discountValue || 0}% off on ${c.targetType === 'products' ? 'selected products' : 'total value'}`
      : `₹${c.discountValue || 0} flat off on ${c.targetType === 'products' ? 'selected products' : 'total value'}`;

  const setup = [
    valueLabel,
    c.hasMaxCap && c.maxCapAmount ? `Max cap of ₹${c.maxCapAmount} per order` : null,
    c.applyMode === 'automatic' ? 'Applied automatically at 1-click checkout' : null,
    c.visibleInCheckout
      ? 'Visible to customers in 1-Click Checkout drawer'
      : 'Coupon will not be shown to any customer',
  ].filter(Boolean);

  const condition = [];
  if (c.minRequirementType === 'amount' && c.minRequirementValue) {
    condition.push(`Minimum purchase amount of ₹${c.minRequirementValue}`);
  } else if (c.minRequirementType === 'qty' && c.minRequirementValue) {
    condition.push(`Minimum ${c.minRequirementValue} items in cart`);
  } else {
    condition.push('Applicable on all carts');
  }
  if (c.targetType === 'products' && c.selectedProducts?.length) {
    condition.push(`Valid on ${c.selectedProducts.length} selected product(s)`);
  }

  const eligibility = [
    c.eligibility === 'new_customers'
      ? 'Only for first-time customers'
      : c.eligibility === 'returning'
      ? 'Only for returning customers'
      : 'For all customers',
  ];
  if (c.paymentRestriction === 'upi') eligibility.push('UPI payments only');
  else if (c.paymentRestriction === 'prepaid') eligibility.push('Prepaid orders only (UPI / Card / NetBanking)');

  const limits = [];
  if (c.hasTotalUsageLimit && c.totalUsageLimit) {
    limits.push(`Limited to ${c.totalUsageLimit} total uses`);
  } else {
    limits.push('No usage limit');
  }
  if (c.onePerCustomer) limits.push('One use per customer');
  if (c.startDate) {
    limits.push(`Coupon is valid from ${formatCouponDate(c.startDate)}`);
  }
  if (c.hasEndDate && c.endDate) {
    limits.push(`Expires on ${formatCouponDate(c.endDate)}`);
  }

  return { setup, condition, eligibility, limits };
}

export async function fetchCoupons({
  search = '',
  statusTab = 'all',
  discountType = 'all',
  source = 'all',
  fromDate = '',
  toDate = '',
  sortBy = 'created_at',
  sortDir = 'desc',
  page = 1,
  limit = 10,
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (statusTab && statusTab !== 'all') params.set('statusTab', statusTab);
  if (discountType && discountType !== 'all') params.set('discountType', discountType);
  if (source && source !== 'all') params.set('source', source);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  if (sortBy) params.set('sortBy', sortBy);
  if (sortDir) params.set('sortDir', sortDir);
  params.set('page', String(page));
  params.set('limit', String(limit));
  return apiRequest(`/api/coupons?${params.toString()}`);
}

export async function saveCoupon(payload) {
  return apiRequest('/api/coupons', {
    method: 'POST',
    body: payload,
  });
}

export async function toggleCouponField(couponId, field) {
  return apiRequest(`/api/coupons/${encodeURIComponent(couponId)}/toggle`, {
    method: 'PATCH',
    body: { field },
  });
}

export async function deleteCoupon(couponId) {
  return apiRequest(`/api/coupons/${encodeURIComponent(couponId)}`, {
    method: 'DELETE',
  });
}

export async function bulkUpdateCoupons(ids = [], action) {
  return apiRequest('/api/coupons/bulk', {
    method: 'POST',
    body: { ids, action },
  });
}
