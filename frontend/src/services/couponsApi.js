const STORAGE_KEY = 'cc_coupons_v1';

function createDefaultCoupons() {
  return [
    {
      id: 'cpn-thankyou5',
      code: 'THANKYOU5',
      source: 'Shopify',
      orders: 2,
      grossSales: 12166.75,
      discountAmount: 608.34,
      netSales: 11559.41,
      createdAtIso: '2026-09-14T08:51:00.000+05:30',
      visibleInCheckout: false,
      active: true,
      applyMode: 'code', // 'code' | 'automatic'
      targetType: 'order', // 'order' | 'products'
      selectedProducts: [],
      discountType: 'percentage', // 'percentage' | 'fixed'
      discountValue: 5,
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'none', // 'none' | 'amount' | 'qty'
      minRequirementValue: '',
      eligibility: 'all', // 'all' | 'new_customers' | 'returning'
      paymentRestriction: 'all', // 'all' | 'prepaid' | 'upi'
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: false,
      startDate: '2026-09-14T08:20',
      hasEndDate: false,
      endDate: '',
    },
    {
      id: 'cpn-testfp',
      code: 'TESTCOUPONFORFP',
      source: 'Cheetah',
      orders: 2,
      grossSales: 616,
      discountAmount: 612,
      netSales: 4,
      createdAtIso: '2026-02-13T19:26:00.000+05:30',
      visibleInCheckout: false,
      active: false,
      applyMode: 'code',
      targetType: 'order',
      selectedProducts: [],
      discountType: 'fixed',
      discountValue: 306,
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'none',
      minRequirementValue: '',
      eligibility: 'all',
      paymentRestriction: 'all',
      hasTotalUsageLimit: true,
      totalUsageLimit: 10,
      onePerCustomer: true,
      startDate: '2026-02-13T19:00',
      hasEndDate: false,
      endDate: '',
    },
    {
      id: 'cpn-newstart100',
      code: 'NEWSTART100',
      source: 'Shopify',
      orders: 6,
      grossSales: 19153.3,
      discountAmount: 600,
      netSales: 18553.3,
      createdAtIso: '2025-11-05T00:14:00.000+05:30',
      visibleInCheckout: true,
      active: true,
      applyMode: 'code',
      targetType: 'order',
      selectedProducts: [],
      discountType: 'fixed',
      discountValue: 100,
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'amount',
      minRequirementValue: 999,
      eligibility: 'new_customers',
      paymentRestriction: 'all',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: true,
      startDate: '2025-11-05T00:00',
      hasEndDate: false,
      endDate: '',
    },
    {
      id: 'cpn-new100',
      code: 'NEW100',
      source: 'Shopify',
      orders: 0,
      grossSales: 0,
      discountAmount: 0,
      netSales: 0,
      createdAtIso: '2025-08-03T19:14:00.000+05:30',
      visibleInCheckout: false,
      active: false,
      applyMode: 'code',
      targetType: 'order',
      selectedProducts: [],
      discountType: 'fixed',
      discountValue: 100,
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'amount',
      minRequirementValue: 1499,
      eligibility: 'new_customers',
      paymentRestriction: 'prepaid',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: true,
      startDate: '2025-08-03T19:00',
      hasEndDate: false,
      endDate: '',
    },
    {
      id: 'cpn-zpack10',
      code: 'ZPACK10',
      source: 'Shopify',
      orders: 0,
      grossSales: 0,
      discountAmount: 0,
      netSales: 0,
      createdAtIso: '2025-05-27T16:57:00.000+05:30',
      visibleInCheckout: false,
      active: false,
      applyMode: 'code',
      targetType: 'products',
      selectedProducts: ['[ZMS12] Transparent Glass Perfume Bottle - 50ml'],
      discountType: 'percentage',
      discountValue: 10,
      hasMaxCap: true,
      maxCapAmount: 500,
      minRequirementType: 'amount',
      minRequirementValue: 2000,
      eligibility: 'all',
      paymentRestriction: 'all',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: false,
      startDate: '2025-05-27T16:30',
      hasEndDate: false,
      endDate: '',
    },
    {
      id: 'cpn-zpack3',
      code: 'ZPACK3',
      source: 'Shopify',
      orders: 121,
      grossSales: 241050.49,
      discountAmount: 7231.58,
      netSales: 233818.93,
      createdAtIso: '2025-05-22T11:00:00.000+05:30',
      visibleInCheckout: true,
      active: true,
      applyMode: 'automatic',
      targetType: 'order',
      selectedProducts: [],
      discountType: 'percentage',
      discountValue: 3,
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'none',
      minRequirementValue: '',
      eligibility: 'all',
      paymentRestriction: 'upi',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: false,
      startDate: '2025-05-22T11:00',
      hasEndDate: false,
      endDate: '',
    },
  ];
}

