import { useEffect, useState } from 'react';
import { ChevronRight, Layers, Package, RefreshCw, Truck } from 'lucide-react';
import { fetchShippingProfiles, syncShippingProfiles } from '../../services/shippingApi';

export default function ShippingProfilesView({ onSelectProfile }) {
  const [profiles, setProfiles] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState('09 Sept, 12:16 pm');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchShippingProfiles()
      .then((res) => {
        if (active && res?.profiles) {
          setProfiles(res.profiles);
          setLastSyncedAt(res.lastSyncedAt || 'Just now');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const res = await syncShippingProfiles();
      if (res?.profiles) {
        setProfiles(res.profiles);
        setLastSyncedAt(res.lastSyncedAt);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="dash-card-in rounded-[1.75rem] border border-[#CFB37F]/40 bg-white shadow-[0_1rem_2.75rem_-0.75rem_rgba(43,22,0,0.08)] overflow-hidden">
      {/* Luxury Editorial Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CFB37F]/30 bg-gradient-to-r from-[#FAF8F4] via-[#F3ECE0]/65 to-[#FAF8F4] px-6 py-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-arch text-xl sm:text-2xl font-black text-[#2B1600] tracking-tight">
              Shipping Profiles
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2B1600]/65">
              Choose where you ship and how much you charge for shipping at checkout
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F]/50 bg-white px-3.5 py-1.5 text-xs font-medium text-[#2B1600]/70">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Last synced: <strong className="font-mono font-bold text-[#2B1600]">{lastSyncedAt}</strong>
          </span>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] transition-all hover:-translate-y-0.5 hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Shopify'}</span>
          </button>
        </div>
      </div>

      {/* Profiles List */}
      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-[#2B1600]/60">
            Loading shipping profiles...
          </div>
        ) : (
          <div className="space-y-3">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile.id)}
                className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/75 px-5 py-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-white hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFB37F]/45 bg-[#F3ECE0] text-[#A76F2E] transition-colors group-hover:bg-[#2B1600] group-hover:text-[#CFB37F]">
                    <Package className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-arch text-base sm:text-lg font-black text-[#2B1600] group-hover:text-[#A76F2E] transition-colors">
                      {profile.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#2B1600]/10 bg-white px-2.5 py-0.5 font-mono text-[0.6875rem] font-bold text-[#2B1600]/75">
                        {profile.productCount} Products
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#CFB37F]/50 bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                        <Layers className="h-3 w-3" />
                        {profile.zoneCount} Zones
                      </span>
                    </div>
                  </div>
                </div>

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#CFB37F]/45 bg-white text-[#A76F2E] transition-all group-hover:border-[#2B1600] group-hover:bg-[#2B1600] group-hover:text-[#CFB37F]">
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
