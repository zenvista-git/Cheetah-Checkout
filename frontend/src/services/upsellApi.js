const PRODUCTS_KEY = 'cc_upsell_products_v1';
const COLLECTIONS_KEY = 'cc_upsell_collections_v1';

const IMG_BOTTLE = 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=160&q=80';
const IMG_SERUM = 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=160&q=80';
const IMG_PERFUME = 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=160&q=80';
const IMG_JAR = 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=160&q=80';

const DEFAULT_VARIANTS_ZMW118 = [
  ['50ml / Sample pack', 988, 40],
  ['100ml / Sample pack', 988, 40],
  ['200ml / Sample pack', 994, 40],
  ['50ml / Pack of 10', 994, 158],
  ['100ml / Pack of 10', 992, 170],
  ['200ml / Pack of 10', 999, 180],
  ['50ml / Pack of 50', 999, 698],
  ['100ml / Pack of 50', 998, 751],
  ['200ml / Pack of 50', 999, 784],
  ['50ml / Pack of 100', 999, 1180],
  ['100ml / Pack of 100', 995, 1271],
  ['200ml / Pack of 100', 999, 1344],
  ['50ml / Master Carton (250)', 1000, 2650],
  ['100ml / Master Carton (250)', 1000, 2890],
  ['200ml / Master Carton (250)', 998, 3120],
].map(([title, available, price], idx) => ({
  id: `zmw118-v${idx + 1}`,
  title,
  available,
  price,
  imageUrl: IMG_BOTTLE,
}));

function createDefaultProducts() {
  return [
    {
      id: 'ups-zmw118',
      title: '[ZMW118] White J.L Bottle With White Gold Streak Cap',
      imageUrl: IMG_BOTTLE,
      status: 'Active',
      totalVariants: 15,
      variants: DEFAULT_VARIANTS_ZMW118,
    },
    {
      id: 'ups-lbl-1',
      title: 'Product Label Template Editable Cosmetic Label Template Skin Care Label',
      imageUrl: IMG_SERUM,
      status: 'Active',
      totalVariants: 1,
      variants: [{ id: 'lbl1-v1', title: 'Standard Digital + Print Pack', available: 1000, price: 299, imageUrl: IMG_SERUM }],
    },
    {
      id: 'ups-lbl-2',
      title: 'Customized Product Label Template Editable Cosmetic Label Template',
      imageUrl: IMG_PERFUME,
      status: 'Active',
      totalVariants: 1,
      variants: [{ id: 'lbl2-v1', title: 'Bespoke Gold Foil Edition', available: 1000, price: 399, imageUrl: IMG_PERFUME }],
    },
    {
      id: 'ups-lbl-3',
      title: 'Amber Apothecary Bottle Label Set Waterproof Matte Finish',
      imageUrl: IMG_JAR,
      status: 'Active',
      totalVariants: 1,
      variants: [{ id: 'lbl3-v1', title: 'Pack of 50 Labels', available: 1000, price: 349, imageUrl: IMG_JAR }],
    },
    {
      id: 'ups-lbl-4',
      title: 'Minimalist Perfume Vial Packaging Insert Cards - Matte Cream',
      imageUrl: IMG_PERFUME,
      status: 'Active',
      totalVariants: 1,
      variants: [{ id: 'lbl4-v1', title: 'Pack of 100 Cards', available: 1000, price: 249, imageUrl: IMG_PERFUME }],
    },
    {
      id: 'ups-lbl-5',
      title: 'Luxury Serum Box Sleeves - Embossed Champagne Trim',
      imageUrl: IMG_SERUM,
      status: 'Active',
      totalVariants: 1,
      variants: [{ id: 'lbl5-v1', title: 'Set of 25 Sleeves', available: 999, price: 499, imageUrl: IMG_SERUM }],
    },
  ];
}

function createDefaultCollections() {
  return [
    {
      id: 'col-perfume-bottles',
      title: 'Perfume Bottles',
      totalProducts: 71,
      imageUrl: '',
    },
    {
      id: 'col-crimp-tool',
      title: 'Crimp Tool ( For Perfume Bottles )',
      totalProducts: 11,
      imageUrl: '',
    },
  ];
}

