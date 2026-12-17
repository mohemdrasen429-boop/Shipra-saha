# Security Specification — SHIPRA Storefront

## 1. Data Invariants
1. **Owner-Only QR & Payment Settings**: Only the verified store owner (`mohemdrasen429@gmail.com` or an entry in `/admins/{uid}`) may create, update, or delete `/storeSettings/payment` (QR code mode, custom QR image, UPI ID, WhatsApp number, payee name). Customers may only `get` `/storeSettings/payment` to render the payment screen.
2. **Owner-Only Catalog Management**: Only the verified admin may create, update, or delete `/products/{productId}`. Customers may read/list products without logging in.
3. **Guest Prepaid-Only Order Creation**: Unauthenticated customers may create `/orders/{orderId}` ONLY when:
   - `paymentMethod == 'prepaid_upi_qr'` (no COD allowed).
   - `status == 'awaiting_payment'` (cannot self-confirm payment).
   - `orderId == orderId` path variable and matches `^[a-zA-Z0-9_\-]+$`.
   - `createdAt == request.time && updatedAt == request.time`.
   - `/orderStatuses/{orderId}` is created atomically in the same batch (`existsAfter`).
4. **Strict PII Isolation on Orders**: `/orders/{orderId}` contains customer phone numbers and delivery addresses. Unauthenticated users and non-admin users are strictly forbidden from reading (`get`), listing (`list`), updating, or deleting `/orders/{orderId}`.
5. **PII-Free Order Status Lookup**: `/orderStatuses/{orderId}` stores only `orderId`, `status`, `totalAmount`, and `updatedAt`. Exact-ID `get` is permitted for tracking; `list` and `update` are restricted to admin only.

## 2. Dirty Dozen Adversarial Payloads
1. **Non-admin QR Hijack**: Unauthenticated or non-admin user attempts `update` on `/storeSettings/payment` to replace `upiId` or `customQrImage` -> `PERMISSION_DENIED`.
2. **Ghost Field Injection on Order**: Guest submits `orders/{orderId}` with extra field `isVerified: true` -> `PERMISSION_DENIED` (`hasOnly` check).
3. **Self-Confirmed Order Status**: Guest submits `orders/{orderId}` with `status: 'confirmed'` -> `PERMISSION_DENIED`.
4. **COD Bypass Attempt**: Guest submits `orders/{orderId}` with `paymentMethod: 'cod'` -> `PERMISSION_DENIED`.
5. **Order PII Scrape (`list`)**: Unauthenticated user calls `list` on `/orders` -> `PERMISSION_DENIED`.
6. **Order PII Read (`get`)**: Unauthenticated user calls `get` on `/orders/{orderId}` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Guest submits `orders/{orderId}` with client timestamp `createdAt != request.time` -> `PERMISSION_DENIED`.
8. **Orphan Order Without Status Doc**: Guest creates `/orders/{orderId}` outside batch without `/orderStatuses/{orderId}` -> `PERMISSION_DENIED` (`existsAfter`).
9. **Path ID Poisoning**: Guest tries `orders/invalid..id$$` or 500-char ID -> `PERMISSION_DENIED` (`isValidId`).
10. **Unbounded Array Exhaustion**: Guest submits `orders/{orderId}` with 100 items or non-map items -> `PERMISSION_DENIED`.
11. **Unverified Admin Email Spoof**: User with `email: 'mohemdrasen429@gmail.com'` and `email_verified: false` tries to edit `/storeSettings/payment` -> `PERMISSION_DENIED`.
12. **Privilege Escalation**: Non-admin user tries to write `/admins/{uid}` -> `PERMISSION_DENIED`.
