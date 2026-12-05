import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { fetchAbandonedCheckouts } from '../../services/abandonedApi';

const PAGE_SIZE = 10;

const SEARCH_FIELD_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'checkout_id', label: 'Checkout ID' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'customer', label: 'Customer' },
];

const SESSION_STATE_OPTIONS = [
  { id: 'Payment Page', label: 'Payment Page' },
  { id: 'Payment Initiated', label: 'Payment Initiated' },
  { id: 'Payment Failed', label: 'Payment Failed' },
  { id: 'Login Completed', label: 'Login Completed' },
  { id: 'Address Added', label: 'Address Added' },
];

export function getSessionStateStyle(state) {
  switch (state) {
    case 'Payment Failed':
      return {
        cls: 'bg-rose-100/90 text-rose-800 border border-rose-200',
        Icon: CreditCard,
      };
    case 'Payment Initiated':
      return {
        cls: 'bg-emerald-100/90 text-emerald-800 border border-emerald-200',
        Icon: CreditCard,
      };
    case 'Login Completed':
      return {
        cls: 'bg-stone-100 text-stone-700 border border-stone-200',
        Icon: Clock,
      };
    case 'Address Added':
      return {
        cls: 'bg-sky-100/90 text-sky-800 border border-sky-200',
        Icon: MapPin,
      };
    case 'Payment Page':
    default:
      return {
        cls: 'bg-amber-100/90 text-amber-900 border border-amber-200',
        Icon: Wallet,
      };
  }
}

