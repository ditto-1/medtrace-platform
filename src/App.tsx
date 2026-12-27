import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Database } from 'lucide-react';
import {
  AppView,
  Manufacturer,
  MedTraceDB,
  ProcedureResult,
  Stakeholder,
  StakeholderType,
  UserPrivateContact,
  UserProfile,
  UserRole,
} from './types/medtrace';
import {
  addCustomer,
  addManufacturer,
  addMedicine,
  addStakeholder,
  callProcessSale,
  callRecordTransfer,
  createBatchWithInventory,
  dismissAlert,
  getEnrichedBatches,
  restoreTransferHash,
  simulateDuplicateInventoryAttempt,
  tamperTransferHash,
} from './lib/db';
import { auth, testConnection } from './lib/firebase';
import {
  checkSeeded,
  commitSaleDocs,
  commitTransferDocs,
  createAlertDoc,
  createBatchAndInventoryDocs,
  createCustomerDoc,
  createManufacturerDoc,
  createMedicineDoc,
  createStakeholderDoc,
  deleteAlertDoc,
  fetchUserPrivateContact,
  fetchUserProfile,
  isBootstrappedAdmin,
  loadMedTraceFromFirestore,
  loadOnboardingEntities,
  saveUserProfile,
  seedSampleDataInFirestore,
  updateTransferHashDoc,
} from './lib/firestoreStore';
import { AuthView } from './components/AuthView';
import { EntityOnboarding } from './components/EntityOnboarding';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { BatchRegistryView } from './components/BatchRegistryView';
import { TransfersView } from './components/TransfersView';
import { SalesView } from './components/SalesView';
import { ReverseTraceView } from './components/ReverseTraceView';
import { AlertsView } from './components/AlertsView';
import { ExpiryCheckView } from './components/ExpiryCheckView';
import { DirectoryView } from './components/DirectoryView';
import { CustomerPurchasesView } from './components/CustomerPurchasesView';
import { ProfileView } from './components/ProfileView';
import { Toast, ToastMessage } from './components/Toast';
import { AlarmBanner } from './components/AlarmBanner';
import { AlarmDrawer } from './components/AlarmDrawer';
import { LoadingScreen } from './components/LoadingScreen';
import { applyTheme, getInitialTheme, ThemeMode } from './lib/theme';
import {
  computeEntityAlarms,
  loadAcknowledgedIds,
  saveAcknowledgedIds,
} from './lib/alarms';

const EMPTY_DB: MedTraceDB = {
  manufacturers: [],
  medicines: [],
  batches: [],
  stakeholders: [],
  inventory: [],
  transferLogs: [],
  customers: [],
  sales: [],
  alerts: [],
};

