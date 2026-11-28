# Sprint 6 — Plan and Execution Report

**Project:** EVENTMANAGER (A Centralized Campus Event Discovery, Club Coordination, and Registration Platform)  
**Course:** Software Engineering and Project Management (SEPM — CS15101)  
**Institution:** Motilal Nehru National Institute of Technology (MNNIT) Allahabad  
**Section / Group:** Section A | Group 04  
**Team Members:** Abhijeet Patel (20243006), Adarsh Kumar (20243010), Aashish (20243004)  
**Sprint Window:** Weeks 13–14 (November 16 – November 28, 2026)  
**Overall Sprint Status:** **Executed & Completed** (Load Testing Harness Run, Security & NoSQL Injection Audit Executed, End-Semester Evaluation Package Verified)

---

## 1. Sprint 6 Objectives (Mid-Semester Commitment)

Per **Section 15 (*Work Planned for Remaining Semester*)** of `MidSem_Project_Report.pdf`, Sprint 6 was dedicated to non-functional verification, security hardening, and release readiness:

1. **Load Testing Under Simulated Registration Bursts:**
   - Benchmark API read throughput (`GET /api/events`) and write throughput (`POST /api/events/:id/register`) under increasing concurrency (`c=1, 10, 25, 30, 50`).
   - Empirically test **Risk R-04** from the Mid-Semester Risk Register (race conditions during high-demand campus registration surges).
2. **Security Audit & NoSQL Injection Assessment:**
   - Inspect Express routers, JWT middleware, CORS configuration, input sanitization, and Mongoose queries for NoSQL operator injection (`$ne`, `$gt`, `$regex`, `$unset`), broken access control, privilege escalation, and credential exposure.
3. **Final Packaging for End-Semester Evaluation:**
   - Finalize the End-Semester Report, Requirement Traceability Matrix (RTM), 32-case Testing Workbook, Appendices, clean source snapshot, and Sprint 4–6 verification deliverables.

---

## 2. Executed Activities & Empirical Findings

### 2.1 Simulated Registration Burst Load Testing (`evidence/load_test_runner.mjs`)
- **Environment:** Ephemeral Express HTTP server on `127.0.0.1` (`Node.js v24.19.0`) connected to `mongodb-memory-server` (`mongod v8.2.6`).
- **Catalog Read Bursts (`GET /api/events`, 150 requests each):**
  - `c=10`: **304.97 req/s**, p50 = `30.59 ms`, p95 = `46.49 ms`, p99 = `60.61 ms` (150/150 HTTP 200).
  - `c=25`: **360.91 req/s**, p50 = `64.93 ms`, p95 = `96.38 ms`, p99 = `103.40 ms` (150/150 HTTP 200).
  - `c=50`: **367.10 req/s**, p50 = `128.31 ms`, p95 = `164.67 ms`, p99 = `193.31 ms` (150/150 HTTP 200; meets `< 250 ms` `NFR-PERF-01` target).
- **Registration Write Bursts (`POST /api/events/:id/register`):**
  - **Sequential Baseline (`c=1`, 20 reqs, `totalSeats=10`):** 10 `REGISTERED`, 10 `WAITLISTED`, `persistedRegisteredCount = 10` (0 overbooking).
  - **Moderate Concurrent Burst (`c=10`, 30 reqs, `totalSeats=15`):** **Critical Race Condition Observed (`R-04` Confirmed)** — all 30 concurrent requests passed the non-atomic `registeredCount < totalSeats` check before save, yielding `30 REGISTERED` subdocuments (2x capacity overbooking) while `persistedRegisteredCount` suffered lost updates (`5` instead of `30`).
  - **High Concurrent Burst (`c=30`, 60 reqs, `totalSeats=20`):** `60 REGISTERED` subdocuments persisted (3x overbooking), `persistedRegisteredCount = 7`, p95 = `248.40 ms`, max = `329.33 ms`.
  - **Duplicate Registration Burst (`c=10`, 10 identical requests for same `studentId`):** 6/10 succeeded (`HTTP 200`), 4/10 rejected (`HTTP 400`), confirming the need for atomic `findOneAndUpdate` guards.
- Full charts, histograms, and remediation SQL/Mongo patterns are documented in `Load_Testing_Report.pdf`.

### 2.2 Security & NoSQL Injection Audit (`evidence/security_nosql_audit.mjs`)
Executed 18 automated test vectors (`10` NoSQL injection vectors + `8` Authentication/RBAC/CORS checks):
- **Confirmed High/Critical Findings:**
  1. **Query Operator NoSQL Injection (`NSQL-04`, `NSQL-05` — High):** `GET /api/admin/event-data-export?clubId[$ne]=nonexistent` and `?clubId[$regex]=.*` pass Express-parsed query objects directly into `Event.find(filter)` (`server/controllers/admin.js:293`).
  2. **Unprotected Admin & Event Mutation Routes (`SEC-01`, `SEC-02`, `SEC-05` — Critical/High):** `server/routers/admin.js`, `server/routers/event.js`, and `server/routers/club.js` omit `verifyToken` and `allowRoles` middleware on administrative, coordinator-creation, and deletion endpoints.
  3. **Mass-Assignment Privilege Escalation (`SEC-03` — Critical):** Unauthenticated `PUT /api/auth/profile/:userId` with `{ role: "admin" }` escalated a student account to `role: "admin"` (`server/controllers/auth.js:183-190` only deletes `password`).
  4. **2FA Bypass (`SEC-04` — Critical):** `POST /api/auth/verify-2fa` (`server/controllers/auth.js:118-144`) issues a signed JWT from `{ email }` alone without OTP verification.
  5. **Permissive CORS (`SEC-08` — High):** `server/index.js:43` returns `callback(null, true)` with `credentials: true` for arbitrary origins.
  6. **Upstream Credential Exposure (`DEF-05` Divergence):** Sanitized in `02_Source_Code/server/lib/db.js`, while upstream GitHub `HEAD (3d9a3ef)` still retains a fallback URI requiring secret rotation.
- **Controls Verified Passing:**
  - `GET /api/auth/me` correctly enforces `verifyToken` (`SEC-06` HTTP 401 on forged JWT; `SEC-07` HTTP 200 with password stripped).
  - Mongoose schema type casting and `$set` wrapping blocked `$ne`/`$unset` persistence on `NSQL-07..NSQL-10`, though `NSQL-01..03, 06` produced unhandled `HTTP 500` TypeErrors instead of `HTTP 400`.
- Full findings and remediation patches are documented in `Security_Audit_Report.pdf` and `NoSQL_Injection_Test_Cases.xlsx`.

### 2.3 Final Packaging & Verification
- Re-verified baseline integration test suite (`server/tests/test_suite.js`): **11/11 PASS (100%)**.
- Re-verified End-Semester 32-case matrix (`03_Testing/Test_Cases.xlsx`): **31/32 PASS**, `1` Not Executed (`AUE-02`, external student cohort trial).
- Re-verified client Vite production build: **2,121 modules transformed in 4.19s (0 errors)** (EndSem package also records 4.35s on prior build).
- Generated `05_Sprint_Deliverables/` with all Sprint 4–6 plans, technical audits, Excel test workbooks, PDF reports, and reproducible execution logs.
