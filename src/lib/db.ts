import {
  EnrichedBatch,
  ExpiryCheckRow,
  MedTraceDB,
  ProcedureResult,
  RegulatoryAlert,
  ReverseTraceResult,
  StakeholderType,
  TraceHop,
} from '../types/medtrace';
import { createSeedDB, formatSqlTimestamp, generateHash } from '../data/seed';
import { md5 } from './md5';

const STORAGE_KEY = 'medtrace_bcnf_db_v1';

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysUntil(dateIso: string): number {
  const today = new Date(`${todayIso()}T00:00:00`);
  const target = new Date(`${dateIso}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function loadDB(): MedTraceDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MedTraceDB;
      if (parsed && Array.isArray(parsed.batches) && Array.isArray(parsed.stakeholders)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed if storage is corrupt or unavailable
  }
  const seed = createSeedDB();
  saveDB(seed);
  return seed;
}

export function saveDB(db: MedTraceDB): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function resetDB(): MedTraceDB {
  const seed = createSeedDB();
  saveDB(seed);
  return seed;
}

function nextAlertId(db: MedTraceDB): number {
  return db.alerts.reduce((max, a) => Math.max(max, a.ALERT_ID), 0) + 1;
}

export function nextLogId(db: MedTraceDB): number {
  return db.transferLogs.reduce((max, l) => Math.max(max, l.LOG_ID), 0) + 1;
}

export function nextSaleId(db: MedTraceDB): number {
  return db.sales.reduce((max, s) => Math.max(max, s.SALE_ID), 0) + 1;
}

export function nextInventoryId(db: MedTraceDB): number {
  return db.inventory.reduce((max, i) => Math.max(max, i.INV_ID), 0) + 1;
}

function appendAlert(db: MedTraceDB, batchId: string, reason: string): RegulatoryAlert {
  const alert: RegulatoryAlert = {
    ALERT_ID: nextAlertId(db),
    BATCH_ID: batchId,
    REASON: reason,
    ALERT_TIME: formatSqlTimestamp(new Date()),
  };
  db.alerts.push(alert);
  return alert;
}

function cloneDB(db: MedTraceDB): MedTraceDB {
  return {
    manufacturers: db.manufacturers.map((r) => ({ ...r })),
    medicines: db.medicines.map((r) => ({ ...r })),
    batches: db.batches.map((r) => ({ ...r })),
    stakeholders: db.stakeholders.map((r) => ({ ...r })),
    inventory: db.inventory.map((r) => ({ ...r })),
    transferLogs: db.transferLogs.map((r) => ({ ...r })),
    customers: db.customers.map((r) => ({ ...r })),
    sales: db.sales.map((r) => ({ ...r })),
    alerts: db.alerts.map((r) => ({ ...r })),
  };
}

/**
 * Joins BATCH, MEDICINE, MANUFACTURERS, INVENTORY, STAKEHOLDER, TRANSFER_LOG, SALES, REGULATORY_ALERT
 * to power registry grids and the SQL views (CURRENT_BATCH_LOCATIONS, VERIFIED_BATCHES).
 */
export function getEnrichedBatches(db: MedTraceDB): EnrichedBatch[] {
  return db.batches.map((batch) => {
    const med = db.medicines.find((m) => m.MED_ID === batch.MED_ID);
    const mfg = med ? db.manufacturers.find((m) => m.M_ID === med.M_ID) : undefined;
    const inv = db.inventory.find((i) => i.BATCH_ID === batch.BATCH_ID);
    const stakeholder = inv ? db.stakeholders.find((s) => s.S_ID === inv.S_ID) : undefined;
    const transferCount = db.transferLogs.filter((t) => t.BATCH_ID === batch.BATCH_ID).length;
    const alertCount = db.alerts.filter((a) => a.BATCH_ID === batch.BATCH_ID).length;
    const sale = db.sales.find((s) => s.BATCH_ID === batch.BATCH_ID) ?? null;
    const customer = sale ? db.customers.find((c) => c.CUST_ID === sale.CUST_ID) : undefined;
    const days = daysUntil(batch.EXPIRY_DATE);
    const isExpired = days < 0;
    const isExpiringSoon = days >= 0 && days <= 30;
    const isVerified = transferCount > 0 && !isExpired;

    return {
      BATCH_ID: batch.BATCH_ID,
      MED_ID: batch.MED_ID,
      MED_NAME: med?.MED_NAME ?? 'Unknown',
      MED_CATEGORY: med?.MED_CATEGORY ?? '—',
      M_ID: mfg?.M_ID ?? 0,
      M_NAME: mfg?.M_NAME ?? 'Unknown',
      M_CITY: mfg?.M_CITY ?? '—',
      MFG_DATE: batch.MFG_DATE,
      EXPIRY_DATE: batch.EXPIRY_DATE,
      ROOT_HASH: batch.ROOT_HASH,
      S_ID: inv?.S_ID ?? null,
      CURRENT_LOCATION: stakeholder?.S_NAME ?? 'Unassigned',
      S_TYPE: stakeholder?.S_TYPE ?? null,
      QUANTITY: inv?.QUANTITY ?? 0,
      INV_STATUS: inv?.INV_STATUS ?? 'Unassigned',
      TRANSFER_COUNT: transferCount,
      IS_VERIFIED: isVerified,
      IS_EXPIRED: isExpired,
      IS_EXPIRING_SOON: isExpiringSoon,
      DAYS_TO_EXPIRY: days,
      ALERT_COUNT: alertCount,
      SALE: sale,
      CUSTOMER_NAME: customer?.CUST_NAME ?? null,
    };
  });
}

/**
 * Computes the parent hash that the next Record_Transfer call would chain from.
 */
export function getLatestParentHash(db: MedTraceDB, batchId: string): string | null {
  const batch = db.batches.find((b) => b.BATCH_ID === batchId);
  if (!batch) return null;
  const logs = db.transferLogs
    .filter((l) => l.BATCH_ID === batchId)
    .sort((a, b) => b.LOG_ID - a.LOG_ID);
  return logs.length > 0 ? logs[0].CURRENT_HASH : batch.ROOT_HASH;
}

/**
 * Stored Procedure: Record_Transfer(log_id, batch_id, sender, receiver)
 * Trigger: hash_validation_trigger (BEFORE INSERT ON TRANSFER_LOG)
 * On SQLEXCEPTION: ROLLBACK and log into REGULATORY_ALERT.
 */
export function callRecordTransfer(
  current: MedTraceDB,
  params: { logId: number; batchId: string; senderId: number; receiverId: number }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const { logId, batchId, senderId, receiverId } = params;

  const batch = db.batches.find((b) => b.BATCH_ID === batchId);
  if (!batch) {
    return {
      db,
      result: {
        ok: false,
        message: `Invalid Batch ID "${batchId}".`,
        sqlNote: 'SIGNAL SQLSTATE 45000 — FK constraint prevents alert without valid BATCH_ID.',
      },
    };
  }

  if (db.transferLogs.some((l) => l.LOG_ID === logId)) {
    const alert = appendAlert(db, batchId, `Transfer failed: duplicate LOG_ID ${logId}`);
    return {
      db,
      result: {
        ok: false,
        message: `Duplicate LOG_ID ${logId}. Transaction rolled back.`,
        sqlNote: 'ROLLBACK → INSERT INTO REGULATORY_ALERT',
        alertLogged: alert,
      },
    };
  }

  if (senderId === receiverId) {
    const alert = appendAlert(db, batchId, 'Transfer failed: sender and receiver are identical');
    return {
      db,
      result: {
        ok: false,
        message: 'Sender and receiver must be different stakeholders. Transaction rolled back.',
        sqlNote: 'ROLLBACK → INSERT INTO REGULATORY_ALERT',
        alertLogged: alert,
      },
    };
  }

  const receiver = db.stakeholders.find((s) => s.S_ID === receiverId);
  if (!receiver) {
    const alert = appendAlert(db, batchId, 'Transfer failed or hash validation failed');
    return {
      db,
      result: {
        ok: false,
        message: `Invalid Receiver Stakeholder ID ${receiverId}. Transaction rolled back.`,
        sqlNote: 'ROLLBACK → INSERT INTO REGULATORY_ALERT',
        alertLogged: alert,
      },
    };
  }

  const inv = db.inventory.find((i) => i.BATCH_ID === batchId);
  if (inv && inv.INV_STATUS === 'Sold') {
    const alert = appendAlert(db, batchId, 'Transfer failed or hash validation failed (attempted transfer of sold batch)');
    return {
      db,
      result: {
        ok: false,
        message: `Cannot transfer sold batch ${batchId}. Transaction rolled back & alert logged.`,
        sqlNote: "SIGNAL SQLSTATE 45000: 'Cannot transfer sold batch' → ROLLBACK → REGULATORY_ALERT",
        alertLogged: alert,
      },
    };
  }

  if (!inv || inv.S_ID !== senderId || inv.INV_STATUS !== 'Available') {
    const alert = appendAlert(db, batchId, 'Transfer failed or hash validation failed');
    return {
      db,
      result: {
        ok: false,
        message: `Sender does not own available batch ${batchId}. Transaction rolled back & alert logged.`,
        sqlNote: "SIGNAL SQLSTATE 45000: 'Sender does not own available batch' → ROLLBACK → REGULATORY_ALERT",
        alertLogged: alert,
      },
    };
  }

  const parentHash = getLatestParentHash(db, batchId)!;
  const ts = formatSqlTimestamp(new Date());
  // Trigger: hash_validation_trigger computes CURRENT_HASH via Generate_Hash()
  const currentHash = generateHash(batchId, senderId, receiverId, ts, parentHash);

  db.transferLogs.push({
    LOG_ID: logId,
    BATCH_ID: batchId,
    SENDER_ID: senderId,
    RECEIVER_ID: receiverId,
    TRANSFER_DATE: ts,
    PARENT_HASH: parentHash,
    CURRENT_HASH: currentHash,
  });

  inv.S_ID = receiverId;

  return {
    db,
    result: {
      ok: true,
      message: `Batch ${batchId} transferred to ${receiver.S_NAME}. Hash chain verified & committed.`,
      sqlNote: `COMMIT — LOG_ID #${logId} · CURRENT_HASH ${currentHash.slice(0, 10)}…`,
    },
  };
}

