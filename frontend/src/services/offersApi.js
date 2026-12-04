const STORAGE_KEY = 'cc_payment_offers_v1';

function createDefaultOffers() {
  return [
    {
      id: 'po-upi5',
      code: 'UPI5SAVE',
      hasCustomTitle: true,
      customTitle: 'Instant 5% Off on UPI (PhonePe / GPay)',
      discountType: 'percentage',
      applyScope: 'individual', // 'all_online' | 'individual'
      globalValue: 5,
      modeRules: {
        upi: { enabled: true, value: 5 },
        card: { enabled: false, value: 0 },
        netbanking: { enabled: false, value: 0 },
        wallet: { enabled: false, value: 0 },
      },
      hasMaxCap: true,
      maxCapAmount: 250,
      minRequirementType: 'amount',
      minRequirementValue: 499,
      eligibility: 'all',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: false,
      startDate: '2026-11-01T09:00',
      hasEndDate: false,
      endDate: '',
      orders: 48,
      grossSales: 118450,
      discountAmount: 5922.5,
      netSales: 112527.5,
      active: true,
      createdAtIso: '2026-11-01T09:00:00.000+05:30',
    },
    {
      id: 'po-prepaid100',
      code: 'PREPAID100',
      hasCustomTitle: true,
      customTitle: 'Flat ₹100 Off on All Online Payments',
      discountType: 'fixed',
      applyScope: 'all_online',
      globalValue: 100,
      modeRules: {
        upi: { enabled: true, value: 100 },
        card: { enabled: true, value: 100 },
        netbanking: { enabled: true, value: 100 },
        wallet: { enabled: true, value: 100 },
      },
      hasMaxCap: false,
      maxCapAmount: '',
      minRequirementType: 'amount',
      minRequirementValue: 1499,
      eligibility: 'all',
      hasTotalUsageLimit: true,
      totalUsageLimit: 500,
      onePerCustomer: true,
      startDate: '2026-10-15T10:30',
      hasEndDate: false,
      endDate: '',
      orders: 19,
      grossSales: 42900,
      discountAmount: 1900,
      netSales: 41000,
      active: true,
      createdAtIso: '2026-10-15T10:30:00.000+05:30',
    },
    {
      id: 'po-card10',
      code: 'CARDZERO10',
      hasCustomTitle: false,
      customTitle: '',
      discountType: 'percentage',
      applyScope: 'individual',
      globalValue: 10,
      modeRules: {
        upi: { enabled: false, value: 0 },
        card: { enabled: true, value: 10 },
        netbanking: { enabled: false, value: 0 },
        wallet: { enabled: false, value: 0 },
      },
      hasMaxCap: true,
      maxCapAmount: 500,
      minRequirementType: 'amount',
      minRequirementValue: 2499,
      eligibility: 'returning',
      hasTotalUsageLimit: false,
      totalUsageLimit: '',
      onePerCustomer: false,
      startDate: '2026-09-20T12:00',
      hasEndDate: false,
      endDate: '',
      orders: 0,
      grossSales: 0,
      discountAmount: 0,
      netSales: 0,
      active: false,
      createdAtIso: '2026-09-20T12:00:00.000+05:30',
    },
  ];
}

function readOffers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultOffers();
}

function writeOffers(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota issues
  }
}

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
    o.startDate ? `Starts ${new Date(o.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : null,
    o.hasEndDate && o.endDate ? `Ends ${new Date(o.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : null,
  ].filter(Boolean);

  return { setup, condition, eligibility, limits, unit };
}

export async function fetchPaymentOffers({ search = '', statusTab = 'all', scope = 'all' } = {}) {
  const list = readOffers();
  const q = String(search || '').trim().toLowerCase();

  const filtered = list.filter((o) => {
    if (statusTab === 'active' && !o.active) return false;
    if (statusTab === 'inactive' && o.active) return false;
    if (scope !== 'all' && o.applyScope !== scope) return false;
    if (q && !o.code.toLowerCase().includes(q) && !(o.customTitle || '').toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return { success: true, offers: filtered };
}

export async function savePaymentOffer(payload) {
  const list = readOffers();
  const cleanCode = String(payload.code || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Discount code is required.');

  const idx = payload.id ? list.findIndex((o) => o.id === payload.id) : -1;
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...payload, code: cleanCode };
  } else {
    list.unshift({
      ...payload,
      id: `po-${Date.now()}`,
      code: cleanCode,
      orders: 0,
      grossSales: 0,
      discountAmount: 0,
      netSales: 0,
      active: payload.active !== undefined ? payload.active : true,
      createdAtIso: new Date().toISOString(),
    });
  }
  writeOffers(list);
  return { success: true };
}

export async function togglePaymentOfferActive(offerId) {
  const list = readOffers();
  const target = list.find((o) => o.id === offerId);
  if (!target) throw new Error('Payment offer not found');
  target.active = !target.active;
  writeOffers(list);
  return { success: true, offer: target };
}

export async function deletePaymentOffer(offerId) {
  const list = readOffers().filter((o) => o.id !== offerId);
  writeOffers(list);
  return { success: true };
}
