import { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ShoppingBag,
  GitCommitHorizontal,
  ShieldAlert,
  Clock,
  Database,
  RotateCcw,
  Repeat,
  LogOut,
  User,
  X,
} from 'lucide-react';
import { AppView, UserProfile, UserRole } from '../types/medtrace';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  alertCount: number;
  profile: UserProfile;
  isAdmin: boolean;
  onResetDemo: () => void;
  onSwitchPov: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'primary' | 'secondary';
}

const ROLE_LABELS: Record<UserRole, string> = {
  manufacturer: 'Manufacturer',
  distributor: 'Distributor',
  pharmacy: 'Pharmacy',
  customer: 'Customer',
  regulator: 'Regulator',
};

function getNavForRole(role: UserRole): NavItem[] {
  switch (role) {
    case 'customer':
      return [
        { id: 'trace', label: 'Verify Medicine', icon: GitCommitHorizontal, group: 'primary' },
        { id: 'purchases', label: 'My Purchases', icon: ShoppingBag, group: 'primary' },
        { id: 'profile', label: 'Account', icon: User, group: 'secondary' },
      ];
    case 'manufacturer':
      return [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'primary' },
        { id: 'batches', label: 'My Batches', icon: Package, group: 'primary' },
        { id: 'transfers', label: 'Dispatch', icon: ArrowLeftRight, group: 'primary' },
        { id: 'trace', label: 'Reverse Trace', icon: GitCommitHorizontal, group: 'primary' },
        { id: 'expiry', label: 'Expiry Check', icon: Clock, group: 'secondary' },
        { id: 'alerts', label: 'Alerts', icon: ShieldAlert, group: 'secondary' },
        { id: 'profile', label: 'Account', icon: User, group: 'secondary' },
      ];
    case 'distributor':
      return [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'primary' },
        { id: 'batches', label: 'Inventory', icon: Package, group: 'primary' },
        { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight, group: 'primary' },
        { id: 'trace', label: 'Reverse Trace', icon: GitCommitHorizontal, group: 'primary' },
        { id: 'expiry', label: 'Expiry Check', icon: Clock, group: 'secondary' },
        { id: 'alerts', label: 'Alerts', icon: ShieldAlert, group: 'secondary' },
        { id: 'profile', label: 'Account', icon: User, group: 'secondary' },
      ];
    case 'pharmacy':
      return [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'primary' },
        { id: 'batches', label: 'Shelf Stock', icon: Package, group: 'primary' },
        { id: 'sales', label: 'Record Sale', icon: ShoppingBag, group: 'primary' },
        { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight, group: 'primary' },
        { id: 'trace', label: 'Reverse Trace', icon: GitCommitHorizontal, group: 'primary' },
        { id: 'expiry', label: 'Expiry Check', icon: Clock, group: 'secondary' },
        { id: 'alerts', label: 'Alerts', icon: ShieldAlert, group: 'secondary' },
        { id: 'profile', label: 'Account', icon: User, group: 'secondary' },
      ];
    case 'regulator':
    default:
      return [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'primary' },
        { id: 'batches', label: 'Batch Registry', icon: Package, group: 'primary' },
        { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight, group: 'primary' },
        { id: 'sales', label: 'Sales', icon: ShoppingBag, group: 'primary' },
        { id: 'trace', label: 'Reverse Trace', icon: GitCommitHorizontal, group: 'primary' },
        { id: 'alerts', label: 'Regulatory Alerts', icon: ShieldAlert, group: 'secondary' },
        { id: 'expiry', label: 'Expiry Check', icon: Clock, group: 'secondary' },
        { id: 'directory', label: 'Directory & Schema', icon: Database, group: 'secondary' },
        { id: 'profile', label: 'Account', icon: User, group: 'secondary' },
      ];
  }
}

export function Sidebar({
  activeView,
  onSelectView,
  alertCount,
  profile,
  isAdmin,
  onResetDemo,
  onSwitchPov,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const items = getNavForRole(profile.role);
  const primary = items.filter((i) => i.group === 'primary');
  const secondary = items.filter((i) => i.group === 'secondary');

  const handleNav = (id: AppView) => {
    onSelectView(id);
    onCloseMobile();
  };

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNav(item.id)}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          isActive
            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.id === 'alerts' && alertCount > 0 && (
          <span className="font-mono text-xs font-semibold tabular-nums text-red-700 dark:text-red-400 shrink-0">
            {alertCount}
          </span>
        )}
      </button>
    );
  };

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-[248px]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleNav(profile.role === 'customer' ? 'trace' : 'overview')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <BrandMark size={26} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            MedTrace
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Main navigation">
        <div>
          <p className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
            {ROLE_LABELS[profile.role]}
          </p>
          <div className="space-y-1">{primary.map(renderLink)}</div>
        </div>
        <div>
          <p className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
            Compliance &amp; Account
          </p>
          <div className="space-y-1">{secondary.map(renderLink)}</div>
        </div>
      </nav>

      <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {profile.entityName}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {ROLE_LABELS[profile.role]} · {profile.displayName}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onSwitchPov();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Repeat className="w-3.5 h-3.5 shrink-0" />
          Change account role
        </button>

        {isAdmin &&
          (!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              Reset demo data
            </button>
          ) : (
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                Restore the baseline sample records?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setConfirmingReset(false);
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          ))}

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