/**
 * Stored Procedure: Process_Sale(sale_id, batch_id, cust_id, s_id)
 * On SQLEXCEPTION: ROLLBACK and log into REGULATORY_ALERT.
 */
export function callProcessSale(
  current: MedTraceDB,
  params: { saleId: number; batchId: string; custId: number; sId: number }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const { saleId, batchId, custId, sId } = params;

  const batch = db.batches.find((b) => b.BATCH_ID === batchId);
  if (!batch) {
    return {
      db,
      result: {
        ok: false,
        message: `Invalid Batch ID "${batchId}".`,
        sqlNote: 'FK check failed on BATCH_ID.',
      },
    };
  }

  const hasTransfer = db.transferLogs.some((t) => t.BATCH_ID === batchId);
  if (!hasTransfer) {
    const alert = appendAlert(db, batchId, 'Sale failed or unauthorised sale attempt');
    return {
      db,
      result: {
        ok: false,
        message: `Batch ${batchId} has no verified transfer history. Sale rolled back & alert logged.`,
        sqlNote: "SIGNAL SQLSTATE 45000: 'Batch has no verified transfer history' → REGULATORY_ALERT",
        alertLogged: alert,
      },
    };
  }

  const inv = db.inventory.find((i) => i.BATCH_ID === batchId);
  if (!inv || inv.INV_STATUS !== 'Available') {
    const alert = appendAlert(db, batchId, 'Sale failed or unauthorised sale attempt');
    return {
      db,
      result: {
        ok: false,
        message: `Batch ${batchId} is not available for sale (already sold). Rolled back & alert logged.`,
        sqlNote: "SIGNAL SQLSTATE 45000: 'Batch not available for sale' → REGULATORY_ALERT",
        alertLogged: alert,
      },
    };
  }

  if (db.sales.some((s) => s.SALE_ID === saleId)) {
    const alert = appendAlert(db, batchId, `Sale failed: duplicate SALE_ID ${saleId}`);
    return {
      db,
      result: {
        ok: false,
        message: `Duplicate SALE_ID ${saleId}. Rolled back & alert logged.`,
        sqlNote: 'PRIMARY KEY violation → ROLLBACK → REGULATORY_ALERT',
        alertLogged: alert,
      },
    };
  }

  const customer = db.customers.find((c) => c.CUST_ID === custId);
  if (!customer) {
    return {
      db,
      result: {
        ok: false,
        message: `Customer ID ${custId} not found.`,
        sqlNote: 'FOREIGN KEY violation on CUST_ID.',
      },
    };
  }

  db.sales.push({
    SALE_ID: saleId,
    BATCH_ID: batchId,
    CUST_ID: custId,
    S_ID: sId,
    SALE_DATE: todayIso(),
  });
  inv.INV_STATUS = 'Sold';

  return {
    db,
    result: {
      ok: true,
      message: `Sale #${saleId} recorded for ${customer.CUST_NAME}. Inventory marked Sold.`,
      sqlNote: `COMMIT — UPDATE INVENTORY SET INV_STATUS = 'Sold' WHERE BATCH_ID = '${batchId}'`,
    },
  };
}

