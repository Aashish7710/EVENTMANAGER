# Razorpay Payment & Webhook Integration — Technical Specification & Audit

**Document ID:** SPRINT4-PAY-01  
**Requirement Reference:** `FR-PAY-01`, `DEF-06`  
**Implementation Status:** **Partially Implemented (Frontend SDK Loader & Checkout Flow Present; Backend Order/Webhook Endpoints Deferred)**

---

## 1. Current Repository State (As-Built Audit)

### 1.1 Implemented Client-Side Components

1. **Dynamic SDK Loader (`client/src/utils/razorpay.js`):**
   - Exports `loadRazorpay()`, which checks for `window.Razorpay`, avoids duplicate script tags with the ID `razorpay-checkout-js`, and asynchronously loads `https://checkout.razorpay.com/v1/checkout.js`.

2. **Checkout Trigger (`client/src/pages/EventDetails.jsx`):**
   - When `event.entryFee > 0`, `EventDetails.jsx` invokes `await loadRazorpay()` and sends:
     - `POST ${API_URL}/api/payment/create-order` with `{ eventId, studentId }`
     - Expects response payload `{ orderId, amount, currency, keyId, eventTitle }`
   - Configures `window.Razorpay(options)` with the payment amount in paise (`amount * 100`) and, inside `handler(response)`, dispatches:
     - `POST ${API_URL}/api/payment/verify` with `{ orderId, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature, eventId, studentId, formResponses }`
   - The frontend checkout flow is present, but successful end-to-end payment processing depends on the deferred backend endpoints.

3. **Club Bank Metadata & Payout UI (`client/src/pages/Profile.jsx`, `client/src/pages/AdminDashboard.jsx`):**
   - `Profile.jsx` displays `bankName`, `accountHolderName`, `accountNumber`, `ifscCode`, `upiId`, and `bankPhone` for `role === 'club'`.
   - `AdminDashboard.jsx` queries `GET /api/admin/manual-payments`.

### 1.2 Backend Stubs & Missing Endpoints

Previous inspection of `server/index.js`, `server/package.json`, `server/routers/admin.js`, and `server/controllers/admin.js` identified the following:

- **No `razorpay` SDK dependency** is listed in `server/package.json`.
- **No `/api/payment` router** is mounted in `server/index.js`. Previous isolated test-harness verification (`S4-CHK-01` through `S4-CHK-03`) reported **HTTP 404** for `/api/payment/create-order`, `/api/payment/verify`, and `/api/payment/webhook`.
- **Admin Payment Stubs (`server/controllers/admin.js`):**
  - `getManualPayments` returns static `{ participations: [], summary: null }`.
  - `completePayout` returns static `{ success: true, message: "Payout marked as complete" }` without modifying any database collection.
  - These responses represent placeholder functionality rather than completed payment settlement.

The updated verification script is available at `server/tests/sprint4_5_verification.mjs`. Syntax validation has been completed, while runtime re-verification remains pending.

---

## 2. Why Live Settlement Was Deferred (`DEF-06`)

As documented in the final project report:

- Live Razorpay merchant settlement requires applicable merchant onboarding, identity verification, bank-account verification, and regulatory compliance. Live financial settlement was deferred because these requirements were outside the current academic project scope.
- Additionally, `Event.entryFee` defaults to `0`, allowing verification of free event registrations, sequential capacity handling, and waitlisting without live banking credentials.
- Concurrent registration defects were identified during December 1, 2026 load testing and remain unresolved. Therefore, registration atomicity and duplicate prevention under concurrent access cannot currently be guaranteed.
- Razorpay test-mode integration remains a possible future enhancement without requiring live banking settlement.

---

## 3. Target Architecture for Production Completion

The following architecture represents a proposed implementation and is not currently available in the working system.

When merchant test/live credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) are provisioned, backend completion requires the following components.

### 3.1 Payment Transaction Ledger Schema (`Payment` Model)

```text
Payment {
  orderId: String (unique, indexed)
  paymentId: String (nullable, sparse unique)
  eventId: ObjectId (ref: Event)
  userId: ObjectId (ref: User)
  amountPaise: Number
  currency: String ("INR")
  status: Enum ["CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"]
  signatureVerified: Boolean
  timestamps: true
}
```

A separate webhook event ledger is proposed to support duplicate detection and processing of multiple webhook events associated with a single payment.

```text
WebhookEvent {
  webhookEventId: String (unique, indexed)
  paymentId: String
  eventType: String
  processingStatus: Enum ["PENDING", "PROCESSED", "FAILED"]
  processedAt: Date
  timestamps: true
}
```

Sensitive payment information must not be unnecessarily stored or exposed through application logs.

### 3.2 Webhook Signature Verification Algorithm

Razorpay webhooks send an `X-Razorpay-Signature` header computed as an HMAC-SHA256 hex digest of the exact raw request body using `RAZORPAY_WEBHOOK_SECRET`.

1. Mount `express.raw({ type: "application/json" })` exclusively on `POST /api/payment/webhook` before the global `express.json()` middleware so that byte-for-byte payload integrity is preserved.
2. Compute the expected signature:

