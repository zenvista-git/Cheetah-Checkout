const STORAGE_KEY = 'cc_shipping_profiles_v1';

const INDIA_WEIGHT_SLABS = [
  ['15.1kg - 20kg', 15.1, 20, 480],
  ['7.1kg - 15kg', 7.1, 15, 360],
  ['65.1kg - 70kg', 65.1, 70, 1480],
  ['60.1kg - 65kg', 60.1, 65, 1380],
  ['55.1kg - 60kg', 55.1, 60, 1280],
  ['50.1kg - 55kg', 50.1, 55, 1180],
  ['45.1kg - 50kg', 45.1, 50, 1080],
  ['40.1kg - 45kg', 40.1, 45, 980],
  ['35.1kg - 40kg', 35.1, 40, 880],
  ['30.1kg - 35kg', 30.1, 35, 780],
  ['25.1kg - 30kg', 25.1, 30, 680],
  ['20.1kg - 25kg', 20.1, 25, 580],
  ['2.1kg - 7kg', 2.1, 7, 190],
  ['0kg - 2kg', 0, 2, 90],
];

function createDefaultState() {
  return {
    lastSyncedAt: '09 Sept, 12:16 pm',
    profiles: [
      {
        id: '4b8cabb7-529c-4e2f-a66c-ed66f97519d7',
        name: 'General profile',
        productCount: 1272,
        zones: [
          {
            id: 'zone-row',
            name: 'Rest of World',
            subtitle: '',
            flag: 'globe',
            rates: [
              {
                id: 'rate-row-std',
                name: 'Standard',
                estimatedTime: '',
                type: 'weight',
                conditions: [{ min: 0, max: 5, charge: 1200 }],
                rangeLabel: '',
                codActive: false,
                active: true,
                blockedPincodesCount: 0,
              },
            ],
          },
          {
            id: 'zone-india',
            name: 'INDIA',
            subtitle: 'India',
            flag: 'in',
            rates: INDIA_WEIGHT_SLABS.map(([label, min, max, charge], idx) => ({
              id: `rate-in-${idx + 1}`,
              name: 'Standard',
              estimatedTime: '',
              type: 'weight',
              conditions: [{ min, max, charge }],
              rangeLabel: `Orders from ${label}`,
              codActive: false,
              active: true,
              blockedPincodesCount: 0,
            })),
          },
        ],
      },
      {
        id: 'allied-products-profile',
        name: 'Allied Products',
        productCount: 1,
        zones: [
          {
            id: 'zone-allied-in',
            name: 'INDIA',
            subtitle: 'India',
            flag: 'in',
            rates: [
              {
                id: 'rate-allied-1',
                name: 'Standard',
                estimatedTime: '3-5 Business days',
                type: 'price',
                conditions: [{ min: 0, max: 999, charge: 120 }],
                rangeLabel: 'Orders from ₹0 - ₹999',
                codActive: true,
                active: true,
                blockedPincodesCount: 0,
              },
              {
                id: 'rate-allied-2',
                name: 'Free Express',
                estimatedTime: '2-3 Business days',
                type: 'price',
                conditions: [{ min: 1000, max: 50000, charge: 0 }],
                rangeLabel: 'Orders from ₹1,000 - ₹50,000',
                codActive: true,
                active: true,
                blockedPincodesCount: 0,
              },
            ],
          },
        ],
      },
      {
        id: 'samples-updated-profile',
        name: 'Samples Updated',
        productCount: 764,
        zones: [
          {
            id: 'zone-samples-in',
            name: 'INDIA',
            subtitle: 'India',
            flag: 'in',
            rates: [
              {
                id: 'rate-sample-1',
                name: 'Sample Dispatch',
                estimatedTime: '4-6 Business days',
                type: 'weight',
                conditions: [{ min: 0, max: 1, charge: 99 }],
                rangeLabel: 'Orders from 0kg - 1kg',
                codActive: false,
                active: true,
                blockedPincodesCount: 0,
              },
            ],
          },
        ],
      },
      {
        id: 'professional-courier-profile',
        name: 'Professional Courier Shipping',
        productCount: 0,
        zones: [],
      },
    ],
  };
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.profiles)) return parsed;
    }
  } catch {
    // ignore storage read issues
  }
  return createDefaultState();
}

