import { useState } from 'react';
import { Plus } from 'lucide-react';
import { MedTraceDB, StakeholderType } from '../types/medtrace';
import { PLSQL_OBJECTS, SCHEMA_TABLES } from '../data/sqlSchema';
import { Modal } from './Modal';

type DirectoryTab = 'manufacturers' | 'medicines' | 'stakeholders' | 'customers' | 'schema';

interface DirectoryViewProps {
  db: MedTraceDB;
  onAddManufacturer: (data: { name: string; city: string; licenseCode: string }) => boolean;
  onAddMedicine: (data: { name: string; category: string; manufacturerId: number }) => boolean;
  onAddStakeholder: (data: { name: string; type: StakeholderType; address: string }) => boolean;
  onAddCustomer: (data: { name: string; phone: string }) => boolean;
}

export function DirectoryView({
  db,
  onAddManufacturer,
  onAddMedicine,
  onAddStakeholder,
  onAddCustomer,
}: DirectoryViewProps) {
  const [tab, setTab] = useState<DirectoryTab>('manufacturers');
  const [modalOpen, setModalOpen] = useState(false);

  // Shared form states
  const [name, setName] = useState('');
  const [field2, setField2] = useState('');
  const [field3, setField3] = useState('');
  const [stakeholderType, setStakeholderType] = useState<StakeholderType>('Distributor');
  const [mfgId, setMfgId] = useState(db.manufacturers[0]?.M_ID ?? 1);

  const openAdd = () => {
    setName('');
    setField2('');
    setField3('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let ok = false;
    if (tab === 'manufacturers') {
      ok = onAddManufacturer({ name, city: field2, licenseCode: field3 });
    } else if (tab === 'medicines') {
      ok = onAddMedicine({ name, category: field2 || 'Tablet', manufacturerId: Number(mfgId) });
    } else if (tab === 'stakeholders') {
      ok = onAddStakeholder({ name, type: stakeholderType, address: field2 });
    } else if (tab === 'customers') {
      ok = onAddCustomer({ name, phone: field2 });
    }
    if (ok) setModalOpen(false);
  };

  const getMfgName = (id: number) =>
    db.manufacturers.find((m) => m.M_ID === id)?.M_NAME ?? `#${id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Directory &amp; schema
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage BCNF entity tables and inspect the SQL definitions from{' '}
            <span className="font-mono text-xs">Med_trace.sql</span> and{' '}
            <span className="font-mono text-xs">plsql.sql</span>.
          </p>
        </div>
        {tab !== 'schema' && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Add record
          </button>
        )}
      </div>

      {/* Tabs */}
      <div
        className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full"
        role="tablist"
      >
        {(
          [
            { id: 'manufacturers', label: `Manufacturers (${db.manufacturers.length})` },
            { id: 'medicines', label: `Medicines (${db.medicines.length})` },
            { id: 'stakeholders', label: `Stakeholders (${db.stakeholders.length})` },
            { id: 'customers', label: `Customers (${db.customers.length})` },
            { id: 'schema', label: 'Schema & PL/SQL' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              tab === t.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Entity tables */}
      {tab === 'manufacturers' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">M_ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-5">License code</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.manufacturers.map((m) => (
                  <tr key={m.M_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{m.M_ID}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{m.M_NAME}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.M_CITY}</td>
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 dark:text-slate-400">{m.LICENSE_CODE}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'medicines' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">MED_ID</th>
                  <th className="py-3 px-4">Medicine name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-5">Manufacturer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.medicines.map((m) => (
                  <tr key={m.MED_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{m.MED_ID}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{m.MED_NAME}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.MED_CATEGORY}</td>
                    <td className="py-3 px-5 text-slate-700 dark:text-slate-300">{getMfgName(m.M_ID)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stakeholders' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">S_ID</th>
                  <th className="py-3 px-4">Stakeholder</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-5">Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.stakeholders.map((s) => (
                  <tr key={s.S_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{s.S_ID}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.S_NAME}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.S_TYPE}</td>
                    <td className="py-3 px-5 text-slate-700 dark:text-slate-300">{s.S_ADDRESS}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">CUST_ID</th>
                  <th className="py-3 px-4">Customer name</th>
                  <th className="py-3 px-5">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.customers.map((c) => (
                  <tr key={c.CUST_ID} className="hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{c.CUST_ID}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{c.CUST_NAME}</td>
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">{c.PHONE}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Schema & PL/SQL reference */}
      {tab === 'schema' && (
        <div className="space-y-8">
          {/* Clean relational flow diagram */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 overflow-x-auto">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
              BCNF relationship map
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Normalized 9-table schema linking origin manufacturing to customer dispensing and
              alert logging.
            </p>
            <svg
              viewBox="0 0 880 230"
              className="w-full min-w-[680px] h-auto rounded-lg bg-slate-50 dark:bg-slate-100 p-2"
              role="img"
              aria-label="MedTrace 9-table BCNF entity relationship map"
            >
              {/* Connector lines */}
              <g stroke="#CBD5E1" strokeWidth="1.5" fill="none">
                <path d="M 155 48 L 195 48" />
                <path d="M 335 48 L 375 48" />
                <path d="M 445 76 L 445 120" />
                <path d="M 445 120 L 265 120 L 265 148" />
                <path d="M 445 120 L 445 148" />
                <path d="M 445 120 L 625 120 L 625 148" />
                <path d="M 515 48 L 570 48" />
                <path d="M 695 176 L 735 176" />
                <path d="M 195 176 L 155 176" />
              </g>
              {/* Nodes row 1 */}
              {[
                { x: 15, y: 22, w: 140, title: 'MANUFACTURERS', sub: 'PK M_ID · LICENSE' },
                { x: 195, y: 22, w: 140, title: 'MEDICINE', sub: 'PK MED_ID · FK M_ID' },
                { x: 375, y: 22, w: 140, title: 'BATCH', sub: 'PK BATCH_ID · ROOT_HASH', accent: true },
                { x: 570, y: 22, w: 160, title: 'REGULATORY_ALERT', sub: 'PK ALERT_ID · FK BATCH_ID' },
              ].map((n) => (
                <g key={n.title}>
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={54}
                    rx={8}
                    fill={n.accent ? '#EFF6FF' : '#FFFFFF'}
                    stroke={n.accent ? '#1D4ED8' : '#CBD5E1'}
                    strokeWidth={n.accent ? 1.5 : 1}
                  />
                  <text
                    x={n.x + 12}
                    y={n.y + 24}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="11"
                    fontWeight="600"
                    fill="#0F172A"
                  >
                    {n.title}
                  </text>
                  <text
                    x={n.x + 12}
                    y={n.y + 41}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="9.5"
                    fill="#64748B"
                  >
                    {n.sub}
                  </text>
                </g>
              ))}
              {/* Nodes row 2 */}
              {[
                { x: 15, y: 148, w: 140, title: 'STAKEHOLDER', sub: 'PK S_ID · S_TYPE' },
                { x: 195, y: 148, w: 140, title: 'INVENTORY', sub: 'UNIQUE BATCH_ID · QTY' },
                { x: 375, y: 148, w: 140, title: 'TRANSFER_LOG', sub: 'PK LOG_ID · MD5 CHAIN' },
                { x: 555, y: 148, w: 140, title: 'SALES', sub: 'UNIQUE BATCH_ID' },
                { x: 735, y: 148, w: 130, title: 'CUSTOMER', sub: 'PK CUST_ID · PHONE' },
              ].map((n) => (
                <g key={n.title}>
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={54}
                    rx={8}
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth={1}
                  />
                  <text
                    x={n.x + 12}
                    y={n.y + 24}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="11"
                    fontWeight="600"
                    fill="#0F172A"
                  >
                    {n.title}
                  </text>
                  <text
                    x={n.x + 12}
                    y={n.y + 41}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="9.5"
                    fill="#64748B"
                  >
                    {n.sub}
                  </text>
                </g>
              ))}
            </svg>
          </section>

          {/* Table specs grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SCHEMA_TABLES.map((tbl) => (
              <div
                key={tbl.name}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-3"
              >
                <h4 className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">{tbl.name}</h4>
                <ul className="space-y-1.5 text-xs flex-1">
                  {tbl.columns.map((col) => (
                    <li key={col.name} className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-slate-800 dark:text-slate-200">{col.name}</span>
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 text-right">
                        {col.type}
                      </span>
                    </li>
                  ))}
                </ul>
                {tbl.constraints.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    {tbl.constraints.map((c) => (
                      <div key={c} className="font-mono truncate" title={c}>
                        {c}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>

          {/* PL/SQL objects */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Stored routines &amp; triggers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Implemented in client-side engine mirroring <span className="font-mono">plsql.sql</span>
              </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {PLSQL_OBJECTS.map((obj) => (
                <div
                  key={obj.name}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-sm"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-blue-800 dark:text-blue-300">
                      {obj.name}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{obj.kind}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-right max-w-xl">{obj.summary}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Add record modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Add ${
          tab === 'manufacturers'
            ? 'manufacturer'
            : tab === 'medicines'
              ? 'medicine'
              : tab === 'stakeholders'
                ? 'stakeholder'
                : 'customer'
        }`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          {tab === 'manufacturers' && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">City</span>
                <input
                  type="text"
                  required
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">License code (unique)</span>
                <input
                  type="text"
                  required
                  value={field3}
                  onChange={(e) => setField3(e.target.value.toUpperCase())}
                  placeholder="LIC1006"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
            </>
          )}

          {tab === 'medicines' && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Category</span>
                <input
                  type="text"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  placeholder="Tablet / Capsule / Syrup"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Manufacturer</span>
                <select
                  value={mfgId}
                  onChange={(e) => setMfgId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {db.manufacturers.map((m) => (
                    <option key={m.M_ID} value={m.M_ID}>
                      {m.M_ID} · {m.M_NAME}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {tab === 'stakeholders' && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Type</span>
                <select
                  value={stakeholderType}
                  onChange={(e) => setStakeholderType(e.target.value as StakeholderType)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Manufacturer">Manufacturer</option>
                  <option value="Distributor">Distributor</option>
                  <option value="Pharmacy">Pharmacy</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Address / City</span>
                <input
                  type="text"
                  required
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
            </>
          )}

          {tab === 'customers' && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phone</span>
              <input
                type="tel"
                required
                value={field2}
                onChange={(e) => setField2(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium"
            >
              Save record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
