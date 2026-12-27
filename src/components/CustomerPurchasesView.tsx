import { GitCommitHorizontal, CheckCircle2 } from 'lucide-react';
import { EnrichedBatch, MedTraceDB, UserProfile } from '../types/medtrace';

interface CustomerPurchasesViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  profile: UserProfile;
  onVerifyBatch: (batchId: string) => void;
}

export function CustomerPurchasesView({
  db,
  enrichedBatches,
  profile,
  onVerifyBatch,
}: CustomerPurchasesViewProps) {
  const mySales = db.sales
    .filter((s) => s.CUST_ID === profile.entityId)
    .sort((a, b) => b.SALE_DATE.localeCompare(a.SALE_DATE) || b.SALE_ID - a.SALE_ID);

  const getStakeholderName = (id: number) =>
    db.stakeholders.find((s) => s.S_ID === id)?.S_NAME ?? `Pharmacy #${id}`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          My purchases
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Medicines dispensed to <span className="font-medium text-slate-700 dark:text-slate-300">{profile.entityName}</span>.
          Select any item to verify its origin and authenticity.
        </p>
      </div>

      {mySales.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-2">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No purchases linked yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            You can still enter any batch ID in <span className="font-medium">Verify Medicine</span>{' '}
            to check its authenticity.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mySales.map((sale) => {
            const batch = enrichedBatches.find((b) => b.BATCH_ID === sale.BATCH_ID);
            const hopCount = db.transferLogs.filter((t) => t.BATCH_ID === sale.BATCH_ID).length;
            return (
              <div
                key={sale.SALE_ID}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {sale.BATCH_ID} · Sale #{sale.SALE_ID}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {batch?.MED_NAME ?? 'Medicine batch'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {batch?.MED_CATEGORY ?? '—'} · {batch?.M_NAME ?? 'Manufacturer'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {hopCount} hops
                  </span>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">Dispensed by</span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium">{getStakeholderName(sale.S_ID)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">Purchase date</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">{sale.SALE_DATE}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">Expiry date</span>
                    <span
                      className={`font-mono tabular-nums ${
                        batch?.IS_EXPIRED ? 'text-red-700 dark:text-red-400 font-medium' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {batch?.EXPIRY_DATE ?? '—'}
                    </span>
                  </div>
                  <div className="flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => onVerifyBatch(sale.BATCH_ID)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200 whitespace-nowrap"
                    >
                      <GitCommitHorizontal className="w-3.5 h-3.5" />
                      Verify chain
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
