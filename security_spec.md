# MedTrace Firestore Security Specification

## 1. Data Invariants
1. **Authentication & Verification**: Every read and write requires a verified signed-in user (`request.auth != null && request.auth.token.email_verified == true`).
2. **No Self-Assigned Regulator Roles**: Standard users may only create/update their own `users/{uid}` profile with `role` in `['manufacturer', 'distributor', 'pharmacy', 'customer']`. Only the bootstrapped regulator (`dtanwar2208@gmail.com` with verified email) or a UID present in `admins/{uid}` may hold `role == 'regulator'`.
3. **PII Isolation**: User contact details (`email`, `phone`, `address`) live in `users/{uid}/private/contact`, and customer phone numbers live in `customers/{custId}/private/info`—readable and writable strictly by the owner UID or a verified regulator.
4. **1:1 Batch Custody & Sale Uniqueness**: `inventory/{batchId}` and `sales/{batchId}` are keyed directly by `BATCH_ID` so duplicate inventory rows and duplicate sales cannot coexist.
5. **Terminal State Locking**: Once `inventory/{batchId}.INV_STATUS == 'Sold'`, only a verified regulator may alter it.
6. **Strict Timestamp Integrity**: All `createdAt` / `updatedAt` timestamps must equal `request.time`.
7. **Strict Schema Enforcement**: Every `create` verifies `keys().hasAll(...) && keys().hasOnly(...)` and every `update` runs inside `isValid[Entity](incoming())` with `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Privilege Escalation on Signup**: `SET /users/{uid}` with `{ role: "regulator" }` by non-admin user.
2. **Role Spoofing on Update**: `UPDATE /users/{uid}` changing `role` to `"regulator"` or injecting `isAdmin: true`.
3. **Cross-User Profile Read**: `GET /users/{otherUid}/private/contact` by non-owner non-admin.
4. **Unverified Admin Email Spoof**: `GET /regulatoryAlerts/{id}` with `email: "dtanwar2208@gmail.com"` and `email_verified: false`.
5. **Shadow Field Injection on Batch**: `CREATE /batches/B999` adding `{ isVerified: true }`.
6. **ID Poisoning**: `CREATE /batches/<150-char string with spaces>` violating `isValidId()` and `BATCH_ID.size() <= 10`.
7. **Customer Tampering with Inventory**: `UPDATE /inventory/B001` as a `customer` role attempting to change `S_ID`.
8. **Overwrite Sold Batch**: `UPDATE /inventory/B004` where existing `INV_STATUS == 'Sold'` by a non-regulator.
9. **Owner UID Spoofing**: `CREATE /transferLogs/999` setting `ownerUid` to another user's UID.
10. **Forged Timestamp**: `CREATE /regulatoryAlerts/99` setting `createdAt` to a client-chosen past date instead of `request.time`.
11. **Customer Scraping Private Phones**: `GET /customers/1/private/info` by another customer or distributor.
12. **Customer Reading Unrelated Sales**: `LIST /sales` as a `customer` without matching `CUST_ID`.

## 3. Master Source of Truth
- Trusted admin status: bootstrapped verified email `dtanwar2208@gmail.com` or `admins/{uid}` document.
- User role & linked entity ID: `users/{uid}` (`role`, `entityId`).
- Supply chain entities: `manufacturers`, `medicines`, `stakeholders`, `batches`, `inventory`, `transferLogs`, `customers`, `sales`, `regulatoryAlerts`.
