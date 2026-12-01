import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, Filter, RefreshCw, Search } from 'lucide-react';
import { fetchOrders } from '../../services/ordersApi';

const PAGE_SIZE = 10;

export default function OrdersLedger({ fallbackOrders = [], onSelectOrder }) {
  const [orders, setOrders] = useState(() => fallbackOrders.slice(0, PAGE_SIZE));
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'Paid' | 'RTO Shielded'
  const [paymentMode, setPaymentMode] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: fallbackOrders.length,
    totalPages: Math.max(1, Math.ceil(fallbackOrders.length / PAGE_SIZE)),
    hasPrev: false,
    hasNext: fallbackOrders.length > PAGE_SIZE,
  });

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1); // Always jump back to Page 1 (most recent) when filters change
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchOrders({ search, status: statusTab, paymentMode, page, limit: PAGE_SIZE });
        if (active && res?.needsSqlMigration) {
          let local = [...fallbackOrders];
          if (statusTab !== 'all') {
            local = local.filter((o) => o.status?.toLowerCase() === statusTab.toLowerCase());
          }
          if (paymentMode !== 'all') {
            local = local.filter((o) => (o.paymentMode || '').toLowerCase() === paymentMode.toLowerCase());
          }
          if (search.trim()) {
            const q = search.trim().toLowerCase();
            local = local.filter(
              (o) =>
                (o.orderNumber || o.id || '').toLowerCase().includes(q) ||
                (o.customer || '').toLowerCase().includes(q) ||
                (o.email || '').toLowerCase().includes(q) ||
                (o.phone || '').toLowerCase().includes(q)
            );
          }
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
          if (res.pagination) setPagination(res.pagination);
        }
      } catch {
        if (active) setOrders(fallbackOrders.slice(0, PAGE_SIZE));
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, statusTab, paymentMode, page, fallbackOrders]);

  const handleExport = () => {
    const header = ['Order ID', 'Customer', 'Email', 'Phone', 'Amount', 'Payment Mode', 'Status', 'Date Created'];
    const rows = orders.map((o) => [
      o.orderNumber || o.id,
      o.customer,
      o.email || '',
      o.phone || '',
      o.amount,
      o.paymentMode || o.method,
      o.status,
      o.date,
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cheetah-orders-page-${pagination.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startNum = pagination.total === 0 ? 0 : (pagination.page - 1) * PAGE_SIZE + 1;
  const endNum = Math.min(pagination.total, pagination.page * PAGE_SIZE);

  // Compute compact window of page numbers (up to 5 visible)
  const pageNumbers = [];
  const half = 2;
  let startP = Math.max(1, pagination.page - half);
  let endP = Math.min(pagination.totalPages, startP + 4);
  if (endP - startP < 4) startP = Math.max(1, endP - 4);
  for (let p = startP; p <= endP; p++) pageNumbers.push(p);

  return (
    <section className="dash-card-in rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] space-y-5">
      {/* Top Toolbar: Status Tabs + Search + Mode Filter + Export */}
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

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs">
            <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => handleFilterChange(setSearch)(e.target.value)}
              placeholder="Search #ID, name, email, phone..."
              className="w-44 sm:w-56 bg-transparent text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#2B1600]">
            <Filter className="h-3.5 w-3.5 text-[#A76F2E]" />
            <select
              value={paymentMode}
              onChange={(e) => handleFilterChange(setPaymentMode)(e.target.value)}
              aria-label="Filter by payment mode"
              className="cursor-pointer bg-transparent outline-none"
            >
              <option value="all">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="CARD">CARD</option>
              <option value="NET BANKING">Net Banking</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Orders Table: Fixed 10 per page, newest first */}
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
              <th className="pb-3 font-bold text-right">Date Created ↓</th>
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
                  No matching orders found.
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
                      {o.date}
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
