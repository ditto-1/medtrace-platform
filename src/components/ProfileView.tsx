import { LogOut, Repeat } from 'lucide-react';
import { UserPrivateContact, UserProfile } from '../types/medtrace';

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  manufacturer: 'Manufacturer',
  distributor: 'Distributor',
  pharmacy: 'Pharmacy',
  customer: 'Customer',
  regulator: 'Regulator',
};

interface ProfileViewProps {
  profile: UserProfile;
  contact: UserPrivateContact | null;
  onSwitchPov: () => void;
  onSignOut: () => void;
}

export function ProfileView({
  profile,
  contact,
  onSwitchPov,
  onSignOut,
}: ProfileViewProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Account &amp; entity profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Your contact details are kept private and visible only to you and authorized administrators.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">Display name</span>
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{profile.displayName}</span>
        </div>
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">Account type</span>
          <span className="text-sm font-medium text-blue-800 dark:text-blue-300">{ROLE_LABELS[profile.role]}</span>
        </div>
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">Organization</span>
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {profile.entityName}{' '}
            {profile.entityId > 0 && (
              <span className="font-mono text-xs text-slate-400 dark:text-slate-500">#{profile.entityId}</span>
            )}
          </span>
        </div>
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">Email</span>
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">{contact?.email ?? '—'}</span>
        </div>
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">Phone</span>
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {contact?.phone || 'Not provided'}
          </span>
        </div>
        {contact?.address && (
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <span className="text-sm text-slate-500 dark:text-slate-400">Address</span>
            <span className="text-sm text-slate-700 dark:text-slate-300 text-right">{contact.address}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSwitchPov}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium"
        >
          <Repeat className="w-4 h-4" />
          Change account role
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
