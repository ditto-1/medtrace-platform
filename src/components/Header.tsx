import { Bell, Menu } from 'lucide-react';
import { AppView, UserRole } from '../types/medtrace';
import { ThemeMode } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';

const VIEW_LABELS: Record<AppView, string> = {
  overview: 'Overview',
  batches: 'Batch Registry',
  transfers: 'Transfers',
  sales: 'Sales',
  trace: 'Reverse Trace',
  alerts: 'Regulatory Alerts',
  expiry: 'Expiry Check',
  directory: 'Directory & Schema',
  purchases: 'My Purchases',
  profile: 'Account',
};

const ROLE_LABELS: Record<UserRole, string> = {
  manufacturer: 'Manufacturer',
  distributor: 'Distributor',
  pharmacy: 'Pharmacy',
  customer: 'Customer',
  regulator: 'Regulator',
};

interface HeaderProps {
  activeView: AppView;
  role: UserRole;
  onOpenMobileMenu: () => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  unreadAlarmCount: number;
  criticalAlarmCount: number;
  onOpenAlarms: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function Header({
  activeView,
  role,
  onOpenMobileMenu,
  onPrimaryAction,
  primaryActionLabel,
  unreadAlarmCount,
  criticalAlarmCount,
  onOpenAlarms,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const title =
    role === 'customer' && activeView === 'trace'
      ? 'Verify Medicine'
      : role === 'pharmacy' && activeView === 'batches'
        ? 'Shelf Stock'
        : role === 'manufacturer' && activeView === 'batches'
          ? 'My Batches'
          : role === 'distributor' && activeView === 'batches'
            ? 'Inventory'
            : VIEW_LABELS[activeView];

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
            {ROLE_LABELS[role]}
          </span>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate whitespace-nowrap">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />

        <button
          type="button"
          onClick={onOpenAlarms}
          aria-label={`Open alarms (${unreadAlarmCount} unread)`}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            criticalAlarmCount > 0
              ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950'
              : unreadAlarmCount > 0
                ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Alarms</span>
          {unreadAlarmCount > 0 && (
            <span className="font-mono text-xs font-semibold tabular-nums">
              {unreadAlarmCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onPrimaryAction}
          className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          {primaryActionLabel}
        </button>
      </div>
    </header>
  );
}