/**
 * Stored Procedure: Reverse_Trace(batch_id) + live Validate_Hash verification for every hop.
 */
export function callReverseTrace(db: MedTraceDB, batchId: string): ReverseTraceResult | null {
  const enriched = getEnrichedBatches(db).find((b) => b.BATCH_ID === batchId);
  if (!enriched) return null;

  const rawLogs = db.transferLogs
    .filter((l) => l.BATCH_ID === batchId)
    .sort((a, b) => a.TRANSFER_DATE.localeCompare(b.TRANSFER_DATE) || a.LOG_ID - b.LOG_ID);

  let expectedParent = enriched.ROOT_HASH;
  let allValid = true;

  const hops: TraceHop[] = rawLogs.map((log) => {
    const sender = db.stakeholders.find((s) => s.S_ID === log.SENDER_ID);
    const receiver = db.stakeholders.find((s) => s.S_ID === log.RECEIVER_ID);
    const expectedHash = generateHash(
      log.BATCH_ID,
      log.SENDER_ID,
      log.RECEIVER_ID,
      log.TRANSFER_DATE,
      log.PARENT_HASH
    );
    const hashLinkValid = log.PARENT_HASH === expectedParent;
    const hashMatchValid = log.CURRENT_HASH === expectedHash;
    const expiryValid = !enriched.IS_EXPIRED;
    if (!hashLinkValid || !hashMatchValid) {
      allValid = false;
    }
    expectedParent = log.CURRENT_HASH;

    return {
      LOG_ID: log.LOG_ID,
      BATCH_ID: log.BATCH_ID,
      SENDER_ID: log.SENDER_ID,
      SENDER_NAME: sender?.S_NAME ?? `Stakeholder #${log.SENDER_ID}`,
      SENDER_TYPE: sender?.S_TYPE ?? 'Distributor',
      RECEIVER_ID: log.RECEIVER_ID,
      RECEIVER_NAME: receiver?.S_NAME ?? `Stakeholder #${log.RECEIVER_ID}`,
      RECEIVER_TYPE: receiver?.S_TYPE ?? 'Pharmacy',
      TRANSFER_DATE: log.TRANSFER_DATE,
      PARENT_HASH: log.PARENT_HASH,
      CURRENT_HASH: log.CURRENT_HASH,
      EXPECTED_HASH: expectedHash,
      HASH_LINK_VALID: hashLinkValid,
      HASH_MATCH_VALID: hashMatchValid,
      EXPIRY_VALID_AT_CHECK: expiryValid,
    };
  });

  const saleRec = db.sales.find((s) => s.BATCH_ID === batchId);
  const sale = saleRec
    ? {
        SALE_ID: saleRec.SALE_ID,
        CUST_ID: saleRec.CUST_ID,
        CUST_NAME: db.customers.find((c) => c.CUST_ID === saleRec.CUST_ID)?.CUST_NAME ?? 'Unknown',
        PHONE: db.customers.find((c) => c.CUST_ID === saleRec.CUST_ID)?.PHONE ?? '—',
        S_ID: saleRec.S_ID,
        SELLER_NAME: db.stakeholders.find((s) => s.S_ID === saleRec.S_ID)?.S_NAME ?? 'Unknown',
        SALE_DATE: saleRec.SALE_DATE,
      }
    : null;

  const alerts = db.alerts
    .filter((a) => a.BATCH_ID === batchId)
    .sort((a, b) => b.ALERT_ID - a.ALERT_ID);

  return {
    batch: enriched,
    hops,
    sale,
    alerts,
    chainValid: allValid,
  };
}