export const CATALOG_PRODUCT_ADDONS = [
  {
    id: 'ups-cat-gl15',
    title: '[GLD15] Champagne Mist Atomizer Bottle - 15ml',
    imageUrl: IMG_PERFUME,
    status: 'Active',
    totalVariants: 2,
    variants: [
      { id: 'gld15-v1', title: '15ml / Sample Pack of 5', available: 450, price: 145, imageUrl: IMG_PERFUME },
      { id: 'gld15-v2', title: '15ml / Pack of 20', available: 820, price: 520, imageUrl: IMG_PERFUME },
    ],
  },
  {
    id: 'ups-cat-dropper',
    title: '[DRP30] Gold Collar Pipette Glass Dropper Upgrade',
    imageUrl: IMG_SERUM,
    status: 'Active',
    totalVariants: 2,
    variants: [
      { id: 'drp-v1', title: '30ml Neck 18mm / Pack of 10', available: 640, price: 110, imageUrl: IMG_SERUM },
      { id: 'drp-v2', title: '50ml Neck 18mm / Pack of 10', available: 510, price: 125, imageUrl: IMG_SERUM },
    ],
  },
  {
    id: 'ups-cat-giftbox',
    title: '[BOX09] Velvet Rigid Gift Box for 50ml Flacon',
    imageUrl: IMG_JAR,
    status: 'Active',
    totalVariants: 1,
    variants: [
      { id: 'box-v1', title: 'Espresso + Gold / Pack of 5', available: 310, price: 375, imageUrl: IMG_JAR },
    ],
  },
];

export const CATALOG_COLLECTION_ADDONS = [
  { id: 'col-serum-droppers', title: 'Frosted Serum Droppers', totalProducts: 28, imageUrl: IMG_SERUM },
  { id: 'col-luxury-caps', title: 'Magnetic & Wooden Perfume Caps', totalProducts: 19, imageUrl: IMG_BOTTLE },
  { id: 'col-gift-boxes', title: 'Rigid Luxury Gift Boxes', totalProducts: 14, imageUrl: IMG_JAR },
];

function readList(key, fallbackFn) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return fallbackFn();
}

function writeList(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function computeTotalInventory(product) {
  return (product.variants || []).reduce((sum, v) => sum + Number(v.available || 0), 0);
}

export async function fetchUpsellProducts() {
  return { success: true, products: readList(PRODUCTS_KEY, createDefaultProducts) };
}

export async function toggleUpsellProductStatus(productId) {
  const list = readList(PRODUCTS_KEY, createDefaultProducts);
  const item = list.find((p) => p.id === productId);
  if (item) item.status = item.status === 'Active' ? 'Inactive' : 'Active';
  writeList(PRODUCTS_KEY, list);
  return { success: true, products: list };
}

export async function removeUpsellProduct(productId) {
  const list = readList(PRODUCTS_KEY, createDefaultProducts).filter((p) => p.id !== productId);
  writeList(PRODUCTS_KEY, list);
  return { success: true, products: list };
}

export async function removeUpsellVariant(productId, variantId) {
  const list = readList(PRODUCTS_KEY, createDefaultProducts);
  const item = list.find((p) => p.id === productId);
  if (item) {
    item.variants = (item.variants || []).filter((v) => v.id !== variantId);
  }
  writeList(PRODUCTS_KEY, list);
  return { success: true, products: list };
}

export async function reorderUpsellProducts(fromIndex, toIndex) {
  const list = [...readList(PRODUCTS_KEY, createDefaultProducts)];
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return { success: true, products: list };
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  writeList(PRODUCTS_KEY, list);
  return { success: true, products: list };
}

export async function addCatalogProductToUpsell(prod) {
  const list = readList(PRODUCTS_KEY, createDefaultProducts);
  if (!list.some((p) => p.id === prod.id)) {
    list.unshift(prod);
    writeList(PRODUCTS_KEY, list);
  }
  return { success: true, products: list };
}

export async function fetchUpsellCollections() {
  return { success: true, collections: readList(COLLECTIONS_KEY, createDefaultCollections) };
}

export async function addUpsellCollection(col) {
  const list = readList(COLLECTIONS_KEY, createDefaultCollections);
  if (!list.some((c) => c.id === col.id)) {
    list.push(col);
    writeList(COLLECTIONS_KEY, list);
  }
  return { success: true, collections: list };
}

export async function removeUpsellCollection(collectionId) {
  const list = readList(COLLECTIONS_KEY, createDefaultCollections).filter((c) => c.id !== collectionId);
  writeList(COLLECTIONS_KEY, list);
  return { success: true, collections: list };
}

export async function reorderUpsellCollections(fromIndex, toIndex) {
  const list = [...readList(COLLECTIONS_KEY, createDefaultCollections)];
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return { success: true, collections: list };
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  writeList(COLLECTIONS_KEY, list);
  return { success: true, collections: list };
}
