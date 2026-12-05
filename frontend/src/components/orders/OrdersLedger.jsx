import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { fetchOrders } from '../../services/ordersApi';

const PAGE_SIZE = 10;

const SEARCH_FIELD_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'order_id', label: 'Order ID' },
  { id: 'customer', label: 'Customer' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
];

const PAYMENT_MODE_OPTIONS = [
  { id: 'UPI', label: 'UPI' },
  { id: 'CARD', label: 'CARD' },
  { id: 'NET BANKING', label: 'Net Banking' },
  { id: 'PARTIAL COD', label: 'Partial COD' },
];

const PAYMENT_STATUS_OPTIONS = [
  { id: 'Paid', label: 'Paid' },
  { id: 'RTO Shielded', label: 'RTO Shielded' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Refunded', label: 'Refunded' },
  { id: 'Cancelled', label: 'Cancelled' },
];

const FULFILLMENT_OPTIONS = [
  { id: 'Unfulfilled', label: 'Unfulfilled' },
  { id: 'Fulfilled', label: 'Fulfilled' },
];

function compactText(val) {
  return String(val || '').toLowerCase().replace(/[\s\-()]/g, '');
}

function parseRawAmount(order) {
  if (typeof order?.rawAmount === 'number') return order.rawAmount;
  const cleaned = String(order?.amount || '0').replace(/[^0-9.]/g, '');
  return Number(cleaned) || 0;
}

function applyClientFallbackFilters(rows, filters) {
  const {
    search = '',
    searchField = 'all',
    status = 'all',
    paymentMode = 'all',
    fulfillmentStatus = 'all',
    minAmount = '',
    maxAmount = '',
    fromDate = '',
    toDate = '',
    sortBy = 'created_at',
    sortDir = 'desc',
  } = filters;

  const q = search.trim().toLowerCase();
  const qCompact = compactText(q);
  const minAmt = minAmount !== '' ? Number(minAmount) : null;
  const maxAmt = maxAmount !== '' ? Number(maxAmount) : null;
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

  const filtered = rows.filter((o) => {
    if (status !== 'all') {
      const target = status.toLowerCase();
      const rowStatus = String(o.status || '').toLowerCase();
      const paidAlias = target === 'paid' && (rowStatus === 'paid' || rowStatus === 'settled');
      if (!paidAlias && rowStatus !== target) return false;
    }

    if (paymentMode !== 'all') {
      const targetMode = paymentMode.toLowerCase().trim();
      const rowMode = String(o.paymentMode || o.method || '').toLowerCase().trim();
      const codAlias = (targetMode === 'cod' || targetMode === 'partial cod') && (rowMode === 'cod' || rowMode === 'partial cod');
      if (!codAlias && rowMode !== targetMode) return false;
    }

    if (fulfillmentStatus !== 'all') {
      if (String(o.fulfillmentStatus || 'Unfulfilled').toLowerCase() !== fulfillmentStatus.toLowerCase()) {
        return false;
      }
    }

    const amt = parseRawAmount(o);
    if (minAmt !== null && !Number.isNaN(minAmt) && amt < minAmt) return false;
    if (maxAmt !== null && !Number.isNaN(maxAmt) && amt > maxAmt) return false;

    const itemIso = o.createdAtIso || o.date;
    const ms = new Date(itemIso).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && !Number.isNaN(ms) && ms < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && !Number.isNaN(ms) && ms > toMs) return false;

    if (q) {
      const checkOrderId = () =>
        String(o.orderNumber || o.id || '').toLowerCase().includes(q) ||
        compactText(o.orderNumber || o.id).includes(qCompact);
      const checkCustomer = () => String(o.customer || '').toLowerCase().includes(q);
      const checkEmail = () => String(o.email || '').toLowerCase().includes(q);
      const checkPhone = () =>
        String(o.phone || '').toLowerCase().includes(q) || compactText(o.phone).includes(qCompact);

      if (searchField === 'order_id') return checkOrderId();
      if (searchField === 'customer') return checkCustomer();
      if (searchField === 'email') return checkEmail();
      if (searchField === 'phone') return checkPhone();
      return checkOrderId() || checkCustomer() || checkEmail() || checkPhone();
    }

    return true;
  });

  const dir = sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    const aTime = new Date(sortBy === 'updated_at' ? a.updatedAtIso || a.createdAtIso || a.date : a.createdAtIso || a.date).getTime() || 0;
    const bTime = new Date(sortBy === 'updated_at' ? b.updatedAtIso || b.createdAtIso || b.date : b.createdAtIso || b.date).getTime() || 0;
    if (aTime !== bTime) return (aTime - bTime) * dir;
    return String(a.orderNumber || '').localeCompare(String(b.orderNumber || '')) * dir;
  });
}

