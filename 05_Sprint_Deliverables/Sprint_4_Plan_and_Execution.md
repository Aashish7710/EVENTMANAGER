# Sprint 4 — Plan and Execution Report

**Project:** EVENTMANAGER (A Centralized Campus Event Discovery, Club Coordination, and Registration Platform)  
**Course:** Software Engineering and Project Management (SEPM — CS15101)  
**Institution:** Motilal Nehru National Institute of Technology (MNNIT) Allahabad  
**Section / Group:** Section A | Group 04  
**Team Members:** Abhijeet Patel (20243006), Adarsh Kumar (20243010), Aashish (20243004)  
**Sprint Window:** Weeks 9–10 (October 19 – November 1, 2026)  
**Overall Sprint Status:** **Partially Implemented / Deferred to Post-Course Release** (Consistent with End-Semester Report Section B.2 & E.5)

---

## 1. Sprint 4 Objectives (Mid-Semester Commitment)

Per **Section 15 (*Work Planned for Remaining Semester*)** of `MidSem_Project_Report.pdf`, Sprint 4 was scoped to deliver two core capabilities:

1. **Complete Razorpay Payment Webhook Integration (`FR-PAY-01`):**
   - Implement server-side Razorpay order creation (`POST /api/payment/create-order`), client-side checkout callback verification (`POST /api/payment/verify`), and asynchronous server-to-server webhook signature verification (`POST /api/payment/webhook`).
   - Persist payment transaction records, enforce idempotency against duplicate webhook deliveries, and reconcile paid event revenue in the administrative dashboard.
2. **Introduce Ticket PDF Generation & Cryptographic Verification Hashes:**
   - Generate downloadable PDF event tickets / participation passes containing attendee metadata, event schedule, registration ID, and a cryptographic verification hash (HMAC-SHA256 / SHA-256 digest) to prevent forged passes.

---

## 2. Planned vs. Actual Implementation Audit

| Sprint 4 Work Item | Mid-Sem Commitment | Actual Codebase Status (Verified) | Evidence / Source Files | Classification |
| :--- | :--- | :--- | :--- | :--- |
| **Client Razorpay SDK Loader** | Load Razorpay Checkout JS dynamically | Dynamic `<script src="https://checkout.razorpay.com/v1/checkout.js">` loader exists and resolves cleanly | `client/src/utils/razorpay.js:1-25`, `client/src/components/EventCard.jsx:3` | **Implemented** |
| **Client Paid-Event Checkout Flow** | Trigger order creation & verification on paid events | `EventDetails.jsx` invokes `POST /api/payment/create-order`, opens `window.Razorpay(options)`, and posts to `POST /api/payment/verify` when `event.entryFee > 0` | `client/src/pages/EventDetails.jsx:179-200, 222-243` | **Implemented (Client Side)** |
| **Backend Order, Verify & Webhook Routes** | Implement `/api/payment/create-order`, `/api/payment/verify`, `/api/payment/webhook` | No `/api/payment` router or `razorpay` npm package exists in `server/`; verification requests return **HTTP 404** | `server/index.js:76-80`, `server/package.json`, `evidence/sprint4_5_verification_log.txt` (`S4-CHK-01..03`) | **Not Implemented / Deferred (`DEF-06`)** |
| **Admin Manual Payments & Payout Endpoints** | Track payments and mark club payouts complete | `GET /api/admin/manual-payments` returns `{ participations: [], summary: null }`; `POST /api/admin/complete-payout/:eventId` returns stub JSON without DB persistence | `server/controllers/admin.js:328-335, 360-374`, `evidence/sprint4_5_verification_log.txt` (`S4-CHK-04..05`) | **Partially Implemented (Stubs Only)** |
| **Ticket PDF Generation** | Generate PDF ticket on registration | No server-side PDF library (`pdfkit`, `puppeteer`) or client ticket PDF download exists; `provideCertificate` boolean flag is stored on `Event` schema; `.ics` calendar export is implemented | `server/models/event.js:136`, `server/controllers/event.js:260-266`, `client/src/utils/calendar.js` | **Deferred** (Disclosed in End-Sem Report Section E.6) |
| **Cryptographic Verification Hash** | Embed verifiable hash on ticket/pass | `registerForEvent` returns `{ status, message, qrCode: "SAMPLE_QR_CODE" }`; no `crypto.createHmac` ticket hash or `registrationId` is generated or stored | `server/controllers/event.js:260-266`, `server/models/event.js:3-32`, `evidence/sprint4_5_verification_log.txt` (`S4-CHK-06`) | **Not Implemented / Deferred** |

