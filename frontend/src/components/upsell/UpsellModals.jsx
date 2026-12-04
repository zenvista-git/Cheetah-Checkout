import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FolderPlus, Package, Plus, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { fetchUpsellCatalog } from '../../services/upsellApi';

export function AddUpsellProductModal({ existingIds = [], onClose, onAdd }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [shopifyConnected, setShopifyConnected] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchUpsellCatalog(query.trim())
      .then((res) => {
        if (active) {
          setShopifyConnected(Boolean(res?.shopifyConnected ?? true));
          setProducts(res?.products || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#CFB37F]" />
            <h3 className="font-arch text-lg font-black text-[#CFB37F]">Add Shopify Upsell Product</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#CFB37F]/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#2B1600]/10 bg-white px-5 py-3">
          <div className="flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2">
            <Search className="h-4 w-4 text-[#A76F2E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Shopify products..."
              className="ml-2 w-full bg-transparent text-xs sm:text-sm text-[#2B1600] outline-none"
            />
          </div>
        </div>

        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto bg-[#FAF8F4]/40">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-[#2B1600]/60">
              <RefreshCw className="h-4 w-4 animate-spin text-[#A76F2E]" />
              <span>Loading Shopify catalog...</span>
            </div>
          ) : !shopifyConnected ? (
            <p className="py-8 text-center text-xs font-bold text-[#2B1600]/65">
              Connect your Shopify store in Settings to browse live products.
            </p>
          ) : products.length === 0 ? (
            <p className="py-8 text-center text-xs font-bold text-[#2B1600]/65">
              No matching products found on your Shopify store.
            </p>
          ) : (
            products.map((prod) => {
              const added = existingIds.includes(prod.id);
              return (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-white p-3.5"
                >
                  <div className="flex items-center gap-3">
                    {prod.imageUrl ? (
                      <img
                        src={prod.imageUrl}
                        alt={prod.title}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#2B1600]/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] text-[#A76F2E]">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#2B1600]">{prod.title}</p>
                      <p className="font-mono text-[0.6875rem] text-[#A76F2E]">
                        {prod.variants?.length || 0} variants • From ₹{prod.variants?.[0]?.price || 0}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={added}
                    onClick={() => onAdd(prod)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      added
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default'
                        : 'cursor-pointer bg-[#2B1600] text-[#CFB37F] hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                    }`}
                  >
                    {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>{added ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function AddUpsellCollectionModal({ existingIds = [], onClose, onAdd }) {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shopifyConnected, setShopifyConnected] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchUpsellCatalog()
      .then((res) => {
        if (active) {
          setShopifyConnected(Boolean(res?.shopifyConnected ?? true));
          setCollections(res?.collections || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="h-4 w-4 text-[#CFB37F]" />
            <h3 className="font-arch text-lg font-black text-[#CFB37F]">Add Shopify Collection</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#CFB37F]/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto bg-[#FAF8F4]/40">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-[#2B1600]/60">
              <RefreshCw className="h-4 w-4 animate-spin text-[#A76F2E]" />
              <span>Loading Shopify collections...</span>
            </div>
          ) : !shopifyConnected ? (
            <p className="py-8 text-center text-xs font-bold text-[#2B1600]/65">
              Connect your Shopify store in Settings to browse live collections.
            </p>
          ) : collections.length === 0 ? (
            <p className="py-8 text-center text-xs font-bold text-[#2B1600]/65">
              No collections found on your Shopify store.
            </p>
          ) : (
            collections.map((col) => {
              const added = existingIds.includes(col.id);
              return (
                <div
                  key={col.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-white p-3.5"
                >
                  <div className="flex items-center gap-3">
                    {col.imageUrl ? (
                      <img
                        src={col.imageUrl}
                        alt={col.title}
                        className="h-11 w-11 shrink-0 rounded-xl border border-[#2B1600]/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] text-[#A76F2E]">
                        <FolderPlus className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#2B1600]">{col.title}</p>
                      <p className="font-mono text-[0.6875rem] text-[#2B1600]/55">
                        {col.totalProducts} Products
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={added}
                    onClick={() => onAdd(col)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      added
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default'
                        : 'cursor-pointer bg-[#2B1600] text-[#CFB37F] hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                    }`}
                  >
                    {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>{added ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
