import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Globe,
  Info,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  addShippingZone,
  deleteShippingRate,
  deleteShippingZone,
  fetchShippingProfileById,
  saveShippingRate,
  toggleShippingRateActive,
} from '../../services/shippingApi';
import EditShippingRateDrawer from './EditShippingRateDrawer';

const ZONE_RATES_PER_PAGE = 10;

export default function ShippingZonesView({ profileId, onBack }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [zoneMenuId, setZoneMenuId] = useState(null);
  const [zonePages, setZonePages] = useState({});

  const [drawerTarget, setDrawerTarget] = useState(null);

  const [addZoneOpen, setAddZoneOpen] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneSubtitle, setNewZoneSubtitle] = useState('');
  const [savingZone, setSavingZone] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchShippingProfileById(profileId)
      .then((res) => {
        if (active && res?.profile) setProfile(res.profile);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId]);

  const handleToggleRate = async (zoneId, rateId) => {
    const res = await toggleShippingRateActive(profile.id, zoneId, rateId);
    if (res?.profile) setProfile({ ...res.profile });
  };

  const handleDeleteRate = async (zoneId, rateId) => {
    const res = await deleteShippingRate(profile.id, zoneId, rateId);
    if (res?.profile) setProfile({ ...res.profile });
  };

  const handleDeleteZone = async (zoneId) => {
    setZoneMenuId(null);
    const res = await deleteShippingZone(profile.id, zoneId);
    if (res?.profile) setProfile({ ...res.profile });
  };

  const handleSaveRate = async (ratePayload) => {
    if (!drawerTarget || !profile) return;
    const res = await saveShippingRate(profile.id, drawerTarget.zoneId, ratePayload);
    if (res?.profile) setProfile({ ...res.profile });
    setDrawerTarget(null);
  };

  const handleAddZoneSubmit = async (e) => {
    e.preventDefault();
    if (!newZoneName.trim() || !profile || savingZone) return;
    setSavingZone(true);
    try {
      const res = await addShippingZone(profile.id, {
        name: newZoneName.trim(),
        subtitle: newZoneSubtitle.trim() || newZoneName.trim(),
      });
      if (res?.profile) setProfile({ ...res.profile });
      setNewZoneName('');
      setNewZoneSubtitle('');
      setAddZoneOpen(false);
    } finally {
      setSavingZone(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="rounded-[1.625rem] border border-[#CFB37F]/35 bg-white p-12 text-center text-xs font-bold text-[#2B1600]/60 shadow-xs">
        Loading shipping zones...
      </div>
    );
  }

  return (
    <div className="dash-card-in space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFB37F]/35 bg-white px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3.5 py-2 text-sm font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:bg-white hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
          >
            <ArrowLeft className="h-4 w-4 text-[#A76F2E]" />
            <span className="font-arch text-lg font-black">Shipping Zones</span>
          </button>

          <span className="inline-flex items-center rounded-full border border-[#CFB37F] bg-[#2B1600] px-3.5 py-1 text-xs font-bold text-[#CFB37F]">
            {profile.name}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setAddZoneOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] transition-all hover:-translate-y-0.5 hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Shipping zone</span>
        </button>
      </div>

      {/* Zones List */}
      {profile.zones.length === 0 ? (
        <div className="rounded-[1.625rem] border border-[#CFB37F]/35 bg-white p-10 text-center space-y-3 shadow-xs">
          <p className="font-arch text-base font-black text-[#2B1600]">
            No shipping zones configured in {profile.name} yet.
          </p>
          <p className="text-xs text-[#2B1600]/60">
            Add a zone like India or Rest of World to configure weight/price rates.
          </p>
          <button
            type="button"
            onClick={() => setAddZoneOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add First Shipping Zone</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {profile.zones.map((zone) => {
            const currentPage = zonePages[zone.id] || 1;
            const totalRates = zone.rates.length;
            const totalPages = Math.max(1, Math.ceil(totalRates / ZONE_RATES_PER_PAGE));
            const safePage = Math.min(currentPage, totalPages);
            const pagedRates =
              totalRates > ZONE_RATES_PER_PAGE
                ? zone.rates.slice((safePage - 1) * ZONE_RATES_PER_PAGE, safePage * ZONE_RATES_PER_PAGE)
                : zone.rates;

            return (
              <section
                key={zone.id}
                className="rounded-[1.625rem] border border-[#CFB37F]/35 bg-white shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] overflow-hidden"
              >
                {/* Warm Editorial Zone Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFB37F]/30 bg-gradient-to-r from-[#FAF8F4] via-[#F3ECE0]/60 to-[#FAF8F4] px-5 py-4">
                  <div className="flex items-center gap-3">
                    {zone.flag === 'in' ? (
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#CFB37F]/50 bg-white text-base shadow-2xs">
                        🇮🇳
                      </span>
                    ) : (
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F]">
                        <Globe className="h-4 w-4" />
                      </span>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-arch text-base font-black text-[#2B1600]">{zone.name}</span>
                        {zone.subtitle && zone.subtitle !== zone.name && (
                          <span className="text-xs font-semibold text-[#A76F2E]">• {zone.subtitle}</span>
                        )}
                      </div>
                      <p className="font-mono text-[0.6875rem] text-[#2B1600]/55">
                        {totalRates} {totalRates === 1 ? 'rate rule' : 'rate rules'} configured
                      </p>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDrawerTarget({ zoneId: zone.id, zoneName: zone.name, rate: null })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFB37F]/60 bg-white px-3 py-1.5 text-xs font-bold text-[#2B1600] transition-all hover:bg-[#2B1600] hover:text-[#CFB37F]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#A76F2E]" />
                      <span>Add Rate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setZoneMenuId((id) => (id === zone.id ? null : zone.id))}
                      aria-label="Zone options"
                      className="cursor-pointer rounded-xl border border-[#2B1600]/10 bg-white p-1.5 text-[#2B1600]/65 hover:border-[#CFB37F] hover:text-[#2B1600]"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {zoneMenuId === zone.id && (
                      <div className="absolute right-0 top-10 z-30 w-40 rounded-xl border border-[#CFB37F]/45 bg-white p-1.5 shadow-xl text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setZoneMenuId(null);
                            setDrawerTarget({
                              zoneId: zone.id,
                              zoneName: zone.name,
                              rate: null,
                            });
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-[#2B1600] hover:bg-[#FAF8F4]"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#A76F2E]" />
                          <span>Add Rate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteZone(zone.id)}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete Zone</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Zone Rates Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#FAF8F4]/70 border-b border-[#2B1600]/8 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
                        <th className="px-5 py-3 font-bold">Rate Name</th>
                        <th className="px-4 py-3 font-bold">Estimated Delivery Time</th>
                        <th className="px-4 py-3 font-bold">Range</th>
                        <th className="px-4 py-3 font-bold">COD</th>
                        <th className="px-4 py-3 font-bold">Active</th>
                        <th className="px-5 py-3 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B1600]/8">
                      {pagedRates.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-6 text-center text-xs text-[#2B1600]/55">
                            No shipping rates in this zone yet.{' '}
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerTarget({ zoneId: zone.id, zoneName: zone.name, rate: null })
                              }
                              className="cursor-pointer font-bold text-[#A76F2E] underline"
                            >
                              Add a rate
                            </button>
                          </td>
                        </tr>
                      ) : (
                        pagedRates.map((rate) => {
                          const firstCharge = rate.conditions?.[0]?.charge;
                          return (
                            <tr key={rate.id} className="hover:bg-[#FAF8F4]/75 transition-colors">
                              <td className="px-5 py-3.5">
                                <div className="inline-flex items-center gap-2 font-bold text-[#2B1600]">
                                  <span>{rate.name}</span>
                                  <span
                                    title={`Charge: ₹${Number(firstCharge || 0)}`}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-[#CFB37F]/60 px-2.5 py-0.5 font-mono text-[0.6875rem] font-bold text-[#A76F2E]"
                                  >
                                    <Info className="h-3 w-3" />
                                    {Number(firstCharge || 0) === 0 ? 'Free' : `₹${firstCharge}`}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-[#2B1600]/65">
                                {rate.estimatedTime || '—'}
                              </td>
                              <td className="px-4 py-3.5 font-mono text-xs text-[#2B1600]/80 font-medium">
                                {rate.rangeLabel || '—'}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                                    rate.codActive
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                      : 'bg-[#FAF8F4] text-[#A76F2E] border border-[#CFB37F]/55'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      rate.codActive ? 'bg-emerald-600' : 'bg-[#A76F2E]'
                                    }`}
                                  />
                                  {rate.codActive ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={rate.active}
                                  onClick={() => handleToggleRate(zone.id, rate.id)}
                                  className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${
                                    rate.active ? 'bg-[#2B1600]' : 'bg-[#2B1600]/20'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                                      rate.active
                                        ? 'translate-x-4.5 bg-[#CFB37F]'
                                        : 'translate-x-1 bg-white'
                                    }`}
                                  />
                                </button>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDrawerTarget({ zoneId: zone.id, zoneName: zone.name, rate })
                                    }
                                    aria-label="Edit shipping rate"
                                    className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 transition-all hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRate(zone.id, rate.id)}
                                    aria-label="Delete shipping rate"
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

                {/* Per-zone pagination when > 10 rates */}
                {totalRates > ZONE_RATES_PER_PAGE && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B1600]/8 bg-[#FAF8F4]/45 px-5 py-3 text-xs">
                    <span className="font-medium text-[#2B1600]/65">
                      Showing <strong className="font-mono text-[#2B1600]">{(safePage - 1) * ZONE_RATES_PER_PAGE + 1}–{Math.min(totalRates, safePage * ZONE_RATES_PER_PAGE)}</strong> of{' '}
                      <strong className="font-mono text-[#2B1600]">{totalRates}</strong> rates
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() =>
                          setZonePages((prev) => ({ ...prev, [zone.id]: Math.max(1, safePage - 1) }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </button>
                      <span className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-xl bg-[#2B1600] px-2.5 font-mono font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]">
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setZonePages((prev) => ({
                            ...prev,
                            [zone.id]: Math.min(totalPages, safePage + 1),
                          }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 font-bold text-[#2B1600] transition-all hover:border-[#CFB37F] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Slide-Over Edit / Add Shipping Rate Drawer */}
      {drawerTarget && (
        <EditShippingRateDrawer
          rate={drawerTarget.rate}
          zoneName={drawerTarget.zoneName}
          onClose={() => setDrawerTarget(null)}
          onSave={handleSaveRate}
        />
      )}

      {/* Add Shipping Zone Modal */}
      {addZoneOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1600]/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAddZoneSubmit}
            className="w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/50 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
              <h3 className="font-arch text-lg font-black text-[#CFB37F]">Add Shipping Zone</h3>
              <button
                type="button"
                onClick={() => setAddZoneOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[#CFB37F]/75 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-[#2B1600]">Zone Name</label>
                <input
                  type="text"
                  required
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  placeholder="e.g. INDIA Metro Express or UAE"
                  className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2.5 outline-none focus:border-[#CFB37F] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1600]">Country / Region Label</label>
                <input
                  type="text"
                  value={newZoneSubtitle}
                  onChange={(e) => setNewZoneSubtitle(e.target.value)}
                  placeholder="e.g. India"
                  className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2.5 outline-none focus:border-[#CFB37F] focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#2B1600]/10">
                <button
                  type="button"
                  onClick={() => setAddZoneOpen(false)}
                  className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-4 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingZone}
                  className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
                >
                  {savingZone ? 'Creating...' : 'Create Zone'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
