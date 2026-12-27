import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  Search,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  FileCheck2,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ThemeMode } from '../lib/theme';
import { createSeedDB } from '../data/seed';
import { daysUntil } from '../lib/db';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface AuthViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

type LookupResult =
  | { status: 'found'; batchId: string; medicine: string; manufacturer: string; expiryDate: string; hops: number; isExpired: boolean; isExpiringSoon: boolean; days: number }
  | { status: 'missing'; batchId: string }
  | null;

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Registered at manufacture',
    desc: 'Every approved drug lot receives a unique batch identifier and cryptographic fingerprint before leaving the production facility.',
  },
  {
    step: '02',
    title: 'Tracked through every handoff',
    desc: 'Distributors and pharmacies confirm each custody transfer against the previous record, blocking unauthorized movement or duplicates.',
  },
  {
    step: '03',
    title: 'Verified before dispensing',
    desc: 'Pharmacies confirm validity and expiry status prior to sale, and patients can check a batch code anytime before use.',
  },
];

const SAFEGUARDS = [
  {
    icon: ShieldCheck,
    title: 'Tamper detection',
    desc: 'Altered transfer records fail chain verification immediately and trigger alerts to all affected supply chain participants.',
  },
  {
    icon: Clock,
    title: 'Expiry protection',
    desc: 'Automated monitoring flags expired and near-expiry inventory for quarantine before it reaches a patient.',
  },
  {
    icon: Lock,
    title: 'Privacy & role controls',
    desc: 'Authorized staff see only the records and incident notices relevant to their organization, with personal contact details kept private.',
  },
];

const PUBLIC_PREVIEW_DB = createSeedDB();

