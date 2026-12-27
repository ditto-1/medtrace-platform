import { AlertTriangle, ArrowRight } from 'lucide-react';
import { EntityAlarm } from '../lib/alarms';
import { UserRole } from '../types/medtrace';

interface AlarmBannerProps {
  unackedAlarms: EntityAlarm[];
  entityName: string;
  role: UserRole;
  onOpenDrawer: () => void;
  onInspectBatch: (batchId: string) => void;
}

export function AlarmBanner({
  unackedAlarms,
  entityName,
  role,
  onOpenDrawer,
  onInspectBatch,
}: AlarmBannerProps) {
  if (unackedAlarms.length === 0) return null;

  const critical = unackedAlarms.filter((a) => a.severity === 'critical');
  const lead = critical[0] ?? unackedAlarms[0];
  const isCritical = critical.length > 0;

  return (
    <div
      role="alert"
      className={`border-b px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isCritical
          ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/80 text-red-950 dark:text-red-100'
          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/80 text-amber-950 dark:text-amber-100'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
            isCritical ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
          }`}
        />
        <p className="text-xs sm:text-sm leading-snug min-w-0">
          <span className="font-semibold">
            {isCritical
              ? role === 'customer'
                ? 'Safety alert'
                : `${critical.length} active critical ${critical.length === 1 ? 'alarm' : 'alarms'}`
              : `${unackedAlarms.length} ${unackedAlarms.length === 1 ? 'warning' : 'warnings'}`}
          </span>
          <span
            className={
              isCritical
                ? 'text-red-800/85 dark:text-red-200/80'
                : 'text-amber-800/85 dark:text-amber-200/80'
            }
          >
            {' '}
            for {entityName} · {lead.title}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0 pl-6 sm:pl-0">
        <button
          type="button"
          onClick={() => onInspectBatch(lead.batchId)}
          className={`text-xs font-medium underline underline-offset-2 whitespace-nowrap ${
            isCritical
              ? 'text-red-800 dark:text-red-300 hover:text-red-950 dark:hover:text-white'
              : 'text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white'
          }`}
        >
          Inspect {lead.batchId}
        </button>
        <button
          type="button"
          onClick={onOpenDrawer}
          className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
            isCritical
              ? 'bg-red-700 hover:bg-red-800 text-white'
              : 'bg-amber-700 hover:bg-amber-800 text-white'
          }`}
        >
          View alarms ({unackedAlarms.length})
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