export default function OrdersLedger({ fallbackOrders = [], dateWindow = null, onSelectOrder }) {
  const [orders, setOrders] = useState(() => fallbackOrders.slice(0, PAGE_SIZE));
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [pcdNotice, setPcdNotice] = useState('');

  // Filter & Search bar state (FlexyPe-inspired)
  const [filterBarOpen, setFilterBarOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [searchField, setSearchField] = useState('all');
  const [statusTab, setStatusTab] = useState('all');
  const [paymentMode, setPaymentMode] = useState('all');
  const [fulfillmentStatus, setFulfillmentStatus] = useState('all');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [fromDate, setFromDate] = useState(() => dateWindow?.fromDate || '');
  const [toDate, setToDate] = useState(() => dateWindow?.toDate || '');

  useEffect(() => {
    if (dateWindow?.fromDate || dateWindow?.toDate) {
      setFromDate(dateWindow.fromDate || '');
      setToDate(dateWindow.toDate || '');
      setDraftFromDate(dateWindow.fromDate || '');
      setDraftToDate(dateWindow.toDate || '');
      setPage(1);
    }
  }, [dateWindow?.fromDate, dateWindow?.toDate]);

  // Sort Popover state
  const [sortBy, setSortBy] = useState('created_at'); // 'created_at' | 'updated_at'
  const [sortDir, setSortDir] = useState('desc'); // 'desc' | 'asc'
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  // Add Filter Popover state
  const [addFilterOpen, setAddFilterOpen] = useState(false);
  const [activeFilterCategory, setActiveFilterCategory] = useState(null); // null | 'paymentMode' | 'status' | 'fulfillment' | 'amount' | 'date'
  const [draftMinAmt, setDraftMinAmt] = useState('');
  const [draftMaxAmt, setDraftMaxAmt] = useState('');
  const [draftFromDate, setDraftFromDate] = useState('');
  const [draftToDate, setDraftToDate] = useState('');

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: fallbackOrders.length,
    totalPages: Math.max(1, Math.ceil(fallbackOrders.length / PAGE_SIZE)),
    hasPrev: false,
    hasNext: fallbackOrders.length > PAGE_SIZE,
  });

  const sortMenuRef = useRef(null);
  const addFilterRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (addFilterRef.current && !addFilterRef.current.contains(e.target)) {
        setAddFilterOpen(false);
        setActiveFilterCategory(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const queryFilters = useMemo(
    () => ({
      search,
      searchField,
      status: statusTab,
      paymentMode,
      fulfillmentStatus,
      minAmount,
      maxAmount,
      fromDate,
      toDate,
      sortBy,
      sortDir,
    }),
    [search, searchField, statusTab, paymentMode, fulfillmentStatus, minAmount, maxAmount, fromDate, toDate, sortBy, sortDir]
  );

  const activeFilterCount =
    (statusTab !== 'all' ? 1 : 0) +
    (paymentMode !== 'all' ? 1 : 0) +
    (fulfillmentStatus !== 'all' ? 1 : 0) +
    (minAmount !== '' || maxAmount !== '' ? 1 : 0) +
    (fromDate || toDate ? 1 : 0);

  const hasAnyFilterOrSearch = activeFilterCount > 0 || search.trim().length > 0 || searchField !== 'all';

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1); // Always jump back to Page 1 (most recent) when filters change
  };

  const resetAllFilters = ({ collapse = false } = {}) => {
    setSearch('');
    setSearchField('all');
    setStatusTab('all');
    setPaymentMode('all');
    setFulfillmentStatus('all');
    setMinAmount('');
    setMaxAmount('');
    setFromDate('');
    setToDate('');
    setDraftMinAmt('');
    setDraftMaxAmt('');
    setDraftFromDate('');
    setDraftToDate('');
    setPage(1);
    if (collapse) setFilterBarOpen(false);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchOrders({ ...queryFilters, page, limit: PAGE_SIZE });
        if (active && res?.needsSqlMigration) {
          const local = applyClientFallbackFilters(fallbackOrders, queryFilters);
          const total = local.length;
          const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
          const safePage = Math.max(1, Math.min(totalPages, page));
          const start = (safePage - 1) * PAGE_SIZE;
          setOrders(local.slice(start, start + PAGE_SIZE));
          setPagination({
            page: safePage,
            limit: PAGE_SIZE,
            total,
            totalPages,
            hasPrev: safePage > 1,
            hasNext: safePage < totalPages,
          });
        } else if (active && Array.isArray(res?.orders)) {
          setOrders(res.orders);
          setPcdNotice(res.protectedDataPending ? res.notice || 'Shopify Protected Customer Data access required.' : '');
          if (res.pagination) setPagination(res.pagination);
        }
      } catch {
        if (active) {
          const local = applyClientFallbackFilters(fallbackOrders, queryFilters);
          setOrders(local.slice(0, PAGE_SIZE));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queryFilters, page, fallbackOrders]);

  const handleExport = async () => {
    setExporting(true);
    try {
      let rowsToExport = orders;
      const res = await fetchOrders({ ...queryFilters, page: 1, limit: 500 });
      if (res?.needsSqlMigration) {
        rowsToExport = applyClientFallbackFilters(fallbackOrders, queryFilters);
      } else if (Array.isArray(res?.orders)) {
        rowsToExport = res.orders;
      }

      const header = ['Order ID', 'Customer', 'Email', 'Phone', 'Amount', 'Payment Mode', 'Payment Status', 'Fulfillment', 'Date Created'];
      const rows = rowsToExport.map((o) => [
        o.orderNumber || o.id,
        o.customer,
        o.email || '',
        o.phone || '',
        o.amount,
        o.paymentMode || o.method,
        o.status,
        o.fulfillmentStatus || 'Unfulfilled',
        o.date,
      ]);
      const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cheetah-orders-filtered-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const startNum = pagination.total === 0 ? 0 : (pagination.page - 1) * PAGE_SIZE + 1;
  const endNum = Math.min(pagination.total, pagination.page * PAGE_SIZE);

  const pageNumbers = [];
  const half = 2;
  let startP = Math.max(1, pagination.page - half);
  let endP = Math.min(pagination.totalPages, startP + 4);
  if (endP - startP < 4) startP = Math.max(1, endP - 4);
  for (let p = startP; p <= endP; p++) pageNumbers.push(p);

  const dateColLabel = sortBy === 'updated_at' ? 'Date Updated' : 'Date Created';
  const dateColArrow = sortDir === 'asc' ? '↑' : '↓';

  return (
    <section className="dash-card-in rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] space-y-4">
      {pcdNotice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">
          {pcdNotice}
        </div>
      )}
      {/* Row 1: Quick Status Tabs + Search/Filter/Sort Triggers + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'Paid', label: 'Paid' },
            { id: 'RTO Shielded', label: 'RTO Shielded' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleFilterChange(setStatusTab)(tab.id)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                statusTab === tab.id
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                  : 'text-[#2B1600]/65 hover:text-[#2B1600]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!filterBarOpen && (
            <button
              type="button"
              onClick={() => setFilterBarOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] hover:bg-white"
            >
              <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
              <span>Search &amp; Filter</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#2B1600] px-1 text-[0.625rem] font-bold text-[#CFB37F]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}

          {/* Sort Popover Trigger */}
          <div className="relative" ref={sortMenuRef}>
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              title="Sort orders"
              aria-label="Sort orders"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                sortMenuOpen
                  ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F]'
                  : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600] hover:border-[#CFB37F] hover:bg-white'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {sortBy === 'updated_at' ? 'Updated' : 'Created'} ({sortDir === 'asc' ? 'Oldest' : 'Newest'})
              </span>
            </button>

            {sortMenuOpen && (
              <div className="absolute right-0 top-11 z-40 w-48 rounded-2xl border border-[#2B1600]/12 bg-white p-2 shadow-[0_1rem_2.5rem_rgba(43,22,0,0.14)] text-xs">
                <div className="space-y-0.5 pb-2 border-b border-[#2B1600]/10">
                  {[
                    { id: 'created_at', label: 'Created at date' },
                    { id: 'updated_at', label: 'Updated at date' },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      onClick={() => {
                        handleFilterChange(setSortBy)(opt.id);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          sortBy === opt.id ? 'border-[#2B1600]' : 'border-[#2B1600]/30'
                        }`}
                      >
                        {sortBy === opt.id && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
                      </span>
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
                        handleFilterChange(setSortDir)(opt.id);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          sortDir === opt.id ? 'border-[#2B1600]' : 'border-[#2B1600]/30'
                        }`}
                      >
                        {sortDir === opt.id && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
                      </span>
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export'}</span>
          </button>
        </div>
      </div>

      {/* Row 2 & 3: FlexyPe-style Search Bar (with Field Scope Dropdown + Cancel) + Add Filter Chips */}
      {filterBarOpen && (
        <div className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box + Right-Side Search Field Selector ("All") */}
            <div className="flex flex-1 min-w-[15rem] items-center rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 text-xs focus-within:border-[#CFB37F] focus-within:ring-2 focus-within:ring-[#CFB37F]/25">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#A76F2E]" />
              <input
                type="text"
                value={search}
                onChange={(e) => handleFilterChange(setSearch)(e.target.value)}
                placeholder={
                  searchField === 'all'
                    ? 'Search #ID, customer, email, or phone...'
                    : `Search by ${SEARCH_FIELD_OPTIONS.find((f) => f.id === searchField)?.label}...`
                }
                className="ml-2 flex-1 bg-transparent py-1 text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleFilterChange(setSearch)('')}
                  aria-label="Clear search"
                  className="mr-1.5 cursor-pointer rounded-full p-0.5 text-[#2B1600]/40 hover:bg-[#FAF8F4] hover:text-[#2B1600]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <div className="flex items-center border-l border-[#2B1600]/12 pl-2.5">
                <select
                  value={searchField}
                  onChange={(e) => handleFilterChange(setSearchField)(e.target.value)}
                  aria-label="Select search field"
                  className="cursor-pointer bg-transparent font-bold text-[#2B1600] outline-none pr-1"
                >
                  {SEARCH_FIELD_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => resetAllFilters({ collapse: !hasAnyFilterOrSearch })}
              className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600]/80 transition-colors hover:border-[#2B1600]/30 hover:text-[#2B1600]"
            >
              {hasAnyFilterOrSearch ? 'Cancel' : 'Hide'}
            </button>
          </div>

          {/* Add Filter + Active Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative" ref={addFilterRef}>
              <button
                type="button"
                onClick={() => {
                  setAddFilterOpen((v) => !v);
                  setActiveFilterCategory(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 text-xs font-bold text-[#2B1600] transition-all hover:border-[#CFB37F]"
              >
                <Filter className="h-3 w-3 text-[#A76F2E]" />
                <span>Add Filter</span>
                <Plus className="h-3 w-3 text-[#A76F2E]" />
              </button>

              {addFilterOpen && (
                <div className="absolute left-0 top-9 z-40 w-64 rounded-2xl border border-[#2B1600]/12 bg-white p-2 shadow-[0_1rem_2.5rem_rgba(43,22,0,0.14)] text-xs">
                  {!activeFilterCategory ? (
                    <div className="space-y-0.5">
                      <p className="px-2.5 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-[#2B1600]/45">
                        Filter Orders By
                      </p>
                      {[
                        { id: 'paymentMode', label: 'Payment Mode' },
                        { id: 'status', label: 'Payment Status' },
                        { id: 'fulfillment', label: 'Fulfillment Status' },
                        { id: 'amount', label: 'Amount Range (₹)' },
                        { id: 'date', label: 'Date Range' },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            if (cat.id === 'amount') {
                              setDraftMinAmt(minAmount);
                              setDraftMaxAmt(maxAmount);
                            }
                            if (cat.id === 'date') {
                              setDraftFromDate(fromDate);
                              setDraftToDate(toDate);
                            }
                            setActiveFilterCategory(cat.id);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                        >
                          <span>{cat.label}</span>
                          <ChevronDown className="h-3.5 w-3.5 -rotate-90 text-[#2B1600]/40" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2 p-1">
                      <button
                        type="button"
                        onClick={() => setActiveFilterCategory(null)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[0.6875rem] font-bold text-[#A76F2E] hover:underline"
                      >
                        <ChevronLeft className="h-3 w-3" />
                        <span>Back to filters</span>
                      </button>

                      {activeFilterCategory === 'paymentMode' && (
                        <div className="space-y-0.5">
                          {PAYMENT_MODE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                handleFilterChange(setPaymentMode)(opt.id);
                                setAddFilterOpen(false);
                                setActiveFilterCategory(null);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                                paymentMode === opt.id
                                  ? 'bg-[#2B1600] text-[#CFB37F]'
                                  : 'text-[#2B1600] hover:bg-[#FAF8F4]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {paymentMode === opt.id && <Check className="h-3.5 w-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeFilterCategory === 'status' && (
                        <div className="space-y-0.5">
                          {PAYMENT_STATUS_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                handleFilterChange(setStatusTab)(opt.id);
                                setAddFilterOpen(false);
                                setActiveFilterCategory(null);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                                statusTab === opt.id
                                  ? 'bg-[#2B1600] text-[#CFB37F]'
                                  : 'text-[#2B1600] hover:bg-[#FAF8F4]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {statusTab === opt.id && <Check className="h-3.5 w-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeFilterCategory === 'fulfillment' && (
                        <div className="space-y-0.5">
                          {FULFILLMENT_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                handleFilterChange(setFulfillmentStatus)(opt.id);
                                setAddFilterOpen(false);
                                setActiveFilterCategory(null);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                                fulfillmentStatus === opt.id
                                  ? 'bg-[#2B1600] text-[#CFB37F]'
                                  : 'text-[#2B1600] hover:bg-[#FAF8F4]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {fulfillmentStatus === opt.id && <Check className="h-3.5 w-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeFilterCategory === 'amount' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min="0"
                              placeholder="Min ₹"
                              value={draftMinAmt}
                              onChange={(e) => setDraftMinAmt(e.target.value)}
                              className="w-full rounded-lg border border-[#2B1600]/15 px-2.5 py-1.5 text-xs outline-none focus:border-[#CFB37F]"
                            />
                            <input
                              type="number"
                              min="0"
                              placeholder="Max ₹"
                              value={draftMaxAmt}
                              onChange={(e) => setDraftMaxAmt(e.target.value)}
                              className="w-full rounded-lg border border-[#2B1600]/15 px-2.5 py-1.5 text-xs outline-none focus:border-[#CFB37F]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMinAmount(draftMinAmt);
                              setMaxAmount(draftMaxAmt);
                              setPage(1);
                              setAddFilterOpen(false);
                              setActiveFilterCategory(null);
                            }}
                            className="w-full cursor-pointer rounded-lg bg-[#2B1600] py-1.5 font-bold text-[#CFB37F]"
                          >
                            Apply Amount Filter
                          </button>
                        </div>
                      )}

                      {activeFilterCategory === 'date' && (
                        <div className="space-y-2">
                          <div className="space-y-1.5">
                            <label className="block text-[0.6875rem] font-semibold text-[#2B1600]/65">
                              From
                              <input
                                type="date"
                                value={draftFromDate}
                                onChange={(e) => setDraftFromDate(e.target.value)}
                                className="mt-0.5 w-full rounded-lg border border-[#2B1600]/15 px-2.5 py-1.5 text-xs outline-none focus:border-[#CFB37F]"
                              />
                            </label>
                            <label className="block text-[0.6875rem] font-semibold text-[#2B1600]/65">
                              To
                              <input
                                type="date"
                                value={draftToDate}
                                onChange={(e) => setDraftToDate(e.target.value)}
                                className="mt-0.5 w-full rounded-lg border border-[#2B1600]/15 px-2.5 py-1.5 text-xs outline-none focus:border-[#CFB37F]"
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setFromDate(draftFromDate);
                              setToDate(draftToDate);
                              setPage(1);
                              setAddFilterOpen(false);
                              setActiveFilterCategory(null);
                            }}
                            className="w-full cursor-pointer rounded-lg bg-[#2B1600] py-1.5 font-bold text-[#CFB37F]"
                          >
                            Apply Date Range
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Removable Filter Chips */}
            {statusTab !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>Status: {statusTab}</span>
                <button
                  type="button"
                  onClick={() => handleFilterChange(setStatusTab)('all')}
                  aria-label="Remove status filter"
                  className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {paymentMode !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>Mode: {paymentMode}</span>
                <button
                  type="button"
                  onClick={() => handleFilterChange(setPaymentMode)('all')}
                  aria-label="Remove payment mode filter"
                  className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {fulfillmentStatus !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>Fulfillment: {fulfillmentStatus}</span>
                <button
                  type="button"
                  onClick={() => handleFilterChange(setFulfillmentStatus)('all')}
                  aria-label="Remove fulfillment filter"
                  className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {(minAmount !== '' || maxAmount !== '') && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>
                  Amount: {minAmount !== '' ? `₹${minAmount}` : '₹0'} – {maxAmount !== '' ? `₹${maxAmount}` : '∞'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMinAmount('');
                    setMaxAmount('');
                    setPage(1);
                  }}
                  aria-label="Remove amount filter"
                  className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {(fromDate || toDate) && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>
                  Date: {fromDate || '...'} → {toDate || '...'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setPage(1);
                  }}
                  aria-label="Remove date range filter"
                  className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Orders Table: Fixed 10 per page */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
              <th className="pb-3 font-bold">Order ID</th>
              <th className="pb-3 font-bold">Customer</th>
              <th className="pb-3 font-bold">Email</th>
              <th className="pb-3 font-bold">Phone</th>
              <th className="pb-3 font-bold">Amount</th>
              <th className="pb-3 font-bold">Payment Mode</th>
              <th className="pb-3 font-bold">Payment Status</th>
              <th
                onClick={() => handleFilterChange(setSortDir)(sortDir === 'desc' ? 'asc' : 'desc')}
                title="Click to toggle sort direction"
                className="cursor-pointer select-none pb-3 font-bold text-right hover:text-[#2B1600]"
              >
                {dateColLabel} {dateColArrow}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B1600]/8">
            {loading && !orders.length ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-[#2B1600]/60">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#A76F2E]" />
                    Loading latest orders...
                  </span>
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-[#2B1600]/60">
                  No matching orders found.{' '}
                  {hasAnyFilterOrSearch && (
                    <button
                      type="button"
                      onClick={() => resetAllFilters()}
                      className="ml-1 cursor-pointer font-bold text-[#A76F2E] underline"
                    >
                      Clear filters
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              orders.map((o) => {
                const orderKey = o.id || o.orderNumber;
                const isPaid = o.status === 'Paid' || o.status === 'Settled';
                return (
                  <tr
                    key={orderKey}
                    onClick={() => onSelectOrder(orderKey, o)}
                    className="group cursor-pointer transition-colors hover:bg-[#FAF8F4]"
                  >
                    <td className="py-3.5 font-mono font-bold text-[#0284C7] group-hover:underline">
                      {o.orderNumber || o.id}
                    </td>
                    <td className="py-3.5 font-semibold text-[#2B1600]">{o.customer}</td>
                    <td className="py-3.5 text-[#2B1600]/75">{o.email || '—'}</td>
                    <td className="py-3.5 font-mono text-xs text-[#2B1600]/75">{o.phone}</td>
                    <td className="py-3.5 font-mono font-bold text-[#2B1600]">{o.amount}</td>
                    <td className="py-3.5 font-mono text-xs font-bold text-[#2B1600]/75">
                      {o.paymentMode || 'UPI'}
                    </td>
                    <td className="py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-mono text-xs text-[#2B1600]/65">
                      {sortBy === 'updated_at' ? o.updatedAt || o.date : o.date}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom 10-Per-Page Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2B1600]/8 pt-4 text-xs">
        <div className="flex items-center gap-2 text-[#2B1600]/65 font-medium">
          <span>
            Showing <strong className="font-mono text-[#2B1600]">{startNum}–{endNum}</strong> of{' '}
            <strong className="font-mono text-[#2B1600]">{pagination.total}</strong> recent orders
          </span>
          {pagination.page > 1 && (
            <button
              type="button"
              onClick={() => setPage(1)}
              className="cursor-pointer rounded-full bg-[#FAF8F4] border border-[#CFB37F]/50 px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#A76F2E] hover:bg-[#2B1600] hover:text-[#CFB37F] transition-colors"
            >
              Jump to Latest
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!pagination.hasPrev || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>

          {pageNumbers.map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(pNum)}
              className={`h-8 min-w-[2rem] cursor-pointer rounded-xl px-2 font-mono font-bold transition-all ${
                pNum === pagination.page
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border border-[#2B1600]/10 bg-white text-[#2B1600]/75 hover:border-[#CFB37F] hover:text-[#2B1600]'
              }`}
            >
              {pNum}
            </button>
          ))}

          <button
            type="button"
            disabled={!pagination.hasNext || loading}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
