# Sprint Review and Retrospective (Sprints 1–6)

**Project:** EVENTMANAGER  
**Course:** Software Engineering and Project Management (SEPM — CS15101)  
**Section / Group:** Section A | Group 04 — MNNIT Allahabad  
**Team Members:** Abhijeet Patel (20243006), Adarsh Kumar (20243010), Aashish (20243004)  
**Review Period:** Mid-Semester Baseline (Weeks 1–8) through End-Semester Evaluation (Weeks 9–14)

---

## 1. End-to-End Sprint Review Summary

| Sprint | Weeks | Planned Focus (Mid-Sem Section 15) | Actual Outcome | Honest Status |
| :--- | :--- | :--- | :--- | :--- |
| **Sprints 1–3** | Weeks 1–8 | Auth, Club directory, Event CRUD, Registration & Waitlisting, Admin dashboard, Remediation of empty models & manifests | Core 3-tier platform operational; 11/11 backend integration tests passing; 2,121-module Vite build verified | **Completed & Verified** |
| **Sprint 4** | Weeks 9–10 | Razorpay payment webhook integration; Ticket PDF generation & cryptographic verification hashes | Client Razorpay SDK loader & checkout modal wired; admin payout stubs present; RFC 5545 `.ics` export completed; backend payment webhooks & PDF/HMAC ticketing deferred due to merchant KYC scope | **Partially Implemented / Deferred (`DEF-06`)** |
| **Sprint 5** | Weeks 11–12 | WebSocket server for instant announcements; Dynamic QR attendance scanner for gate coordinators | Client `SocketContext` & notification bell UI implemented (safe stub in EndSem snapshot); registration returns `"SAMPLE_QR_CODE"`; backend `socket.io` server & camera QR scanner deferred | **Partially Implemented / Deferred (`DEF-07`, `DEF-08`)** |
| **Sprint 6** | Weeks 13–14 | Load testing under registration bursts; Security audit (NoSQL injection); Final packaging | Live HTTP burst load tests executed (`150` reads/level, `20–60` concurrent writes); 18-vector security/NoSQL audit executed; End-Semester report, RTM, 32-case workbook, appendices, and Sprint 4–6 deliverables completed | **Completed & Verified** |

---

## 2. Reconciling Mid-Semester Commitments with End-Semester Reality

A rigorous academic evaluation requires reconciling what was *promised* in Mid-Semester Section 15 against what was *built, verified, and disclosed* in the End-Semester submission:

1. **Why Sprints 4 and 5 Were Partially Deferred Instead of Fabricated:**
   - **External Dependencies:** Live Razorpay settlement requires PAN/GSTIN merchant KYC (`DEF-06`), and live campus-wide evaluation requires institutional deployment (`AUE-02`).
   - **Architectural Stability Priority:** Following Boehm's Spiral risk-reduction model, the team prioritized stabilizing the core registration engine, eliminating crash-inducing `0`-byte schema stubs (`DEF-01`), fixing broken context imports (`DEF-03`), neutralizing `socket.io` connection errors in offline/local environments (`DEF-07`), and expanding the automated V&V matrix from 11 to 32 test cases (`03_Testing/Test_Cases.xlsx`).
2. **Value Delivered by Sprint 6 Empirical Testing:**
   - Rather than assuming concurrency safety or security compliance, Sprint 6 executed real burst traffic and injection payloads against the actual Express + Mongoose code.
   - **Load Testing** proved read scalability (`367.10 req/s` at `c=50`) while empirically exposing the exact non-atomic read-modify-write race condition (`R-04`) in `registerForEvent()`.
   - **Security Auditing** pinpointed exact actionable vulnerabilities (`NSQL-04/05`, `SEC-01..05`, `SEC-08`) alongside verified protections (`SEC-06`, `SEC-07`, `NSQL-08..10`), establishing a concrete P0 hardening backlog.

---

## 3. Team Retrospective

### What Went Well
- **Risk-Driven Remediation:** Early identification of `DEF-01` through `DEF-05` prevented demo-day crashes and restored a working full-stack build.
- **Evidence-Backed Verification:** Adopting `mongodb-memory-server` enabled deterministic, zero-side-effect API testing across 32 functional/non-functional cases plus Sprint 6 burst & security suites.
- **Academic Honesty & Traceability:** Every known gap (`DEF-06`, `DEF-07`, `DEF-08`, `AUE-02`) is transparently documented across both `Final_Project_Report.pdf` and `05_Sprint_Deliverables/`.

### What Could Be Improved
- **Repository Synchronization:** Divergence occurred between `remote_repo` (GitHub `main`, `3d9a3ef`) and the packaged `02_Source_Code` snapshot (e.g., `db.js` sanitization, `SocketContext.jsx` stub, and `test_suite.js` inclusion). Single-branch PR gating with CI checks would prevent drift.
- **Middleware Consistency:** `verifyToken` and `allowRoles` were implemented in `server/middleware/auth.js` but not wired onto `admin.js`, `event.js`, `club.js`, or `PUT /api/auth/profile/:userId`. An automated route-authorization test in CI would catch unprotected routes immediately.
- **Atomic Database Updates:** Seat reservation logic must use MongoDB atomic conditional updates (`findOneAndUpdate` with `$lt` and `$ne`) rather than `findById` + `save()`.

---

## 4. Prioritized Post-Evaluation Engineering Roadmap

1. **P0 — Immediate Security & Concurrency Hardening (1–2 Days):**
   - Rotate MongoDB Atlas credentials and merge sanitized `server/lib/db.js` to GitHub `main`.
   - Attach `verifyToken` + `allowRoles("admin")` / `allowRoles("coordinator", "admin")` to `admin.js`, `event.js`, `club.js`, and `auth.js` profile routes; enforce strict field allowlisting in `updateProfile`; remove/complete `verify2FA` OTP validation.
   - Sanitize `req.query` / `req.body` against `$`-prefixed keys (`express-mongo-sanitize` or explicit string type checks) and remove the permissive CORS fallback (`server/index.js:43`).
   - Refactor `registerForEvent()` to use atomic `Event.findOneAndUpdate()`.
2. **P1 — Sprint 4 Completion (1 Week):**
   - Implement `/api/payment/create-order`, `/api/payment/verify`, and raw-body HMAC-SHA256 `/api/payment/webhook` with idempotency ledger (`Payment` model) in Razorpay Test Mode.
   - Add `pdfkit` ticket PDF streaming + HMAC-SHA256 verification hash portal.
3. **P2 — Sprint 5 Completion (1 Week):**
   - Attach `socket.io` to `http.createServer(app)` with JWT handshake verification and `Notification` persistence.
   - Replace `"SAMPLE_QR_CODE"` with signed QR payloads (`qrcode`) and add `html5-qrcode` gate check-in scanner with atomic `checkedIn` guard.