---

## 3. Engineering Activities Executed During Sprint 4

1. **Frontend Payment Workflow Wiring Verification:**
   - Audited `client/src/utils/razorpay.js` and `client/src/pages/EventDetails.jsx` to verify that free events (`entryFee === 0`) bypass Razorpay and route directly to `POST /api/events/:eventId/register`, while paid events (`entryFee > 0`) attempt Razorpay initialization.
   - Verified `client/src/pages/Profile.jsx:310-343` renders club bank/UPI settlement metadata (`bankName`, `accountHolderName`, `accountNumber`, `ifscCode`, `upiId`) for club accounts.
2. **Backend API & Schema Hardening (Post-MidSem):**
   - Verified `Event` schema (`server/models/event.js`) supports `entryFee`, `provideCertificate`, and embedded `registrations` subdocuments (`_id: true`).
   - Verified `getEventDataExport` (`server/controllers/admin.js:308-320`) computes `eventType: e.entryFee > 0 ? "Paid" : "Free"` and `totalAmountReceived: (e.registeredCount || 0) * (e.entryFee || 0)`.
3. **Scope Governance & Regulatory Risk Decision (Boehm Spiral Risk Review):**
   - Attempting live Razorpay merchant onboarding and webhook settlement requires registered business PAN, GSTIN, and KYC bank verification, which falls outside a third-year B.Tech collegiate course project scope.
   - Consistent with `Final_Project_Report.pdf` Section A.6 (*Explicitly Excluded Capabilities*) and Section B.2 (`DEF-06`), live merchant settlement and PDF ticket/certificate issuance were formally deferred to post-course deployment, while the free-event registration path and `.ics` schedule export were fully verified.
4. **Architecture & Security Design Specification:**
   - Produced detailed engineering design blueprints in `Razorpay_Webhook_Integration.md` and `Ticket_Generation_and_Cryptographic_Verification.md` documenting exact API contracts, HMAC-SHA256 verification algorithms, and idempotency schemas ready for Sprint 4 completion once merchant credentials are provisioned.

---

## 4. Verification Summary & Honest Limitations

- **Verification Harness Run:** Executed `evidence/sprint4_5_verification.mjs` against `server/` routers and `mongodb-memory-server`:
  - `S4-CHK-01` (`POST /api/payment/create-order`): **HTTP 404** (route absent).
  - `S4-CHK-02` (`POST /api/payment/verify`): **HTTP 404** (route absent).
  - `S4-CHK-03` (`POST /api/payment/webhook`): **HTTP 404** (route absent).
  - `S4-CHK-04` (`GET /api/admin/manual-payments`): **HTTP 200** returning empty stub `{ participations: [], summary: null }`.
  - `S4-CHK-05` (`POST /api/admin/complete-payout/:eventId`): **HTTP 200** returning placeholder `{ success: true, message: "Payout marked as complete" }`.
  - `S4-CHK-06` (`POST /api/events/:id/register`): **HTTP 200** returning `{ status: "REGISTERED", message: "Registered successfully", qrCode: "SAMPLE_QR_CODE" }` with `ticketPdf = false` and `verificationHash = false`.
- **Conclusion:** Sprint 4 produced complete frontend Razorpay checkout integration, administrative payout UI/endpoint stubs, and full architectural specifications, while backend webhook settlement and PDF cryptographic ticketing remain **deferred (`DEF-06`)** as transparently disclosed in the End-Semester Project Evaluation Report.
