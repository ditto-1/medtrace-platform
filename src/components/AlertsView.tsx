import { useState } from 'react';
import { Search, Trash2, GitCommitHorizontal, CheckCircle2 } from 'lucide-react';
import { EnrichedBatch, MedTraceDB } from '../types/medtrace';

interface AlertsViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  onInspectBatch: (batchId: string) => void;
  onDismissAlert: (alertId: number) => void;
  onTestDuplicateTrigger: (batchId: string) => void;
  canManageAlerts?: boolean;
}

export function AlertsView({
  db,
  enrichedBatches,
  onInspectBatch,
  onDismissAlert,
  onTestDuplicateTrigger,
  canManageAlerts = true,
}: AlertsViewProps) {
  const [query, setQuery] = useState('');

  const rows = [...db.alerts]
    .sort((a, b) => b.ALERT_ID - a.ALERT_ID)
    .map((a) => {
      const batch = enrichedBatches.find((b) => b.BATCH_ID === a.BATCH_ID);
      return {
        ...a,
        EXPIRY_DATE: batch?.EXPIRY_DATE ?? '—',
        MED_NAME: batch?.MED_NAME ?? '—',
      };
    })
    .filter((a) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        a.BATCH_ID.toLowerCase().includes(q) ||
        a.REASON.toLowerCase().includes(q) ||
        a.MED_NAME.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Regulatory alerts
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Security and compliance alerts flagged across the supply chain.
          </p>
        </div>

        {canManageAlerts && (
          <button
            type="button"
            onClick={() => onTestDuplicateTrigger(db.batches[0]?.BATCH_ID ?? 'B001')}
            className="px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            Run duplicate check
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {rows.length} {rows.length === 1 ? 'alert' : 'alerts'} logged
        </p>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by batch or reason…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {rows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No regulatory alerts
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              All recent transfers and sales satisfied database constraints. Try triggering a
              duplicate batch insert, transferring a sold batch, or selling a batch without transfer
              history to watch alerts appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Alert ID</th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Expiry date</th>
                  <th className="py-3 px-4">Logged at</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((a) => (
                  <tr key={a.ALERT_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      #{a.ALERT_ID}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {a.BATCH_ID}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{a.MED_NAME}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-200 max-w-md">{a.REASON}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {a.EXPIRY_DATE}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {a.ALERT_TIME}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onInspectBatch(a.BATCH_ID)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200"
                        >
                          <GitCommitHorizontal className="w-3.5 h-3.5" />
                          Trace
                        </button>
                        {canManageAlerts && (
                          <button
                            type="button"
                            onClick={() => onDismissAlert(a.ALERT_ID)}
                            aria-label={`Dismiss alert ${a.ALERT_ID}`}
                            className="text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
