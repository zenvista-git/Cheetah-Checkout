const STORAGE_KEY = 'cc_rto_suite_v1';

export const RTO_COLLECTIONS_POOL = [
  { id: 'col-perfume', title: 'Perfume Bottles', count: 71 },
  { id: 'col-crimp', title: 'Crimp Tool (For Perfume Bottles)', count: 11 },
  { id: 'col-serums', title: 'Frosted Serum Droppers', count: 28 },
  { id: 'col-samples', title: 'Glass Sample Vials', count: 42 },
  { id: 'col-giftbox', title: 'Rigid Luxury Gift Boxes', count: 14 },
];

export function createDefaultRtoConfig() {
  return {
    awbSync: {
      lastFileName: '',
      syncedRows: 0,
      lastSyncedAt: '',
    },
    codAvailability: {
      collectionFilteringEnabled: false,
      collectionRuleMode: 'block', // 'block' | 'allow_only'
      blockedCollections: ['Perfume Bottles'],
      pincodeFilteringEnabled: false,
      pincodeRuleMode: 'block', // 'block' | 'allow_only'
      pincodeFileName: '',
      blockedPincodes: ['190001', '795001', '462037'],
      userFilteringEnabled: false,
      userRuleMode: 'block', // 'block' | 'partial_cod_only'
      blockedUsers: ['+91 9653108651'],
    },
    partialCod: {
      enabled: false,
      minOrderValue: 999,
      percentage: 15,
      fixedAmount: 199,
      chargeMode: 'pct_excluding_cod', // 'only_cod_fee' | 'fixed' | 'pct_excluding_cod' | 'pct_including_cod'
    },
  };
}

export function fetchRtoConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const def = createDefaultRtoConfig();
      return {
        awbSync: { ...def.awbSync, ...(parsed.awbSync || {}) },
        codAvailability: { ...def.codAvailability, ...(parsed.codAvailability || {}) },
        partialCod: { ...def.partialCod, ...(parsed.partialCod || {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultRtoConfig();
}

export async function saveRtoConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota issues
  }
  return { success: true, config };
}
