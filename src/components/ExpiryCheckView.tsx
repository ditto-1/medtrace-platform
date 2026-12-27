import { useState } from 'react';
import { GitCommitHorizontal } from 'lucide-react';
import { MedTraceDB } from '../types/medtrace';
import { callExpiryCheck } from '../lib/db';

interface ExpiryCheckViewProps {
  db: MedTraceDB;
  onInspectBatch: (batchId: string) => void;
}

export function ExpiryCheckView({ db, onInspectBatch }: ExpiryCheckViewProps) {
  const [stakeholderId, setStakeholderId] = useState<number | 'all'>('all');
  const [windowDays, setWindowDays] = useState<number>(30);

  const results = callExpiryCheck(db, stakeholderId, windowDays);
  const expiredCount = results.filter((r) => r.STATUS === 'Expired').length;
  const expiringSoonCount = results.filter((r) => r.STATUS === 'Expiring Soon').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Expiry check
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Scan inventory for expired and soon-to-expire batches within your selected window.
        </p>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-4 flex-1">
          <label className="block flex-1 max-w-xs space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Stakeholder scope</span>
            <select
              value={stakeholderId}
              onChange={(e) =>
                setStakeholderId(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All stakeholders</option>
              {db.stakeholders.map((s) => (
                <option key={s.S_ID} value={s.S_ID}>
                  {s.S_ID} · {s.S_NAME} ({s.S_TYPE})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">Expiry window</span>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {[15, 30, 90, 365].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md tabular-nums whitespace-nowrap transition-colors ${
                    windowDays === days
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {days} days
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-sm text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
          <span className="font-semibold text-red-700 dark:text-red-400">{expiredCount}</span> expired ·{' '}
          <span className="font-semibold text-amber-700 dark:text-amber-400">{expiringSoonCount}</span> expiring soon
        </div>
      </div>

      {/* Results table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {results.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            No batches for this stakeholder expire within {windowDays} days.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Batch</th>
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Expiry date</th>
                  <th className="py-3 px-4 text-right">Days delta</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4">Inventory</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Trace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {results.map((r) => (
                  <tr key={r.BATCH_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {r.BATCH_ID}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-900 dark:text-slate-100">{r.MED_NAME}</span>{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400">· {r.MED_CATEGORY}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {r.EXPIRY_DATE}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs tabular-nums font-medium ${
                        r.DAYS_REMAINING < 0 ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {r.DAYS_REMAINING < 0
                        ? `${r.DAYS_REMAINING}d`
                        : `+${r.DAYS_REMAINING}d`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {r.QUANTITY}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{r.INV_STATUS}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          r.STATUS === 'Expired' ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {r.STATUS}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectBatch(r.BATCH_ID)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200 whitespace-nowrap"
                      >
                        <GitCommitHorizontal className="w-3.5 h-3.5" />
                        Trace
                      </button>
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
