# Security Specification & Payload TDD — Invoicely

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to the authenticated, email-verified user (`request.auth.uid == userId` and `request.resource.data.user_id == request.auth.uid`).
2. `BusinessProfile` PII (`email`, `phone`, `address`, `bank_name`, `account_number`, `ifsc`, `upi_id`) is readable and writable exclusively by its owner (`request.auth.uid == userId`).
3. Every `Invoice` must reference a `client_id` that exists in `/users/{userId}/clients/{client_id}` (verified via `existsAfter` so batched seeding/creation succeeds atomically while orphaned client IDs are rejected).
4. Every `LineItem` lives in `/users/{userId}/invoices/{invoiceId}/line_items/{itemId}`, must match its parent `invoice_id == invoiceId`, and requires the parent invoice to exist (`existsAfter` on create, `exists` on update).
5. All monetary values (`unit_price_paise`, `discount_paise`) are strictly non-negative integers; `quantity > 0`; `tax_rate >= 0 && tax_rate <= 100`.
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` bounds, and `createdAt` / `updatedAt` are server-validated via `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/invoices/inv_001)` -> Denied (`request.auth.uid != userId`).
2. **CollectionGroup Scraping**: User B runs `collectionGroup('line_items')` without `where('user_id', '==', userB)` -> Denied (`resource.data.user_id == request.auth.uid` enforced in `allow list`).
3. **Identity Spoofing on Create**: User A attempts to create `/users/userA/clients/cli_1` with `user_id: "userB"` -> Denied (`incoming().user_id == request.auth.uid`).
4. **Ghost / Shadow Field Injection**: User A creates an invoice with an extra `"isAdmin": true` field -> Denied (`hasOnly([...])`).
5. **Orphaned Invoice Creation**: User A creates an invoice referencing non-existent `client_id: "cli_missing"` -> Denied (`existsAfter(...)` fails).
6. **Orphaned Line Item Creation**: User A creates a line item under non-existent `/invoices/inv_missing/line_items/li_1` -> Denied (`existsAfter(...)` fails).
7. **Line Item Parent Mismatch**: User A creates `/invoices/inv_1/line_items/li_1` with `invoice_id: "inv_2"` -> Denied (`incoming().invoice_id == invoiceId`).
8. **Negative Monetary Value**: User A sets `unit_price_paise: -5000` or `discount_paise: -1` -> Denied (`>= 0` int check).
9. **ID Poisoning**: User A writes to `/clients/` with a 1,500-char ID or `/` / `$` characters -> Denied (`isValidId()` regex & length check).
10. **Immutable Field Tampering**: User A updates an invoice trying to change `createdAt` or `user_id` -> Denied (`incoming().createdAt == existing().createdAt` & `affectedKeys().hasOnly(...)`).
11. **Timestamp Forgery**: User A creates a client with a backdated `createdAt` instead of `serverTimestamp()` -> Denied (`incoming().createdAt == request.time`).
12. **Unverified Email Bypass**: Unverified token (`email_verified == false`) attempts any read/write -> Denied (`request.auth.token.email_verified == true`).
