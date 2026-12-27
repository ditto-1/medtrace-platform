# MedTrace — Pharmaceutical Supply Chain Traceability System

MedTrace is a full-stack pharmaceutical supply chain traceability platform combining a **BCNF-normalized relational database design (MySQL / PL-SQL)** with a **role-based React + TypeScript + Firebase web application**. It tracks medicine batches from manufacturers through distributors and pharmacies to end customers, with MD5 hash-chained custody transfers, duplicate/unauthorized transaction blocking, expiry monitoring, and entity-routed regulatory alerts.

## Architecture

- **`database/`** — Original MySQL/PL-SQL reference implementation:
  - `Med_trace.sql`: 9-table BCNF-normalized schema (`MANUFACTURERS`, `MEDICINE`, `BATCH`, `STAKEHOLDER`, `INVENTORY`, `TRANSFER_LOG`, `CUSTOMER`, `SALES`, `REGULATORY_ALERT`)
  - `insert.sql`: Baseline seed records (manufacturers, medicines, batches, stakeholders, inventory, transfers, customers, sales)
  - `plsql.sql`: Stored procedures (`Record_Transfer`, `Process_Sale`, `Reverse_Trace`, `Expiry_Check`), functions (`Generate_Hash`, `Validate_Hash`), triggers (`before_inventory_insert`, `hash_validation_trigger`), and views
- **`src/` & `firestore.rules`** — Live web application mirroring the same relational schema, MD5 hash-chaining logic, integrity checks, and seed records on **Firebase Authentication (Google Sign-In)** and **Cloud Firestore**.

## Features

- **Public Verification Portal**: Check sample batch authenticity and explore verification standards before signing in.
- **Role-Based Workspaces**: Dedicated experiences for **Manufacturer**, **Distributor**, **Pharmacy**, **Customer**, and **Regulator** accounts with strict Firestore security rules and isolated private contact subcollections.
- **Custody Transfer Ledger**: Record transfers with explicit batch, sender, receiver, and log ID inputs; invalid senders or already-sold batches are blocked automatically and logged as alerts.
- **Sale Verification & Duplicate Prevention**: Blocks unverified batches and duplicate sales.
- **Reverse Traceability**: End-to-end provenance timeline from manufacturer origin to dispensing pharmacy with live integrity verification on each hop.
- **Entity-Routed Alarm System**: Banner, badge counter, and drawer notifications for **tamper**, **expiry**, and **unauthorized** events routed to affected entities with per-account acknowledgement tracking.
- **Light & Dark Mode**: Dual-theme official interface built with Tailwind CSS.

## Repository Structure

```text
medtrace/
├── database/
│   ├── Med_trace.sql          # BCNF 9-table MySQL schema
│   ├── insert.sql             # Baseline seed data
│   └── plsql.sql              # Stored procedures, functions, triggers & views
├── src/
│   ├── components/            # Role-scoped views, auth, onboarding, alarm UI
│   ├── data/                  # Seed dataset & schema docs
│   ├── lib/                   # Relational engine, MD5, alarms, Firebase store
│   └── types/                 # Shared TypeScript interfaces
├── firestore.rules            # Role-based Firestore security rules
├── firebase-blueprint.json    # Firestore data model specification
├── index.html
├── package.json
└── vite.config.ts
```

## Local Setup

### Web App (React + Vite + Firebase)

```bash
npm install
npm run dev      # Starts dev server on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production build
```

Firestore rules lint:

```bash
npx eslint firestore.rules
```

Make sure `firebase-applet-config.json` points to your Firebase project with Google Sign-In and Firestore enabled.

### Original MySQL / PL-SQL Scripts

1. Import `database/Med_trace.sql` into MySQL to create the 9 BCNF tables.
2. Execute `database/plsql.sql` to register the functions, procedures, triggers, and views.
3. Run `database/insert.sql` to populate the baseline dataset.
4. Use MySQL Workbench or the MySQL CLI to test transfers, sales, reverse tracing, and expiry checks.
