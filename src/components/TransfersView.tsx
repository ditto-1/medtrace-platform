import { useState } from 'react';
import { ArrowRight, GitCommitHorizontal } from 'lucide-react';
import { EnrichedBatch, MedTraceDB } from '../types/medtrace';
import { getLatestParentHash } from '../lib/db';

interface TransfersViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  onRecordTransfer: (params: {
    logId: number;
    batchId: string;
    senderId: number;
    receiverId: number;
  }) => boolean;
  onInspectBatch: (batchId: string) => void;
}

export function TransfersView({
  db,
  enrichedBatches,
  onRecordTransfer,
  onInspectBatch,
}: TransfersViewProps) {
  const [batchId, setBatchId] = useState('');
  const [senderId, setSenderId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [logId, setLogId] = useState('');
  const [filterBatch, setFilterBatch] = useState<string>('all');

  const selectedBatch = batchId
    ? enrichedBatches.find((b) => b.BATCH_ID === batchId)
    : undefined;
  const parentHash = batchId ? getLatestParentHash(db, batchId) : null;
  const numericSenderId = senderId ? Number(senderId) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId || !senderId || !receiverId || !logId) return;
    const ok = onRecordTransfer({
      logId: Number(logId),
      batchId,
      senderId: Number(senderId),
      receiverId: Number(receiverId),
    });
    if (ok) {
      setBatchId('');
      setSenderId('');
      setReceiverId('');
      setLogId('');
    }
  };

  const senderMatchesOwner =
    selectedBatch?.INV_STATUS === 'Available' &&
    numericSenderId !== null &&
    selectedBatch.S_ID === numericSenderId;

  const getStakeholderName = (id: number) =>
    db.stakeholders.find((s) => s.S_ID === id)?.S_NAME ?? `#${id}`;

  const logs = [...db.transferLogs]
    .filter((l) => (filterBatch === 'all' ? true : l.BATCH_ID === filterBatch))
    .sort((a, b) => b.TRANSFER_DATE.localeCompare(a.TRANSFER_DATE) || b.LOG_ID - a.LOG_ID);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Transfers
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Record custody transfers between verified stakeholders with tamper-evident verification.
        </p>
      </div>

      {/* Record Transfer form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="mb-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Record custody transfer
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unauthorized sender or sold-batch transfers are automatically blocked and logged as alerts.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Batch</span>
              <select
                required
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Select batch</option>
                {enrichedBatches.map((b) => (
                  <option key={b.BATCH_ID} value={b.BATCH_ID}>
                    {b.BATCH_ID} · {b.MED_NAME} ({b.INV_STATUS})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sender stakeholder</span>
              <select
                required
                value={senderId}
                onChange={(e) => setSenderId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Select sender</option>
                {db.stakeholders.map((s) => (
                  <option key={s.S_ID} value={String(s.S_ID)}>
                    {s.S_ID} · {s.S_NAME}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Receiver stakeholder</span>
              <select
                required
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Select receiver</option>
                {db.stakeholders.map((s) => (
                  <option key={s.S_ID} value={String(s.S_ID)}>
                    {s.S_ID} · {s.S_NAME} ({s.S_TYPE})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Log ID</span>
              <input
                type="number"
                required
                min={1}
                value={logId}
                onChange={(e) => setLogId(e.target.value)}
                placeholder="Enter log ID"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1 min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Parent hash to chain from:{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
                  {parentHash ? `${parentHash}` : '—'}
                </span>
              </div>
              {selectedBatch && numericSenderId !== null ? (
                <p className="text-xs">
                  {selectedBatch.INV_STATUS === 'Sold' ? (
                    <span className="text-red-700 dark:text-red-400 font-medium">
                      Batch {batchId} is Sold — submitting will roll back and raise a regulatory alert.
                    </span>
                  ) : senderMatchesOwner ? (
                    <span className="text-blue-700 dark:text-blue-400 font-medium">
                      Ownership check passed: {getStakeholderName(numericSenderId)} holds {batchId}.
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      Current owner is {selectedBatch.CURRENT_LOCATION}. Submitting with this sender
                      will be blocked and logged as an alert.
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Fill in the batch, sender, receiver, and log ID to record a transfer.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Execute transfer
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Transfer ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Transfer log ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {logs.length} recorded {logs.length === 1 ? 'transfer' : 'transfers'}
            </p>
          </div>
          <select
            aria-label="Filter transfer log by batch"
            value={filterBatch}
            onChange={(e) => setFilterBatch(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All batches</option>
            {db.batches.map((b) => (
              <option key={b.BATCH_ID} value={b.BATCH_ID}>
                {b.BATCH_ID}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Log ID</th>
                <th className="py-3 px-4">Batch</th>
                <th className="py-3 px-4">Sender</th>
                <th className="py-3 px-4">Receiver</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Parent hash</th>
                <th className="py-3 px-4">Current hash</th>
                <th className="py-3 px-5 text-right">Trace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.LOG_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                  <td className="py-3 px-5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    #{log.LOG_ID}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {log.BATCH_ID}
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
                  <td
                    className="py-3 px-4 font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums"
                    title={log.PARENT_HASH}
                  >
                    {log.PARENT_HASH.slice(0, 10)}…
                  </td>
                  <td
                    className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums"
                    title={log.CURRENT_HASH}
                  >
                    {log.CURRENT_HASH.slice(0, 10)}…
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectBatch(log.BATCH_ID)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200 whitespace-nowrap"
                    >
                      <GitCommitHorizontal className="w-3.5 h-3.5" />
                      Verify
                    </button>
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