function defaultViewForRole(role: UserRole): AppView {
  return role === 'customer' ? 'trace' : 'overview';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = getInitialTheme();
    applyTheme(initial);
    return initial;
  });
  const [splashDone, setSplashDone] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateContact, setPrivateContact] = useState<UserPrivateContact | null>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [onboardingMfg, setOnboardingMfg] = useState<Manufacturer[]>([]);
  const [onboardingStk, setOnboardingStk] = useState<Stakeholder[]>([]);

  const [db, setDb] = useState<MedTraceDB>(EMPTY_DB);
  const [dataLoading, setDataLoading] = useState(false);
  const [isSeeded, setIsSeeded] = useState<boolean | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedTraceBatchId, setSelectedTraceBatchId] = useState<string>('B004');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCreateBatchModal, setShowCreateBatchModal] = useState(false);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [alarmDrawerOpen, setAlarmDrawerOpen] = useState(false);
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastCounter = useRef(0);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      return next;
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashDone(true), 1150);
    return () => window.clearTimeout(timer);
  }, []);

  const isAdmin = isBootstrappedAdmin();

  const notify = useCallback((result: ProcedureResult) => {
    toastCounter.current += 1;
    setToast({
      id: toastCounter.current,
      ok: result.ok,
      message: result.message,
      sqlNote: result.sqlNote,
    });
  }, []);

  const hydrateData = useCallback(async (activeProfile: UserProfile) => {
    setDataLoading(true);
    try {
      const seeded = await checkSeeded();
      setIsSeeded(seeded);
      if (seeded) {
        const loaded = await loadMedTraceFromFirestore(activeProfile);
        setDb(loaded);
        if (loaded.batches.length > 0 && !loaded.batches.some((b) => b.BATCH_ID === 'B004')) {
          setSelectedTraceBatchId(loaded.batches[0].BATCH_ID);
        }
      } else {
        setDb(EMPTY_DB);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setPrivateContact(null);
        setDb(EMPTY_DB);
        setIsSeeded(null);
        setAuthReady(true);
        return;
      }

      setOnboardingLoading(true);
      try {
        const [loadedProfile, loadedContact, entities] = await Promise.all([
          fetchUserProfile(nextUser.uid),
          fetchUserPrivateContact(nextUser.uid),
          loadOnboardingEntities(),
        ]);
        setOnboardingMfg(entities.manufacturers);
        setOnboardingStk(entities.stakeholders);
        setPrivateContact(loadedContact);
        if (loadedProfile) {
          setProfile(loadedProfile);
          setActiveView(defaultViewForRole(loadedProfile.role));
          await hydrateData(loadedProfile);
        } else {
          setProfile(null);
        }
      } finally {
        setOnboardingLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [hydrateData]);

  const enrichedBatches = useMemo(() => getEnrichedBatches(db), [db]);

  useEffect(() => {
    if (!profile) {
      setAcknowledgedIds([]);
      return;
    }
    setAcknowledgedIds(loadAcknowledgedIds(profile));
  }, [profile]);

  const entityAlarms = useMemo(() => {
    if (!profile || !isSeeded) return [];
    return computeEntityAlarms(db, enrichedBatches, profile);
  }, [db, enrichedBatches, profile, isSeeded]);

  const ackedSet = useMemo(() => new Set(acknowledgedIds), [acknowledgedIds]);
  const unackedAlarms = useMemo(
    () => entityAlarms.filter((a) => !ackedSet.has(a.id)),
    [entityAlarms, ackedSet]
  );
  const criticalUnackedCount = useMemo(
    () => unackedAlarms.filter((a) => a.severity === 'critical').length,
    [unackedAlarms]
  );

  const handleAcknowledgeAlarm = (id: string) => {
    if (!profile) return;
    const next = Array.from(new Set([...acknowledgedIds, id]));
    setAcknowledgedIds(next);
    saveAcknowledgedIds(profile, next);
  };

  const handleAcknowledgeAllAlarms = () => {
    if (!profile) return;
    const next = Array.from(new Set([...acknowledgedIds, ...entityAlarms.map((a) => a.id)]));
    setAcknowledgedIds(next);
    saveAcknowledgedIds(profile, next);
  };

  // Scoped batch list for role-specific Overview / Inventory perspectives
  const visibleBatches = useMemo(() => {
    if (!profile || profile.role === 'regulator') return enrichedBatches;
    if (profile.role === 'distributor' || profile.role === 'pharmacy') {
      const held = enrichedBatches.filter((b) => b.S_ID === profile.entityId);
      return held.length > 0 ? held : enrichedBatches;
    }
    if (profile.role === 'manufacturer') {
      const own = enrichedBatches.filter(
        (b) => b.S_ID === profile.entityId || b.M_ID === profile.entityId
      );
      return own.length > 0 ? own : enrichedBatches;
    }
    return enrichedBatches;
  }, [enrichedBatches, profile]);

  const handleSaveProfile = async (params: {
    displayName: string;
    role: UserRole;
    entityId: number;
    entityName: string;
    phone: string;
    address: string;
    createNewEntity?: boolean;
    newEntityCity?: string;
    newEntityLicense?: string;
  }) => {
    if (!user) return;
    let resolvedEntityId = params.entityId;
    const isNewProfile = !profile;

    if (params.createNewEntity && params.role !== 'regulator') {
      if (params.role === 'customer') {
        const nextCustId =
          isNewProfile && db.customers.length === 0
            ? 1000 + Math.floor(Math.random() * 899000)
            : db.customers.reduce((m, c) => Math.max(m, c.CUST_ID), 6) + 1;
        await createCustomerDoc(user.uid, {
          CUST_ID: nextCustId,
          CUST_NAME: params.entityName,
          PHONE: params.phone,
        });
        resolvedEntityId = nextCustId;
      } else {
        const nextStkId = db.stakeholders.reduce((m, s) => Math.max(m, s.S_ID), 7) + 1;
        const sType: StakeholderType =
          params.role === 'manufacturer'
            ? 'Manufacturer'
            : params.role === 'distributor'
              ? 'Distributor'
              : 'Pharmacy';
        await createStakeholderDoc(user.uid, {
          S_ID: nextStkId,
          S_NAME: params.entityName,
          S_TYPE: sType,
          S_ADDRESS: params.newEntityCity || 'India',
        });
        resolvedEntityId = nextStkId;
        if (params.role === 'manufacturer' && (isAdmin || profile?.role === 'manufacturer')) {
          const nextMfgId = db.manufacturers.reduce((m, r) => Math.max(m, r.M_ID), 5) + 1;
          await createManufacturerDoc(user.uid, {
            M_ID: nextMfgId,
            M_NAME: params.entityName,
            M_CITY: params.newEntityCity || 'India',
            LICENSE_CODE: params.newEntityLicense || `LIC${1000 + nextMfgId}`,
          });
        }
      }
    }

    const saved = await saveUserProfile({
      uid: user.uid,
      displayName: params.displayName,
      role: params.role,
      entityId: resolvedEntityId,
      entityName: params.entityName,
      email: user.email || '',
      phone: params.phone || privateContact?.phone || '',
      address: params.address || privateContact?.address || '',
      isNew: isNewProfile,
    });

    setProfile(saved);
    setPrivateContact({
      email: user.email || '',
      phone: params.phone || privateContact?.phone || '',
      address: params.address || privateContact?.address || '',
    });
    setActiveView(defaultViewForRole(saved.role));
    await hydrateData(saved);
    notify({
      ok: true,
      message: `Account updated to ${saved.entityName} (${saved.role}).`,
      sqlNote: '',
    });
  };

  const handleSeedDatabase = async () => {
    if (!user || !profile) return;
    setSeeding(true);
    try {
      const seeded = await seedSampleDataInFirestore(user.uid);
      setDb(seeded);
      setIsSeeded(true);
      setSelectedTraceBatchId('B004');
      notify({
        ok: true,
        message: 'Registry records initialized.',
        sqlNote: '',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleInspectBatch = (batchId: string) => {
    setSelectedTraceBatchId(batchId);
    setActiveView('trace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRecordTransfer = (params: {
    logId: number;
    batchId: string;
    senderId: number;
    receiverId: number;
  }) => {
    if (!user) return false;
    const { db: nextDb, result } = callRecordTransfer(db, params);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const newLog = nextDb.transferLogs.find((l) => l.LOG_ID === params.logId);
      if (newLog) {
        void commitTransferDocs(user.uid, newLog, params.receiverId);
      }
    } else if (result.alertLogged) {
      void createAlertDoc(user.uid, result.alertLogged);
    }
    return result.ok;
  };

  const handleProcessSale = (params: {
    saleId: number;
    batchId: string;
    custId: number;
    sId: number;
  }) => {
    if (!user) return false;
    const { db: nextDb, result } = callProcessSale(db, params);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const newSale = nextDb.sales.find((s) => s.SALE_ID === params.saleId);
      if (newSale) {
        void commitSaleDocs(user.uid, newSale);
      }
    } else if (result.alertLogged) {
      void createAlertDoc(user.uid, result.alertLogged);
    }
    return result.ok;
  };

  const handleCreateBatch = (params: {
    batchId: string;
    medId: number;
    mfgDate: string;
    expiryDate: string;
    stakeholderId: number;
    quantity: number;
  }) => {
    if (!user) return false;
    const { db: nextDb, result } = createBatchWithInventory(db, params);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const bId = params.batchId.trim().toUpperCase();
      const newBatch = nextDb.batches.find((b) => b.BATCH_ID === bId);
      const newInv = nextDb.inventory.find((i) => i.BATCH_ID === bId);
      if (newBatch && newInv) {
        void createBatchAndInventoryDocs(user.uid, newBatch, newInv);
      }
    } else if (result.alertLogged) {
      void createAlertDoc(user.uid, result.alertLogged);
    }
    return result.ok;
  };

  const handleTestDuplicateTrigger = (batchId: string) => {
    if (!user) return;
    const { db: nextDb, result } = simulateDuplicateInventoryAttempt(db, batchId);
    setDb(nextDb);
    notify(result);
    if (result.alertLogged) {
      void createAlertDoc(user.uid, result.alertLogged);
    }
  };

  const handleTamperHop = (logId: number) => {
    if (!user) return;
    const { db: nextDb, result } = tamperTransferHash(db, logId);
    setDb(nextDb);
    notify(result);
    const updated = nextDb.transferLogs.find((l) => l.LOG_ID === logId);
    if (updated) void updateTransferHashDoc(logId, updated.CURRENT_HASH);
    if (result.alertLogged) void createAlertDoc(user.uid, result.alertLogged);
  };

  const handleRestoreHop = (logId: number) => {
    if (!user) return;
    const { db: nextDb, result } = restoreTransferHash(db, logId);
    setDb(nextDb);
    notify(result);
    const updated = nextDb.transferLogs.find((l) => l.LOG_ID === logId);
    if (updated) void updateTransferHashDoc(logId, updated.CURRENT_HASH);
  };

  const handleDismissAlert = (alertId: number) => {
    const nextDb = dismissAlert(db, alertId);
    setDb(nextDb);
    void deleteAlertDoc(alertId);
    notify({
      ok: true,
      message: `Dismissed regulatory alert #${alertId}.`,
      sqlNote: `DELETE FROM REGULATORY_ALERT WHERE ALERT_ID = ${alertId}`,
    });
  };

  const handleAddManufacturer = (data: { name: string; city: string; licenseCode: string }) => {
    if (!user) return false;
    const { db: nextDb, result } = addManufacturer(db, data);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const created = nextDb.manufacturers[nextDb.manufacturers.length - 1];
      if (created) void createManufacturerDoc(user.uid, created);
    }
    return result.ok;
  };

  const handleAddMedicine = (data: { name: string; category: string; manufacturerId: number }) => {
    if (!user) return false;
    const { db: nextDb, result } = addMedicine(db, data);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const created = nextDb.medicines[nextDb.medicines.length - 1];
      if (created) void createMedicineDoc(user.uid, created);
    }
    return result.ok;
  };

  const handleAddStakeholder = (data: {
    name: string;
    type: StakeholderType;
    address: string;
  }) => {
    if (!user) return false;
    const { db: nextDb, result } = addStakeholder(db, data);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const created = nextDb.stakeholders[nextDb.stakeholders.length - 1];
      if (created) void createStakeholderDoc(user.uid, created);
    }
    return result.ok;
  };

  const handleAddCustomer = (data: { name: string; phone: string }) => {
    if (!user) return false;
    const { db: nextDb, result } = addCustomer(db, data);
    setDb(nextDb);
    notify(result);
    if (result.ok) {
      const created = nextDb.customers[nextDb.customers.length - 1];
      if (created) void createCustomerDoc(user.uid, created);
    }
    return result.ok;
  };

  // Official splash / loading screen
  if (!splashDone || !authReady || onboardingLoading) {
    return (
      <LoadingScreen
        message={
          !splashDone
            ? 'Initializing verification portal'
            : onboardingLoading
              ? 'Loading your entity workspace'
              : 'Checking session security'
        }
      />
    );
  }

  // Signed-out official login / signup portal
  if (!user) {
    return <AuthView theme={theme} onToggleTheme={handleToggleTheme} />;
  }

  // First-time onboarding (choose / register entity role)
  if (!profile) {
    return (
      <EntityOnboarding
        mode="onboarding"
        userDisplayName={user.displayName || user.email?.split('@')[0] || 'MedTrace User'}
        userEmail={user.email || ''}
        isAdminAccount={isAdmin}
        currentProfile={null}
        manufacturers={onboardingMfg}
        stakeholders={onboardingStk}
        onSaveProfile={handleSaveProfile}
      />
    );
  }

  const canRegisterBatch = profile.role === 'regulator' || profile.role === 'manufacturer';
  const canManageAdmin = profile.role === 'regulator' && isAdmin;

  const primaryActionLabel =
    profile.role === 'customer'
      ? 'My purchases'
      : profile.role === 'pharmacy'
        ? 'Record sale'
        : profile.role === 'manufacturer'
          ? 'Register batch'
          : activeView === 'batches'
            ? 'Register batch'
            : 'Record transfer';

  const handlePrimaryAction = () => {
    if (profile.role === 'customer') {
      setActiveView('purchases');
    } else if (profile.role === 'pharmacy') {
      setActiveView('sales');
    } else if (profile.role === 'manufacturer') {
      setActiveView('batches');
      setShowCreateBatchModal(true);
    } else if (activeView === 'batches' && canRegisterBatch) {
      setShowCreateBatchModal(true);
    } else {
      setActiveView('transfers');
    }
  };

  const perspectiveTitle =
    profile.role === 'regulator'
      ? 'Supply chain summary'
      : `${profile.entityName}`;

  const perspectiveSubtitle =
    profile.role === 'manufacturer'
      ? `Manufacturer view · ${visibleBatches.length} tracked batches linked to your organization`
      : profile.role === 'distributor'
        ? `Distributor view · ${visibleBatches.length} batches in your custody scope`
        : profile.role === 'pharmacy'
          ? `Pharmacy view · ${visibleBatches.length} batches on shelf and ${db.sales.filter((s) => s.S_ID === profile.entityId).length} dispensed sales`
          : undefined;

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-[#080D18] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        alertCount={unackedAlarms.length}
        profile={profile}
        isAdmin={isAdmin}
        onResetDemo={handleSeedDatabase}
        onSwitchPov={() => setShowSwitchModal(true)}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeView={activeView}
          role={profile.role}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onPrimaryAction={handlePrimaryAction}
          primaryActionLabel={primaryActionLabel}
          unreadAlarmCount={unackedAlarms.length}
          criticalAlarmCount={criticalUnackedCount}
          onOpenAlarms={() => setAlarmDrawerOpen(true)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        {!dataLoading && isSeeded && (
          <AlarmBanner
            unackedAlarms={unackedAlarms}
            entityName={profile.entityName}
            role={profile.role}
            onOpenDrawer={() => setAlarmDrawerOpen(true)}
            onInspectBatch={handleInspectBatch}
          />
        )}

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {dataLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading your records…
            </div>
          ) : isSeeded === false ? (
            <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
              <Database className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto" />
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Initialize MedTrace dataset
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAdmin
                  ? 'Your database is ready. Load the baseline registry records (manufacturers, medicines, batches, transfers, and sales) to populate the portal.'
                  : 'The shared registry has not been initialized by the administrator yet. Please check back shortly.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedDatabase}
                  className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium"
                >
                  {seeding ? 'Loading dataset…' : 'Load sample dataset'}
                </button>
              )}
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  db={db}
                  enrichedBatches={visibleBatches}
                  onNavigate={setActiveView}
                  onInspectBatch={handleInspectBatch}
                  perspectiveTitle={perspectiveTitle}
                  perspectiveSubtitle={perspectiveSubtitle}
                />
              )}

              {activeView === 'batches' && (
                <BatchRegistryView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  onInspectBatch={handleInspectBatch}
                  onCreateBatch={handleCreateBatch}
                  onTestDuplicateTrigger={handleTestDuplicateTrigger}
                  showCreateModal={showCreateBatchModal}
                  setShowCreateModal={setShowCreateBatchModal}
                  canRegisterBatch={canRegisterBatch}
                  canTestTriggers={canManageAdmin}
                  heading={
                    profile.role === 'pharmacy'
                      ? 'Shelf stock'
                      : profile.role === 'manufacturer'
                        ? 'My batches'
                        : profile.role === 'distributor'
                          ? 'Warehouse inventory'
                          : 'Batch registry'
                  }
                />
              )}

              {activeView === 'transfers' && (
                <TransfersView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  onRecordTransfer={handleRecordTransfer}
                  onInspectBatch={handleInspectBatch}
                />
              )}

              {activeView === 'sales' && (
                <SalesView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  onProcessSale={handleProcessSale}
                  onInspectBatch={handleInspectBatch}
                />
              )}

              {activeView === 'trace' && (
                <ReverseTraceView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  selectedBatchId={selectedTraceBatchId}
                  onSelectBatch={setSelectedTraceBatchId}
                  onTamperHop={handleTamperHop}
                  onRestoreHop={handleRestoreHop}
                  canTamperTest={canManageAdmin}
                  isCustomerView={profile.role === 'customer'}
                />
              )}

              {activeView === 'purchases' && (
                <CustomerPurchasesView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  profile={profile}
                  onVerifyBatch={handleInspectBatch}
                />
              )}

              {activeView === 'alerts' && (
                <AlertsView
                  db={db}
                  enrichedBatches={enrichedBatches}
                  onInspectBatch={handleInspectBatch}
                  onDismissAlert={handleDismissAlert}
                  onTestDuplicateTrigger={handleTestDuplicateTrigger}
                  canManageAlerts={canManageAdmin}
                />
              )}

              {activeView === 'expiry' && (
                <ExpiryCheckView db={db} onInspectBatch={handleInspectBatch} />
              )}

              {activeView === 'directory' && (
                <DirectoryView
                  db={db}
                  onAddManufacturer={handleAddManufacturer}
                  onAddMedicine={handleAddMedicine}
                  onAddStakeholder={handleAddStakeholder}
                  onAddCustomer={handleAddCustomer}
                />
              )}

              {activeView === 'profile' && (
                <ProfileView
                  profile={profile}
                  contact={privateContact}
                  onSwitchPov={() => setShowSwitchModal(true)}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          )}
        </main>
      </div>

      <EntityOnboarding
        mode="switch"
        open={showSwitchModal}
        onClose={() => setShowSwitchModal(false)}
        userDisplayName={profile.displayName}
        userEmail={user.email || ''}
        isAdminAccount={isAdmin}
        currentProfile={profile}
        manufacturers={db.manufacturers.length > 0 ? db.manufacturers : onboardingMfg}
        stakeholders={db.stakeholders.length > 0 ? db.stakeholders : onboardingStk}
        onSaveProfile={handleSaveProfile}
      />

      <AlarmDrawer
        open={alarmDrawerOpen}
        onClose={() => setAlarmDrawerOpen(false)}
        alarms={entityAlarms}
        acknowledgedIds={ackedSet}
        entityName={profile.entityName}
        onAcknowledge={handleAcknowledgeAlarm}
        onAcknowledgeAll={handleAcknowledgeAllAlarms}
        onInspectBatch={handleInspectBatch}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
