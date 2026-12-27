import { CheckCircle2, AlertTriangle, RotateCcw, ShieldAlert, ArrowDown } from 'lucide-react';
import { EnrichedBatch, MedTraceDB } from '../types/medtrace';
import { callReverseTrace } from '../lib/db';

interface ReverseTraceViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  selectedBatchId: string;
  onSelectBatch: (batchId: string) => void;
  onTamperHop: (logId: number) => void;
  onRestoreHop: (logId: number) => void;
  canTamperTest?: boolean;
  isCustomerView?: boolean;
}

export function ReverseTraceView({
  db,
  enrichedBatches,
  selectedBatchId,
  onSelectBatch,
  onTamperHop,
  onRestoreHop,
  canTamperTest = true,
  isCustomerView = false,
}: ReverseTraceViewProps) {
  const trace = callReverseTrace(db, selectedBatchId) ?? callReverseTrace(db, db.batches[0]?.BATCH_ID);

  if (!trace) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No batches available to trace.
      </div>
    );
  }

  const { batch, hops, sale, alerts, chainValid } = trace;

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {isCustomerView ? 'Verify medicine authenticity' : 'Reverse trace'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isCustomerView
              ? 'Check your medicine batch from manufacturer origin to the dispensing pharmacy.'
              : 'End-to-end provenance with live integrity verification on every custody transfer.'}
          </p>
        </div>

        <label className="block w-full lg:w-80 space-y-1">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Select batch to trace</span>
          <select
            value={batch.BATCH_ID}
            onChange={(e) => onSelectBatch(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {enrichedBatches.map((b) => (
              <option key={b.BATCH_ID} value={b.BATCH_ID}>
                {b.BATCH_ID} · {b.MED_NAME} ({b.TRANSFER_COUNT} hops
                {b.INV_STATUS === 'Sold' ? ', Sold' : ''})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Summary strip for selected batch */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Batch &amp; medicine</p>
          <p className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            <span className="font-mono">{batch.BATCH_ID}</span> · {batch.MED_NAME}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {batch.MED_CATEGORY} · {batch.M_NAME} ({batch.M_CITY})
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Dates &amp; shelf status</p>
          <p className="mt-1 font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
            {batch.MFG_DATE} → {batch.EXPIRY_DATE}
          </p>
          <p
            className={`text-xs mt-0.5 font-medium ${
              batch.IS_EXPIRED
                ? 'text-red-700 dark:text-red-400'
                : batch.IS_EXPIRING_SOON
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {batch.IS_EXPIRED
              ? `Expired (${Math.abs(batch.DAYS_TO_EXPIRY)} days ago)`
              : batch.IS_EXPIRING_SOON
                ? `Expiring in ${batch.DAYS_TO_EXPIRY} days`
                : `Valid (${batch.DAYS_TO_EXPIRY} days left)`}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current custody</p>
          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{batch.CURRENT_LOCATION}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {batch.QUANTITY} units · {batch.INV_STATUS}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Hash chain integrity</p>
          <div className="mt-1 flex items-center gap-1.5">
            {chainValid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                <span className="text-sm font-semibold text-blue-700 dark:text-blue-400">Chain intact</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
                <span className="text-sm font-semibold text-red-700 dark:text-red-400">Mismatch detected</span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {hops.length} transfer {hops.length === 1 ? 'hop' : 'hops'} verified against root
          </p>
        </div>
      </div>

      {/* Provenance chain */}
      <section className="space-y-0">
        {/* Origin node */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Origin · Manufacturer</p>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {batch.M_NAME} ({batch.M_CITY})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Manufactured <span className="font-mono tabular-nums">{batch.MFG_DATE}</span> ·{' '}
                {batch.MED_NAME} ({batch.MED_CATEGORY})
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Verification fingerprint</p>
              <p className="font-mono text-xs text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                {batch.ROOT_HASH}
              </p>
            </div>
          </div>
        </div>

        {/* Transfer hops */}
        {hops.length === 0 ? (
          <div className="py-6 flex flex-col items-center">
            <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            <div className="mt-2 w-full bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No transfer hops recorded yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                This batch remains at {batch.CURRENT_LOCATION} and cannot be sold until at least one
                transfer is recorded.
              </p>
            </div>
          </div>
        ) : (
          hops.map((hop, idx) => {
            const isValid = hop.HASH_LINK_VALID && hop.HASH_MATCH_VALID;
            return (
              <div key={hop.LOG_ID} className="flex flex-col items-center">
                <div className="flex flex-col items-center py-1 text-slate-400 dark:text-slate-500">
                  <div className="w-px h-5 bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                  <ArrowDown className="w-3.5 h-3.5 -mt-1" aria-hidden="true" />
                </div>

                <div
                  className={`w-full bg-white dark:bg-slate-900 rounded-xl border p-5 ${
                    isValid ? 'border-slate-200 dark:border-slate-800' : 'border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/30'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                          Hop {idx + 1} · LOG_ID #{hop.LOG_ID}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{hop.TRANSFER_DATE}</span>
                        <span aria-hidden="true">·</span>
                        {isValid ? (
                          <span className="text-blue-700 dark:text-blue-400 font-medium inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Hash valid
                          </span>
                        ) : (
                          <span className="text-red-700 dark:text-red-400 font-medium inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Hash mismatch
                          </span>
                        )}
                      </div>

                      <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {hop.SENDER_NAME}{' '}
                        <span className="font-normal text-slate-400 dark:text-slate-500 mx-1">→</span>{' '}
                        {hop.RECEIVER_NAME}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {hop.SENDER_TYPE} to {hop.RECEIVER_TYPE}
                      </p>
                    </div>

                    {canTamperTest && (
                      <div className="flex items-center gap-2 shrink-0">
                        {isValid ? (
                          <button
                            type="button"
                            onClick={() => onTamperHop(hop.LOG_ID)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:border-red-900/80 hover:text-red-700 dark:hover:text-red-400 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors whitespace-nowrap"
                          >
                            Simulate tamper
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRestoreHop(hop.LOG_ID)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore hash
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">PARENT_HASH</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 break-all">{hop.PARENT_HASH}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">CURRENT_HASH (stored)</span>
                      <span
                        className={`font-mono break-all ${
                          hop.HASH_MATCH_VALID ? 'text-blue-800 dark:text-blue-300' : 'text-red-700 dark:text-red-400 font-medium'
                        }`}
                      >
                        {hop.CURRENT_HASH}
                      </span>
                    </div>
                    {!hop.HASH_MATCH_VALID && (
                      <div className="lg:col-span-2">
                        <span className="text-red-700 dark:text-red-400 font-medium block">
                          Expected hash recomputed by Generate_Hash()
                        </span>
                        <span className="font-mono text-slate-700 dark:text-slate-300 break-all">
                          {hop.EXPECTED_HASH}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Sale terminal node */}
        {sale && (
          <div className="flex flex-col items-center">
            <div className="flex flex-col items-center py-1 text-slate-400 dark:text-slate-500">
              <div className="w-px h-5 bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
              <ArrowDown className="w-3.5 h-3.5 -mt-1" aria-hidden="true" />
            </div>
            <div className="w-full bg-slate-900 dark:bg-slate-800 text-white rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-300">
                    End customer sale · SALE_ID #{sale.SALE_ID}
                  </p>
                  <h3 className="font-display text-base font-semibold mt-0.5">{sale.CUST_NAME}</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Dispensed by {sale.SELLER_NAME} · Phone{' '}
                    <span className="font-mono tabular-nums">{sale.PHONE}</span>
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Sale date</p>
                  <p className="font-mono text-sm font-medium tabular-nums mt-0.5">
                    {sale.SALE_DATE}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Alerts linked to this batch */}
      {alerts.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/80 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-red-100 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/40 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-red-900 dark:text-red-200">
              Regulatory alerts for {batch.BATCH_ID} ({alerts.length})
            </h3>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {alerts.map((a) => (
              <li
                key={a.ALERT_ID}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <span className="text-slate-800 dark:text-slate-200">{a.REASON}</span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  #{a.ALERT_ID} · {a.ALERT_TIME}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
