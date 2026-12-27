import { useEffect, useState } from 'react';
import { GitCommitHorizontal } from 'lucide-react';
import { EnrichedBatch, MedTraceDB } from '../types/medtrace';
import { nextSaleId } from '../lib/db';

interface SalesViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  onProcessSale: (params: {
    saleId: number;
    batchId: string;
    custId: number;
    sId: number;
  }) => boolean;
  onInspectBatch: (batchId: string) => void;
}

export function SalesView({
  db,
  enrichedBatches,
  onProcessSale,
  onInspectBatch,
}: SalesViewProps) {
  const defaultBatch =
    enrichedBatches.find((b) => b.INV_STATUS === 'Available' && b.TRANSFER_COUNT > 0) ??
    enrichedBatches[0];

  const [batchId, setBatchId] = useState(defaultBatch?.BATCH_ID ?? 'B002');
  const [custId, setCustId] = useState(db.customers[0]?.CUST_ID ?? 1);
  const [sellerId, setSellerId] = useState(defaultBatch?.S_ID ?? 3);
  const [saleId, setSaleId] = useState(nextSaleId(db));

  useEffect(() => {
    setSaleId(nextSaleId(db));
  }, [db.sales.length, db]);

  const selectedBatch = enrichedBatches.find((b) => b.BATCH_ID === batchId);

  const handleBatchChange = (nextBatchId: string) => {
    setBatchId(nextBatchId);
    const b = enrichedBatches.find((x) => x.BATCH_ID === nextBatchId);
    if (b?.S_ID) setSellerId(b.S_ID);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onProcessSale({
      saleId: Number(saleId),
      batchId,
      custId: Number(custId),
      sId: Number(sellerId),
    });
  };

  const getCustomerName = (id: number) =>
    db.customers.find((c) => c.CUST_ID === id)?.CUST_NAME ?? `#${id}`;
  const getStakeholderName = (id: number) =>
    db.stakeholders.find((s) => s.S_ID === id)?.S_NAME ?? `#${id}`;

  const sortedSales = [...db.sales].sort((a, b) => b.SALE_ID - a.SALE_ID);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Sales
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Dispense verified batches to customers and prevent duplicate sales.
        </p>
      </div>

      {/* Process sale form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="mb-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Record customer sale
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unverified or already-sold batches cannot be dispensed and will trigger an alert.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Batch</span>
              <select
                value={batchId}
                onChange={(e) => handleBatchChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {enrichedBatches.map((b) => (
                  <option key={b.BATCH_ID} value={b.BATCH_ID}>
                    {b.BATCH_ID} · {b.MED_NAME} ({b.INV_STATUS}, {b.TRANSFER_COUNT} hops)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Customer</span>
              <select
                value={custId}
                onChange={(e) => setCustId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {db.customers.map((c) => (
                  <option key={c.CUST_ID} value={c.CUST_ID}>
                    {c.CUST_ID} · {c.CUST_NAME}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Seller stakeholder</span>
              <select
                value={sellerId}
                onChange={(e) => setSellerId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {db.stakeholders.map((s) => (
                  <option key={s.S_ID} value={s.S_ID}>
                    {s.S_ID} · {s.S_NAME} ({s.S_TYPE})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sale ID</span>
              <input
                type="number"
                required
                value={saleId}
                onChange={(e) => setSaleId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs">
              {selectedBatch && selectedBatch.INV_STATUS === 'Sold' ? (
                <span className="text-red-700 dark:text-red-400 font-medium">
                  {batchId} is already sold. Submitting will trigger duplicate-sale rollback and log
                  an alert.
                </span>
              ) : selectedBatch && selectedBatch.TRANSFER_COUNT === 0 ? (
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {batchId} has no verified transfer history. Submitting will roll back and raise an
                  unauthorized-sale alert.
                </span>
              ) : (
                <span className="text-blue-700 dark:text-blue-400 font-medium">
                  Eligible for sale: {selectedBatch?.TRANSFER_COUNT ?? 0} verified transfer
                  {selectedBatch?.TRANSFER_COUNT === 1 ? '' : 's'} and Available status.
                </span>
              )}
            </p>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Complete sale
            </button>
          </div>
        </form>
      </section>

      {/* Sales history */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Completed sales
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {sortedSales.length} {sortedSales.length === 1 ? 'sale' : 'sales'} recorded in{' '}
            <span className="font-mono">SALES</span> (unique per batch)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Sale ID</th>
                <th className="py-3 px-4">Batch</th>
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Dispensed by</th>
                <th className="py-3 px-4">Sale date</th>
                <th className="py-3 px-5 text-right">Trace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedSales.map((s) => {
                const b = enrichedBatches.find((x) => x.BATCH_ID === s.BATCH_ID);
                return (
                  <tr key={s.SALE_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      #{s.SALE_ID}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {s.BATCH_ID}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{b?.MED_NAME ?? '—'}</td>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100 font-medium">
                      {getCustomerName(s.CUST_ID)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {getStakeholderName(s.S_ID)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {s.SALE_DATE}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectBatch(s.BATCH_ID)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200 whitespace-nowrap"
                      >
                        <GitCommitHorizontal className="w-3.5 h-3.5" />
                        Trace
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