export function AuthView({ theme, onToggleTheme }: AuthViewProps) {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchQuery, setBatchQuery] = useState('');
  const [lookup, setLookup] = useState<LookupResult>(null);

  const handleGoogleAuth = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to authenticate with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleBatchLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const id = batchQuery.trim().toUpperCase();
    if (!id) return;

    const batch = PUBLIC_PREVIEW_DB.batches.find((b) => b.BATCH_ID === id);
    if (!batch) {
      setLookup({ status: 'missing', batchId: id });
      return;
    }

    const med = PUBLIC_PREVIEW_DB.medicines.find((m) => m.MED_ID === batch.MED_ID);
    const mfg = med ? PUBLIC_PREVIEW_DB.manufacturers.find((m) => m.M_ID === med.M_ID) : undefined;
    const hops = PUBLIC_PREVIEW_DB.transferLogs.filter((t) => t.BATCH_ID === id).length;
    const days = daysUntil(batch.EXPIRY_DATE);

    setLookup({
      status: 'found',
      batchId: id,
      medicine: med?.MED_NAME ?? 'Registered medicine',
      manufacturer: mfg?.M_NAME ?? 'Licensed manufacturer',
      expiryDate: batch.EXPIRY_DATE,
      hops,
      isExpired: days < 0,
      isExpiringSoon: days >= 0 && days <= 30,
      days,
    });
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#080D18] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Official 3-zone header */}
      <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 lg:px-10 flex items-center justify-between gap-8 sticky top-0 z-30">
        <a
          href="#top"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <BrandMark size={26} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            MedTrace
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a
            href="#verify"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Verify Batch
          </a>
          <a
            href="#how-it-works"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="#safeguards"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Standards
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={() => {
              setAuthTab('signin');
              void handleGoogleAuth();
            }}
            disabled={signingIn}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero with Public Batch Lookup & single Sign-In / Create Account card */}
        <section
          id="verify"
          className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-6xl mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  Official Medicine Verification Service
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
                  Confirm every medicine batch before it reaches a patient.
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  MedTrace maintains a continuous, tamper-evident record of pharmaceutical custody
                  from licensed manufacture through distribution and retail dispensing.
                </p>
              </div>

              {/* Public Batch Verification Lookup */}
              <div className="pt-2 space-y-3 max-w-xl">
                <form onSubmit={handleBatchLookup} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={batchQuery}
                      onChange={(e) => setBatchQuery(e.target.value.toUpperCase())}
                      placeholder="Enter batch code (e.g. B004, B001, B003)"
                      aria-label="Batch code to verify"
                      className="w-full pl-10 pr-3 py-2.5 text-sm font-mono bg-[#F4F6F9] dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
                  >
                    Verify batch
                  </button>
                </form>

                {lookup && lookup.status === 'missing' && (
                  <div
                    role="status"
                    className="p-4 rounded-lg border border-red-200 dark:border-red-900/80 bg-red-50 dark:bg-red-950/40 flex items-start gap-3 text-sm"
                  >
                    <XCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-900 dark:text-red-200">
                        Batch {lookup.batchId} not found
                      </p>
                      <p className="text-xs text-red-800/85 dark:text-red-200/80 mt-0.5">
                        No registered record matches this code. Do not use unverified medication—sign
                        in or report it to your dispensing pharmacy.
                      </p>
                    </div>
                  </div>
                )}

                {lookup && lookup.status === 'found' && (
                  <div
                    role="status"
                    className={`p-4 rounded-lg border flex items-start gap-3 text-sm ${
                      lookup.isExpired
                        ? 'border-red-200 dark:border-red-900/80 bg-red-50 dark:bg-red-950/40'
                        : lookup.isExpiringSoon
                          ? 'border-amber-200 dark:border-amber-900/80 bg-amber-50 dark:bg-amber-950/40'
                          : 'border-emerald-200 dark:border-emerald-900/80 bg-emerald-50 dark:bg-emerald-950/40'
                    }`}
                  >
                    {lookup.isExpired ? (
                      <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                    ) : lookup.isExpiringSoon ? (
                      <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-1 flex-1">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {lookup.batchId} · {lookup.medicine}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        Manufactured by {lookup.manufacturer} · {lookup.hops} verified custody{' '}
                        {lookup.hops === 1 ? 'handoff' : 'handoffs'} · Expiry{' '}
                        <span className="font-mono tabular-nums">{lookup.expiryDate}</span>
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          lookup.isExpired
                            ? 'text-red-700 dark:text-red-400'
                            : lookup.isExpiringSoon
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {lookup.isExpired
                          ? `Expired ${Math.abs(lookup.days)} days ago — do not dispense or consume.`
                          : lookup.isExpiringSoon
                            ? `Valid, expiring in ${lookup.days} days.`
                            : 'Valid registered batch. Sign in for full chain-of-custody trace.'}
                      </p>
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Public batch lookup checks registered sample codes. Sign in for full custody
                  history, live incident alerts, and organization workflows.
                </p>
              </div>
            </div>

            {/* Unified Official Sign In / Create Account Card */}
            <div className="lg:col-span-5 bg-[#F8FAFC] dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
                role="tablist"
                aria-label="Account access"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signin'}
                  onClick={() => setAuthTab('signin')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    authTab === 'signin'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signup'}
                  onClick={() => setAuthTab('signup')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    authTab === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Create account
                </button>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  {authTab === 'signin' ? 'Sign in to MedTrace' : 'Create your account'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {authTab === 'signin'
                    ? 'Your workspace, permissions, and alerts load automatically based on your assigned organization or patient account.'
                    : 'Register with a verified email to track batches, verify medicines, or manage your organization inventory.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                {signingIn
                  ? 'Opening Google sign-in…'
                  : authTab === 'signin'
                    ? 'Continue with Google'
                    : 'Register with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>

              {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <FileCheck2 className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Authorized access is logged and protected by role-scoped permissions. Personal
                  contact details are never shared with third parties.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-16">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              How verification works
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              One continuous record follows every medicine batch from production to dispensing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-slate-200 dark:border-slate-800 pt-8">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                  {item.step}.
                </span>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Standards & Safeguards */}
        <section
          id="safeguards"
          className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-6xl mx-auto px-6 py-16">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {SAFEGUARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2.5"
                  >
                    <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Official multi-column footer */}
      <footer className="bg-[#0B1527] text-slate-300 px-6 lg:px-10 py-12">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          <div className="sm:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandMark size={24} />
              <span className="font-display text-base font-bold text-white">MedTrace</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Pharmaceutical supply chain verification and custody tracking service supporting safe,
              transparent medicine distribution.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-white">Service</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a href="#verify" className="hover:text-white transition-colors">
                  Verify a batch
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">
                  How verification works
                </a>
              </li>
              <li>
                <a href="#safeguards" className="hover:text-white transition-colors">
                  Safety standards
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-white">Account</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors"
                >
                  Sign in
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors"
                >
                  Register an account
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© 2026 MedTrace. All rights reserved.</span>
          <span>Authorized supply chain &amp; patient verification portal</span>
        </div>
      </footer>
    </div>
  );
}
