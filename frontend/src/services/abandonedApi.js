const COMMENTS_STORAGE_KEY = 'cc_abandoned_comments_v1';
const NUDGES_STORAGE_KEY = 'cc_abandoned_nudges_v1';

const PRODUCTS_POOL = [
  {
    sku: 'ZMG89',
    productTitle: '[ZMG89] Clear Transparent Attar Glass Bottle With Roller Ball - 3ml, 6ml & 12ml',
    variantTitle: '6ml / Pack of 10',
    unitPrice: 88,
    imageUrl: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=180&q=80',
    landingPage: '/products/zmg89-clear-transparent-attar-glass-bottle-3ml-6ml-12ml',
  },
  {
    sku: 'ZMS12',
    productTitle: '[ZMS12] Transparent Glass Perfume Bottle With Long Silver Matte Cap - 50ml',
    variantTitle: '50ml / Pack of 10',
    unitPrice: 630,
    imageUrl: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=180&q=80',
    landingPage: '/products/zms12-transparent-glass-perfume-bottle-50ml',
  },
  {
    sku: 'LUX08',
    productTitle: '[LUX08] Frosted Amber Serum Dropper Bottle - 30ml',
    variantTitle: '30ml / Pack of 12',
    unitPrice: 840,
    imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=180&q=80',
    landingPage: '/products/lux08-frosted-amber-serum-dropper-bottle-30ml',
  },
  {
    sku: 'MAT24',
    productTitle: '[MAT24] Matte Black Luxury Diffuser Reed Jar - 100ml',
    variantTitle: '100ml / Set of 6',
    unitPrice: 1120,
    imageUrl: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=180&q=80',
    landingPage: '/products/mat24-matte-black-luxury-diffuser-jar-100ml',
  },
];

