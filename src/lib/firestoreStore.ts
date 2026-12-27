import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Manufacturer,
  Medicine,
  MedTraceDB,
  RegulatoryAlert,
  SaleRecord,
  Stakeholder,
  StakeholderType,
  TransferLog,
  UserPrivateContact,
  UserProfile,
  UserRole,
} from '../types/medtrace';
import { createSeedDB } from '../data/seed';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  firestoreDb,
  handleFirestoreError,
  OperationType,
} from './firebase';

export function isBootstrappedAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(firestoreDb, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      displayName: d.displayName,
      role: d.role as UserRole,
      entityId: Number(d.entityId),
      entityName: d.entityName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserPrivateContact(uid: string): Promise<UserPrivateContact | null> {
  const path = `users/${uid}/private/contact`;
  try {
    const snap = await getDoc(doc(firestoreDb, 'users', uid, 'private', 'contact'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      email: d.email,
      phone: d.phone ?? '',
      address: d.address ?? '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(params: {
  uid: string;
  displayName: string;
  role: UserRole;
  entityId: number;
  entityName: string;
  email: string;
  phone?: string;
  address?: string;
  isNew: boolean;
}): Promise<UserProfile> {
  const profilePath = `users/${params.uid}`;
  const cleanName = params.displayName.trim().slice(0, 100) || 'MedTrace User';
  const cleanEntityName = params.entityName.trim().slice(0, 100) || 'Entity';
  try {
    const userRef = doc(firestoreDb, 'users', params.uid);
    if (params.isNew) {
      await setDoc(userRef, {
        uid: params.uid,
        displayName: cleanName,
        role: params.role,
        entityId: Math.max(0, Math.round(params.entityId)),
        entityName: cleanEntityName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: cleanName,
        role: params.role,
        entityId: Math.max(0, Math.round(params.entityId)),
        entityName: cleanEntityName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, params.isNew ? OperationType.CREATE : OperationType.UPDATE, profilePath);
  }

  const privatePath = `users/${params.uid}/private/contact`;
  try {
    const privateRef = doc(firestoreDb, 'users', params.uid, 'private', 'contact');
    const existingPrivate = await getDoc(privateRef);
    const contactPayload: Record<string, unknown> = {
      ownerUid: params.uid,
      email: params.email.trim().slice(0, 200),
      phone: (params.phone ?? '').trim().slice(0, 20),
      address: (params.address ?? '').trim().slice(0, 255),
      updatedAt: serverTimestamp(),
    };
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, contactPayload);
    } else {
      await updateDoc(privateRef, {
        email: contactPayload.email,
        phone: contactPayload.phone,
        address: contactPayload.address,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return {
    uid: params.uid,
    displayName: cleanName,
    role: params.role,
    entityId: Math.max(0, Math.round(params.entityId)),
    entityName: cleanEntityName,
  };
}

export async function checkSeeded(): Promise<boolean> {
  const path = 'meta/seed';
  try {
    const snap = await getDoc(doc(firestoreDb, 'meta', 'seed'));
    return snap.exists() && snap.data().seeded === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Loads the complete MedTrace sample dataset from insert.sql into Firestore once
 * (guarded by meta/seed sentinel). Admin-only action.
 */
export async function seedSampleDataInFirestore(uid: string): Promise<MedTraceDB> {
  const seed = createSeedDB();
  const batch = writeBatch(firestoreDb);

  for (const m of seed.manufacturers) {
    batch.set(doc(firestoreDb, 'manufacturers', String(m.M_ID)), {
      ...m,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  for (const med of seed.medicines) {
    batch.set(doc(firestoreDb, 'medicines', String(med.MED_ID)), {
      ...med,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  for (const s of seed.stakeholders) {
    batch.set(doc(firestoreDb, 'stakeholders', String(s.S_ID)), {
      ...s,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  for (const b of seed.batches) {
    batch.set(doc(firestoreDb, 'batches', b.BATCH_ID), {
      ...b,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  for (const inv of seed.inventory) {
    batch.set(doc(firestoreDb, 'inventory', inv.BATCH_ID), {
      ...inv,
      ownerUid: uid,
      updatedAt: serverTimestamp(),
    });
  }
  for (const log of seed.transferLogs) {
    batch.set(doc(firestoreDb, 'transferLogs', String(log.LOG_ID)), {
      ...log,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  for (const c of seed.customers) {
    batch.set(doc(firestoreDb, 'customers', String(c.CUST_ID)), {
      CUST_ID: c.CUST_ID,
      CUST_NAME: c.CUST_NAME,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(firestoreDb, 'customers', String(c.CUST_ID), 'private', 'info'), {
      ownerUid: uid,
      PHONE: c.PHONE,
      updatedAt: serverTimestamp(),
    });
  }
  for (const sale of seed.sales) {
    batch.set(doc(firestoreDb, 'sales', sale.BATCH_ID), {
      ...sale,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(doc(firestoreDb, 'meta', 'seed'), {
    seeded: true,
    seededBy: uid,
    seededAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
  }

  return seed;
}

/**
 * Loads MedTrace records scoped to the signed-in user's role so every query strictly
 * complies with Firestore security rules and Quota Efficiency bounds.
 */
export async function loadMedTraceFromFirestore(profile: UserProfile): Promise<MedTraceDB> {
  const isSupplyChain =
    isBootstrappedAdmin() ||
    profile.role === 'regulator' ||
    profile.role === 'manufacturer' ||
    profile.role === 'distributor' ||
    profile.role === 'pharmacy';

  async function safeList<T>(col: string, q: ReturnType<typeof query>): Promise<T[]> {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, col);
    }
  }

  const manufacturers = await safeList<Manufacturer>(
    'manufacturers',
    query(collection(firestoreDb, 'manufacturers'), where('M_ID', '>=', 1), limit(100))
  );
  const medicines = await safeList<Medicine>(
    'medicines',
    query(collection(firestoreDb, 'medicines'), where('MED_ID', '>=', 1), limit(200))
  );
  const stakeholders = await safeList<Stakeholder>(
    'stakeholders',
    query(collection(firestoreDb, 'stakeholders'), where('S_ID', '>=', 1), limit(100))
  );
  const batches = await safeList<MedTraceDB['batches'][number]>(
    'batches',
    query(collection(firestoreDb, 'batches'), where('MED_ID', '>=', 1), limit(200))
  );
  const transferLogs = await safeList<TransferLog>(
    'transferLogs',
    query(collection(firestoreDb, 'transferLogs'), where('LOG_ID', '>=', 1), limit(300))
  );

  let inventory: MedTraceDB['inventory'] = [];
  let customers: MedTraceDB['customers'] = [];
  let sales: SaleRecord[] = [];
  let alerts: RegulatoryAlert[] = [];

  if (isSupplyChain) {
    inventory = await safeList<MedTraceDB['inventory'][number]>(
      'inventory',
      query(collection(firestoreDb, 'inventory'), limit(200))
    );
    const rawCustomers = await safeList<{ CUST_ID: number; CUST_NAME: string }>(
      'customers',
      query(collection(firestoreDb, 'customers'), limit(100))
    );
    customers = rawCustomers.map((c) => ({
      CUST_ID: c.CUST_ID,
      CUST_NAME: c.CUST_NAME,
      PHONE: 'Protected',
    }));
    sales = await safeList<SaleRecord>(
      'sales',
      query(collection(firestoreDb, 'sales'), limit(200))
    );
    alerts = await safeList<RegulatoryAlert>(
      'regulatoryAlerts',
      query(collection(firestoreDb, 'regulatoryAlerts'), limit(200))
    );
  } else {
    // Customer POV: strictly query only their linked entity's sales and own customer record
    sales = await safeList<SaleRecord>(
      'sales',
      query(
        collection(firestoreDb, 'sales'),
        where('CUST_ID', '==', profile.entityId),
        limit(100)
      )
    );
    customers = [
      {
        CUST_ID: profile.entityId,
        CUST_NAME: profile.entityName || profile.displayName,
        PHONE: 'Private',
      },
    ];
    // Hydrate single-doc inventory custody status for their own purchased batches
    const uniqueBatchIds = Array.from(new Set(sales.map((s) => s.BATCH_ID)));
    const invItems: MedTraceDB['inventory'] = [];
    for (const batchId of uniqueBatchIds) {
      try {
        const snap = await getDoc(doc(firestoreDb, 'inventory', batchId));
        if (snap.exists()) {
          invItems.push(snap.data() as MedTraceDB['inventory'][number]);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `inventory/${batchId}`);
      }
    }
    inventory = invItems;
  }

  return {
    manufacturers: manufacturers.sort((a, b) => a.M_ID - b.M_ID),
    medicines: medicines.sort((a, b) => a.MED_ID - b.MED_ID),
    batches: batches.sort((a, b) => a.BATCH_ID.localeCompare(b.BATCH_ID)),
    stakeholders: stakeholders.sort((a, b) => a.S_ID - b.S_ID),
    inventory: inventory.sort((a, b) => a.INV_ID - b.INV_ID),
    transferLogs: transferLogs.sort((a, b) => a.LOG_ID - b.LOG_ID),
    customers: customers.sort((a, b) => a.CUST_ID - b.CUST_ID),
    sales: sales.sort((a, b) => a.SALE_ID - b.SALE_ID),
    alerts: alerts.sort((a, b) => a.ALERT_ID - b.ALERT_ID),
  };
}

/**
 * Fetches basic directory entities during onboarding so users can link to an existing
 * Manufacturer, Distributor, Pharmacy, or Customer entity.
 */
export async function loadOnboardingEntities(): Promise<{
  manufacturers: Manufacturer[];
  stakeholders: Stakeholder[];
}> {
  try {
    const [mfgSnap, stkSnap] = await Promise.all([
      getDocs(query(collection(firestoreDb, 'manufacturers'), where('M_ID', '>=', 1), limit(100))),
      getDocs(query(collection(firestoreDb, 'stakeholders'), where('S_ID', '>=', 1), limit(100))),
    ]);
    return {
      manufacturers: mfgSnap.docs.map((d) => d.data() as Manufacturer).sort((a, b) => a.M_ID - b.M_ID),
      stakeholders: stkSnap.docs.map((d) => d.data() as Stakeholder).sort((a, b) => a.S_ID - b.S_ID),
    };
  } catch {
    return { manufacturers: [], stakeholders: [] };
  }
}

export async function createManufacturerDoc(uid: string, m: Manufacturer): Promise<void> {
  const path = `manufacturers/${m.M_ID}`;
  try {
    await setDoc(doc(firestoreDb, 'manufacturers', String(m.M_ID)), {
      M_ID: m.M_ID,
      M_NAME: m.M_NAME.slice(0, 100),
      M_CITY: m.M_CITY.slice(0, 50),
      LICENSE_CODE: m.LICENSE_CODE.slice(0, 50),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createMedicineDoc(uid: string, med: Medicine): Promise<void> {
  const path = `medicines/${med.MED_ID}`;
  try {
    await setDoc(doc(firestoreDb, 'medicines', String(med.MED_ID)), {
      MED_ID: med.MED_ID,
      MED_NAME: med.MED_NAME.slice(0, 100),
      MED_CATEGORY: med.MED_CATEGORY.slice(0, 30),
      M_ID: med.M_ID,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStakeholderDoc(
  uid: string,
  s: { S_ID: number; S_NAME: string; S_TYPE: StakeholderType; S_ADDRESS: string }
): Promise<void> {
  const path = `stakeholders/${s.S_ID}`;
  try {
    await setDoc(doc(firestoreDb, 'stakeholders', String(s.S_ID)), {
      S_ID: s.S_ID,
      S_NAME: s.S_NAME.slice(0, 100),
      S_TYPE: s.S_TYPE,
      S_ADDRESS: s.S_ADDRESS.slice(0, 255),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCustomerDoc(
  uid: string,
  c: { CUST_ID: number; CUST_NAME: string; PHONE: string }
): Promise<void> {
  const path = `customers/${c.CUST_ID}`;
  try {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'customers', String(c.CUST_ID)), {
      CUST_ID: c.CUST_ID,
      CUST_NAME: c.CUST_NAME.slice(0, 100),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(firestoreDb, 'customers', String(c.CUST_ID), 'private', 'info'), {
      ownerUid: uid,
      PHONE: (c.PHONE || '').slice(0, 20),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createBatchAndInventoryDocs(
  uid: string,
  b: MedTraceDB['batches'][number],
  inv: MedTraceDB['inventory'][number]
): Promise<void> {
  const path = `batches/${b.BATCH_ID}`;
  try {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'batches', b.BATCH_ID), {
      BATCH_ID: b.BATCH_ID,
      MED_ID: b.MED_ID,
      MFG_DATE: b.MFG_DATE,
      EXPIRY_DATE: b.EXPIRY_DATE,
      ROOT_HASH: b.ROOT_HASH,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(firestoreDb, 'inventory', inv.BATCH_ID), {
      INV_ID: inv.INV_ID,
      BATCH_ID: inv.BATCH_ID,
      S_ID: inv.S_ID,
      QUANTITY: inv.QUANTITY,
      INV_STATUS: inv.INV_STATUS,
      ownerUid: uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function commitTransferDocs(
  uid: string,
  log: TransferLog,
  receiverId: number
): Promise<void> {
  const path = `transferLogs/${log.LOG_ID}`;
  try {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'transferLogs', String(log.LOG_ID)), {
      LOG_ID: log.LOG_ID,
      BATCH_ID: log.BATCH_ID,
      SENDER_ID: log.SENDER_ID,
      RECEIVER_ID: log.RECEIVER_ID,
      TRANSFER_DATE: log.TRANSFER_DATE,
      PARENT_HASH: log.PARENT_HASH,
      CURRENT_HASH: log.CURRENT_HASH,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(firestoreDb, 'inventory', log.BATCH_ID), {
      S_ID: receiverId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function commitSaleDocs(uid: string, sale: SaleRecord): Promise<void> {
  const path = `sales/${sale.BATCH_ID}`;
  try {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'sales', sale.BATCH_ID), {
      SALE_ID: sale.SALE_ID,
      BATCH_ID: sale.BATCH_ID,
      CUST_ID: sale.CUST_ID,
      S_ID: sale.S_ID,
      SALE_DATE: sale.SALE_DATE,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(firestoreDb, 'inventory', sale.BATCH_ID), {
      INV_STATUS: 'Sold',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createAlertDoc(uid: string, alert: RegulatoryAlert): Promise<void> {
  const path = `regulatoryAlerts/${alert.ALERT_ID}`;
  try {
    await setDoc(doc(firestoreDb, 'regulatoryAlerts', String(alert.ALERT_ID)), {
      ALERT_ID: alert.ALERT_ID,
      BATCH_ID: alert.BATCH_ID,
      REASON: alert.REASON.slice(0, 500),
      ALERT_TIME: alert.ALERT_TIME,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAlertDoc(alertId: number): Promise<void> {
  const path = `regulatoryAlerts/${alertId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'regulatoryAlerts', String(alertId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateTransferHashDoc(logId: number, currentHash: string): Promise<void> {
  const path = `transferLogs/${logId}`;
  try {
    await updateDoc(doc(firestoreDb, 'transferLogs', String(logId)), {
      CURRENT_HASH: currentHash,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
