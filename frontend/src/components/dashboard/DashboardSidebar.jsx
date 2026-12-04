import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Package,
  Paintbrush,
  Percent,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import ArchedExtrudedText from '../ArchedExtrudedText';

export const SIDEBAR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 'Live', badgeCls: 'bg-emerald-500/15 text-emerald-700 border-emerald-300' },
  { id: 'orders', label: 'Orders', icon: Package, badge: '29', badgeCls: 'bg-sky-500/15 text-sky-700 border-sky-300' },
  { id: 'abandoned', label: 'Abandoned Checkouts', icon: ShoppingCart },
  { id: 'shipping', label: 'Shipping', icon: Truck },
  { id: 'coupons', label: 'Coupons', icon: Percent },
  { id: 'offers', label: 'Payment Offers', icon: Tag },
  { id: 'upsell', label: 'Upsell', icon: Sparkles, badge: 'AI', badgeCls: 'bg-[#CFB37F]/25 text-[#2B1600] border-[#CFB37F]' },
  { id: 'customization', label: 'Customization', icon: Paintbrush },
  { id: 'rto', label: 'RTO Suite', icon: ShieldCheck, badge: '-70%', badgeCls: 'bg-emerald-500/15 text-emerald-700 border-emerald-300' },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function DashboardSidebar({
  activeTab,
  onSelectTab,
  pinnedOpen,
  onTogglePin,
  mobileOpen,
  onCloseMobile,
  credits = '₹3,191.38',
  onSignOut,
}) {
  // ZenPost-style desktop hover-to-expand slider drawer
  const [isHovered, setIsHovered] = useState(false);
  const isOpen = isHovered || pinnedOpen;

  const handleSelect = (id) => {
    onSelectTab(id);
    setIsHovered(false);
    onCloseMobile?.();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#2B1600]/35 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Desktop Hover-Expand Slider + Mobile Slide-Over */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col justify-between bg-white/95 backdrop-blur-2xl border-r select-none transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isOpen
            ? 'w-[16rem] border-[#CFB37F] shadow-[0_1.25rem_3.75rem_rgba(207,179,127,0.32)]'
            : 'w-[4.75rem] border-[#2B1600]/10 shadow-xs'
        } ${mobileOpen ? 'translate-x-0 !w-[16rem]' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top Brand + Circular Pin Slider Toggle */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="relative flex h-[4.25rem] shrink-0 items-center justify-between border-b border-[#2B1600]/8 px-3.5 overflow-hidden">
            <Link
              to="/"
              title="CheetahCheckout Home"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#2B1600] font-script text-xl text-[#CFB37F] shadow-sm transition-transform duration-300 hover:scale-110 hover:rotate-3"
            >
              C
            </Link>

            <div
              className={`ml-2.5 overflow-hidden whitespace-nowrap transition-all duration-300 ${
                isOpen || mobileOpen
                  ? 'opacity-100 max-w-[11rem] translate-x-0'
                  : 'opacity-0 max-w-0 -translate-x-3 pointer-events-none'
              }`}
            >
              <ArchedExtrudedText
                key={isOpen ? 'brand-open' : 'brand-closed'}
                text="CheetahCheckout"
                arch={false}
                small
                fontClass="font-script"
                introOnMount={isOpen}
                className="text-[1.125rem] leading-none !justify-start"
              />
            </div>

            {/* Pin / Collapse Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin();
              }}
              title={pinnedOpen ? 'Unpin auto-hover slider' : 'Pin sidebar open'}
              className="hidden lg:flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600] transition-all duration-200 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F] hover:scale-110"
            >
              {pinnedOpen ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Navigation Items with Bubble Pop-In & Tactile Spring Hover */}
          <nav className="mt-3 flex-1 space-y-1.5 overflow-y-auto px-2.5 pb-2">
            {SIDEBAR_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const expanded = isOpen || mobileOpen;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={!expanded ? item.label : undefined}
                  onClick={() => handleSelect(item.id)}
                  style={{
                    transitionDelay: isOpen ? `${idx * 18}ms` : '0ms',
                  }}
                  className={`group flex h-10.5 w-full cursor-pointer items-center overflow-hidden rounded-2xl text-left text-[0.8125rem] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    expanded ? 'px-3 justify-between' : 'justify-center'
                  } ${
                    isActive
                      ? 'bg-[#2B1600] text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] scale-[1.02]'
                      : 'text-[#2B1600]/75 hover:bg-[#FAF8F4] hover:text-[#2B1600] hover:scale-[1.04] hover:-translate-y-0.5 hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  }`}
                >
                  <div className="flex items-center min-w-0">
                    <Icon
                      className={`h-[1.0625rem] w-[1.0625rem] shrink-0 transition-transform duration-300 ${
                        isActive
                          ? 'text-[#CFB37F] scale-110'
                          : 'text-[#2B1600]/60 group-hover:text-[#A76F2E] group-hover:scale-115 group-hover:-rotate-3'
                      }`}
                    />
                    <span
                      className={`ml-3 whitespace-nowrap transition-all duration-300 overflow-hidden ${
                        expanded
                          ? 'opacity-100 max-w-[9rem] translate-x-0'
                          : 'opacity-0 max-w-0 -translate-x-2'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>

                  {expanded && item.badge && (
                    <span
                      className={`char-bubble-in shrink-0 rounded-full border px-2 py-0.5 text-[0.625rem] font-extrabold ${
                        isActive
                          ? 'border-[#CFB37F]/40 bg-[#CFB37F]/20 text-[#CFB37F]'
                          : item.badgeCls
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Credits Card + View Store + Sign Out */}
        <div className="space-y-2 border-t border-[#2B1600]/8 p-2.5">
          {isOpen || mobileOpen ? (
            <div className="hero-bubble-in rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.6875rem] font-semibold text-[#2B1600]/65">
                  Available Credits
                </span>
                <button
                  type="button"
                  onClick={() => handleSelect('settings')}
                  title="Manage Billing Credits"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#2B1600] text-[#CFB37F] transition-transform duration-200 hover:scale-115"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 font-mono text-base font-extrabold text-[#A76F2E]">{credits}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              title={`Available Credits: ${credits}`}
              className="mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] font-mono text-sm font-black text-[#A76F2E] transition-transform duration-200 hover:scale-110"
            >
              ₹
            </button>
          )}

          <Link
            to="/"
            title="View Storefront"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#2B1600]/12 bg-white px-3 py-2 text-xs font-bold text-[#2B1600] transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] hover:border-[#CFB37F] hover:bg-[#FAF8F4] hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
          >
            <Store className="h-3.5 w-3.5 shrink-0 text-[#A76F2E]" />
            {(isOpen || mobileOpen) && <span className="whitespace-nowrap">View Store</span>}
          </Link>

          <button
            type="button"
            onClick={() => {
              setIsHovered(false);
              onSignOut();
            }}
            title="Sign Out"
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-[#2B1600]/65 transition-all duration-200 hover:scale-[1.03] hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {(isOpen || mobileOpen) && <span className="whitespace-nowrap">Sign Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
