import { useState } from 'react';
import { Factory, Truck, Store, UserCheck, ShieldCheck } from 'lucide-react';
import {
  Manufacturer,
  Stakeholder,
  UserProfile,
  UserRole,
} from '../types/medtrace';
import { Modal } from './Modal';
import { BrandMark } from './BrandMark';

interface EntityOnboardingProps {
  mode: 'onboarding' | 'switch';
  open?: boolean;
  onClose?: () => void;
  userDisplayName: string;
  userEmail: string;
  isAdminAccount: boolean;
  currentProfile: UserProfile | null;
  manufacturers: Manufacturer[];
  stakeholders: Stakeholder[];
  onSaveProfile: (params: {
    displayName: string;
    role: UserRole;
    entityId: number;
    entityName: string;
    phone: string;
    address: string;
    createNewEntity?: boolean;
    newEntityCity?: string;
    newEntityLicense?: string;
  }) => Promise<void>;
}

const ROLE_OPTIONS: {
  id: UserRole;
  label: string;
  description: string;
  icon: typeof Factory;
}[] = [
  {
    id: 'manufacturer',
    label: 'Manufacturer',
    description: 'Register batches, manage catalog, dispatch outgoing custody.',
    icon: Factory,
  },
  {
    id: 'distributor',
    label: 'Distributor',
    description: 'Hold transit stock, forward batches, track expiry windows.',
    icon: Truck,
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy',
    description: 'Receive stock, monitor shelf expiry, dispense to customers.',
    icon: Store,
  },
  {
    id: 'customer',
    label: 'Customer',
    description: 'Verify purchased medicine authenticity and review purchase history.',
    icon: UserCheck,
  },
  {
    id: 'regulator',
    label: 'Regulator',
    description: 'Full supply chain oversight, alerts, and integrity audits.',
    icon: ShieldCheck,
  },
];

