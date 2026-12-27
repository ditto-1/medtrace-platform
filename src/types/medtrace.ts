export type StakeholderType = 'Manufacturer' | 'Distributor' | 'Pharmacy';
export type InventoryStatus = 'Available' | 'Sold';

export interface Manufacturer {
  M_ID: number;
  M_NAME: string;
  M_CITY: string;
  LICENSE_CODE: string;
}

export interface Medicine {
  MED_ID: number;
  MED_NAME: string;
  MED_CATEGORY: string;
  M_ID: number;
}

export interface Batch {
  BATCH_ID: string;
  MED_ID: number;
  MFG_DATE: string; // YYYY-MM-DD
  EXPIRY_DATE: string; // YYYY-MM-DD
  ROOT_HASH: string;
}

export interface Stakeholder {
  S_ID: number;
  S_NAME: string;
  S_TYPE: StakeholderType;
  S_ADDRESS: string;
}

export interface InventoryItem {
  INV_ID: number;
  BATCH_ID: string;
  S_ID: number;
  QUANTITY: number;
  INV_STATUS: InventoryStatus;
}

export interface TransferLog {
  LOG_ID: number;
  BATCH_ID: string;
  SENDER_ID: number;
  RECEIVER_ID: number;
  TRANSFER_DATE: string; // YYYY-MM-DD HH:MM:SS
  PARENT_HASH: string;
  CURRENT_HASH: string;
}

export interface Customer {
  CUST_ID: number;
  CUST_NAME: string;
  PHONE: string;
}

export interface SaleRecord {
  SALE_ID: number;
  BATCH_ID: string;
  CUST_ID: number;
  S_ID: number;
  SALE_DATE: string; // YYYY-MM-DD
}

export interface RegulatoryAlert {
  ALERT_ID: number;
  BATCH_ID: string;
  REASON: string;
  ALERT_TIME: string; // YYYY-MM-DD HH:MM:SS
}

export interface MedTraceDB {
  manufacturers: Manufacturer[];
  medicines: Medicine[];
  batches: Batch[];
  stakeholders: Stakeholder[];
  inventory: InventoryItem[];
  transferLogs: TransferLog[];
  customers: Customer[];
  sales: SaleRecord[];
  alerts: RegulatoryAlert[];
}

export interface EnrichedBatch {
  BATCH_ID: string;
  MED_ID: number;
  MED_NAME: string;
  MED_CATEGORY: string;
  M_ID: number;
  M_NAME: string;
  M_CITY: string;
  MFG_DATE: string;
  EXPIRY_DATE: string;
  ROOT_HASH: string;
  S_ID: number | null;
  CURRENT_LOCATION: string;
  S_TYPE: StakeholderType | null;
  QUANTITY: number;
  INV_STATUS: InventoryStatus | 'Unassigned';
  TRANSFER_COUNT: number;
  IS_VERIFIED: boolean;
  IS_EXPIRED: boolean;
  IS_EXPIRING_SOON: boolean;
  DAYS_TO_EXPIRY: number;
  ALERT_COUNT: number;
  SALE: SaleRecord | null;
  CUSTOMER_NAME: string | null;
}

export interface TraceHop {
  LOG_ID: number;
  BATCH_ID: string;
  SENDER_ID: number;
  SENDER_NAME: string;
  SENDER_TYPE: StakeholderType;
  RECEIVER_ID: number;
  RECEIVER_NAME: string;
  RECEIVER_TYPE: StakeholderType;
  TRANSFER_DATE: string;
  PARENT_HASH: string;
  CURRENT_HASH: string;
  EXPECTED_HASH: string;
  HASH_LINK_VALID: boolean;
  HASH_MATCH_VALID: boolean;
  EXPIRY_VALID_AT_CHECK: boolean;
}

export interface ReverseTraceResult {
  batch: EnrichedBatch;
  hops: TraceHop[];
  sale: {
    SALE_ID: number;
    CUST_ID: number;
    CUST_NAME: string;
    PHONE: string;
    S_ID: number;
    SELLER_NAME: string;
    SALE_DATE: string;
  } | null;
  alerts: RegulatoryAlert[];
  chainValid: boolean;
}

export interface ExpiryCheckRow {
  BATCH_ID: string;
  MED_NAME: string;
  MED_CATEGORY: string;
  EXPIRY_DATE: string;
  QUANTITY: number;
  INV_STATUS: InventoryStatus;
  DAYS_REMAINING: number;
  STATUS: 'Expired' | 'Expiring Soon';
}

export interface ProcedureResult<T = unknown> {
  ok: boolean;
  message: string;
  sqlNote: string;
  data?: T;
  alertLogged?: RegulatoryAlert;
}

export type UserRole = 'manufacturer' | 'distributor' | 'pharmacy' | 'customer' | 'regulator';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  entityId: number;
  entityName: string;
}

export interface UserPrivateContact {
  email: string;
  phone?: string;
  address?: string;
}

export type AppView =
  | 'overview'
  | 'batches'
  | 'transfers'
  | 'sales'
  | 'trace'
  | 'alerts'
  | 'expiry'
  | 'directory'
  | 'purchases'
  | 'profile';
