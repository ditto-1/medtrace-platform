import { useMemo, useState } from 'react';
import { Search, Plus, GitCommitHorizontal, ShieldAlert } from 'lucide-react';
import { EnrichedBatch, MedTraceDB } from '../types/medtrace';
import { Modal } from './Modal';

type RegistryFilter = 'all' | 'verified' | 'available' | 'sold' | 'attention';

interface BatchRegistryViewProps {
  db: MedTraceDB;
  enrichedBatches: EnrichedBatch[];
  onInspectBatch: (batchId: string) => void;
  onCreateBatch: (params: {
    batchId: string;
    medId: number;
    mfgDate: string;
    expiryDate: string;
    stakeholderId: number;
    quantity: number;
  }) => boolean;
  onTestDuplicateTrigger: (batchId: string) => void;
  showCreateModal: boolean;
  setShowCreateModal: (open: boolean) => void;
  canRegisterBatch?: boolean;
  canTestTriggers?: boolean;
  heading?: string;
}

export function BatchRegistryView({
  db,
  enrichedBatches,
  onInspectBatch,
  onCreateBatch,
  onTestDuplicateTrigger,
  showCreateModal,
  setShowCreateModal,
  canRegisterBatch = true,
  canTestTriggers = true,
  heading = 'Batch registry',
}: BatchRegistryViewProps) {
  const [filter, setFilter] = useState<RegistryFilter>('all');
  const [query, setQuery] = useState('');

  // Form state for new batch
  const [batchId, setBatchId] = useState(`B0${db.batches.length + 11}`.slice(0, 10));
  const [medId, setMedId] = useState(db.medicines[0]?.MED_ID ?? 101);
  const [mfgDate, setMfgDate] = useState('2026-01-15');
  const [expiryDate, setExpiryDate] = useState('2028-01-15');
  const [stakeholderId, setStakeholderId] = useState(db.stakeholders[0]?.S_ID ?? 1);
  const [quantity, setQuantity] = useState(100);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedBatches.filter((b) => {
      if (filter === 'verified' && !b.IS_VERIFIED) return false;
      if (filter === 'available' && b.INV_STATUS !== 'Available') return false;
      if (filter === 'sold' && b.INV_STATUS !== 'Sold') return false;
      if (filter === 'attention' && !b.IS_EXPIRED && !b.IS_EXPIRING_SOON && b.ALERT_COUNT === 0)
        return false;

      if (!q) return true;
      return (
        b.BATCH_ID.toLowerCase().includes(q) ||
        b.MED_NAME.toLowerCase().includes(q) ||
        b.M_NAME.toLowerCase().includes(q) ||
        b.CURRENT_LOCATION.toLowerCase().includes(q) ||
        b.ROOT_HASH.toLowerCase().includes(q)
      );
    });
  }, [enrichedBatches, filter, query]);

  const counts = {
    all: enrichedBatches.length,
    verified: enrichedBatches.filter((b) => b.IS_VERIFIED).length,
    available: enrichedBatches.filter((b) => b.INV_STATUS === 'Available').length,
    sold: enrichedBatches.filter((b) => b.INV_STATUS === 'Sold').length,
    attention: enrichedBatches.filter((b) => b.IS_EXPIRED || b.IS_EXPIRING_SOON || b.ALERT_COUNT > 0)
      .length,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onCreateBatch({
      batchId,
      medId: Number(medId),
      mfgDate,
      expiryDate,
      stakeholderId: Number(stakeholderId),
      quantity: Number(quantity),
    });
    if (ok) {
      setShowCreateModal(false);
      setBatchId(`B${String(db.batches.length + 12).padStart(3, '0')}`.slice(0, 10));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {heading}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Combined view of <span className="font-mono text-xs">BATCH</span>,{' '}
            <span className="font-mono text-xs">CURRENT_BATCH_LOCATIONS</span>, and{' '}
            <span className="font-mono text-xs">VERIFIED_BATCHES</span>.
          </p>
        </div>
        {canRegisterBatch && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Register batch
          </button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter batches"
        >
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'verified', label: `Verified view (${counts.verified})` },
              { id: 'available', label: `Available (${counts.available})` },
              { id: 'sold', label: `Sold (${counts.sold})` },
              { id: 'attention', label: `Needs review (${counts.attention})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search batch, medicine, location…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Batch</th>
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Current custody</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Hops</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No batches match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.BATCH_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-5">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {b.BATCH_ID}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                        {b.ROOT_HASH.slice(0, 8)}…
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{b.MED_NAME}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {b.MED_CATEGORY} · {b.M_NAME}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 dark:text-slate-200 whitespace-nowrap">{b.CURRENT_LOCATION}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{b.S_TYPE ?? '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {b.QUANTITY}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        {b.EXPIRY_DATE}
                      </div>
                      <div
                        className={`text-xs ${
                          b.IS_EXPIRED
                            ? 'text-red-700 dark:text-red-400 font-medium'
                            : b.IS_EXPIRING_SOON
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {b.IS_EXPIRED
                          ? 'Expired'
                          : b.IS_EXPIRING_SOON
                            ? `${b.DAYS_TO_EXPIRY}d remaining`
                            : 'Valid'}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div
                        className={`text-xs font-medium ${
                          b.INV_STATUS === 'Sold' ? 'text-slate-600 dark:text-slate-400' : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {b.INV_STATUS}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {b.IS_VERIFIED
                          ? 'Verified'
                          : b.ALERT_COUNT > 0
                            ? `${b.ALERT_COUNT} alert${b.ALERT_COUNT === 1 ? '' : 's'}`
                            : 'No transfer'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {b.TRANSFER_COUNT}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onInspectBatch(b.BATCH_ID)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:text-blue-200"
                        >
                          <GitCommitHorizontal className="w-3.5 h-3.5" />
                          Trace
                        </button>
                        {canTestTriggers && (
                          <button
                            type="button"
                            onClick={() => onTestDuplicateTrigger(b.BATCH_ID)}
                            title="Simulate duplicate inventory insert trigger"
                            className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Dup test
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create batch modal */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Register new batch"
        description="Inserts into BATCH and INVENTORY with generated ROOT_HASH and CHECK constraint enforcement."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Batch ID</span>
              <input
                type="text"
                required
                maxLength={10}
                value={batchId}
                onChange={(e) => setBatchId(e.target.value.toUpperCase())}
                placeholder="B011"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Medicine</span>
              <select
                value={medId}
                onChange={(e) => setMedId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {db.medicines.map((m) => (
                  <option key={m.MED_ID} value={m.MED_ID}>
                    {m.MED_ID} · {m.MED_NAME} ({m.MED_CATEGORY})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Manufacture date</span>
              <input
                type="date"
                required
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Expiry date</span>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Initial stakeholder</span>
              <select
                value={stakeholderId}
                onChange={(e) => setStakeholderId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {db.stakeholders.map((s) => (
                  <option key={s.S_ID} value={s.S_ID}>
                    {s.S_ID} · {s.S_NAME} ({s.S_TYPE})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Quantity</span>
              <input
                type="number"
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Duplicate Batch IDs are blocked automatically and logged as a regulatory alert.
          </p>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium"
            >
              Register batch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
