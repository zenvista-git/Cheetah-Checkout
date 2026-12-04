import { Fragment, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  Image as ImageIcon,
  MoreHorizontal,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  addCatalogProductToUpsell,
  addUpsellCollection,
  computeTotalInventory,
  fetchUpsellCollections,
  fetchUpsellProducts,
  removeUpsellCollection,
  removeUpsellProduct,
  removeUpsellVariant,
  reorderUpsellCollections,
  reorderUpsellProducts,
  toggleUpsellProductStatus,
} from '../../services/upsellApi';
import { AddUpsellCollectionModal, AddUpsellProductModal } from './UpsellModals';

export default function UpsellStudioView({ initialSubTab = 'products', onChangeSubTab }) {
  const [subTab, setSubTab] = useState(initialSubTab);
  const [products, setProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);

  const [expandedIds, setExpandedIds] = useState(() => ({}));
  const [openMenuId, setOpenMenuId] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddCollection, setShowAddCollection] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchUpsellProducts(), fetchUpsellCollections()])
      .then(([pRes, cRes]) => {
        if (active) {
          setProducts(pRes?.products || []);
          setCollections(cRes?.collections || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const switchTab = (next) => {
    setSubTab(next);
    onChangeSubTab?.(next);
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleStatus = async (id) => {
    setOpenMenuId(null);
    const res = await toggleUpsellProductStatus(id);
    if (res?.products) setProducts([...res.products]);
  };

  const handleRemoveProduct = async (id) => {
    setOpenMenuId(null);
    const res = await removeUpsellProduct(id);
    if (res?.products) setProducts([...res.products]);
  };

  const handleRemoveVariant = async (prodId, varId) => {
    const res = await removeUpsellVariant(prodId, varId);
    if (res?.products) setProducts([...res.products]);
  };

  const handleProductDrop = async (targetIdx) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    const res = await reorderUpsellProducts(dragIndex, targetIdx);
    if (res?.products) setProducts([...res.products]);
    setDragIndex(null);
  };

  const handleCollectionDrop = async (targetIdx) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    const res = await reorderUpsellCollections(dragIndex, targetIdx);
    if (res?.collections) setCollections([...res.collections]);
    setDragIndex(null);
  };

  const handleAddProduct = async (prod) => {
    const res = await addCatalogProductToUpsell(prod);
    if (res?.products) setProducts([...res.products]);
  };

  const handleAddCollection = async (col) => {
    const res = await addUpsellCollection(col);
    if (res?.collections) setCollections([...res.collections]);
  };

  const handleRemoveCollection = async (id) => {
    const res = await removeUpsellCollection(id);
    if (res?.collections) setCollections([...res.collections]);
  };

  return (
    <section className="dash-card-in rounded-[1.75rem] border border-[#CFB37F]/40 bg-white shadow-[0_1rem_2.75rem_-0.75rem_rgba(43,22,0,0.08)] overflow-hidden">
      {/* Luxury Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CFB37F]/30 bg-gradient-to-r from-[#FAF8F4] via-[#F3ECE0]/65 to-[#FAF8F4] px-6 py-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-arch text-xl sm:text-2xl font-black text-[#2B1600] tracking-tight">
              AI In-Checkout Upsells
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2B1600]/65">
              Drag to prioritize 1-tap upsell products &amp; curated Shopify collections inside checkout
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (subTab === 'products' ? setShowAddProduct(true) : setShowAddCollection(true))}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2.5 text-xs font-bold text-[#CFB37F] transition-all hover:-translate-y-0.5 hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{subTab === 'products' ? 'Add Product' : 'Add Collection'}</span>
        </button>
      </div>

      {/* Sub Tabs: Products | Collection */}
      <div className="px-5 sm:px-6 pt-5">
        <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
          {[
            { id: 'products', label: 'Products' },
            { id: 'collection', label: 'Collection' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition-all ${
                subTab === tab.id
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                  : 'text-[#2B1600]/65 hover:text-[#2B1600]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="py-12 text-center text-xs font-semibold text-[#2B1600]/60">
            Loading upsell catalog...
          </div>
        ) : subTab === 'products' ? (
          <div className="overflow-x-auto rounded-2xl border border-[#2B1600]/10">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#2B1600]/10 bg-[#FAF8F4] text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
                  <th className="py-3 pl-4 w-10" />
                  <th className="py-3 pr-4 font-bold">Product</th>
                  <th className="py-3 px-4 font-bold">Inventory</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-center">Selected Variants</th>
                  <th className="py-3 pr-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B1600]/8">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-[#2B1600]/55">
                      No upsell products configured. Click <strong>+ Add Product</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  products.map((prod, idx) => {
                    const isExpanded = Boolean(expandedIds[prod.id]);
                    const totalStock = computeTotalInventory(prod);
                    const varCount = (prod.variants || []).length;

                    return (
                      <Fragment key={prod.id}>
                        <tr
                          draggable
                          onDragStart={() => setDragIndex(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleProductDrop(idx)}
                          onClick={() => toggleExpand(prod.id)}
                          className="group cursor-pointer bg-white transition-colors hover:bg-[#FAF8F4]"
                        >
                          <td
                            className="py-3.5 pl-4 text-[#2B1600]/35 cursor-grab active:cursor-grabbing"
                            onClick={(e) => e.stopPropagation()}
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={prod.imageUrl}
                                alt={prod.title}
                                className="h-10 w-10 shrink-0 rounded-xl border border-[#2B1600]/10 object-cover bg-[#FAF8F4]"
                              />
                              <span className="font-semibold text-[#2B1600] line-clamp-1">
                                {prod.title}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#2B1600]/70 whitespace-nowrap">
                            {totalStock} in stock for {varCount} variants
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                                prod.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-stone-100 text-stone-700 border border-stone-200'
                              }`}
                            >
                              {prod.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-[#2B1600]">
                            {varCount}/{prod.totalVariants || varCount}
                          </td>
                          <td
                            className="py-3.5 pr-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="relative inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId((cur) => (cur === prod.id ? null : prod.id))
                                }
                                aria-label="Product options"
                                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 hover:border-[#CFB37F]"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleExpand(prod.id)}
                                aria-label="Toggle variants"
                                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>

                              {openMenuId === prod.id && (
                                <div className="absolute right-0 top-9 z-30 w-40 rounded-xl border border-[#CFB37F]/45 bg-white p-1.5 shadow-xl text-left text-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(prod.id)}
                                    className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                                  >
                                    <span>
                                      {prod.status === 'Active' ? 'Set Inactive' : 'Set Active'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveProduct(prod.id)}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Remove Product</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Nested Variants Accordion Table (matching Screenshot 2) */}
                        {isExpanded && (
                          <tr key={`${prod.id}-variants`}>
                            <td colSpan={6} className="bg-[#FAF8F4]/70 px-6 sm:px-12 py-4">
                              <div className="overflow-hidden rounded-xl border border-[#CFB37F]/40 bg-white">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-[#2B1600]/8 bg-[#FAF8F4] text-[0.625rem] uppercase tracking-wider text-[#2B1600]/55">
                                      <th className="py-2.5 px-4 font-bold">Variant</th>
                                      <th className="py-2.5 px-4 font-bold text-center">Available</th>
                                      <th className="py-2.5 px-4 font-bold text-center">Price</th>
                                      <th className="py-2.5 px-4 font-bold text-right">Remove</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#2B1600]/8">
                                    {(prod.variants || []).length === 0 ? (
                                      <tr>
                                        <td colSpan={4} className="py-4 text-center text-[#2B1600]/55">
                                          All variants removed from this upsell.
                                        </td>
                                      </tr>
                                    ) : (
                                      (prod.variants || []).map((variant) => (
                                        <tr
                                          key={variant.id}
                                          className="hover:bg-[#FAF8F4]/55 transition-colors"
                                        >
                                          <td className="py-2.5 px-4">
                                            <div className="flex items-center gap-3">
                                              <img
                                                src={variant.imageUrl || prod.imageUrl}
                                                alt={variant.title}
                                                className="h-8 w-8 rounded-lg border border-[#2B1600]/10 object-cover"
                                              />
                                              <span className="font-semibold text-[#2B1600]">
                                                {variant.title}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2.5 px-4 text-center font-mono text-[#2B1600]/75">
                                            {variant.available}
                                          </td>
                                          <td className="py-2.5 px-4 text-center font-mono font-bold text-[#A76F2E]">
                                            ₹{variant.price}
                                          </td>
                                          <td className="py-2.5 px-4 text-right">
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveVariant(prod.id, variant.id)}
                                              aria-label={`Remove ${variant.title}`}
                                              className="cursor-pointer rounded-lg border border-[#2B1600]/10 bg-white p-1.5 text-[#2B1600]/65 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </td>
                                        </tr>
                                      ))
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Collection Cards Grid matching Screenshot 3 */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {collections.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-10 text-center text-xs text-[#2B1600]/60">
                No collections selected yet. Click <strong>+ Add Collection</strong> to connect a Shopify collection.
              </div>
            ) : (
              collections.map((col, idx) => (
                <div
                  key={col.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleCollectionDrop(idx)}
                  className="group flex flex-col justify-between rounded-2xl border border-[#2B1600]/12 bg-white p-4 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
                >
                  <div>
                    <div className="flex items-center justify-between pb-3">
                      <span
                        title="Drag to reorder"
                        className="cursor-grab active:cursor-grabbing text-[#2B1600]/35 hover:text-[#2B1600]"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCollection(col.id)}
                        aria-label={`Remove ${col.title}`}
                        className="cursor-pointer rounded-lg p-1 text-[#2B1600]/45 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex h-32 items-center justify-center overflow-hidden rounded-xl border border-[#2B1600]/8 bg-[#FAF8F4]">
                      {col.imageUrl ? (
                        <img
                          src={col.imageUrl}
                          alt={col.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-[#A76F2E]/65">
                          <ImageIcon className="h-7 w-7" />
                          <span className="text-[0.625rem] font-semibold">Collection Cover</span>
                        </div>
                      )}
                    </div>

                    <p className="mt-3 font-arch text-sm font-black text-[#2B1600] leading-snug">
                      {col.title}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#2B1600]/8 pt-2.5 text-xs">
                    <span className="text-[#2B1600]/55 font-medium">Total Products</span>
                    <span className="font-mono font-black text-[#2B1600]">{col.totalProducts}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {showAddProduct && (
        <AddUpsellProductModal
          existingIds={products.map((p) => p.id)}
          onClose={() => setShowAddProduct(false)}
          onAdd={handleAddProduct}
        />
      )}

      {showAddCollection && (
        <AddUpsellCollectionModal
          existingIds={collections.map((c) => c.id)}
          onClose={() => setShowAddCollection(false)}
          onAdd={handleAddCollection}
        />
      )}
    </section>
  );
}