/**
 * Stored Procedure: Expiry_Check(s_id) with configurable day threshold (default 30).
 */
export function callExpiryCheck(
  db: MedTraceDB,
  stakeholderId: number | 'all',
  windowDays = 30
): ExpiryCheckRow[] {
  const enriched = getEnrichedBatches(db);
  return enriched
    .filter((b) => (stakeholderId === 'all' ? true : b.S_ID === stakeholderId))
    .filter((b) => b.DAYS_TO_EXPIRY <= windowDays)
    .sort((a, b) => a.DAYS_TO_EXPIRY - b.DAYS_TO_EXPIRY)
    .map((b) => ({
      BATCH_ID: b.BATCH_ID,
      MED_NAME: b.MED_NAME,
      MED_CATEGORY: b.MED_CATEGORY,
      EXPIRY_DATE: b.EXPIRY_DATE,
      QUANTITY: b.QUANTITY,
      INV_STATUS: b.INV_STATUS === 'Sold' ? 'Sold' : 'Available',
      DAYS_REMAINING: b.DAYS_TO_EXPIRY,
      STATUS: b.DAYS_TO_EXPIRY < 0 ? 'Expired' : 'Expiring Soon',
    }));
}

/**
 * Insert a new batch + inventory record enforcing CHK_DATES, CHK_QTY, and before_inventory_insert trigger.
 */