export default function AbandonedLedger({ dateWindow = null, onSelectCheckout }) {
  const [checkouts, setCheckouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [filterBarOpen, setFilterBarOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [searchField, setSearchField] = useState('all');
  const [sessionState, setSessionState] = useState('all');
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

  const [sortBy, setSortBy] = useState('created_at'); // 'created_at' | 'updated_at' | 'amount'
  const [sortDir, setSortDir] = useState('desc');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [addFilterOpen, setAddFilterOpen] = useState(false);
  const [activeFilterCategory, setActiveFilterCategory] = useState(null);
  const [draftMinAmt, setDraftMinAmt] = useState('');
  const [draftMaxAmt, setDraftMaxAmt] = useState('');
  const [draftFromDate, setDraftFromDate] = useState('');
  const [draftToDate, setDraftToDate] = useState('');

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
  });

  const sortMenuRef = useRef(null);
  const addFilterRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (addFilterRef.current && !addFilterRef.current.contains(e.target)) {
        setAddFilterOpen(false);
        setActiveFilterCategory(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const queryFilters = useMemo(
    () => ({
      search,
      searchField,
      sessionState,
      minAmount,
      maxAmount,
      fromDate,
      toDate,
      sortBy,
      sortDir,
    }),
    [search, searchField, sessionState, minAmount, maxAmount, fromDate, toDate, sortBy, sortDir]
  );

  const activeFilterCount =
    (sessionState !== 'all' ? 1 : 0) +
    (minAmount !== '' || maxAmount !== '' ? 1 : 0) +
    (fromDate || toDate ? 1 : 0);

  const hasAnyFilterOrSearch = activeFilterCount > 0 || search.trim().length > 0 || searchField !== 'all';

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const resetAllFilters = ({ collapse = false } = {}) => {
    setSearch('');
    setSearchField('all');
    setSessionState('all');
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
        const res = await fetchAbandonedCheckouts({ ...queryFilters, page, limit: PAGE_SIZE });
        if (active && Array.isArray(res?.checkouts)) {
          setCheckouts(res.checkouts);
          if (res.pagination) setPagination(res.pagination);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queryFilters, page]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetchAbandonedCheckouts({ ...queryFilters, page: 1, limit: 500 });
      const rowsToExport = res?.checkouts || checkouts;
      const header = ['Checkout ID', 'Customer', 'Email', 'Phone', 'Amount', 'Session State', 'Date Created'];
      const rows = rowsToExport.map((c) => [
        c.checkoutNumber,
        c.customer || 'Guest',
        c.email || '-',
        c.phone || '',
        c.amount,
        c.sessionState,
        c.date,
      ]);
      const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cheetah-abandoned-checkouts-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const toggleColumnSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const startNum = pagination.total === 0 ? 0 : (pagination.page - 1) * PAGE_SIZE + 1;
  const endNum = Math.min(pagination.total, pagination.page * PAGE_SIZE);

  const pageNumbers = [];
  let startP = Math.max(1, pagination.page - 2);
  let endP = Math.min(pagination.totalPages, startP + 4);
  if (endP - startP < 4) startP = Math.max(1, endP - 4);
  for (let p = startP; p <= endP; p++) pageNumbers.push(p);

  const dateColLabel = sortBy === 'updated_at' ? 'Date Updated' : 'Date Created';

  return (
    <section className="dash-card-in rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] space-y-4">
      {/* Row 1: Session State Tabs + Search/Filter/Sort Triggers + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1 gap-0.5">
          {[{ id: 'all', label: 'All' }, ...SESSION_STATE_OPTIONS].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleFilterChange(setSessionState)(tab.id)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                sessionState === tab.id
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

          {/* Sort Popover */}
          <div className="relative" ref={sortMenuRef}>
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              title="Sort abandoned checkouts"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                sortMenuOpen
                  ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F]'
                  : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600] hover:border-[#CFB37F] hover:bg-white'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {sortBy === 'updated_at' ? 'Updated' : sortBy === 'amount' ? 'Amount' : 'Created'} (
                {sortDir === 'asc' ? 'Asc' : 'Desc'})
              </span>
            </button>

            {sortMenuOpen && (
              <div className="absolute right-0 top-11 z-40 w-48 rounded-2xl border border-[#2B1600]/12 bg-white p-2 shadow-[0_1rem_2.5rem_rgba(43,22,0,0.14)] text-xs">
                <div className="space-y-0.5 pb-2 border-b border-[#2B1600]/10">
                  {[
                    { id: 'created_at', label: 'Created at date' },
                    { id: 'updated_at', label: 'Updated at date' },
                    { id: 'amount', label: 'Cart amount' },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      onClick={() => handleFilterChange(setSortBy)(opt.id)}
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
                      onClick={() => handleFilterChange(setSortDir)(opt.id)}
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

      {/* Row 2 & 3: Search Bar + Add Filter Chips */}
      {filterBarOpen && (
        <div className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-1 min-w-[15rem] items-center rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 text-xs focus-within:border-[#CFB37F] focus-within:ring-2 focus-within:ring-[#CFB37F]/25">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#A76F2E]" />
              <input
                type="text"
                value={search}
                onChange={(e) => handleFilterChange(setSearch)(e.target.value)}
                placeholder={
                  searchField === 'all'
                    ? 'Search checkout ID, email, phone, or customer...'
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
                        Filter Sessions By
                      </p>
                      {[
                        { id: 'sessionState', label: 'Session State' },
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

                      {activeFilterCategory === 'sessionState' && (
                        <div className="space-y-0.5">
                          {SESSION_STATE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                handleFilterChange(setSessionState)(opt.id);
                                setAddFilterOpen(false);
                                setActiveFilterCategory(null);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                                sessionState === opt.id
                                  ? 'bg-[#2B1600] text-[#CFB37F]'
                                  : 'text-[#2B1600] hover:bg-[#FAF8F4]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {sessionState === opt.id && <Check className="h-3.5 w-3.5" />}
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

            {sessionState !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-white px-3 py-1 text-xs font-bold text-[#2B1600]">
                <span>State: {sessionState}</span>
                <button
                  type="button"
                  onClick={() => handleFilterChange(setSessionState)('all')}
                  aria-label="Remove session state filter"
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

      {/* Abandoned Checkouts Table (matching Reference 1 columns + 10/page pagination) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
              <th className="pb-3 font-bold">Checkout ID</th>
              <th className="pb-3 font-bold">Email</th>
              <th className="pb-3 font-bold">Phone</th>
              <th
                onClick={() => toggleColumnSort('amount')}
                title="Sort by cart amount"
                className="cursor-pointer select-none pb-3 font-bold hover:text-[#2B1600]"
              >
                Amount {sortBy === 'amount' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
              </th>
              <th className="pb-3 font-bold">Session State</th>
              <th
                onClick={() => toggleColumnSort(sortBy === 'updated_at' ? 'updated_at' : 'created_at')}
                title="Sort by date"
                className="cursor-pointer select-none pb-3 font-bold text-right hover:text-[#2B1600]"
              >
                {dateColLabel} {sortBy !== 'amount' ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B1600]/8">
            {loading && !checkouts.length ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-[#2B1600]/60">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#A76F2E]" />
                    Loading abandoned checkout sessions...
                  </span>
                </td>
              </tr>
            ) : checkouts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-[#2B1600]/60">
                  No matching abandoned checkouts found.{' '}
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
              checkouts.map((c) => {
                const { cls, Icon } = getSessionStateStyle(c.sessionState);
                return (
                  <tr
                    key={c.id}
                    onClick={() => onSelectCheckout(c.id)}
                    className="group cursor-pointer transition-colors hover:bg-[#FAF8F4]"
                  >
                    <td className="py-3.5 font-mono text-xs font-bold text-[#0284C7] group-hover:underline">
                      {c.checkoutNumber}
                    </td>
                    <td className="py-3.5 text-[#2B1600]/75">{c.email || '—'}</td>
                    <td className="py-3.5 font-mono text-xs text-[#2B1600]/75">{c.phone}</td>
                    <td className="py-3.5 font-mono font-bold text-[#2B1600]">{c.amount}</td>
                    <td className="py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${cls}`}
                      >
                        <Icon className="h-3 w-3" />
                        {c.sessionState}
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-mono text-xs text-[#2B1600]/65">
                      {sortBy === 'updated_at' ? c.updatedAt || c.date : c.date}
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
            <strong className="font-mono text-[#2B1600]">{pagination.total}</strong> abandoned sessions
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