function writeState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota issues
  }
}

export function formatConditionRange(type, conditions = []) {
  if (!Array.isArray(conditions) || conditions.length === 0) return '—';
  const c = conditions[0];
  if (type === 'price') {
    const minTxt = `₹${Number(c.min || 0).toLocaleString('en-IN')}`;
    const maxTxt = c.max !== '' && c.max !== null && c.max !== undefined ? `₹${Number(c.max).toLocaleString('en-IN')}` : 'Above';
    return `Orders from ${minTxt} - ${maxTxt}`;
  }
  const maxTxt = c.max !== '' && c.max !== null && c.max !== undefined ? `${c.max}kg` : 'Above';
  return `Orders from ${c.min || 0}kg - ${maxTxt}`;
}

export async function fetchShippingProfiles() {
  const state = readState();
  return {
    success: true,
    lastSyncedAt: state.lastSyncedAt,
    profiles: state.profiles.map((p) => ({
      id: p.id,
      name: p.name,
      productCount: p.productCount,
      zoneCount: p.zones.length,
    })),
  };
}

export async function syncShippingProfiles() {
  const state = readState();
  const nowLabel = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  state.lastSyncedAt = nowLabel;
  writeState(state);
  return fetchShippingProfiles();
}

export async function fetchShippingProfileById(profileId) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId) || state.profiles[0];
  return { success: true, profile };
}

export async function addShippingZone(profileId, { name, subtitle = '' }) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error('Shipping profile not found');

  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Zone name is required');

  const newZone = {
    id: `zone-${Date.now()}`,
    name: cleanName,
    subtitle: String(subtitle || cleanName).trim(),
    flag: cleanName.toLowerCase().includes('india') ? 'in' : 'globe',
    rates: [],
  };
  profile.zones.push(newZone);
  writeState(state);
  return { success: true, profile };
}

export async function deleteShippingZone(profileId, zoneId) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error('Shipping profile not found');
  profile.zones = profile.zones.filter((z) => z.id !== zoneId);
  writeState(state);
  return { success: true, profile };
}

export async function toggleShippingRateActive(profileId, zoneId, rateId) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId);
  const zone = profile?.zones.find((z) => z.id === zoneId);
  const rate = zone?.rates.find((r) => r.id === rateId);
  if (!rate) throw new Error('Shipping rate not found');
  rate.active = !rate.active;
  writeState(state);
  return { success: true, profile };
}

export async function deleteShippingRate(profileId, zoneId, rateId) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId);
  const zone = profile?.zones.find((z) => z.id === zoneId);
  if (!zone) throw new Error('Shipping zone not found');
  zone.rates = zone.rates.filter((r) => r.id !== rateId);
  writeState(state);
  return { success: true, profile };
}

export async function saveShippingRate(profileId, zoneId, ratePayload) {
  const state = readState();
  const profile = state.profiles.find((p) => p.id === profileId);
  const zone = profile?.zones.find((z) => z.id === zoneId);
  if (!zone) throw new Error('Shipping zone not found');

  const conditions = (ratePayload.conditions || []).map((c) => ({
    min: Number(c.min || 0),
    max: c.max === '' || c.max === null || c.max === undefined ? '' : Number(c.max),
    charge: Number(c.charge || 0),
  }));

  const normalizedRate = {
    id: ratePayload.id || `rate-${Date.now()}`,
    name: String(ratePayload.name || 'Standard').trim() || 'Standard',
    estimatedTime: String(ratePayload.estimatedTime || '').trim(),
    type: ratePayload.type === 'price' ? 'price' : 'weight',
    conditions,
    rangeLabel: formatConditionRange(ratePayload.type, conditions),
    codActive: Boolean(ratePayload.codActive),
    active: ratePayload.active !== undefined ? Boolean(ratePayload.active) : true,
    blockedPincodesCount: Number(ratePayload.blockedPincodesCount || 0),
  };

  const existingIdx = zone.rates.findIndex((r) => r.id === normalizedRate.id);
  if (existingIdx >= 0) {
    zone.rates[existingIdx] = normalizedRate;
  } else {
    zone.rates.unshift(normalizedRate);
  }

  writeState(state);
  return { success: true, profile };
}
