import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from './storeService.js';

function formatRange(type, conditions = []) {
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

function mapConditions(methodConditions = []) {
  if (!Array.isArray(methodConditions) || methodConditions.length === 0) {
    return { type: 'weight', conditions: [] };
  }
  let type = 'weight';
  let min = 0;
  let max = '';
  for (const cond of methodConditions) {
    const field = String(cond.field || '');
    const op = String(cond.operator || '');
    const crit = cond.conditionCriteria || {};
    if (field.includes('PRICE') || crit.__typename === 'MoneyV2') {
      type = 'price';
      const val = Number(crit.amount || 0);
      if (op.includes('GREATER')) min = val;
      if (op.includes('LESS')) max = val;
    } else if (field.includes('WEIGHT') || crit.__typename === 'Weight') {
      type = 'weight';
      let kg = Number(crit.value || 0);
      if (crit.unit === 'GRAMS') kg = kg / 1000;
      if (op.includes('GREATER')) min = kg;
      if (op.includes('LESS')) max = kg;
    }
  }
  return { type, conditions: [{ min, max, charge: 0 }] };
}

function normalizeShopifyProfiles(edges = [], shippingRules = {}) {
  const rateOverrides = shippingRules.rateOverrides || {};
  const customZonesByProfile = shippingRules.customZonesByProfile || {};
  const deletedZoneIds = new Set(shippingRules.deletedZoneIds || []);
  const deletedRateIds = new Set(shippingRules.deletedRateIds || []);

  return edges.map(({ node: prof }) => {
    const zones = [];
    for (const lg of prof.profileLocationGroups || []) {
      for (const zEdge of lg.locationGroupZones?.edges || []) {
        const zNode = zEdge.node;
        const zone = zNode.zone;
        if (!zone || deletedZoneIds.has(zone.id)) continue;

        const countryCodes = (zone.countries || []).map((c) =>
          c.code?.restOfWorld ? 'Rest of World' : c.code?.countryCode
        );
        const isIndia = countryCodes.includes('IN') || zone.name.toUpperCase().includes('INDIA');

        const rates = [];
        for (const mEdge of zNode.methodDefinitions?.edges || []) {
          const m = mEdge.node;
          if (!m || deletedRateIds.has(m.id)) continue;

          const priceAmt = Number(m.rateProvider?.price?.amount || 0);
          const parsedCond = mapConditions(m.methodConditions || []);
          const ov = rateOverrides[m.id] || {};

          const finalConditions = ov.conditions
            ? ov.conditions
            : parsedCond.conditions.length
            ? [{ ...parsedCond.conditions[0], charge: priceAmt }]
            : [{ min: 0, max: '', charge: priceAmt }];

          const rateType = ov.type || parsedCond.type;
          rates.push({
            id: m.id,
            name: ov.name || m.name || 'Standard',
            estimatedTime: ov.estimatedTime ?? (m.description || ''),
            type: rateType,
            conditions: finalConditions,
            rangeLabel: formatRange(rateType, finalConditions),
            codActive: Boolean(ov.codActive),
            active: ov.active !== undefined ? Boolean(ov.active) : Boolean(m.active),
            blockedPincodesCount: Number(ov.blockedPincodesCount || 0),
          });
        }

        // Append CheetahCheckout-added custom rates for this zone
        for (const customRate of shippingRules.customRatesByZone?.[zone.id] || []) {
          if (!deletedRateIds.has(customRate.id)) rates.push(customRate);
        }

        zones.push({
          id: zone.id,
          locationGroupId: lg.locationGroup?.id || '',
          name: zone.name,
          subtitle: countryCodes.filter(Boolean).join(', '),
          flag: isIndia ? 'in' : 'globe',
          rates,
        });
      }
    }

    for (const cz of customZonesByProfile[prof.id] || []) {
      if (!deletedZoneIds.has(cz.id)) {
        zones.push({
          ...cz,
          rates: (shippingRules.customRatesByZone?.[cz.id] || []).filter(
            (r) => !deletedRateIds.has(r.id)
          ),
        });
      }
    }

    return {
      id: prof.id,
      name: prof.name,
      productCount: Number(prof.productVariantsCount?.count || 0),
      zones,
    };
  });
}

async function fetchLiveDeliveryProfiles(client) {
  const data = await client.graphql(`
    query FetchDeliveryProfiles {
      deliveryProfiles(first: 20) {
        edges {
          node {
            id
            name
            productVariantsCount { count }
            profileLocationGroups {
              locationGroup { id }
              locationGroupZones(first: 25) {
                edges {
                  node {
                    zone {
                      id
                      name
                      countries {
                        code { countryCode restOfWorld }
                      }
                    }
                    methodDefinitions(first: 30) {
                      edges {
                        node {
                          id
                          active
                          description
                          name
                          rateProvider {
                            __typename
                            ... on DeliveryRateDefinition {
                              id
                              price { amount currencyCode }
                            }
                          }
                          methodConditions {
                            field
                            operator
                            conditionCriteria {
                              __typename
                              ... on MoneyV2 { amount currencyCode }
                              ... on Weight { unit value }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `);
  return data?.deliveryProfiles?.edges || [];
}

export async function getShippingProfiles(user, forceSync = false) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return { shopifyConnected: false, lastSyncedAt: 'Not synced', profiles: [] };
  }

  const [client, configs] = await Promise.all([
    getShopifyClientForUser(user.id),
    getAllStoreModuleConfigs(store.id),
  ]);

  const rules = configs.shipping_rules || {};
  if (forceSync) {
    rules.lastSyncedAt = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    await upsertStoreModuleConfig(store.id, 'shipping_rules', rules);
  }

  const edges = await fetchLiveDeliveryProfiles(client);
  const fullProfiles = normalizeShopifyProfiles(edges, rules);

  return {
    shopifyConnected: true,
    lastSyncedAt:
      rules.lastSyncedAt ||
      new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }),
    profiles: fullProfiles.map((p) => ({
      id: p.id,
      name: p.name,
      productCount: p.productCount,
      zoneCount: p.zones.length,
    })),
    fullProfiles,
  };
}

