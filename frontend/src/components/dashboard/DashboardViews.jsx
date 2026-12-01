import { useState } from 'react';
import {
  CheckCircle2,
  Mail,
  Palette,
  Percent,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Truck,
  User,
} from 'lucide-react';

export function OrdersView({ orders = [] }) {
  return (
    <section className="dash-card-in rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-arch text-xl font-black text-[#2B1600]">1-Click Orders Ledger</h2>
          <p className="text-xs text-[#2B1600]/60">Live settled &amp; RTO-shielded checkouts</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
          {orders.length} Recent Orders
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/55">
              <th className="pb-3 font-bold">Order ID</th>
              <th className="pb-3 font-bold">Customer</th>
              <th className="pb-3 font-bold">Payment</th>
              <th className="pb-3 font-bold">Amount</th>
              <th className="pb-3 font-bold">Auth Time</th>
              <th className="pb-3 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B1600]/8">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-[#FAF8F4]/80">
                <td className="py-3 font-mono font-bold text-[#2B1600]">{o.id}</td>
                <td className="py-3">
                  <p className="font-semibold text-[#2B1600]">{o.customer}</p>
                  <p className="font-mono text-[0.6875rem] text-[#2B1600]/55">{o.phone}</p>
                </td>
                <td className="py-3 text-[#2B1600]/75">{o.method}</td>
                <td className="py-3 font-bold text-[#2B1600]">{o.amount}</td>
                <td className="py-3 font-mono text-[#A76F2E]">{o.latency}</td>
                <td className="py-3">
                  <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-800">
                    {o.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AbandonedView({ items = [] }) {
  return (
    <section className="dash-card-in rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div>
        <h2 className="font-arch text-xl font-black text-[#2B1600]">Abandoned Checkouts</h2>
        <p className="text-xs text-[#2B1600]/60">Automated UPI recovery nudges &amp; drop-off stages</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-bold text-[#A76F2E]">{item.id}</span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#2B1600] border border-[#2B1600]/10">
                {item.stage}
              </span>
            </div>
            <p className="mt-2 font-bold text-sm text-[#2B1600]">{item.customer}</p>
            <p className="mt-0.5 font-arch text-xl font-black text-[#2B1600]">{item.cart}</p>
            <p className="mt-3 text-xs font-semibold text-emerald-700">{item.recoveryStatus}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CouponsView({ coupons = [] }) {
  return (
    <section className="dash-card-in rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div>
        <h2 className="font-arch text-xl font-black text-[#2B1600]">Smart Coupons &amp; UPI Nudges</h2>
        <p className="text-xs text-[#2B1600]/60">Auto-applied best coupon rules inside 1-click checkout</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {coupons.map((c) => (
          <div key={c.code} className="rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-black text-[#2B1600]">
                <Percent className="h-3.5 w-3.5 text-[#A76F2E]" />
                {c.code}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[0.625rem] font-bold text-emerald-800">
                Active
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-[#2B1600]/75">{c.type}</p>
            <div className="mt-3 flex items-center justify-between text-xs border-t border-[#2B1600]/8 pt-2.5">
              <span className="text-[#2B1600]/60">{c.redemptions} uses</span>
              <span className="font-bold text-[#A76F2E]">{c.uplift}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ModuleFeatureView({ activeTab, cockpit }) {
  const configs = {
    shipping: {
      icon: Truck,
      title: 'Shipping & Express SLA Rules',
      desc: 'Pin-code level courier estimation, free shipping threshold nudges, and express dispatch profiles.',
      cards: [
        { k: 'Free Shipping Threshold', v: '₹999+', note: '+18% higher cart AOV' },
        { k: 'Serviceable Pin Codes', v: '19,400+', note: 'Delhivery, Shiprocket, BlueDart' },
        { k: 'Avg Delivery Promise', v: '2.4 Days', note: 'Live ETA shown inside drawer' },
      ],
    },
    offers: {
      icon: Tag,
      title: 'Payment Offers & Prepaid Rewards',
      desc: 'Incentivize UPI, wallets, and cards automatically to shift buyers away from Cash on Delivery.',
      cards: [
        { k: 'Instant UPI Cashback', v: '5% Off', note: 'Auto-applied on PhonePe / GPay' },
        { k: 'Card / EMI Offers', v: 'Zero Fee', note: 'HDFC, ICICI & Axis Bank rules' },
        { k: 'Prepaid Uplift', v: '+40%', note: 'Measured across 7d checkout traffic' },
      ],
    },
    upsell: {
      icon: Sparkles,
      title: 'AI In-Checkout Upsells',
      desc: '1-tap relevant product bundles displayed inside the payment drawer without extra page loads.',
      cards: [
        { k: '1-Tap Add-On Conversion', v: '18.4%', note: 'No re-authentication required' },
        { k: 'Incremental Revenue', v: '+₹412 / order', note: 'Smart affinity bundles' },
        { k: 'Active Recommendation Slot', v: '3 Items', note: 'Synced with Shopify inventory' },
      ],
    },
    customization: {
      icon: Palette,
      title: 'Checkout Theme Studio',
      desc: 'Customize brand colors, rounded button styles, logo badge, and trust strip inside Shopify 2.0.',
      cards: [
        { k: 'Primary Theme Palette', v: '#2B1600 / #CFB37F', note: 'Warm Luxury Editorial active' },
        { k: 'Brand Wordmark', v: 'CheetahCheckout', note: 'Native drawer header enabled' },
        { k: 'App Block Status', v: 'Zero Liquid Edit', note: 'Instant theme toggle ready' },
      ],
    },
    rto: {
      icon: ShieldCheck,
      title: 'AI RTO Shield Suite',
      desc: 'Real-time shopper trust scoring to block repeat COD returners and require partial UPI deposits.',
      cards: [
        { k: 'RTO Reduction Rate', v: '70.2%', note: 'High-risk COD flagged pre-dispatch' },
        { k: 'Partial COD Rule', v: '₹199 Token', note: 'Triggered for risk score > 72' },
        { k: 'Multi-PG Orchestration', v: `${(cockpit?.gateways || []).length} Active`, note: '99.98% smart routing uptime' },
      ],
    },
  };

  const cfg = configs[activeTab];
  if (!cfg) return null;
  const Icon = cfg.icon;

  return (
    <section className="dash-card-in rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F]">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-arch text-xl font-black text-[#2B1600]">{cfg.title}</h2>
          <p className="text-xs text-[#2B1600]/65">{cfg.desc}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cfg.cards.map((c) => (
          <div key={c.k} className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2B1600]/55">{c.k}</p>
            <p className="mt-2 font-arch text-2xl font-black text-[#2B1600]">{c.v}</p>
            <p className="mt-1 text-xs font-semibold text-[#A76F2E]">{c.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SettingsView({ user, onSaveStore }) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [storeDomain, setStoreDomain] = useState(user?.store_domain || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    const ok = await onSaveStore({ name, phone, storeDomain });
    setSaving(false);
    setSavedMsg(ok ? 'Admin profile & store settings synced to Supabase!' : 'Could not update settings.');
  };

  return (
    <section className="dash-card-in grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div>
          <h2 className="font-arch text-xl font-black text-[#2B1600]">Admin &amp; Store Settings</h2>
          <p className="text-xs text-[#2B1600]/60">Update your verified merchant profile &amp; Shopify store</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/70">
              Admin Name
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2.5">
              <User className="h-4 w-4 text-[#A76F2E]" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-transparent text-sm text-[#2B1600] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/70">
              Phone Number
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2.5">
              <Phone className="h-4 w-4 text-[#A76F2E]" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98110 12345"
                className="w-full bg-transparent text-sm text-[#2B1600] outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/70">
            Shopify Store Domain
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2.5">
            <Store className="h-4 w-4 text-[#A76F2E]" />
            <input
              type="text"
              value={storeDomain}
              onChange={(e) => setStoreDomain(e.target.value)}
              placeholder="your-store.myshopify.com"
              className="w-full bg-transparent text-sm text-[#2B1600] outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="cursor-pointer rounded-full bg-[#CFB37F] px-6 py-2.5 text-sm font-bold text-[#2B1600] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] disabled:opacity-60"
        >
          {saving ? 'Syncing...' : 'Save Changes'}
        </button>

        {savedMsg && <p className="text-xs font-bold text-emerald-700">{savedMsg}</p>}
      </form>

      <div className="lg:col-span-5 rounded-2xl bg-[#2B1600] p-5 sm:p-6 text-[#FCF9F2] space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CFB37F]/20 px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-wider text-[#CFB37F]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Zero-Trust Security Active
        </span>
        <h3 className="font-arch text-xl font-black text-white">Verified Session Identity</h3>
        <div className="space-y-2.5 text-xs text-[#FCF9F2]/80">
          <p className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#CFB37F]" />
            <span>{user?.email}</span>
          </p>
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#CFB37F]" />
            <span>2-Step Email OTP + Google Auth Connected</span>
          </p>
        </div>
      </div>
    </section>
  );
}
