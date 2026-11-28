# Final Release & End-Semester Submission Checklist

**Project:** EVENTMANAGER  
**Course:** SEPM (CS15101) — Section A, Group 04 — MNNIT Allahabad  
**Target Evaluation:** End-Semester Evaluation (December 4, 2026)  
**Repository:** `https://github.com/Aashish7710/EVENTMANAGER`

---

## 1. Core Application & Baseline Verification

| # | Checklist Item | Verification Method | Status | Notes / Evidence |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Backend core unit & integration suite passes | `node server/tests/test_suite.js` (`mongodb-memory-server`) | **PASS** | 11/11 assertions passed (Auth, Club slugs, Event creation, Registration, Waitlist, Duplicate guard, Admin stats & export) |
| 2 | Extended End-Semester test suite documented & traceable | `03_Testing/Test_Cases.xlsx` & `Requirements_Traceability.xlsx` | **PASS** | 31/32 PASS (`AUE-02` campus-wide cohort trial honestly marked `NOT EXEC`) |
| 3 | Frontend production bundle compiles with zero errors | `npm run build` in `client/` | **PASS** | 2,121 modules bundled cleanly via Vite (`4.19s` latest / `4.35s` in EndSem log) |
| 4 | `.env` and database secrets excluded from submission deliverables | Static inspection & `.env.example` | **PASS** | Zero `.env` files committed; `02_Source_Code/server/lib/db.js` sanitized (`DEF-05` flagged on upstream `HEAD 3d9a3ef` for rotation) |
| 5 | `node_modules` excluded from submission ZIP archive | Archive inspection (`A_Group04_EVENTMANAGER_EndSem.zip`) | **PASS** | Clean snapshot in `02_Source_Code/` |

---

## 2. Mid-Semester Sprint Continuity (Sprints 4, 5, 6)

| # | Sprint & Deliverable | Status | Honest Technical Classification |
| :--- | :--- | :--- | :--- |
| 6 | Sprint 4: Razorpay payment checkout & webhook integration | **Verified & Documented** | Client SDK loader & checkout flow implemented; backend `/api/payment/*` & webhook endpoints deferred (`DEF-06` — requires merchant KYC) |
| 7 | Sprint 4: Ticket PDF generation & cryptographic verification hash | **Verified & Documented** | Calendar `.ics` export & email confirmation implemented; PDF generation & HMAC ticket hashing deferred (EndSem Report Section E.6) |
| 8 | Sprint 5: WebSocket server for instantaneous announcements | **Verified & Documented** | Client `SocketContext` & `Navbar` dropdown implemented; backend `socket.io` server & `/api/notifications` deferred (`DEF-07`) |
| 9 | Sprint 5: Dynamic QR attendance scanner for gate coordinators | **Verified & Documented** | Registration returns `"SAMPLE_QR_CODE"` placeholder; dynamic QR image & webcam scanner deferred (`DEF-08`) |
| 10 | Sprint 6: Simulated registration burst load testing | **Executed & Documented** | Live HTTP burst tests executed (`evidence/load_test_runner.mjs`); read throughput `367.10 req/s` (`c=50`), write race condition `R-04` empirically captured |
| 11 | Sprint 6: Security & NoSQL injection audit | **Executed & Documented** | 18 live test vectors executed (`evidence/security_nosql_audit.mjs`); `2` High NoSQL query operator findings, `4` Critical/High RBAC/2FA/mass-assignment findings, `1` High CORS finding documented |
| 12 | Sprint 6: Final End-Semester packaging & Sprint deliverables | **Complete** | `01_Final_Report/`, `02_Source_Code/`, `03_Testing/`, `04_Appendices/`, and `05_Sprint_Deliverables/` organized and cross-referenced |

---

## 3. Repository & Documentation Hygiene

| # | Checklist Item | Status | Verification |
| :--- | :--- | :--- | :--- |
| 13 | `05_Sprint_Deliverables/` contains all 18 required files + `evidence/` logs | **PASS** | All `.md`, `.xlsx`, `.pdf`, and log artifacts verified |
| 14 | All `.xlsx` and `.pdf` deliverables open cleanly without corruption | **PASS** | Verified programmatically via `openpyxl` and `pypdf` |
| 15 | Root `README.md` updated with concise link section to `05_Sprint_Deliverables/` | **PASS** | Non-destructive section added preserving existing documentation |
| 16 | Existing submission artifacts unmodified | **PASS** | `Final_Project_Report.pdf`, `03_Testing/`, and `04_Appendices/` kept intact |
| 17 | Post-evaluation production remediation backlog prioritized | **READY** | P0: Rotate `db.js` Atlas credential on GitHub, add `verifyToken`/`allowRoles` to `admin`/`event`/`club`/`auth` routes, fix `updateProfile` field allowlist, fix `registerForEvent` atomic `findOneAndUpdate`, add Express query sanitization |
