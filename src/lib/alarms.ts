import { EnrichedBatch, MedTraceDB, UserProfile } from '../types/medtrace';
import { callReverseTrace } from './db';

export type AlarmCategory = 'tamper' | 'expiry' | 'unauthorized';
export type AlarmSeverity = 'critical' | 'warning';

export interface EntityAlarm {
  id: string;
  category: AlarmCategory;
  severity: AlarmSeverity;
  batchId: string;
  medicineName: string;
  title: string;
  message: string;
  reasonForViewer: string;
  timestamp: string;
  affectedEntities: string[];
  sourceAlertId?: number;
}

const ACK_STORAGE_KEY = 'medtrace_acknowledged_alarms_v1';

function ackKey(profile: UserProfile): string {
  return `${profile.uid}:${profile.role}:${profile.entityId}`;
}

export function loadAcknowledgedIds(profile: UserProfile): string[] {
  try {
    const raw = localStorage.getItem(ACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return Array.isArray(parsed[ackKey(profile)]) ? parsed[ackKey(profile)] : [];
  } catch {
    return [];
  }
}

export function saveAcknowledgedIds(profile: UserProfile, ids: string[]): void {
  try {
    const raw = localStorage.getItem(ACK_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    parsed[ackKey(profile)] = Array.from(new Set(ids)).slice(-500);
    localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Evaluates live database state (hash integrity, expiry status, and REGULATORY_ALERT rows)
 * and routes targeted alarms ONLY to entities actually affected by each incident.
 */
export function computeEntityAlarms(
  db: MedTraceDB,
  enrichedBatches: EnrichedBatch[],
  profile: UserProfile
): EntityAlarm[] {
  const alarms: EntityAlarm[] = [];
  const getStakeholderName = (id: number) =>
    db.stakeholders.find((s) => s.S_ID === id)?.S_NAME ?? `Stakeholder #${id}`;

  const evaluateAccess = (batch: EnrichedBatch | undefined, batchId: string): string | null => {
    if (profile.role === 'regulator') {
      return 'Regulatory oversight';
    }
    if (!batch) return null;

    if (profile.role === 'manufacturer') {
      const ownsAsMfg = batch.M_ID === profile.entityId || batch.S_ID === profile.entityId;
      const sentFromEntity = db.transferLogs.some(
        (l) => l.BATCH_ID === batchId && l.SENDER_ID === profile.entityId
      );
      if (ownsAsMfg) return 'Manufactured by your organization';
      if (sentFromEntity) return 'Dispatched from your facility';
      return null;
    }

    if (profile.role === 'distributor' || profile.role === 'pharmacy') {
      if (batch.S_ID === profile.entityId) return 'Currently in your custody';
      const touched = db.transferLogs.some(
        (l) =>
          l.BATCH_ID === batchId &&
          (l.SENDER_ID === profile.entityId || l.RECEIVER_ID === profile.entityId)
      );
      const soldBy = db.sales.some(
        (s) => s.BATCH_ID === batchId && s.S_ID === profile.entityId
      );
      if (soldBy) return 'Dispensed by your pharmacy';
      if (touched) return 'Passed through your custody';
      return null;
    }

    if (profile.role === 'customer') {
      const bought = db.sales.some(
        (s) => s.BATCH_ID === batchId && s.CUST_ID === profile.entityId
      );
      return bought ? 'You purchased this batch' : null;
    }

    return null;
  };

  // 1. Live hash-chain tampering alarms (Validate_Hash mismatch across every batch)
  for (const batch of enrichedBatches) {
    const trace = callReverseTrace(db, batch.BATCH_ID);
    if (!trace || trace.chainValid) continue;

    const brokenHops = trace.hops.filter((h) => !h.HASH_LINK_VALID || !h.HASH_MATCH_VALID);
    if (brokenHops.length === 0) continue;

    const viewerReason = evaluateAccess(batch, batch.BATCH_ID);
    if (!viewerReason) continue;

    const affected = new Set<string>(['Regulator', batch.M_NAME]);
    for (const h of trace.hops) {
      affected.add(h.SENDER_NAME);
      affected.add(h.RECEIVER_NAME);
    }
    if (trace.sale) {
      affected.add(`${trace.sale.CUST_NAME} (Customer)`);
    }

    const firstBroken = brokenHops[0];
    alarms.push({
      id: `tamper:${batch.BATCH_ID}:${firstBroken.LOG_ID}:${firstBroken.CURRENT_HASH.slice(0, 8)}`,
      category: 'tamper',
      severity: 'critical',
      batchId: batch.BATCH_ID,
      medicineName: batch.MED_NAME,
      title: `Hash tampering detected on ${batch.BATCH_ID}`,
      message:
        profile.role === 'customer'
          ? `Verification failed for ${batch.MED_NAME} (${batch.BATCH_ID}). Do not consume this batch—contact ${trace.sale?.SELLER_NAME ?? 'your pharmacy'} immediately.`
          : `Transfer LOG_ID #${firstBroken.LOG_ID} failed Validate_Hash() recomputation (${firstBroken.SENDER_NAME} → ${firstBroken.RECEIVER_NAME}). Quarantine this lot pending audit.`,
      reasonForViewer: viewerReason,
      timestamp: firstBroken.TRANSFER_DATE,
      affectedEntities: Array.from(affected),
    });
  }

  // 2. Expiry & near-expiry alarms (auto-generated from BATCH.EXPIRY_DATE)
  for (const batch of enrichedBatches) {
    if (!batch.IS_EXPIRED && !batch.IS_EXPIRING_SOON) continue;

    const viewerReason = evaluateAccess(batch, batch.BATCH_ID);
    if (!viewerReason) continue;

    // Avoid nagging customers about near-expiry batches unless actually expired
    if (profile.role === 'customer' && !batch.IS_EXPIRED) continue;

    const affected = new Set<string>(['Regulator', batch.CURRENT_LOCATION]);
    if (batch.CUSTOMER_NAME) {
      affected.add(`${batch.CUSTOMER_NAME} (Customer)`);
    }

    if (batch.IS_EXPIRED) {
      const daysAgo = Math.abs(batch.DAYS_TO_EXPIRY);
      alarms.push({
        id: `expired:${batch.BATCH_ID}:${batch.EXPIRY_DATE}`,
        category: 'expiry',
        severity: batch.INV_STATUS === 'Available' || profile.role === 'customer' ? 'critical' : 'warning',
        batchId: batch.BATCH_ID,
        medicineName: batch.MED_NAME,
        title: `Expired batch: ${batch.BATCH_ID} (${batch.MED_NAME})`,
        message:
          profile.role === 'customer'
            ? `Your dispensed batch ${batch.BATCH_ID} (${batch.MED_NAME}) expired on ${batch.EXPIRY_DATE} (${daysAgo} days ago). Do not use it.`
            : batch.INV_STATUS === 'Available'
              ? `Batch expired on ${batch.EXPIRY_DATE} (${daysAgo} days ago) and is still marked Available at ${batch.CURRENT_LOCATION}. Remove from active stock immediately.`
              : `Batch expired on ${batch.EXPIRY_DATE} (${daysAgo} days ago). Already dispensed to ${batch.CUSTOMER_NAME ?? 'a customer'}—recall notice recommended.`,
        reasonForViewer: viewerReason,
        timestamp: batch.EXPIRY_DATE,
        affectedEntities: Array.from(affected),
      });
    } else {
      alarms.push({
        id: `expiring:${batch.BATCH_ID}:${batch.EXPIRY_DATE}`,
        category: 'expiry',
        severity: 'warning',
        batchId: batch.BATCH_ID,
        medicineName: batch.MED_NAME,
        title: `Expiring in ${batch.DAYS_TO_EXPIRY} days: ${batch.BATCH_ID}`,
        message: `${batch.MED_NAME} (${batch.QUANTITY} units) at ${batch.CURRENT_LOCATION} expires on ${batch.EXPIRY_DATE}. Prioritize dispensing or return before cutoff.`,
        reasonForViewer: viewerReason,
        timestamp: batch.EXPIRY_DATE,
        affectedEntities: Array.from(affected),
      });
    }
  }

  // 3. Unauthorized / rollback alarms from REGULATORY_ALERT
  for (const alert of db.alerts) {
    const batch = enrichedBatches.find((b) => b.BATCH_ID === alert.BATCH_ID);
    const viewerReason = evaluateAccess(batch, alert.BATCH_ID);
    if (!viewerReason) continue;

    // Customers don't need low-level DB rollback noise unless it's explicitly a tamper alert
    if (profile.role === 'customer' && !alert.REASON.toLowerCase().includes('tamper')) {
      continue;
    }

    const affected = new Set<string>(['Regulator']);
    if (batch) {
      affected.add(batch.M_NAME);
      if (batch.S_ID) affected.add(getStakeholderName(batch.S_ID));
    }

    const isTamperReason = alert.REASON.toLowerCase().includes('tamper');
    alarms.push({
      id: `alert:${alert.ALERT_ID}`,
      category: isTamperReason ? 'tamper' : 'unauthorized',
      severity: 'critical',
      batchId: alert.BATCH_ID,
      medicineName: batch?.MED_NAME ?? 'Unknown medicine',
      title: isTamperReason
        ? `Security incident on ${alert.BATCH_ID}`
        : `Unauthorized attempt blocked (${alert.BATCH_ID})`,
      message: alert.REASON,
      reasonForViewer: viewerReason,
      timestamp: alert.ALERT_TIME,
      affectedEntities: Array.from(affected),
      sourceAlertId: alert.ALERT_ID,
    });
  }

  // Sort: critical first, then tamper > unauthorized > expiry, then newest timestamp
  const catRank: Record<AlarmCategory, number> = {
    tamper: 0,
    unauthorized: 1,
    expiry: 2,
  };

  return alarms.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    if (catRank[a.category] !== catRank[b.category]) {
      return catRank[a.category] - catRank[b.category];
    }
    return b.timestamp.localeCompare(a.timestamp);
  });
}
