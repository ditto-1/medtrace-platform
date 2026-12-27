import { useEffect, useState } from 'react';
import {
  X,
  AlertTriangle,
  Clock,
  ShieldAlert,
  CheckCircle2,
  GitCommitHorizontal,
  CheckCheck,
} from 'lucide-react';
import { AlarmCategory, EntityAlarm } from '../lib/alarms';

type DrawerFilter = 'all' | 'unread' | AlarmCategory;

interface AlarmDrawerProps {
  open: boolean;
  onClose: () => void;
  alarms: EntityAlarm[];
  acknowledgedIds: Set<string>;
  entityName: string;
  onAcknowledge: (id: string) => void;
  onAcknowledgeAll: () => void;
  onInspectBatch: (batchId: string) => void;
}

const CATEGORY_LABEL: Record<AlarmCategory, string> = {
  tamper: 'Tampering',
  expiry: 'Expiry',
  unauthorized: 'Unauthorized',
};

export function AlarmDrawer({
  open,
  onClose,
  alarms,
  acknowledgedIds,
  entityName,
  onAcknowledge,
  onAcknowledgeAll,
  onInspectBatch,
}: AlarmDrawerProps) {
  const [filter, setFilter] = useState<DrawerFilter>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const unreadCount = alarms.filter((a) => !acknowledgedIds.has(a.id)).length;
  const filtered = alarms.filter((a) => {
    if (filter === 'unread') return !acknowledgedIds.has(a.id);
    if (filter === 'tamper' || filter === 'expiry' || filter === 'unauthorized') {
      return a.category === filter;
    }
    return true;
  });

  const renderIcon = (alarm: EntityAlarm) => {
    const color =
      alarm.severity === 'critical'
        ? 'text-red-700 dark:text-red-400'
        : 'text-amber-700 dark:text-amber-400';
    if (alarm.category === 'expiry') return <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />;
    if (alarm.category === 'unauthorized')
      return <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />;
    return <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Entity alarm inbox"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 shadow-xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Alarms &amp; notices
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Routed to <span className="font-medium text-slate-700 dark:text-slate-200">{entityName}</span> ·{' '}
              <span className="tabular-nums">{unreadCount} unacknowledged</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onAcknowledgeAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Acknowledge all
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close alarms"
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto shrink-0">
          {(
            [
              { id: 'all', label: `All (${alarms.length})` },
              { id: 'unread', label: `Unread (${unreadCount})` },
              { id: 'tamper', label: 'Tampering' },
              { id: 'unauthorized', label: 'Unauthorized' },
              { id: 'expiry', label: 'Expiry' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                filter === t.id
                  ? 'bg-blue-700 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto" />
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                No alarms here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                No tampering, expiry, or unauthorized incidents match this filter for {entityName}.
              </p>
            </div>
          ) : (
            filtered.map((alarm) => {
              const isAck = acknowledgedIds.has(alarm.id);
              return (
                <article
                  key={alarm.id}
                  className={`px-6 py-4 space-y-2.5 transition-colors ${
                    isAck ? 'bg-slate-50/70 dark:bg-slate-950/40 opacity-80' : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {renderIcon(alarm)}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span
                          className={`font-semibold ${
                            alarm.severity === 'critical'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {alarm.severity === 'critical' ? 'Critical' : 'Warning'}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {CATEGORY_LABEL[alarm.category]}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {alarm.timestamp}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {alarm.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {alarm.message}
                      </p>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                        Why notified:{' '}
                        <span className="text-slate-700 dark:text-slate-200 font-medium">
                          {alarm.reasonForViewer}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        Notified entities: {alarm.affectedEntities.join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onInspectBatch(alarm.batchId);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      <GitCommitHorizontal className="w-3.5 h-3.5" />
                      Trace batch
                    </button>
                    {!isAck ? (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(alarm.id)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                        Acknowledged
                      </span>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
