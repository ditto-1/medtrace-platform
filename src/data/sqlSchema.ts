export interface SchemaTableDoc {
  name: string;
  columns: { name: string; type: string; notes: string }[];
  constraints: string[];
}

export const SCHEMA_TABLES: SchemaTableDoc[] = [
  {
    name: 'MANUFACTURERS',
    columns: [
      { name: 'M_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'M_NAME', type: 'VARCHAR(100)', notes: 'NOT NULL' },
      { name: 'M_CITY', type: 'VARCHAR(50)', notes: '' },
      { name: 'LICENSE_CODE', type: 'VARCHAR(50)', notes: 'UNIQUE' },
    ],
    constraints: ['UNIQUE (LICENSE_CODE)'],
  },
  {
    name: 'MEDICINE',
    columns: [
      { name: 'MED_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'MED_NAME', type: 'VARCHAR(100)', notes: 'NOT NULL' },
      { name: 'MED_CATEGORY', type: 'VARCHAR(20)', notes: '' },
      { name: 'M_ID', type: 'INT', notes: 'FK → MANUFACTURERS(M_ID)' },
    ],
    constraints: ['FOREIGN KEY (M_ID) REFERENCES MANUFACTURERS(M_ID)'],
  },
  {
    name: 'BATCH',
    columns: [
      { name: 'BATCH_ID', type: 'VARCHAR(10)', notes: 'PRIMARY KEY' },
      { name: 'MED_ID', type: 'INT', notes: 'NOT NULL, FK → MEDICINE(MED_ID)' },
      { name: 'MFG_DATE', type: 'DATE', notes: '' },
      { name: 'EXPIRY_DATE', type: 'DATE', notes: '' },
      { name: 'ROOT_HASH', type: 'VARCHAR(255)', notes: 'MD5(BATCH_ID)' },
    ],
    constraints: ['CONSTRAINT CHK_DATES CHECK (EXPIRY_DATE > MFG_DATE)'],
  },
  {
    name: 'STAKEHOLDER',
    columns: [
      { name: 'S_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'S_NAME', type: 'VARCHAR(100)', notes: 'NOT NULL' },
      { name: 'S_TYPE', type: 'VARCHAR(20)', notes: 'Manufacturer | Distributor | Pharmacy' },
      { name: 'S_ADDRESS', type: 'VARCHAR(255)', notes: '' },
    ],
    constraints: ["CHECK (S_TYPE IN ('Manufacturer', 'Distributor', 'Pharmacy'))"],
  },
  {
    name: 'INVENTORY',
    columns: [
      { name: 'INV_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'BATCH_ID', type: 'VARCHAR(10)', notes: 'UNIQUE, FK → BATCH(BATCH_ID)' },
      { name: 'S_ID', type: 'INT', notes: 'FK → STAKEHOLDER(S_ID)' },
      { name: 'QUANTITY', type: 'INT', notes: 'DEFAULT 1' },
      { name: 'INV_STATUS', type: 'VARCHAR(20)', notes: 'Available | Sold' },
    ],
    constraints: ['CONSTRAINT CHK_QTY CHECK (QUANTITY >= 0)', 'TRIGGER before_inventory_insert'],
  },
  {
    name: 'TRANSFER_LOG',
    columns: [
      { name: 'LOG_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'BATCH_ID', type: 'VARCHAR(10)', notes: 'FK → BATCH(BATCH_ID)' },
      { name: 'SENDER_ID', type: 'INT', notes: 'FK → STAKEHOLDER(S_ID)' },
      { name: 'RECEIVER_ID', type: 'INT', notes: 'FK → STAKEHOLDER(S_ID)' },
      { name: 'TRANSFER_DATE', type: 'TIMESTAMP', notes: 'DEFAULT CURRENT_TIMESTAMP' },
      { name: 'PARENT_HASH', type: 'VARCHAR(255)', notes: 'Prev CURRENT_HASH or ROOT_HASH' },
      { name: 'CURRENT_HASH', type: 'VARCHAR(255)', notes: 'Generate_Hash(...)' },
    ],
    constraints: ['TRIGGER hash_validation_trigger (BEFORE INSERT)'],
  },
  {
    name: 'CUSTOMER',
    columns: [
      { name: 'CUST_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'CUST_NAME', type: 'VARCHAR(100)', notes: 'NOT NULL' },
      { name: 'PHONE', type: 'VARCHAR(15)', notes: '' },
    ],
    constraints: [],
  },
  {
    name: 'SALES',
    columns: [
      { name: 'SALE_ID', type: 'INT', notes: 'PRIMARY KEY' },
      { name: 'BATCH_ID', type: 'VARCHAR(10)', notes: 'UNIQUE, FK → BATCH(BATCH_ID)' },
      { name: 'CUST_ID', type: 'INT', notes: 'FK → CUSTOMER(CUST_ID)' },
      { name: 'S_ID', type: 'INT', notes: 'FK → STAKEHOLDER(S_ID)' },
      { name: 'SALE_DATE', type: 'DATE', notes: '' },
    ],
    constraints: ['UNIQUE (BATCH_ID) prevents duplicate sales'],
  },
  {
    name: 'REGULATORY_ALERT',
    columns: [
      { name: 'ALERT_ID', type: 'INT', notes: 'AUTO_INCREMENT PRIMARY KEY' },
      { name: 'BATCH_ID', type: 'VARCHAR(10)', notes: 'FK → BATCH(BATCH_ID)' },
      { name: 'REASON', type: 'TEXT', notes: '' },
      { name: 'ALERT_TIME', type: 'TIMESTAMP', notes: 'DEFAULT CURRENT_TIMESTAMP' },
    ],
    constraints: ['Populated automatically on rollback or duplicate triggers'],
  },
];

export const PLSQL_OBJECTS = [
  { name: 'Generate_Hash()', kind: 'Function', summary: 'Computes deterministic MD5 over batch, sender, receiver, timestamp, and parent hash.' },
  { name: 'Validate_Hash()', kind: 'Function', summary: 'Recomputes expected MD5 digest and verifies EXPIRY_DATE >= CURDATE().' },
  { name: 'Record_Transfer()', kind: 'Procedure', summary: 'Transactional row-locked transfer with ownership checks, savepoint, rollback, and alert logging.' },
  { name: 'Process_Sale()', kind: 'Procedure', summary: 'Verifies prior transfer history and Available status before committing sale and updating inventory.' },
  { name: 'Reverse_Trace()', kind: 'Procedure', summary: 'Cursor-based trace returning complete custody history plus end-customer sale record.' },
  { name: 'Expiry_Check()', kind: 'Procedure', summary: 'Cursor scan flagging stakeholder batches expiring within 30 days.' },
  { name: 'before_inventory_insert', kind: 'Trigger', summary: 'Logs a regulatory alert whenever a duplicate BATCH_ID insert is attempted.' },
  { name: 'hash_validation_trigger', kind: 'Trigger', summary: 'Sets TRANSFER_DATE, computes CURRENT_HASH, and runs Validate_Hash before insert.' },
];
