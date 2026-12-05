import { apiRequest } from './api';

export function formatOfferMoney(val) {
  const num = Number(val || 0);
  if (num === 0) return '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function describePaymentOffer(o) {
  const unit = o.discountType === 'percentage' ? '%' : '₹';
  const setup = [];

  if (o.hasCustomTitle && o.customTitle?.trim()) {
    setup.push(`Display title: "${o.customTitle.trim()}"`);
  }

  if (o.applyScope === 'all_online') {
    const label =
      o.discountType === 'percentage'
        ? `${o.globalValue || 0}% off on all online payment modes`
        : `₹${o.globalValue || 0} flat off on all online payment modes`;
    setup.push(label);
  } else {
    const activeModes = Object.entries(o.modeRules || {})
      .filter(([, cfg]) => cfg?.enabled)
      .map(([mode, cfg]) => {
        const modeLabel = mode === 'netbanking' ? 'Net Banking' : mode.toUpperCase();
        return o.discountType === 'percentage'
          ? `${modeLabel}: ${cfg.value || 0}% off`
          : `${modeLabel}: ₹${cfg.value || 0} off`;
      });
    setup.push(activeModes.length ? activeModes.join(' • ') : 'Select at least 1 individual payment mode');
  }

  if (o.hasMaxCap && o.maxCapAmount) {
    setup.push(`Maximum purchase/discount cap: ₹${o.maxCapAmount}`);
  }
  setup.push('Applies automatically when shopper picks eligible mode');

  const condition = [];
  if (o.minRequirementType === 'amount' && o.minRequirementValue) {
    condition.push(`Minimum purchase amount: ₹${o.minRequirementValue}`);
  } else if (o.minRequirementType === 'qty' && o.minRequirementValue) {
    condition.push(`Minimum cart quantity: ${o.minRequirementValue} items`);
  } else {
    condition.push('Applicable on all carts');
  }

  const eligibility = [
    o.eligibility === 'new_customers'
      ? 'First-time shoppers only'
      : o.eligibility === 'returning'
      ? 'Returning customers only'
      : 'For all customers',
  ];

  const limits = [
    o.hasTotalUsageLimit && o.totalUsageLimit
      ? `Total limit: ${o.totalUsageLimit} redemptions`
      : 'No total usage limit',
    o.onePerCustomer ? 'One use per customer' : null,
    o.startDate
      ? `Starts ${new Date(o.startDate).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}`
      : null,
    o.hasEndDate && o.endDate
      ? `Ends ${new Date(o.endDate).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}`
      : null,
  ].filter(Boolean);

  return { setup, condition, eligibility, limits, unit };
}

export function fetchPaymentOffers({
  search = '',
  statusTab = 'all',
  scope = 'all',
  fromDate = '',
  toDate = '',
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (statusTab && statusTab !== 'all') params.set('statusTab', statusTab);
  if (scope && scope !== 'all') params.set('scope', scope);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  return apiRequest(`/api/offers?${params.toString()}`);
}

export function savePaymentOffer(payload) {
  return apiRequest('/api/offers', {
    method: 'POST',
    body: payload,
  });
}

export function togglePaymentOfferActive(offerId) {
  return apiRequest(`/api/offers/${encodeURIComponent(offerId)}/toggle`, {
    method: 'PATCH',
  });
}

export function deletePaymentOffer(offerId) {
  return apiRequest(`/api/offers/${encodeURIComponent(offerId)}`, {
    method: 'DELETE',
  });
}