export function createBatchWithInventory(
  current: MedTraceDB,
  params: {
    batchId: string;
    medId: number;
    mfgDate: string;
    expiryDate: string;
    stakeholderId: number;
    quantity: number;
  }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const batchId = params.batchId.trim().toUpperCase();

  if (!batchId || batchId.length > 10) {
    return {
      db,
      result: {
        ok: false,
        message: 'Batch ID is required and must be 1–10 characters.',
        sqlNote: 'BATCH_ID VARCHAR(10) PRIMARY KEY',
      },
    };
  }

  // Trigger: before_inventory_insert duplicate check
  if (db.batches.some((b) => b.BATCH_ID === batchId) || db.inventory.some((i) => i.BATCH_ID === batchId)) {
    const alert = appendAlert(db, batchId, 'Duplicate batch attempt detected');
    return {
      db,
      result: {
        ok: false,
        message: `Duplicate Batch ID "${batchId}" blocked. Regulatory alert logged.`,
        sqlNote: "TRIGGER before_inventory_insert → 'Duplicate batch attempt detected'",
        alertLogged: alert,
      },
    };
  }

  if (params.expiryDate <= params.mfgDate) {
    return {
      db,
      result: {
        ok: false,
        message: 'Expiry date must be later than manufacture date.',
        sqlNote: 'CONSTRAINT CHK_DATES CHECK (EXPIRY_DATE > MFG_DATE)',
      },
    };
  }

  if (params.quantity < 0 || !Number.isFinite(params.quantity)) {
    return {
      db,
      result: {
        ok: false,
        message: 'Quantity must be zero or greater.',
        sqlNote: 'CONSTRAINT CHK_QTY CHECK (QUANTITY >= 0)',
      },
    };
  }

  const rootHash = md5(batchId);
  db.batches.push({
    BATCH_ID: batchId,
    MED_ID: params.medId,
    MFG_DATE: params.mfgDate,
    EXPIRY_DATE: params.expiryDate,
    ROOT_HASH: rootHash,
  });
  db.inventory.push({
    INV_ID: nextInventoryId(db),
    BATCH_ID: batchId,
    S_ID: params.stakeholderId,
    QUANTITY: Math.round(params.quantity),
    INV_STATUS: 'Available',
  });

  return {
    db,
    result: {
      ok: true,
      message: `Batch ${batchId} registered with ROOT_HASH ${rootHash.slice(0, 10)}…`,
      sqlNote: 'INSERT INTO BATCH & INVENTORY — COMMIT',
    },
  };
}