function readCoupons() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to defaults
  }
  return createDefaultCoupons();
}

function writeCoupons(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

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
  sortBy = 'created_at',
  sortDir = 'desc',
  page = 1,
  limit = 10,
} = {}) {
  const all = readCoupons();
  const q = String(search || '').trim().toLowerCase();

  const filtered = all.filter((c) => {
    if (statusTab === 'active' && !c.active) return false;
    if (statusTab === 'inactive' && c.active) return false;
    if (statusTab === 'visible' && !c.visibleInCheckout) return false;
    if (discountType !== 'all' && c.discountType !== discountType) return false;
    if (source !== 'all' && c.source.toLowerCase() !== source.toLowerCase()) return false;
    if (q && !c.code.toLowerCase().includes(q)) return false;
    return true;
  });

  const dir = sortDir === 'asc' ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'code') return a.code.localeCompare(b.code) * dir;
    if (sortBy === 'orders') return (Number(a.orders) - Number(b.orders)) * dir;
    if (sortBy === 'netSales') return (Number(a.netSales) - Number(b.netSales)) * dir;
    const diff = new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime();
    return diff * dir;
  });

  const pageSize = Math.max(1, Math.min(100, Number(limit) || 10));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (safePage - 1) * pageSize;

  return {
    success: true,
    coupons: sorted.slice(start, start + pageSize),
    pagination: {
      page: safePage,
      limit: pageSize,
      total,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
  };
}

export async function saveCoupon(payload) {
  const list = readCoupons();
  const cleanCode = String(payload.code || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Discount code is required.');

  const existingIdx = payload.id ? list.findIndex((c) => c.id === payload.id) : -1;
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...payload, code: cleanCode };
  } else {
    list.unshift({
      ...payload,
      id: `cpn-${Date.now()}`,
      code: cleanCode,
      source: payload.source || 'Cheetah',
      orders: 0,
      grossSales: 0,
      discountAmount: 0,
      netSales: 0,
      createdAtIso: new Date().toISOString(),
      active: payload.active !== undefined ? payload.active : true,
    });
  }
  writeCoupons(list);
  return { success: true };
}

export async function toggleCouponField(couponId, field) {
  const list = readCoupons();
  const target = list.find((c) => c.id === couponId);
  if (!target) throw new Error('Coupon not found');
  target[field] = !target[field];
  writeCoupons(list);
  return { success: true, coupon: target };
}

export async function deleteCoupon(couponId) {
  const list = readCoupons().filter((c) => c.id !== couponId);
  writeCoupons(list);
  return { success: true };
}

export async function bulkUpdateCoupons(ids = [], action) {
  let list = readCoupons();
  const idSet = new Set(ids);
  if (action === 'delete') {
    list = list.filter((c) => !idSet.has(c.id));
  } else if (action === 'activate') {
    list = list.map((c) => (idSet.has(c.id) ? { ...c, active: true } : c));
  } else if (action === 'deactivate') {
    list = list.map((c) => (idSet.has(c.id) ? { ...c, active: false } : c));
  }
  writeCoupons(list);
  return { success: true };
}