const SEED_PROFILES = [
  {
    id: '6050cb82-9e11-4825-927b-02a5881337a4',
    checkoutNumber: '#6050CB82-9E11-4825',
    customer: 'Mo Arif',
    email: 'ak0739108@gmail.com',
    phone: '+91 6282576365',
    state: 'Madhya Pradesh',
    city: 'BHOPAL',
    line1: 'Chandan Nagar bhanpur nagma mobile shop',
    postalCode: '462037',
    sessionState: 'Payment Page',
    productIdx: 0,
    qty: 2,
    overrideTotal: 407.68,
    shippingFee: 200,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-04T04:41:00.000+05:30',
    origReferer: 'https://www.google.com/',
    orderCountLabel: 'No data available',
  },
  {
    id: '85517852-3cb6-4ef4-a119-08d112200102',
    checkoutNumber: '#85517852-3CB6-4EF4',
    customer: 'Deepak Rana',
    email: 'ddr5isgood@gmail.com',
    phone: '+91 8427811600',
    state: 'Punjab',
    city: 'Ludhiana',
    line1: '18-B Sarabha Nagar Main Market',
    postalCode: '141001',
    sessionState: 'Payment Initiated',
    productIdx: 0,
    qty: 2,
    overrideTotal: 260.8,
    shippingFee: 0,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-04T00:12:00.000+05:30',
    origReferer: 'https://www.instagram.com/',
    orderCountLabel: '1 order',
  },
  {
    id: '9c3e0f8d-fd2b-487f-8801-129004411003',
    checkoutNumber: '#9C3E0F8D-FD2B-487F',
    customer: 'Arun Kumar',
    email: 'arun.k8642@gmail.com',
    phone: '+91 8847298482',
    state: 'Delhi',
    city: 'New Delhi',
    line1: 'B-44 Lajpat Nagar Part II',
    postalCode: '110024',
    sessionState: 'Payment Initiated',
    productIdx: 1,
    qty: 2,
    overrideTotal: 1332.8,
    shippingFee: 0,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T23:49:00.000+05:30',
    origReferer: 'https://www.google.com/',
    orderCountLabel: '2 orders',
  },
  {
    id: 'b7e0e8d2-4a37-4e50-71a0-221109988004',
    checkoutNumber: '#B7E0E8D2-4A37-4E50',
    customer: 'Guest Shopper',
    email: '',
    phone: '+91 9653108651',
    state: '',
    city: '',
    line1: '',
    postalCode: '',
    sessionState: 'Login Completed',
    productIdx: 0,
    qty: 1,
    overrideTotal: 120,
    shippingFee: 0,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T23:48:00.000+05:30',
    origReferer: 'direct',
    orderCountLabel: 'No data available',
  },
  {
    id: '5b6c4516-69d5-4ea4-9c12-332211445005',
    checkoutNumber: '#5B6C4516-69D5-4EA4',
    customer: 'Ahsana Ansari',
    email: 'ahsanaansari22@gmail.com',
    phone: '+91 8306710520',
    state: 'Rajasthan',
    city: 'Jaipur',
    line1: '72 Johari Bazar, Near Hawa Mahal',
    postalCode: '302003',
    sessionState: 'Payment Page',
    productIdx: 3,
    qty: 7,
    overrideTotal: 10162.72,
    shippingFee: 200,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T16:22:00.000+05:30',
    origReferer: 'https://www.facebook.com/',
    orderCountLabel: '3 orders',
  },
  {
    id: 'b3e2eba3-152a-4970-a451-443322556006',
    checkoutNumber: '#B3E2EBA3-152A-4970',
    customer: 'Ahsana Ansari',
    email: 'ahsanaansari22@gmail.com',
    phone: '+91 8306710520',
    state: 'Rajasthan',
    city: 'Jaipur',
    line1: '72 Johari Bazar, Near Hawa Mahal',
    postalCode: '302003',
    sessionState: 'Payment Page',
    productIdx: 2,
    qty: 7,
    overrideTotal: 7564.72,
    shippingFee: 200,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T16:18:00.000+05:30',
    origReferer: 'https://www.facebook.com/',
    orderCountLabel: '3 orders',
  },
  {
    id: 'e47a1b8a-7a03-4cd2-b552-554433667007',
    checkoutNumber: '#E47A1B8A-7A03-4CD2',
    customer: 'Ajju Shaikh',
    email: '9015786476ajju@gmail.com',
    phone: '+91 8798276888',
    state: 'Maharashtra',
    city: 'Mumbai',
    line1: 'Shop 4, Crawford Market, Fort',
    postalCode: '400001',
    sessionState: 'Payment Page',
    productIdx: 1,
    qty: 2,
    overrideTotal: 1252,
    shippingFee: 0,
    taxLabel: 'CGST 9% + SGST 9%',
    createdAtIso: '2026-12-03T16:09:00.000+05:30',
    origReferer: 'https://www.google.com/',
    orderCountLabel: '1 order',
  },
  {
    id: 'da056c51-2082-454a-c663-665544778008',
    checkoutNumber: '#DA056C51-2082-454A',
    customer: 'Ritu Verma',
    email: '',
    phone: '+91 9818321304',
    state: 'Uttar Pradesh',
    city: 'Noida',
    line1: 'Sector 62 Institutional Area, Block C',
    postalCode: '201309',
    sessionState: 'Address Added',
    productIdx: 1,
    qty: 2,
    overrideTotal: 1374.1,
    shippingFee: 120,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T16:08:00.000+05:30',
    origReferer: 'https://www.instagram.com/',
    orderCountLabel: 'No data available',
  },
  {
    id: 'd806a9b7-013a-407c-d774-776655889009',
    checkoutNumber: '#D806A9B7-013A-407C',
    customer: 'Neha Gupta',
    email: 'nehagupta96365@gmail.com',
    phone: '+91 9636571693',
    state: 'Gujarat',
    city: 'Ahmedabad',
    line1: '304 CG Road, Navrangpura',
    postalCode: '380009',
    sessionState: 'Payment Page',
    productIdx: 0,
    qty: 4,
    overrideTotal: 417.24,
    shippingFee: 0,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T15:12:00.000+05:30',
    origReferer: 'https://www.google.com/',
    orderCountLabel: '1 order',
  },
  {
    id: '74b76aa0-f1dd-4b7f-e885-887766990010',
    checkoutNumber: '#74B76AA0-F1DD-4B7F',
    customer: 'Simran Joshi',
    email: 'simranjoshi5847@gmail.com',
    phone: '+91 9725651497',
    state: 'Gujarat',
    city: 'Surat',
    line1: '120 Ghod Dod Road, Athwa Lines',
    postalCode: '395007',
    sessionState: 'Payment Page',
    productIdx: 1,
    qty: 2,
    overrideTotal: 1258.46,
    shippingFee: 100,
    taxLabel: 'IGST 18%',
    createdAtIso: '2026-12-03T14:32:00.000+05:30',
    origReferer: 'https://www.google.com/',
    orderCountLabel: '2 orders',
  },
];