export async function getShippingProfileById(user, profileId) {
  const res = await getShippingProfiles(user, false);
  const decoded = decodeURIComponent(String(profileId || ''));
  const profile =
    (res.fullProfiles || []).find((p) => p.id === decoded) ||
    (res.fullProfiles || [])[0] ||
    null;
  return { shopifyConnected: res.shopifyConnected, profile };
}

export async function addShippingZoneRule(user, profileId, { name, subtitle = '' }) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    throw new AppError('Connect your Shopify store first.', { statusCode: 400, code: 'SHOPIFY_NOT_CONNECTED' });
  }
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new AppError('Zone name is required.', { statusCode: 400, code: 'VALIDATION_ERROR' });

  const decodedProfileId = decodeURIComponent(profileId);
  const configs = await getAllStoreModuleConfigs(store.id);
  const rules = configs.shipping_rules || {};
  rules.customZonesByProfile = rules.customZonesByProfile || {};
  rules.customZonesByProfile[decodedProfileId] = [
    ...(rules.customZonesByProfile[decodedProfileId] || []),
    {
      id: `zone-cc-${Date.now()}`,
      name: cleanName,
      subtitle: String(subtitle || cleanName).trim(),
      flag: cleanName.toLowerCase().includes('india') ? 'in' : 'globe',
      rates: [],
    },
  ];
  await upsertStoreModuleConfig(store.id, 'shipping_rules', rules);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: `Added shipping zone (${cleanName})`,
    actorEmail: user.email,
  });
  return getShippingProfileById(user, decodedProfileId);
}