/**
 * Simulates a duplicate inventory insert attempt to demonstrate before_inventory_insert trigger.
 */
export function simulateDuplicateInventoryAttempt(
  current: MedTraceDB,
  batchId: string
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const exists = db.inventory.some((i) => i.BATCH_ID === batchId);
  if (!exists) {
    return {
      db,
      result: {
        ok: false,
        message: `Batch ${batchId} not found in inventory.`,
        sqlNote: 'No duplicate detected.',
      },
    };
  }
  const alert = appendAlert(db, batchId, 'Duplicate batch attempt detected');
  return {
    db,
    result: {
      ok: false,
      message: `Duplicate inventory entry for ${batchId} rejected. Alert logged.`,
      sqlNote: "TRIGGER before_inventory_insert → INSERT INTO REGULATORY_ALERT",
      alertLogged: alert,
    },
  };
}

/**
 * Directory CRUD helpers with FK & CHECK enforcement.
 */
export function addManufacturer(
  current: MedTraceDB,
  data: { name: string; city: string; licenseCode: string }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  if (!data.name.trim() || !data.licenseCode.trim()) {
    return {
      db,
      result: { ok: false, message: 'Name and license code are required.', sqlNote: 'NOT NULL constraint' },
    };
  }
  if (db.manufacturers.some((m) => m.LICENSE_CODE.toLowerCase() === data.licenseCode.trim().toLowerCase())) {
    return {
      db,
      result: {
        ok: false,
        message: `License code "${data.licenseCode}" already exists.`,
        sqlNote: 'UNIQUE constraint on LICENSE_CODE',
      },
    };
  }
  const nextId = db.manufacturers.reduce((m, r) => Math.max(m, r.M_ID), 0) + 1;
  db.manufacturers.push({
    M_ID: nextId,
    M_NAME: data.name.trim(),
    M_CITY: data.city.trim(),
    LICENSE_CODE: data.licenseCode.trim().toUpperCase(),
  });
  return {
    db,
    result: { ok: true, message: `Added manufacturer ${data.name.trim()} (M_ID ${nextId}).`, sqlNote: 'INSERT INTO MANUFACTURERS' },
  };
}

export function addMedicine(
  current: MedTraceDB,
  data: { name: string; category: string; manufacturerId: number }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  if (!data.name.trim()) {
    return { db, result: { ok: false, message: 'Medicine name is required.', sqlNote: 'NOT NULL constraint' } };
  }
  const nextId = db.medicines.reduce((m, r) => Math.max(m, r.MED_ID), 100) + 1;
  db.medicines.push({
    MED_ID: nextId,
    MED_NAME: data.name.trim(),
    MED_CATEGORY: data.category.trim() || 'Tablet',
    M_ID: data.manufacturerId,
  });
  return {
    db,
    result: { ok: true, message: `Added medicine ${data.name.trim()} (MED_ID ${nextId}).`, sqlNote: 'INSERT INTO MEDICINE' },
  };
}

