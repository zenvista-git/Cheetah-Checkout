import { useEffect, useState } from 'react';
import { Edit3, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import {
  deletePaymentOffer,
  fetchPaymentOffers,
  formatOfferMoney,
  togglePaymentOfferActive,
} from '../../services/offersApi';
import PaymentOfferWizardModal from './PaymentOfferWizardModal';

function getModeSummaryPills(offer) {
  if (offer.applyScope === 'all_online') {
    return ['All Online Modes'];
  }
  const enabled = Object.entries(offer.modeRules || {})
    .filter(([, cfg]) => cfg?.enabled)
    .map(([mode]) => (mode === 'netbanking' ? 'Net Banking' : mode.toUpperCase()));
  return enabled.length ? enabled : ['Custom'];
}

export default function PaymentOffersLedger({ dateWindow = null }) {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'active' | 'inactive'
  const [scope, setScope] = useState('all'); // 'all' | 'all_online' | 'individual'
  const [filterByHeaderDate, setFilterByHeaderDate] = useState(false);
  const [search, setSearch] = useState('');
  const [wizardOffer, setWizardOffer] = useState(null); // null | {} | offer obj

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPaymentOffers({
      search,
      statusTab,
      scope,
      fromDate: filterByHeaderDate ? dateWindow?.fromDate || '' : '',
      toDate: filterByHeaderDate ? dateWindow?.toDate || '' : '',
    })
      .then((res) => {
        if (active && Array.isArray(res?.offers)) setOffers(res.offers);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusTab, scope, filterByHeaderDate, dateWindow?.fromDate, dateWindow?.toDate, refreshTick]);

  const reload = () => setRefreshTick((t) => t + 1);

  const handleToggle = async (e, id) => {
    e.stopPropagation();
    await togglePaymentOfferActive(id);
    reload();
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await deletePaymentOffer(id);
    reload();
  };

  return (
    <section className="dash-card-in rounded-[1.75rem] border border-[#CFB37F]/40 bg-white shadow-[0_1rem_2.75rem_-0.75rem_rgba(43,22,0,0.08)] overflow-hidden">
      {/* Luxury Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CFB37F]/30 bg-gradient-to-r from-[#FAF8F4] via-[#F3ECE0]/65 to-[#FAF8F4] px-6 py-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]">
            <Tag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-arch text-xl sm:text-2xl font-black text-[#2B1600] tracking-tight">
              Payment Offers
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2B1600]/65">
              Auto-apply instant discounts when shoppers select UPI, Cards, or Net Banking
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setWizardOffer({})}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2.5 text-xs font-bold text-[#CFB37F] transition-all hover:-translate-y-0.5 hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Offer</span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'inactive', label: 'Inactive' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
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

          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            aria-label="Filter by payment mode scope"
            className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#2B1600] outline-none hover:border-[#CFB37F]"
          >
            <option value="all">All Scopes</option>
            <option value="all_online">All Online Modes</option>
            <option value="individual">Specific Modes (UPI / Card)</option>
          </select>

          <button
            type="button"
            onClick={() => setFilterByHeaderDate((v) => !v)}
            className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
              filterByHeaderDate
                ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F]'
                : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600]/70 hover:border-[#CFB37F]'
            }`}
          >
            {filterByHeaderDate ? `Date: ${dateWindow?.label || 'Active'}` : 'All Dates'}
          </button>
        </div>

        <div className="flex items-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs focus-within:border-[#CFB37F] focus-within:bg-white">
          <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search offer code..."
            className="ml-2 w-40 sm:w-48 bg-transparent font-mono font-bold text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="ml-1 cursor-pointer text-[#2B1600]/45 hover:text-[#2B1600]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Payment Offers Table (exact columns matching screenshot) */}
      <div className="p-5 sm:p-6 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
              <th className="pb-3 font-bold">Code</th>
              <th className="pb-3 font-bold">Orders</th>
              <th className="pb-3 font-bold">Gross Sales</th>
              <th className="pb-3 font-bold">Discount Amount</th>
              <th className="pb-3 font-bold">Net Sales</th>
              <th className="pb-3 font-bold text-center">Active</th>
              <th className="pb-3 font-bold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B1600]/8">
            {loading && offers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-xs font-semibold text-[#2B1600]/60">
                  Loading payment offers...
                </td>
              </tr>
            ) : offers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-xs font-semibold text-[#2B1600]/55">
                  No results.{' '}
                  <button
                    type="button"
                    onClick={() => setWizardOffer({})}
                    className="ml-1 cursor-pointer font-bold text-[#A76F2E] underline"
                  >
                    + Add your first Payment Offer
                  </button>
                </td>
              </tr>
            ) : (
              offers.map((o) => {
                const pills = getModeSummaryPills(o);
                return (
                  <tr
                    key={o.id}
                    onClick={() => setWizardOffer(o)}
                    className="group cursor-pointer transition-colors hover:bg-[#FAF8F4]"
                  >
                    <td className="py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs sm:text-sm font-black text-[#2B1600] group-hover:text-[#A76F2E]">
                          {o.code}
                        </span>
                        {pills.map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center rounded-full border border-[#CFB37F]/50 bg-[#FAF8F4] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                      {o.hasCustomTitle && o.customTitle && (
                        <p className="mt-0.5 text-[0.6875rem] text-[#2B1600]/55">{o.customTitle}</p>
                      )}
                    </td>
                    <td className="py-3.5 font-mono font-semibold text-[#2B1600]">{o.orders}</td>
                    <td className="py-3.5 font-mono text-[#2B1600]/80">{formatOfferMoney(o.grossSales)}</td>
                    <td className="py-3.5 font-mono font-semibold text-[#A76F2E]">
                      {formatOfferMoney(o.discountAmount)}
                    </td>
                    <td className="py-3.5 font-mono font-bold text-[#2B1600]">
                      {formatOfferMoney(o.netSales)}
                    </td>
                    <td className="py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(o.active)}
                        onClick={(e) => handleToggle(e, o.id)}
                        className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${
                          o.active ? 'bg-[#2B1600]' : 'bg-[#2B1600]/20'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            o.active ? 'translate-x-4.5 bg-[#CFB37F]' : 'translate-x-1 bg-white'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setWizardOffer(o)}
                          aria-label={`Edit ${o.code}`}
                          className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 transition-all hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, o.id)}
                          aria-label={`Delete ${o.code}`}
                          className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 transition-all hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Payment Offer 4-Step Wizard */}
      {wizardOffer !== null && (
        <PaymentOfferWizardModal
          offer={wizardOffer}
          onClose={() => setWizardOffer(null)}
          onSaved={() => {
            setWizardOffer(null);
            reload();
          }}
        />
      )}
    </section>
  );
}
