import { MedTraceDB } from '../types/medtrace';
import { md5 } from '../lib/md5';

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatSqlTimestamp(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${formatDate(d)} ${h}:${min}:${s}`;
}

export function generateHash(
  batchId: string,
  senderId: number,
  receiverId: number,
  timestamp: string,
  parentHash: string
): string {
  return md5(`${batchId}${senderId}${receiverId}${timestamp}${parentHash}`);
}

function addDaysFromToday(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

/**
 * Generates the exact initial dataset from ditto-1/medtrace/insert.sql,
 * including executing the 7 Record_Transfer calls and 3 Process_Sale calls
 * with deterministic chained MD5 hashes.
 */
export function createSeedDB(): MedTraceDB {
  const manufacturers = [
    { M_ID: 1, M_NAME: 'Sun Pharma', M_CITY: 'Mumbai', LICENSE_CODE: 'LIC1001' },
    { M_ID: 2, M_NAME: 'Cipla Ltd', M_CITY: 'Pune', LICENSE_CODE: 'LIC1002' },
    { M_ID: 3, M_NAME: 'Dr Reddy Labs', M_CITY: 'Hyderabad', LICENSE_CODE: 'LIC1003' },
    { M_ID: 4, M_NAME: 'Lupin Ltd', M_CITY: 'Mumbai', LICENSE_CODE: 'LIC1004' },
    { M_ID: 5, M_NAME: 'Zydus Pharma', M_CITY: 'Ahmedabad', LICENSE_CODE: 'LIC1005' },
  ];

  const medicines = [
    { MED_ID: 101, MED_NAME: 'Paracetamol', MED_CATEGORY: 'Tablet', M_ID: 1 },
    { MED_ID: 102, MED_NAME: 'Amoxicillin', MED_CATEGORY: 'Capsule', M_ID: 2 },
    { MED_ID: 103, MED_NAME: 'Ibuprofen', MED_CATEGORY: 'Tablet', M_ID: 1 },
    { MED_ID: 104, MED_NAME: 'Aspirin', MED_CATEGORY: 'Tablet', M_ID: 3 },
    { MED_ID: 105, MED_NAME: 'Cetirizine', MED_CATEGORY: 'Tablet', M_ID: 4 },
    { MED_ID: 106, MED_NAME: 'Metformin', MED_CATEGORY: 'Tablet', M_ID: 5 },
    { MED_ID: 107, MED_NAME: 'Azithromycin', MED_CATEGORY: 'Capsule', M_ID: 2 },
    { MED_ID: 108, MED_NAME: 'Dolo', MED_CATEGORY: 'Tablet', M_ID: 1 },
  ];

  const batches = [
    { BATCH_ID: 'B001', MED_ID: 101, MFG_DATE: '2025-01-01', EXPIRY_DATE: '2027-01-01', ROOT_HASH: md5('B001') },
    { BATCH_ID: 'B002', MED_ID: 102, MFG_DATE: '2025-02-01', EXPIRY_DATE: '2026-02-01', ROOT_HASH: md5('B002') },
    { BATCH_ID: 'B003', MED_ID: 103, MFG_DATE: '2025-03-01', EXPIRY_DATE: addDaysFromToday(20), ROOT_HASH: md5('B003') },
    { BATCH_ID: 'B004', MED_ID: 104, MFG_DATE: '2025-01-10', EXPIRY_DATE: '2026-12-01', ROOT_HASH: md5('B004') },
    { BATCH_ID: 'B005', MED_ID: 105, MFG_DATE: '2025-02-10', EXPIRY_DATE: '2025-06-10', ROOT_HASH: md5('B005') },
    { BATCH_ID: 'B006', MED_ID: 106, MFG_DATE: '2025-03-15', EXPIRY_DATE: '2026-03-01', ROOT_HASH: md5('B006') },
    { BATCH_ID: 'B007', MED_ID: 107, MFG_DATE: '2025-04-01', EXPIRY_DATE: '2027-04-01', ROOT_HASH: md5('B007') },
    { BATCH_ID: 'B008', MED_ID: 108, MFG_DATE: '2025-05-01', EXPIRY_DATE: '2025-07-01', ROOT_HASH: md5('B008') },
    { BATCH_ID: 'B009', MED_ID: 101, MFG_DATE: '2025-06-01', EXPIRY_DATE: '2027-06-01', ROOT_HASH: md5('B009') },
    { BATCH_ID: 'B010', MED_ID: 102, MFG_DATE: '2025-07-01', EXPIRY_DATE: '2026-08-01', ROOT_HASH: md5('B010') },
  ];

  const stakeholders = [
    { S_ID: 1, S_NAME: 'Sun Pharma Unit', S_TYPE: 'Manufacturer' as const, S_ADDRESS: 'Mumbai' },
    { S_ID: 2, S_NAME: 'ABC Distributor', S_TYPE: 'Distributor' as const, S_ADDRESS: 'Delhi' },
    { S_ID: 3, S_NAME: 'XYZ Pharmacy', S_TYPE: 'Pharmacy' as const, S_ADDRESS: 'Noida' },
    { S_ID: 4, S_NAME: 'MedPlus Distributor', S_TYPE: 'Distributor' as const, S_ADDRESS: 'Chennai' },
    { S_ID: 5, S_NAME: 'Apollo Pharmacy', S_TYPE: 'Pharmacy' as const, S_ADDRESS: 'Bangalore' },
    { S_ID: 6, S_NAME: 'HealthCare Hub', S_TYPE: 'Pharmacy' as const, S_ADDRESS: 'Hyderabad' },
    { S_ID: 7, S_NAME: 'Global Distributor', S_TYPE: 'Distributor' as const, S_ADDRESS: 'Kolkata' },
  ];

  const inventory: MedTraceDB['inventory'] = [
    { INV_ID: 1, BATCH_ID: 'B001', S_ID: 1, QUANTITY: 100, INV_STATUS: 'Available' },
    { INV_ID: 2, BATCH_ID: 'B002', S_ID: 2, QUANTITY: 50, INV_STATUS: 'Available' },
    { INV_ID: 3, BATCH_ID: 'B003', S_ID: 1, QUANTITY: 75, INV_STATUS: 'Available' },
    { INV_ID: 4, BATCH_ID: 'B004', S_ID: 3, QUANTITY: 60, INV_STATUS: 'Available' },
    { INV_ID: 5, BATCH_ID: 'B005', S_ID: 4, QUANTITY: 40, INV_STATUS: 'Available' },
    { INV_ID: 6, BATCH_ID: 'B006', S_ID: 5, QUANTITY: 30, INV_STATUS: 'Available' },
    { INV_ID: 7, BATCH_ID: 'B007', S_ID: 6, QUANTITY: 80, INV_STATUS: 'Available' },
    { INV_ID: 8, BATCH_ID: 'B008', S_ID: 7, QUANTITY: 55, INV_STATUS: 'Available' },
    { INV_ID: 9, BATCH_ID: 'B009', S_ID: 1, QUANTITY: 90, INV_STATUS: 'Available' },
    { INV_ID: 10, BATCH_ID: 'B010', S_ID: 2, QUANTITY: 45, INV_STATUS: 'Available' },
  ];

  const customers = [
    { CUST_ID: 1, CUST_NAME: 'Rahul Sharma', PHONE: '9876543210' },
    { CUST_ID: 2, CUST_NAME: 'Anita Verma', PHONE: '9123456780' },
    { CUST_ID: 3, CUST_NAME: 'Rohit Mehta', PHONE: '9001112233' },
    { CUST_ID: 4, CUST_NAME: 'Sneha Kapoor', PHONE: '9112233445' },
    { CUST_ID: 5, CUST_NAME: 'Aman Gupta', PHONE: '9223344556' },
    { CUST_ID: 6, CUST_NAME: 'Priya Nair', PHONE: '9334455667' },
  ];

  const transferLogs: MedTraceDB['transferLogs'] = [];
  const sales: MedTraceDB['sales'] = [];
  const alerts: MedTraceDB['alerts'] = [];

  // Exact seed calls from insert.sql:
  const seedTransfers = [
    { logId: 21, batchId: 'B004', sender: 3, receiver: 4, ts: '2026-01-12 09:15:00' },
    { logId: 22, batchId: 'B004', sender: 4, receiver: 5, ts: '2026-01-14 11:30:00' },
    { logId: 23, batchId: 'B005', sender: 4, receiver: 6, ts: '2025-03-04 14:20:00' },
    { logId: 24, batchId: 'B006', sender: 5, receiver: 7, ts: '2025-04-18 10:05:00' },
    { logId: 25, batchId: 'B007', sender: 6, receiver: 5, ts: '2025-05-09 16:45:00' },
    { logId: 26, batchId: 'B008', sender: 7, receiver: 6, ts: '2025-05-19 13:10:00' },
    { logId: 10, batchId: 'B002', sender: 2, receiver: 3, ts: '2025-06-22 15:00:00' },
  ];

  for (const t of seedTransfers) {
    const prevLogs = transferLogs
      .filter((l) => l.BATCH_ID === t.batchId)
      .sort((a, b) => b.LOG_ID - a.LOG_ID);
    const parentHash =
      prevLogs.length > 0
        ? prevLogs[0].CURRENT_HASH
        : batches.find((b) => b.BATCH_ID === t.batchId)!.ROOT_HASH;
    const currentHash = generateHash(t.batchId, t.sender, t.receiver, t.ts, parentHash);
    transferLogs.push({
      LOG_ID: t.logId,
      BATCH_ID: t.batchId,
      SENDER_ID: t.sender,
      RECEIVER_ID: t.receiver,
      TRANSFER_DATE: t.ts,
      PARENT_HASH: parentHash,
      CURRENT_HASH: currentHash,
    });
    const inv = inventory.find((i) => i.BATCH_ID === t.batchId);
    if (inv) {
      inv.S_ID = t.receiver;
    }
  }

  const seedSales = [
    { saleId: 2, batchId: 'B004', custId: 1, sId: 5, date: '2026-01-16' },
    { saleId: 3, batchId: 'B005', custId: 2, sId: 6, date: '2025-03-10' },
    { saleId: 4, batchId: 'B006', custId: 3, sId: 7, date: '2025-04-25' },
  ];

  for (const s of seedSales) {
    sales.push({
      SALE_ID: s.saleId,
      BATCH_ID: s.batchId,
      CUST_ID: s.custId,
      S_ID: s.sId,
      SALE_DATE: s.date,
    });
    const inv = inventory.find((i) => i.BATCH_ID === s.batchId);
    if (inv) {
      inv.INV_STATUS = 'Sold';
    }
  }

  return {
    manufacturers,
    medicines,
    batches,
    stakeholders,
    inventory,
    transferLogs,
    customers,
    sales,
    alerts,
  };
}
