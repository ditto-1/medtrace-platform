import { ArrowRight } from 'lucide-react';
import { AppView, EnrichedBatch, MedTraceDB } from '../types/medtrace';

interface OverviewViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  onNavigate: (view: AppView) => void;
  onInspectBatch: (batchId: string) => void;
  perspectiveTitle?: string;
  perspectiveSubtitle?: string;
}

export function OverviewView({
  db,
  enrichedBatches,
  onNavigate,
  onInspectBatch,
  perspectiveTitle,
  perspectiveSubtitle,
}: OverviewViewProps) {
  const totalBatches = enrichedBatches.length;
  const totalUnits = enrichedBatches.reduce((sum, b) => sum + b.QUANTITY, 0);
  const verifiedCount = enrichedBatches.filter((b) => b.IS_VERIFIED).length;
  const soldCount = enrichedBatches.filter((b) => b.INV_STATUS === 'Sold').length;
  const expiredCount = enrichedBatches.filter((b) => b.IS_EXPIRED).length;
  const expiringSoonCount = enrichedBatches.filter((b) => b.IS_EXPIRING_SOON).length;

  const stakeholderLoad = db.stakeholders
    .map((s) => {
      const held = enrichedBatches.filter((b) => b.S_ID === s.S_ID);
      const units = held.reduce((sum, b) => sum + b.QUANTITY, 0);
      return { ...s, batchCount: held.length, units };
    })
    .sort((a, b) => b.units - a.units);

  const maxUnits = Math.max(...stakeholderLoad.map((s) => s.units), 1);

  const recentTransfers = [...db.transferLogs]
    .sort((a, b) => b.TRANSFER_DATE.localeCompare(a.TRANSFER_DATE) || b.LOG_ID - a.LOG_ID)
    .slice(0, 6);

  const expiryWatch = [...enrichedBatches]
    .filter((b) => b.DAYS_TO_EXPIRY <= 30)
    .sort((a, b) => a.DAYS_TO_EXPIRY - b.DAYS_TO_EXPIRY)
    .slice(0, 5);

  const getStakeholderName = (id: number) =>
    db.stakeholders.find((s) => s.S_ID === id)?.S_NAME ?? `#${id}`;

  return (
    <div className="space-y-8">
      {/* Intro heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {perspectiveTitle || 'Supply chain summary'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {perspectiveSubtitle ||
              `Live state across ${db.manufacturers.length} manufacturers, ${db.stakeholders.length} stakeholders, and ${totalUnits.toLocaleString()} tracked units.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('trace')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
        >
          Open reverse trace
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Flat single-elevation KPI strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered batches</p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {totalBatches}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {totalBatches - soldCount} available · {soldCount} sold
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 dark:border-slate-800 sm:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Verified batches</p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-blue-700 dark:text-blue-400 tabular-nums">
            {verifiedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Logged transfers &amp; unexpired
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Transfer records</p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {db.transferLogs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {db.sales.length} completed sales
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 dark:border-slate-800 sm:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Regulatory alerts</p>
          <p
            className={`mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums ${
              db.alerts.length > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {db.alerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {expiredCount} expired · {expiringSoonCount} due soon
          </p>
        </div>
      </div>

      {/* Custody distribution + Expiry watch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Current inventory by stakeholder
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Units currently assigned across the supply chain (from CURRENT_BATCH_LOCATIONS)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('batches')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
            >
              View registry
            </button>
          </div>
          <div className="space-y-4 flex-1">
            {stakeholderLoad.map((item) => {
              const pct = Math.max((item.units / maxUnits) * 100, item.units > 0 ? 4 : 0);
              return (
                <div key={item.S_ID} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <div className="min-w-0 flex items-baseline gap-2">
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.S_NAME}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                        {item.S_TYPE}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {item.units} units · {item.batchCount} {item.batchCount === 1 ? 'batch' : 'batches'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          item.S_TYPE === 'Manufacturer'
                            ? '#1D4ED8'
                            : item.S_TYPE === 'Distributor'
                              ? '#475569'
                              : '#0284c7',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Expiry watch
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Batches expired or within 30 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expiry')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
            >
              Run check
            </button>
          </div>
          {expiryWatch.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              All batches are outside the 30-day expiry window.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {expiryWatch.map((b) => (
                <li key={b.BATCH_ID} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onInspectBatch(b.BATCH_ID)}
                      className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:text-blue-400 transition-colors flex items-center gap-2"
                    >
                      <span className="font-mono">{b.BATCH_ID}</span>
                      <span className="text-slate-600 dark:text-slate-400 font-normal truncate">{b.MED_NAME}</span>
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {b.CURRENT_LOCATION} · <span className="font-mono tabular-nums">{b.EXPIRY_DATE}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
                      b.IS_EXPIRED ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {b.IS_EXPIRED
                      ? `Expired (${Math.abs(b.DAYS_TO_EXPIRY)}d ago)`
                      : `In ${b.DAYS_TO_EXPIRY}d`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent transfer ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent transfer log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest hash-chained movements across stakeholders
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transfers')}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
          >
            All transfers
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/60">
                <th className="py-2.5 px-6">Log</th>
                <th className="py-2.5 px-4">Batch</th>
                <th className="py-2.5 px-4">From</th>
                <th className="py-2.5 px-4">To</th>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-6 text-right">Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransfers.map((log) => (
                <tr key={log.LOG_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                  <td className="py-3 px-6 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    #{log.LOG_ID}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onInspectBatch(log.BATCH_ID)}
                      className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      {log.BATCH_ID}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {getStakeholderName(log.SENDER_ID)}
                  </td>
                  <td className="py-3 px-4 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap">
                    {getStakeholderName(log.RECEIVER_ID)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {log.TRANSFER_DATE}
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {log.CURRENT_HASH.slice(0, 12)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