export async function deleteShippingZoneRule(user, profileId, zoneId) {
  const store = await ensureMerchantStore(user);
  const decodedProfileId = decodeURIComponent(profileId);
  const decodedZoneId = decodeURIComponent(zoneId);
  const configs = await getAllStoreModuleConfigs(store.id);
  const rules = configs.shipping_rules || {};
  rules.deletedZoneIds = Array.from(new Set([...(rules.deletedZoneIds || []), decodedZoneId]));
  await upsertStoreModuleConfig(store.id, 'shipping_rules', rules);
  return getShippingProfileById(user, decodedProfileId);
}

export async function saveShippingRateRule(user, profileId, zoneId, ratePayload = {}) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    throw new AppError('Connect your Shopify store first.', { statusCode: 400, code: 'SHOPIFY_NOT_CONNECTED' });
  }

  const decodedProfileId = decodeURIComponent(profileId);
  const decodedZoneId = decodeURIComponent(zoneId);
  const configs = await getAllStoreModuleConfigs(store.id);
  const rules = configs.shipping_rules || {};

  const conditions = (ratePayload.conditions || []).map((c) => ({
    min: Number(c.min || 0),
    max: c.max === '' || c.max === null || c.max === undefined ? '' : Number(c.max),
    charge: Number(c.charge || 0),
  }));

  const normalizedRate = {
    id: ratePayload.id || `rate-cc-${Date.now()}`,
    name: String(ratePayload.name || 'Standard').trim() || 'Standard',
    estimatedTime: String(ratePayload.estimatedTime || '').trim(),
    type: ratePayload.type === 'price' ? 'price' : 'weight',
    conditions,
    rangeLabel: formatRange(ratePayload.type, conditions),
    codActive: Boolean(ratePayload.codActive),
    active: ratePayload.active !== undefined ? Boolean(ratePayload.active) : true,
    blockedPincodesCount: Number(ratePayload.blockedPincodesCount || 0),
  };

  if (ratePayload.id && String(ratePayload.id).startsWith('gid://')) {
    rules.rateOverrides = rules.rateOverrides || {};
    rules.rateOverrides[ratePayload.id] = normalizedRate;
  } else {
    rules.customRatesByZone = rules.customRatesByZone || {};
    const list = [...(rules.customRatesByZone[decodedZoneId] || [])];
    const idx = list.findIndex((r) => r.id === normalizedRate.id);
    if (idx >= 0) list[idx] = normalizedRate;
    else list.unshift(normalizedRate);
    rules.customRatesByZone[decodedZoneId] = list;
  }

  await upsertStoreModuleConfig(store.id, 'shipping_rules', rules);
  return getShippingProfileById(user, decodedProfileId);
}

export async function toggleShippingRateRule(user, profileId, zoneId, rateId) {
  const decodedProfileId = decodeURIComponent(profileId);
  const decodedZoneId = decodeURIComponent(zoneId);
  const decodedRateId = decodeURIComponent(rateId);

  const currentProfileRes = await getShippingProfileById(user, decodedProfileId);
  const zone = currentProfileRes.profile?.zones?.find((z) => z.id === decodedZoneId);
  const rate = zone?.rates?.find((r) => r.id === decodedRateId);
  if (!rate) throw new AppError('Shipping rate not found.', { statusCode: 404, code: 'NOT_FOUND' });

  return saveShippingRateRule(user, decodedProfileId, decodedZoneId, {
    ...rate,
    active: !rate.active,
  });
}

export async function deleteShippingRateRule(user, profileId, zoneId, rateId) {
  const store = await ensureMerchantStore(user);
  const decodedProfileId = decodeURIComponent(profileId);
  const decodedRateId = decodeURIComponent(rateId);
  const configs = await getAllStoreModuleConfigs(store.id);
  const rules = configs.shipping_rules || {};
  rules.deletedRateIds = Array.from(new Set([...(rules.deletedRateIds || []), decodedRateId]));
  await upsertStoreModuleConfig(store.id, 'shipping_rules', rules);
  return getShippingProfileById(user, decodedProfileId);
}