```javascript
const expected = crypto
  .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
  .update(req.body)
  .digest("hex");
```

3. Validate the received signature format and ensure both decoded buffers have equal lengths.
4. Compare the signatures using `crypto.timingSafeEqual()` to reduce timing-related information leakage.
5. Reject missing, malformed, or mismatched signatures with `HTTP 400`.
6. Process the webhook only after successful signature verification.

### 3.3 Payment Status State Machine & Duplicate Webhook Handling

Webhooks may arrive at least once, out of order, or simultaneously with the synchronous client `POST /api/payment/verify` callback.

```mermaid
flowchart LR
    C["Order CREATED"] -->|payment.captured| CAP["CAPTURED"]
    C -->|payment.failed| FAIL["FAILED"]
    CAP -->|Registration Finalization| REG["Seat Allocation"]
    CAP -->|refund.processed| REF["REFUNDED"]
    CAP -->|Duplicate Webhook| IDEM["HTTP 200 No-Op"]
```

- **Duplicate Event Prevention:** Extract Razorpay's `x-razorpay-event-id` header and maintain a unique webhook event ledger. Previously processed events should return `HTTP 200 OK` without repeating payment or registration side effects.
- **Client-Callback vs. Webhook Race:** Both `POST /api/payment/verify` and `POST /api/payment/webhook` should invoke the same idempotent `finalizePaidRegistration()` service.
- **Atomic Registration:** Registration finalization must enforce both seat availability and duplicate prevention through atomic database operations or transactions.
- **Failure Recovery:** Payment status, webhook processing status, and registration state must remain consistent. Failed processing should support controlled retries without duplicate seat allocation.
- **Out-of-Order Events:** Payment state transitions must prevent older webhook events from incorrectly overwriting a newer confirmed payment state.

### 3.4 Order Creation & Payment Verification

The proposed backend implementation should:

1. Authenticate the requesting user.
2. Retrieve the event and entry fee directly from the database.
3. Validate event availability and registration eligibility.
4. Create a Razorpay order using the server-calculated payment amount.
5. Verify the checkout payment signature using the server-side order ID and payment ID.
6. Confirm the payment amount, currency, and capture status before finalizing registration.
7. Handle failed registration after successful payment through a defined refund or reconciliation workflow.

All payment credentials must be loaded through environment variables and must not be committed to version control.

---

## 4. Verification Matrix

The following matrix summarizes previously reported verification observations. Runtime re-verification against the updated repository remains pending.

| Check ID | Endpoint / Component | Previously Reported Behavior | Status |
| :--- | :--- | :--- | :--- |
| `S4-CHK-01` | `POST /api/payment/create-order` | HTTP 404 in isolated test harness | Deferred (`DEF-06`) |
| `S4-CHK-02` | `POST /api/payment/verify` | HTTP 404 in isolated test harness | Deferred (`DEF-06`) |
| `S4-CHK-03` | `POST /api/payment/webhook` | HTTP 404 in isolated test harness | Deferred (`DEF-06`) |
| `S4-CHK-04` | `GET /api/admin/manual-payments` | HTTP 200 with static empty payment data | Placeholder |
| `S4-CHK-05` | `POST /api/admin/complete-payout/:eventId` | HTTP 200 with static success response | Placeholder |
| `S4-UI-01` | `client/src/utils/razorpay.js` | SDK loader present; previous Vite build reported successful | Implemented (Client) |

HTTP 404 observations from the isolated test harness do not independently establish the absence of endpoints in the production application. Route configuration inspection is also required.

---

## 5. Integration Risks & Current Limitations

The December 1, 2026 load testing identified registration concurrency defects that must be addressed before enabling paid registrations.

| Scenario | Expected Registrations | Actual Registrations | Status |
| :--- | ---: | ---: | :--- |
| Sequential registration | 10 | 10 | PASS |
| Moderate concurrent registration | 15 | 30 | FAIL |
| High concurrent registration | 20 | 60 | FAIL |
| Concurrent duplicate registration | 1 | 10 | FAIL |

These results demonstrate that successful HTTP responses do not necessarily establish functional correctness.

The proposed payment integration must address these defects before linking successful payments to confirmed seat allocation.

Supporting test implementation:

- `server/tests/load_test_runner.mjs`
- `server/tests/sprint4_5_verification.mjs`
- `server/tests/README.md`

---

## 6. Final Implementation Status

| Component | Status |
| :--- | :--- |
| Razorpay frontend SDK loader | Implemented |
| Frontend checkout interface | Partially Implemented |
| Club bank metadata interface | Implemented |
| Backend order creation | Deferred |
| Backend payment verification | Deferred |
| Webhook signature verification | Proposed |
| Payment transaction ledger | Proposed |
| Webhook idempotency | Proposed |
| Admin payout settlement | Placeholder |
| Concurrent registration correctness | Defects Identified |
| End-to-end payment processing | Not Verified |

The current Sprint 4 payment deliverable consists of frontend integration, existing backend placeholders, technical architecture documentation, and verification planning.

Live payment processing, secure webhook handling, transaction reconciliation, and concurrency-safe paid registration remain future implementation requirements.