const EXTRA_NAMES = [
  ['Karan Malhotra', 'k14india@gmail.com', '+91 9015375039', 'Haryana', 'Gurugram'],
  ['Pooja Sharma', 'pooja876@gmail.com', '+91 9272105511', 'Karnataka', 'Bengaluru'],
  ['Junaid Khatik', 'junaidkhatik321@gmail.com', '+91 7058182217', 'Maharashtra', 'Pune'],
  ['Meera Nair', 'meera.nair08@gmail.com', '+91 9845080033', 'Kerala', 'Kochi'],
  ['Vikram Rathore', 'vikram.r24@gmail.com', '+91 9765430090', 'Rajasthan', 'Udaipur'],
  ['Sneha Narang', 'narangsneha@gmail.com', '+91 8930013383', 'Delhi', 'New Delhi'],
  ['Kabir Khanna', 'kabir.khanna@example.com', '+91 9899250031', 'Chandigarh', 'Chandigarh'],
  ['Lavanya Muthuraj', 'lavanyam.04@gmail.com', '+91 8790036481', 'Tamil Nadu', 'Chennai'],
];

const EXTRA_STATES = ['Payment Page', 'Payment Page', 'Payment Initiated', 'Login Completed', 'Address Added'];

function formatCheckoutDate(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function readJsonMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeJsonMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota failures cleanly
  }
}