export function addStakeholder(
  current: MedTraceDB,
  data: { name: string; type: StakeholderType; address: string }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  if (!data.name.trim()) {
    return { db, result: { ok: false, message: 'Stakeholder name is required.', sqlNote: 'NOT NULL constraint' } };
  }
  const nextId = db.stakeholders.reduce((m, r) => Math.max(m, r.S_ID), 0) + 1;
  db.stakeholders.push({
    S_ID: nextId,
    S_NAME: data.name.trim(),
    S_TYPE: data.type,
    S_ADDRESS: data.address.trim(),
  });
  return {
    db,
    result: { ok: true, message: `Added stakeholder ${data.name.trim()} (S_ID ${nextId}).`, sqlNote: 'INSERT INTO STAKEHOLDER' },
  };
}

export function addCustomer(
  current: MedTraceDB,
  data: { name: string; phone: string }
): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  if (!data.name.trim()) {
    return { db, result: { ok: false, message: 'Customer name is required.', sqlNote: 'NOT NULL constraint' } };
  }
  const nextId = db.customers.reduce((m, r) => Math.max(m, r.CUST_ID), 0) + 1;
  db.customers.push({
    CUST_ID: nextId,
    CUST_NAME: data.name.trim(),
    PHONE: data.phone.trim(),
  });
  return {
    db,
    result: { ok: true, message: `Added customer ${data.name.trim()} (CUST_ID ${nextId}).`, sqlNote: 'INSERT INTO CUSTOMER' },
  };
}

export function dismissAlert(current: MedTraceDB, alertId: number): MedTraceDB {
  const db = cloneDB(current);
  db.alerts = db.alerts.filter((a) => a.ALERT_ID !== alertId);
  return db;
}

/**
 * Returns a tampered copy of a transfer log hash ONLY for interactive verification demo
 * (does not permanently corrupt unless called).
 */
export function tamperTransferHash(current: MedTraceDB, logId: number): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const log = db.transferLogs.find((l) => l.LOG_ID === logId);
  if (!log) {
    return { db, result: { ok: false, message: 'Transfer log not found.', sqlNote: '' } };
  }
  const flipped = log.CURRENT_HASH.endsWith('0') ? 'a' : '0';
  log.CURRENT_HASH = log.CURRENT_HASH.slice(0, -1) + flipped;
  const alert = appendAlert(db, log.BATCH_ID, `Hash tampering detected on LOG_ID ${log.LOG_ID}`);
  return {
    db,
    result: {
      ok: false,
      message: `Simulated tampering on LOG_ID #${log.LOG_ID}. Validate_Hash now flags the broken chain.`,
      sqlNote: 'UPDATE TRANSFER_LOG SET CURRENT_HASH = ... (tamper test)',
      alertLogged: alert,
    },
  };
}

export function restoreTransferHash(current: MedTraceDB, logId: number): { db: MedTraceDB; result: ProcedureResult } {
  const db = cloneDB(current);
  const log = db.transferLogs.find((l) => l.LOG_ID === logId);
  if (!log) {
    return { db, result: { ok: false, message: 'Transfer log not found.', sqlNote: '' } };
  }
  log.CURRENT_HASH = generateHash(
    log.BATCH_ID,
    log.SENDER_ID,
    log.RECEIVER_ID,
    log.TRANSFER_DATE,
    log.PARENT_HASH
  );
  return {
    db,
    result: {
      ok: true,
      message: `Restored canonical MD5 hash for LOG_ID #${log.LOG_ID}.`,
      sqlNote: 'Generate_Hash() recomputed CURRENT_HASH',
    },
  };
}
