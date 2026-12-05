import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Filter,
  Percent,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  bulkUpdateCoupons,
  deleteCoupon,
  fetchCoupons,
  formatCouponDate,
  formatCouponMoney,
  toggleCouponField,
} from '../../services/couponsApi';
import CouponDetailsDrawer from './CouponDetailsDrawer';
import CouponWizardModal from './CouponWizardModal';

export default function CouponsLedger({ dateWindow = null }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [filterByHeaderDate, setFilterByHeaderDate] = useState(false);

  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'active' | 'inactive' | 'visible'
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [discountType, setDiscountType] = useState('all'); // 'all' | 'percentage' | 'fixed'
  const [source, setSource] = useState('all'); // 'all' | 'Shopify' | 'Cheetah'
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);

  const [sortBy, setSortBy] = useState('created_at'); // 'created_at' | 'code' | 'orders' | 'netSales'
  const [sortDir, setSortDir] = useState('desc');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
  });

  const [selectedIds, setSelectedIds] = useState([]);
  const [detailCoupon, setDetailCoupon] = useState(null);
  const [wizardCoupon, setWizardCoupon] = useState(null); // null = closed, {} = new, coupon obj = edit

  const filterRef = useRef(null);
  const sortRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterMenuOpen(false);
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const queryParams = useMemo(
    () => ({
      search,
      statusTab,
      discountType,
      source,
      fromDate: filterByHeaderDate ? dateWindow?.fromDate || '' : '',
      toDate: filterByHeaderDate ? dateWindow?.toDate || '' : '',
      sortBy,
      sortDir,
      page,
      limit: rowsPerPage,
    }),
    [search, statusTab, discountType, source, filterByHeaderDate, dateWindow?.fromDate, dateWindow?.toDate, sortBy, sortDir, page, rowsPerPage]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchCoupons(queryParams)
      .then((res) => {
        if (active && Array.isArray(res?.coupons)) {
          setCoupons(res.coupons);
          if (res.pagination) setPagination(res.pagination);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryParams, refreshTick]);

  const reload = () => setRefreshTick((t) => t + 1);

  const allSelectedOnPage =
    coupons.length > 0 && coupons.every((c) => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (allSelectedOnPage) {
      setSelectedIds([]);
    } else {
      setSelectedIds(coupons.map((c) => c.id));
    }
  };

  const toggleRowSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleField = async (e, couponId, field) => {
    e.stopPropagation();
    const targetCoupon = coupons.find((c) => c.id === couponId);
    if (!targetCoupon) return;
    const prevValue = Boolean(targetCoupon[field]);
    const optimisticNext = !prevValue;

    setCoupons((prev) =>
      prev.map((c) => (c.id === couponId ? { ...c, [field]: optimisticNext } : c))
    );

    try {
      const res = await toggleCouponField(couponId, field);
      const serverVal =
        field === 'visibleInCheckout' && res?.visibleInCheckout !== undefined
          ? Boolean(res.visibleInCheckout)
          : field === 'active' && res?.active !== undefined
          ? Boolean(res.active)
          : optimisticNext;
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? { ...c, [field]: serverVal } : c))
      );
    } catch {
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? { ...c, [field]: prevValue } : c))
      );
    }
  };

  const handleDelete = async (e, couponId) => {
    e.stopPropagation();
    await deleteCoupon(couponId);
    setSelectedIds((prev) => prev.filter((x) => x !== couponId));
    reload();
  };

  const handleBulk = async (action) => {
    if (!selectedIds.length) return;
    await bulkUpdateCoupons(selectedIds, action);
    setSelectedIds([]);
    reload();
  };

  const toggleColumnSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'code' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const startNum = pagination.total === 0 ? 0 : (pagination.page - 1) * rowsPerPage + 1;
  const endNum = Math.min(pagination.total, pagination.page * rowsPerPage);

  return (
    <section className="dash-card-in rounded-[1.75rem] border border-[#CFB37F]/40 bg-white shadow-[0_1rem_2.75rem_-0.75rem_rgba(43,22,0,0.08)] overflow-hidden">
      {/* Luxury Editorial Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CFB37F]/30 bg-gradient-to-r from-[#FAF8F4] via-[#F3ECE0]/65 to-[#FAF8F4] px-6 py-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]">
            <Percent className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-arch text-xl sm:text-2xl font-black text-[#2B1600] tracking-tight">
              Coupons &amp; Discounts
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2B1600]/65">
              Manage Shopify-synced codes, automatic discounts &amp; 1-Click Checkout visibility
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setWizardCoupon({})}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2.5 text-xs font-bold text-[#CFB37F] transition-all hover:-translate-y-0.5 hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Coupon</span>
        </button>
      </div>

      {/* Toolbar: Tabs + Bulk Actions + Search / Filter / Sort */}
      <div className="px-5 sm:px-6 pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'inactive', label: 'Inactive' },
                { id: 'visible', label: 'Drawer Visible' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.id);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                    statusTab === tab.id
                      ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                      : 'text-[#2B1600]/65 hover:text-[#2B1600]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setFilterByHeaderDate((v) => !v);
                setPage(1);
              }}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                filterByHeaderDate
                  ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F]'
                  : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600]/70 hover:border-[#CFB37F]'
              }`}
            >
              {filterByHeaderDate ? `Date: ${dateWindow?.label || 'Active'}` : 'All Dates'}
            </button>

            {selectedIds.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#2B1600]">
                <span>{selectedIds.length} selected</span>
                <button
                  type="button"
                  onClick={() => handleBulk('activate')}
                  className="cursor-pointer rounded-md bg-emerald-100 px-2 py-0.5 text-[0.6875rem] text-emerald-800 hover:bg-emerald-200"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => handleBulk('deactivate')}
                  className="cursor-pointer rounded-md bg-amber-100 px-2 py-0.5 text-[0.6875rem] text-amber-800 hover:bg-amber-200"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={() => handleBulk('delete')}
                  className="cursor-pointer rounded-md bg-rose-100 px-2 py-0.5 text-[0.6875rem] text-rose-700 hover:bg-rose-200"
                >
                  Delete
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showSearch ? (
              <div className="flex items-center rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1.5 text-xs">
                <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search coupon code..."
                  className="ml-2 w-40 bg-transparent font-mono font-bold uppercase text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setShowSearch(false);
                    setPage(1);
                  }}
                  className="ml-1 cursor-pointer text-[#2B1600]/50 hover:text-[#2B1600]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSearch(true)}
                title="Search coupons"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F] hover:bg-white"
              >
                <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
                <span className="hidden sm:inline">Search</span>
              </button>
            )}

            {/* Filter Popover */}
            <div className="relative" ref={filterRef}>
              <button
                type="button"
                onClick={() => setFilterMenuOpen((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                  discountType !== 'all' || source !== 'all'
                    ? 'border-[#CFB37F] bg-[#2B1600] text-[#CFB37F]'
                    : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600] hover:border-[#CFB37F] hover:bg-white'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Filter</span>
              </button>

              {filterMenuOpen && (
                <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl border border-[#CFB37F]/45 bg-white p-3 shadow-xl text-xs space-y-3">
                  <div>
                    <p className="text-[0.625rem] font-bold uppercase text-[#A76F2E]">Discount Type</p>
                    <select
                      value={discountType}
                      onChange={(e) => {
                        setDiscountType(e.target.value);
                        setPage(1);
                      }}
                      className="mt-1 w-full rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4] px-2.5 py-1.5 font-semibold text-[#2B1600] outline-none"
                    >
                      <option value="all">All Types</option>
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <p className="text-[0.625rem] font-bold uppercase text-[#A76F2E]">Source</p>
                    <select
                      value={source}
                      onChange={(e) => {
                        setSource(e.target.value);
                        setPage(1);
                      }}
                      className="mt-1 w-full rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4] px-2.5 py-1.5 font-semibold text-[#2B1600] outline-none"
                    >
                      <option value="all">All Sources</option>
                      <option value="Shopify">Shopify</option>
                      <option value="Cheetah">CheetahCheckout</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Sort Popover */}
            <div className="relative" ref={sortRef}>
              <button
                type="button"
                onClick={() => setSortMenuOpen((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F] hover:bg-white"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-[#A76F2E]" />
                <span className="hidden sm:inline">Sort</span>
              </button>

              {sortMenuOpen && (
                <div className="absolute right-0 top-11 z-30 w-48 rounded-2xl border border-[#CFB37F]/45 bg-white p-2 shadow-xl text-xs">
                  <div className="space-y-0.5 pb-2 border-b border-[#2B1600]/10">
                    {[
                      { id: 'created_at', label: 'Created at date' },
                      { id: 'code', label: 'Coupon code' },
                      { id: 'orders', label: 'Orders count' },
                      { id: 'netSales', label: 'Net sales' },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        onClick={() => {
                          setSortBy(opt.id);
                          setPage(1);
                        }}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                      >
                        <span className={`h-2.5 w-2.5 rounded-full border ${sortBy === opt.id ? 'bg-[#2B1600] border-[#2B1600]' : 'border-[#2B1600]/30'}`} />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="space-y-0.5 pt-2">
                    {[
                      { id: 'asc', label: 'Ascending' },
                      { id: 'desc', label: 'Descending' },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        onClick={() => {
                          setSortDir(opt.id);
                          setPage(1);
                        }}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                      >
                        <span className={`h-2.5 w-2.5 rounded-full border ${sortDir === opt.id ? 'bg-[#2B1600] border-[#2B1600]' : 'border-[#2B1600]/30'}`} />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Coupons Table */}
      <div className="p-5 sm:p-6 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
              <th className="pb-3 pr-2 w-8">
                <input
                  type="checkbox"
                  checked={allSelectedOnPage}
                  onChange={toggleSelectAll}
                  aria-label="Select all coupons"
                  className="h-4 w-4 cursor-pointer rounded accent-[#2B1600]"
                />
              </th>
              <th
                onClick={() => toggleColumnSort('code')}
                className="cursor-pointer select-none pb-3 font-bold hover:text-[#2B1600]"
              >
                Code {sortBy === 'code' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
              </th>
              <th className="pb-3 font-bold">Orders</th>
              <th className="pb-3 font-bold">Gross Sales</th>
              <th className="pb-3 font-bold">Discount Amount</th>
              <th className="pb-3 font-bold">Net Sales</th>
              <th
                onClick={() => toggleColumnSort('created_at')}
                className="cursor-pointer select-none pb-3 font-bold hover:text-[#2B1600]"
              >
                Date Created {sortBy === 'created_at' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
              </th>
              <th className="pb-3 font-bold text-center">Visibility</th>
              <th className="pb-3 font-bold text-center">Active</th>
              <th className="pb-3 font-bold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B1600]/8">
            {loading && coupons.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-xs font-semibold text-[#2B1600]/60">
                  Loading coupons...
                </td>
              </tr>
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-xs font-semibold text-[#2B1600]/60">
                  No coupons found matching your filters.
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setDetailCoupon(c)}
                  className="group cursor-pointer transition-colors hover:bg-[#FAF8F4]"
                >
                  <td className="py-3.5 pr-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(c.id)}
                      onChange={() => toggleRowSelect(c.id)}
                      aria-label={`Select ${c.code}`}
                      className="h-4 w-4 cursor-pointer rounded accent-[#2B1600]"
                    />
                  </td>
                  <td className="py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs sm:text-sm font-black text-[#2B1600] group-hover:text-[#A76F2E]">
                        {c.code}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#CFB37F]/50 bg-[#FAF8F4] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                        <ShoppingBag className="h-2.5 w-2.5" />
                        {c.source || 'Shopify'}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 font-mono font-semibold text-[#2B1600]">{c.orders}</td>
                  <td className="py-3.5 font-mono text-[#2B1600]/80">{formatCouponMoney(c.grossSales)}</td>
                  <td className="py-3.5 font-mono text-[#A76F2E] font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{formatCouponMoney(c.discountAmount)}</span>
                      {c.discountLabel && (
                        <span className="rounded-md border border-[#CFB37F]/45 bg-[#FAF8F4] px-1.5 py-0.5 text-[0.625rem] font-bold text-[#2B1600]">
                          {c.discountLabel}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 font-mono font-bold text-[#2B1600]">
                    {formatCouponMoney(c.netSales)}
                  </td>
                  <td className="py-3.5 font-mono text-xs text-[#2B1600]/65">
                    {formatCouponDate(c.createdAtIso)}
                  </td>
                  <td className="py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={Boolean(c.visibleInCheckout)}
                      onClick={(e) => handleToggleField(e, c.id, 'visibleInCheckout')}
                      title={c.visibleInCheckout ? 'Visible in 1-Click Checkout Drawer' : 'Click to show in 1-Click Checkout Drawer'}
                      className={`inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-md border transition-all duration-150 ease-out active:scale-90 ${
                        c.visibleInCheckout
                          ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F] shadow-xs'
                          : 'border-[#2B1600]/25 bg-white text-transparent hover:border-[#CFB37F]'
                      }`}
                    >
                      <Check className={`h-3.5 w-3.5 transition-transform duration-150 ${c.visibleInCheckout ? 'scale-100' : 'scale-0'}`} />
                    </button>
                  </td>
                  <td className="py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(c.active)}
                      onClick={(e) => handleToggleField(e, c.id, 'active')}
                      className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${
                        c.active ? 'bg-[#2B1600]' : 'bg-[#2B1600]/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          c.active ? 'translate-x-4.5 bg-[#CFB37F]' : 'translate-x-1 bg-white'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWizardCoupon(c)}
                        aria-label={`Edit ${c.code}`}
                        className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 transition-all hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, c.id)}
                        aria-label={`Delete ${c.code}`}
                        className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 transition-all hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Footer Pagination */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B1600]/8 pt-4 text-xs">
          <div className="flex items-center gap-2 text-[#2B1600]/65 font-medium">
            <span>Rows per page</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="cursor-pointer rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4] px-2 py-1 font-mono font-bold text-[#2B1600] outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
            </select>
            <span className="ml-2">
              <strong className="font-mono text-[#2B1600]">{startNum}–{endNum}</strong> of{' '}
              <strong className="font-mono text-[#2B1600]">{pagination.total}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!pagination.hasPrev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 font-bold text-[#2B1600] hover:border-[#CFB37F] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={!pagination.hasNext}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 font-bold text-[#2B1600] hover:border-[#CFB37F] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Coupon Details Slide-Over Drawer */}
      {detailCoupon && (
        <CouponDetailsDrawer
          coupon={detailCoupon}
          onClose={() => setDetailCoupon(null)}
          onEdit={(cpn) => {
            setDetailCoupon(null);
            setWizardCoupon(cpn);
          }}
        />
      )}

      {/* 5-Step Create / Edit Coupon Wizard Modal */}
      {wizardCoupon !== null && (
        <CouponWizardModal
          coupon={wizardCoupon}
          onClose={() => setWizardCoupon(null)}
          onSaved={() => {
            setWizardCoupon(null);
            reload();
          }}
        />
      )}
    </section>
  );
}