function buildDataset() {
  const rows = [];

  for (let i = 0; i < 32; i++) {
    const base = SEED_PROFILES[i];
    if (base) {
      const prod = PRODUCTS_POOL[base.productIdx];
      const subtotal = Number((prod.unitPrice * base.qty).toFixed(2));
      const taxAmt = Number((subtotal * 0.18).toFixed(2));
      const total = base.overrideTotal ?? Number((subtotal + base.shippingFee + taxAmt).toFixed(2));
      rows.push({
        id: base.id,
        checkoutNumber: base.checkoutNumber,
        customer: base.customer,
        email: base.email,
        phone: base.phone,
        rawAmount: total,
        amount: `₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        sessionState: base.sessionState,
        date: formatCheckoutDate(base.createdAtIso),
        updatedAt: formatCheckoutDate(base.createdAtIso),
        createdAtIso: base.createdAtIso,
        updatedAtIso: base.createdAtIso,
        recoveryUrl: `https://checkout.cheetahcheckout.in/recover/${base.id}`,
        items: [
          {
            id: `${base.id}-item-1`,
            sku: prod.sku,
            productTitle: prod.productTitle,
            variantTitle: prod.variantTitle,
            imageUrl: prod.imageUrl,
            unitPrice: prod.unitPrice,
            quantity: base.qty,
            lineTotal: subtotal,
          },
        ],
        summary: {
          itemCount: base.qty,
          subtotal,
          shippingMethod: base.shippingFee === 0 ? 'Free' : 'Standard',
          shippingFee: base.shippingFee,
          taxLabel: base.taxLabel,
          taxAmount: taxAmt,
          total,
        },
        customerProfile: {
          name: base.customer,
          orderCountLabel: base.orderCountLabel,
          email: base.email,
          phone: base.phone,
          shippingAddress: base.line1
            ? {
                fullName: base.customer,
                line1: base.line1,
                city: base.city,
                state: base.state,
                postalCode: base.postalCode,
                country: 'India',
              }
            : null,
          billingSameAsShipping: true,
        },
        attribution: {
          landingPage: prod.landingPage,
          origReferer: base.origReferer,
          utmSource: base.origReferer.includes('instagram')
            ? 'instagram'
            : base.origReferer.includes('facebook')
            ? 'facebook'
            : 'google',
          utmMedium: '1click_sync',
        },
      });
    } else {
      const idx = i - SEED_PROFILES.length;
      const person = EXTRA_NAMES[idx % EXTRA_NAMES.length];
      const prod = PRODUCTS_POOL[idx % PRODUCTS_POOL.length];
      const qty = (idx % 3) + 1;
      const subtotal = Number((prod.unitPrice * qty).toFixed(2));
      const shippingFee = subtotal < 900 ? 120 : 0;
      const taxAmt = Number((subtotal * 0.18).toFixed(2));
      const total = Number((subtotal + shippingFee + taxAmt).toFixed(2));
      const sessionState = EXTRA_STATES[idx % EXTRA_STATES.length];
      const dt = new Date(Date.now() - (idx + 38) * 3.2 * 3600 * 1000);
      const iso = dt.toISOString();
      const hex = (0xF25BCA81 + idx * 11937).toString(16).toUpperCase().slice(0, 8);
      const midHex = (0x4D1E + idx * 97).toString(16).toUpperCase().slice(0, 4);
      const endHex = (0x8F10 + idx * 173).toString(16).toUpperCase().slice(0, 4);
      const id = `${hex.toLowerCase()}-${midHex.toLowerCase()}-4c28-9a11-${endHex.toLowerCase()}a1b2c3d4`.slice(0, 36);
      const checkoutNumber = `#${hex}-${midHex}-${endHex}`;

      rows.push({
        id,
        checkoutNumber,
        customer: person[0],
        email: sessionState === 'Login Completed' ? '' : person[1],
        phone: person[2],
        rawAmount: total,
        amount: `₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        sessionState,
        date: formatCheckoutDate(iso),
        updatedAt: formatCheckoutDate(iso),
        createdAtIso: iso,
        updatedAtIso: iso,
        recoveryUrl: `https://checkout.cheetahcheckout.in/recover/${id}`,
        items: [
          {
            id: `${id}-item-1`,
            sku: prod.sku,
            productTitle: prod.productTitle,
            variantTitle: prod.variantTitle,
            imageUrl: prod.imageUrl,
            unitPrice: prod.unitPrice,
            quantity: qty,
            lineTotal: subtotal,
          },
        ],
        summary: {
          itemCount: qty,
          subtotal,
          shippingMethod: shippingFee === 0 ? 'Free' : 'Standard',
          shippingFee,
          taxLabel: person[3] === 'Maharashtra' ? 'CGST 9% + SGST 9%' : 'IGST 18%',
          taxAmount: taxAmt,
          total,
        },
        customerProfile: {
          name: person[0],
          orderCountLabel: idx % 2 === 0 ? 'No data available' : '1 order',
          email: sessionState === 'Login Completed' ? '' : person[1],
          phone: person[2],
          shippingAddress:
            sessionState === 'Login Completed'
              ? null
              : {
                  fullName: person[0],
                  line1: 'Plot 24, Commercial Market',
                  city: person[4],
                  state: person[3],
                  postalCode: String(110010 + idx * 121),
                  country: 'India',
                },
          billingSameAsShipping: true,
        },
        attribution: {
          landingPage: prod.landingPage,
          origReferer: 'https://www.google.com/',
          utmSource: 'google',
          utmMedium: 'product_sync',
        },
      });
    }
  }

  return rows;
}

const ABANDONED_DATASET = buildDataset();

function compactText(val) {
  return String(val || '').toLowerCase().replace(/[\s\-()]/g, '');
}