export function EntityOnboarding({
  mode,
  open = true,
  onClose,
  userDisplayName,
  userEmail,
  isAdminAccount,
  currentProfile,
  manufacturers,
  stakeholders,
  onSaveProfile,
}: EntityOnboardingProps) {
  const visibleRoles = isAdminAccount
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((r) => r.id !== 'regulator');

  const isOnboarding = mode === 'onboarding';

  const [role, setRole] = useState<UserRole | null>(
    isOnboarding ? null : (currentProfile?.role ?? (isAdminAccount ? 'regulator' : 'pharmacy'))
  );
  const [displayName, setDisplayName] = useState(
    isOnboarding ? '' : (currentProfile?.displayName ?? userDisplayName)
  );
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [createNew, setCreateNew] = useState(false);
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    !isOnboarding && currentProfile?.entityId ? String(currentProfile.entityId) : ''
  );
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityCity, setNewEntityCity] = useState('');
  const [newEntityLicense, setNewEntityLicense] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getRoleEntities = (r: UserRole | null): { id: number; name: string }[] => {
    if (r === 'manufacturer') {
      const mStakeholders = stakeholders.filter((s) => s.S_TYPE === 'Manufacturer');
      if (mStakeholders.length > 0) {
        return mStakeholders.map((s) => ({ id: s.S_ID, name: s.S_NAME }));
      }
      return manufacturers.map((m) => ({ id: m.M_ID, name: m.M_NAME }));
    }
    if (r === 'distributor') {
      return stakeholders
        .filter((s) => s.S_TYPE === 'Distributor')
        .map((s) => ({ id: s.S_ID, name: s.S_NAME }));
    }
    if (r === 'pharmacy') {
      return stakeholders
        .filter((s) => s.S_TYPE === 'Pharmacy')
        .map((s) => ({ id: s.S_ID, name: s.S_NAME }));
    }
    if (r === 'regulator') {
      return [{ id: 0, name: 'MedTrace Regulatory Authority' }];
    }
    return [];
  };

  const options = getRoleEntities(role);
  const isOrgRole = role === 'manufacturer' || role === 'distributor' || role === 'pharmacy';

  const handleSelectRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setCreateNew(false);
    setSelectedEntityId('');
    setNewEntityName('');
    setNewEntityCity('');
    setNewEntityLicense('');
    setError(null);
    if (isOnboarding) {
      setDisplayName('');
      setPhone('');
      setAddress('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) {
      setError('Please select an account type to continue.');
      return;
    }
    if (!displayName.trim()) {
      setError('Please enter your display name.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      let entityId = 0;
      let entityName = displayName.trim();
      let createNewEntity = false;

      if (role === 'regulator') {
        entityId = 0;
        entityName = 'MedTrace Regulatory Authority';
      } else if (role === 'customer') {
        entityId = 0;
        entityName = displayName.trim();
        createNewEntity = true;
      } else if (createNew || options.length === 0) {
        if (!newEntityName.trim()) {
          setError('Please enter an entity name.');
          setSubmitting(false);
          return;
        }
        entityId = 0;
        entityName = newEntityName.trim();
        createNewEntity = true;
      } else {
        const numericId = Number(selectedEntityId);
        const match = options.find((o) => o.id === numericId);
        if (!selectedEntityId || !match) {
          setError(`Please select a ${role} entity or register a new one.`);
          setSubmitting(false);
          return;
        }
        entityId = match.id;
        entityName = match.name;
      }

      await onSaveProfile({
        displayName: displayName.trim(),
        role,
        entityId,
        entityName,
        phone,
        address,
        createNewEntity,
        newEntityCity,
        newEntityLicense,
      });
      if (onClose) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entity profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Account type</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleRoles.map((item) => {
            const Icon = item.icon;
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRole(item.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/50'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`} />
                  <span className={`text-sm font-semibold ${active ? 'text-blue-900 dark:text-blue-200' : 'text-slate-900 dark:text-slate-100'}`}>
                    {item.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">{item.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {role && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Display name</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phone number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          {isOrgRole && (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Linked {role} entity</span>
                {options.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCreateNew((prev) => !prev);
                      setSelectedEntityId('');
                      setNewEntityName('');
                      setNewEntityCity('');
                      setNewEntityLicense('');
                    }}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap"
                  >
                    {createNew ? 'Select existing instead' : 'Register new entity'}
                  </button>
                )}
              </div>

              {!createNew && options.length > 0 ? (
                <select
                  required
                  value={selectedEntityId}
                  onChange={(e) => setSelectedEntityId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Select {role} entity</option>
                  {options.map((opt) => (
                    <option key={opt.id} value={String(opt.id)}>
                      #{opt.id} · {opt.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      New {role} name
                    </span>
                    <input
                      type="text"
                      required
                      value={newEntityName}
                      onChange={(e) => setNewEntityName(e.target.value)}
                      placeholder={`Enter ${role} name`}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">City / Address</span>
                    <input
                      type="text"
                      value={newEntityCity}
                      onChange={(e) => setNewEntityCity(e.target.value)}
                      placeholder="Enter city or address"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>
                  {role === 'manufacturer' && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">License code</span>
                      <input
                        type="text"
                        value={newEntityLicense}
                        onChange={(e) => setNewEntityLicense(e.target.value.toUpperCase())}
                        placeholder="Enter license code"
                        className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {isOnboarding && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Address (optional)</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, city"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          )}
        </>
      )}

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

      <div className="pt-2 flex items-center justify-end gap-3">
        {mode === 'switch' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || !role}
          className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium"
        >
          {submitting
            ? 'Saving…'
            : isOnboarding
              ? 'Continue'
              : 'Save changes'}
        </button>
      </div>
    </form>
  );

  if (mode === 'switch') {
    return (
      <Modal
        open={open}
        onClose={onClose ?? (() => {})}
        title="Change account role"
        description={`Signed in as ${userEmail}`}
        maxWidth="max-w-2xl"
      >
        {formContent}
      </Modal>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#080D18] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <BrandMark size={24} />
            <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">MedTrace</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 pt-2">
            Complete your registration
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Signed in as <span className="font-medium text-slate-700 dark:text-slate-300">{userEmail}</span>. Select your account type and enter your details to continue.
          </p>
        </div>

        {formContent}
      </div>
    </div>
  );
}
