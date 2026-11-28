# Razorpay Payment & Webhook Integration — Technical Specification & Audit

**Document ID:** SPRINT4-PAY-01  
**Requirement Reference:** `FR-PAY-01`, `DEF-06`  
**Implementation Status:** **Partially Implemented (Frontend SDK Loader & Checkout Flow Present; Backend Order/Webhook Endpoints Deferred)**

---

## 1. Current Repository State (As-Built Audit)

### 1.1 Implemented Client-Side Components
1. **Dynamic SDK Loader (`client/src/utils/razorpay.js`):**
   - Exports `loadRazorpay()`, which checks for `window.Razorpay`, avoids duplicate `<script id="razorpay-checkout-js">` tags, and asynchronously loads `https://checkout.razorpay.com/v1/checkout.js`.
2. **Checkout Trigger (`client/src/pages/EventDetails.jsx:179-200, 222-243`):**
   - When `event.entryFee > 0`, `EventDetails.jsx` invokes `await loadRazorpay()` and sends:
     - `POST ${API_URL}/api/payment/create-order` with `{ eventId, studentId }`
     - Expects response payload `{ orderId, amount, currency, keyId, eventTitle }`
   - Configures `window.Razorpay(options)` in paise (`amount * 100`) and, inside `handler(response)`, dispatches:
     - `POST ${API_URL}/api/payment/verify` with `{ orderId, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature, eventId, studentId, formResponses }`
3. **Club Bank Metadata & Payout UI (`client/src/pages/Profile.jsx`, `client/src/pages/AdminDashboard.jsx`):**
   - `Profile.jsx:310-343` displays `bankName`, `accountHolderName`, `accountNumber`, `ifscCode`, `upiId`, and `bankPhone` for `role === 'club'`.
   - `AdminDashboard.jsx:77-91` queries `GET /api/admin/manual-payments`.

### 1.2 Backend Stubs & Missing Endpoints
Inspection of `server/index.js`, `server/package.json`, `server/routers/admin.js`, and `server/controllers/admin.js` confirms:
- **No `razorpay` SDK dependency** is listed in `server/package.json`.
- **No `/api/payment` router** is mounted in `server/index.js:76-80`. Live HTTP verification (`S4-CHK-01` through `S4-CHK-03`) returned **HTTP 404** for `/api/payment/create-order`, `/api/payment/verify`, and `/api/payment/webhook`.
- **Admin Payment Stubs (`server/controllers/admin.js:328-335, 360-374`):**
  - `getManualPayments` returns static `{ participations: [], summary: null }`.
  - `completePayout` returns static `{ success: true, message: "Payout marked as complete" }` without modifying any database collection (comment in source explicitly states: `// Stub — mark as payout complete (no payment model yet)`).

---

## 2. Why Live Settlement Was Deferred (`DEF-06`)

As documented in `Final_Project_Report.pdf` (Sections A.6, B.2, and E.5):
- Activating Razorpay merchant APIs for live Indian banking settlement requires a registered legal entity, PAN, GSTIN, and bank-account KYC verification, which is outside collegiate academic project scope.
- Additionally, `Event.entryFee` defaults to `0` across standard campus events (`FR-REG-01`), allowing complete end-to-end verification of free registrations, capacity guarding, and waitlisting without live banking credentials.

---

## 3. Target Architecture for Production Completion

When merchant test/live credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) are provisioned, backend completion requires four components:

### 3.1 Payment Transaction Ledger Schema (`Payment` Model)
```text
Payment {
  orderId: String (unique, indexed)
  paymentId: String (nullable, sparse unique)
  webhookEventId: String (unique, sparse — enforces webhook idempotency)
  eventId: ObjectId (ref: Event)
  userId: ObjectId (ref: User)
  amountPaise: Number
  currency: String ("INR")
  status: Enum ["CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"]
  signatureVerified: Boolean
  rawEventPayload: Mixed
  timestamps: true
}
```

### 3.2 Webhook Signature Verification Algorithm
Razorpay webhooks send an `X-Razorpay-Signature` header computed as an HMAC-SHA256 hex digest of the **exact raw request body** (not re-serialized JSON) using `RAZORPAY_WEBHOOK_SECRET`:

1. Mount `express.raw({ type: "application/json" })` exclusively on `POST /api/payment/webhook` *before* `express.json()` so byte-for-byte payload integrity is preserved.
2. Compute `expected = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest("hex")`.
3. Compare using constant-time `crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(receivedSig, "hex"))` (after validating equal hex length) to prevent timing side-channel attacks. Reject mismatches with `HTTP 400`.

### 3.3 Payment Status State Machine & Duplicate Webhook Handling
Webhooks may arrive **at-least-once**, **out-of-order**, or **simultaneously** with the synchronous client `POST /api/payment/verify` callback:

```mermaid
flowchart LR
    C["Order CREATED"] -->|payment.captured| CAP["CAPTURED + Register Seat"]
    C -->|payment.failed| FAIL["FAILED"]
    CAP -->|refund.processed| REF["REFUNDED + Release Seat"]
    CAP -->|duplicate webhookEventId| IDEM["HTTP 200 No-Op (Idempotent)"]
```

- **Duplicate Event Prevention:** Extract Razorpay's `x-razorpay-event-id` header (or composite `${event}:${paymentEntity.id}`) and perform an atomic `findOneAndUpdate` check against `processedWebhookEvents` / `webhookEventId`. If already processed, immediately return `HTTP 200 OK` without incrementing `Event.registeredCount` a second time.
- **Client-Callback vs. Webhook Race:** Both `POST /api/payment/verify` and `POST /api/payment/webhook` must invoke the same idempotent `finalizePaidRegistration()` service guarded by an atomic MongoDB filter (`"registrations.userId": { $ne: userId }`).

---

## 4. Verification Matrix

| Check ID | Endpoint / Component | Current Observed Behavior | Status |
| :--- | :--- | :--- | :--- |
| `S4-CHK-01` | `POST /api/payment/create-order` | Returns HTTP 404 (not mounted) | Deferred (`DEF-06`) |
| `S4-CHK-02` | `POST /api/payment/verify` | Returns HTTP 404 (not mounted) | Deferred (`DEF-06`) |
| `S4-CHK-03` | `POST /api/payment/webhook` | Returns HTTP 404 (not mounted) | Deferred (`DEF-06`) |
| `S4-CHK-04` | `GET /api/admin/manual-payments` | Returns HTTP 200 `{ participations: [], summary: null }` | Stub Verified |
| `S4-CHK-05` | `POST /api/admin/complete-payout/:eventId` | Returns HTTP 200 `{ success: true, message: "Payout marked as complete" }` | Stub Verified |
| `S4-UI-01` | `client/src/utils/razorpay.js` | Loads `checkout.razorpay.com/v1/checkout.js`; bundled cleanly in Vite build | Implemented (Client) |