function buildDefaultTimeline(row) {
  const baseMs = new Date(row.createdAtIso).getTime();
  const fmt = (offsetMin) =>
    new Date(baseMs - offsetMin * 60000).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

  const events = [
    {
      id: `${row.id}-ev-start`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: 'Customer started checkout',
      time: fmt(3),
    },
  ];

  if (['Login Completed', 'Address Added', 'Payment Page', 'Payment Initiated'].includes(row.sessionState)) {
    events.unshift({
      id: `${row.id}-ev-login`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: `Customer completed OTP login (${row.phone})`,
      time: fmt(2),
    });
  }

  if (['Address Added', 'Payment Page', 'Payment Initiated'].includes(row.sessionState)) {
    events.unshift({
      id: `${row.id}-ev-addr`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: `Customer added shipping address (${row.customerProfile?.shippingAddress?.city || 'India'})`,
      time: fmt(1),
    });
  }

  if (row.sessionState === 'Payment Page') {
    events.unshift({
      id: `${row.id}-ev-paypage`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: 'Customer reached Payment Page and dropped off',
      time: fmt(0),
    });
  } else if (row.sessionState === 'Payment Initiated') {
    events.unshift({
      id: `${row.id}-ev-payinit`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: 'Customer initiated UPI Intent payment (awaiting completion)',
      time: fmt(0),
    });
  }

  return events;
}

export async function fetchAbandonedCheckouts({
  search = '',
  searchField = 'all',
  sessionState = 'all',
  minAmount = '',
  maxAmount = '',
  fromDate = '',
  toDate = '',
  sortBy = 'created_at',
  sortDir = 'desc',
  page = 1,
  limit = 10,
} = {}) {
  const q = String(search || '').trim().toLowerCase();
  const qCompact = compactText(q);
  const minAmt = minAmount !== '' ? Number(minAmount) : null;
  const maxAmt = maxAmount !== '' ? Number(maxAmount) : null;
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

  const nudgesMap = readJsonMap(NUDGES_STORAGE_KEY);

  const enriched = ABANDONED_DATASET.map((row) => ({
    ...row,
    nudgeInfo: nudgesMap[row.id] || null,
    updatedAtIso: nudgesMap[row.id]?.sentAtIso || row.updatedAtIso,
    updatedAt: nudgesMap[row.id]?.sentAtIso ? formatCheckoutDate(nudgesMap[row.id].sentAtIso) : row.updatedAt,
  }));

  const filtered = enriched.filter((row) => {
    if (sessionState && sessionState !== 'all') {
      if (row.sessionState.toLowerCase() !== sessionState.toLowerCase()) return false;
    }

    if (minAmt !== null && !Number.isNaN(minAmt) && row.rawAmount < minAmt) return false;
    if (maxAmt !== null && !Number.isNaN(maxAmt) && row.rawAmount > maxAmt) return false;

    const createdMs = new Date(row.createdAtIso).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && createdMs < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && createdMs > toMs) return false;

    if (q) {
      const checkId = () =>
        row.checkoutNumber.toLowerCase().includes(q) ||
        compactText(row.checkoutNumber).includes(qCompact) ||
        row.id.toLowerCase().includes(q);
      const checkEmail = () => (row.email || '').toLowerCase().includes(q);
      const checkPhone = () =>
        (row.phone || '').toLowerCase().includes(q) || compactText(row.phone).includes(qCompact);
      const checkCustomer = () => (row.customer || '').toLowerCase().includes(q);

      if (searchField === 'checkout_id') return checkId();
      if (searchField === 'email') return checkEmail();
      if (searchField === 'phone') return checkPhone();
      if (searchField === 'customer') return checkCustomer();
      return checkId() || checkEmail() || checkPhone() || checkCustomer();
    }

    return true;
  });

  const dir = sortDir === 'asc' ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'amount') {
      if (a.rawAmount !== b.rawAmount) return (a.rawAmount - b.rawAmount) * dir;
    }
    const aMs = new Date(sortBy === 'updated_at' ? a.updatedAtIso : a.createdAtIso).getTime();
    const bMs = new Date(sortBy === 'updated_at' ? b.updatedAtIso : b.createdAtIso).getTime();
    return (aMs - bMs) * dir;
  });

  const pageSize = Math.max(1, Math.min(500, Number(limit) || 10));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (safePage - 1) * pageSize;

  return {
    success: true,
    checkouts: sorted.slice(start, start + pageSize),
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

export async function fetchAbandonedDetails(checkoutKey) {
  const cleanKey = decodeURIComponent(String(checkoutKey || '')).replace(/^#/, '').toLowerCase();
  const idx = ABANDONED_DATASET.findIndex(
    (c) => c.id.toLowerCase() === cleanKey || c.checkoutNumber.replace(/^#/, '').toLowerCase() === cleanKey
  );
  const safeIdx = idx >= 0 ? idx : 0;
  const row = ABANDONED_DATASET[safeIdx];

  const commentsMap = readJsonMap(COMMENTS_STORAGE_KEY);
  const nudgesMap = readJsonMap(NUDGES_STORAGE_KEY);
  const customEvents = commentsMap[row.id] || [];

  const transactions =
    row.sessionState === 'Payment Initiated'
      ? [
          {
            id: `CFCHK_${row.checkoutNumber.replace(/[^A-Z0-9]/gi, '').slice(0, 8)}`,
            status: 'Pending',
            amount: row.rawAmount,
            method: 'UPI Intent',
            gateway: 'Cashfree Payments',
            paidAt: row.date,
          },
        ]
      : [];

  return {
    success: true,
    checkout: {
      ...row,
      nudgeInfo: nudgesMap[row.id] || null,
      prevCheckoutId: safeIdx > 0 ? ABANDONED_DATASET[safeIdx - 1].id : null,
      nextCheckoutId: safeIdx < ABANDONED_DATASET.length - 1 ? ABANDONED_DATASET[safeIdx + 1].id : null,
      transactions,
      timeline: [...customEvents, ...buildDefaultTimeline(row)],
    },
  };
}

export async function postAbandonedComment(checkoutId, message, user = {}) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) throw new Error('Comment cannot be empty.');
  const initials = (user?.name || 'ZS')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const newEvent = {
    id: `cmt-${Date.now()}`,
    eventType: 'comment',
    authorInitials: initials,
    authorName: user?.name || 'Admin',
    message: cleanMsg,
    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };

  const map = readJsonMap(COMMENTS_STORAGE_KEY);
  map[checkoutId] = [newEvent, ...(map[checkoutId] || [])];
  writeJsonMap(COMMENTS_STORAGE_KEY, map);
  return { success: true, event: newEvent };
}

export async function sendRecoveryNudge(checkoutId, channel = 'WhatsApp', user = {}) {
  const row = ABANDONED_DATASET.find((c) => c.id === checkoutId) || ABANDONED_DATASET[0];
  const nowIso = new Date().toISOString();
  const timeStr = new Date(nowIso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const nudgeInfo = {
    channel,
    sentAtIso: nowIso,
    sentAtLabel: formatCheckoutDate(nowIso),
  };

  const nudgesMap = readJsonMap(NUDGES_STORAGE_KEY);
  nudgesMap[row.id] = nudgeInfo;
  writeJsonMap(NUDGES_STORAGE_KEY, nudgesMap);

  const initials = (user?.name || 'CC')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const newEvent = {
    id: `nudge-${Date.now()}`,
    eventType: 'system',
    authorInitials: initials,
    authorName: user?.name || 'CheetahCheckout',
    message: `${channel} recovery link sent to ${row.phone}`,
    time: timeStr,
  };

  const commentsMap = readJsonMap(COMMENTS_STORAGE_KEY);
  commentsMap[row.id] = [newEvent, ...(commentsMap[row.id] || [])];
  writeJsonMap(COMMENTS_STORAGE_KEY, commentsMap);

  return { success: true, nudgeInfo, event: newEvent };
}
