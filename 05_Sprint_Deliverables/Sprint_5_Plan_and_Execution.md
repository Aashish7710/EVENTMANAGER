# Sprint 5 — Plan and Execution Report

**Project:** EVENTMANAGER (A Centralized Campus Event Discovery, Club Coordination, and Registration Platform)  
**Course:** Software Engineering and Project Management (SEPM — CS15101)  
**Institution:** Motilal Nehru National Institute of Technology (MNNIT) Allahabad  
**Section / Group:** Section A | Group 04  
**Team Members:** Abhijeet Patel (20243006), Adarsh Kumar (20243010), Aashish (20243004)  
**Sprint Window:** Weeks 11–12 (November 2 – November 15, 2026)  
**Overall Sprint Status:** **Partially Implemented / Deferred to Post-Course Release** (Consistent with End-Semester Report Section B.2 & E.5)

---

## 1. Sprint 5 Objectives (Mid-Semester Commitment)

Per **Section 15 (*Work Planned for Remaining Semester*)** of `MidSem_Project_Report.pdf`, Sprint 5 was scheduled to implement two real-time and operational features:

1. **WebSocket Server Integration for Instantaneous Event Announcements (`DEF-07`):**
   - Attach a Socket.IO WebSocket server to the Express HTTP server (`server/index.js`).
   - Broadcast live event announcements, venue updates, and waitlist promotions to connected student clients via `SocketContext.jsx`.
2. **Dynamic QR-Code Attendance Scanner for Gate Coordinators (`FR-QR-01`, `DEF-08`):**
   - Replace the static `"SAMPLE_QR_CODE"` string returned by `registerForEvent()` with unique per-registration signed QR tokens.
   - Build a gate-coordinator QR verification endpoint and camera scanner interface with duplicate check-in prevention.

---

## 2. Planned vs. Actual Implementation Audit

| Sprint 5 Work Item | Mid-Sem Commitment | Actual Codebase Status (Verified) | Evidence / Source Files | Classification |
| :--- | :--- | :--- | :--- | :--- |
| **Client `SocketContext` & Notification Bell UI** | Consume real-time socket events and display unread count | **Divergent between GitHub & EndSem Snapshot:** GitHub `HEAD (3d9a3ef)` `SocketContext.jsx` (74 lines) initializes `socket.io-client` (`^4.8.4`), emits `join`, listens for `new-notification`, and calls `GET /api/notifications`. EndSem `02_Source_Code` `SocketContext.jsx` (36 lines) uses a safe state-only stub without `socket.io-client`. `Navbar.jsx` renders the notification bell dropdown and calls `PUT /api/notifications/read-all`. | `client/src/context/SocketContext.jsx`, `client/src/components/Navbar.jsx:44, 91-102, 303-350` | **Partially Implemented (Client UI & Context Present)** |
| **Backend `socket.io` Server & `/api/notifications`** | Attach Socket.IO to Express `http.Server` and persist notifications | `server/package.json` has no `socket.io` dependency; `server/index.js:90` calls `app.listen(PORT)` directly without `http.createServer`; `GET /api/notifications`, `PUT /api/notifications/read-all`, and `/socket.io/` all return **HTTP 404** | `server/index.js:88-92`, `server/package.json`, `evidence/sprint4_5_verification_log.txt` (`S5-CHK-01..03`) | **Not Implemented / Deferred (`DEF-07`)** |
| **Dynamic QR Token Generation** | Generate unique signed QR payloads per registration | `registerForEvent` returns hardcoded `qrCode: "SAMPLE_QR_CODE"`; `Event.registrations` subdocument schema has no `qrToken` or `checkedIn` fields | `server/controllers/event.js:265`, `server/models/event.js:3-32`, `evidence/sprint4_5_verification_log.txt` (`S4-CHK-06`) | **Partially Implemented (Placeholder Token Only)** |
| **Camera QR Scanner & Attendance Validation** | Mobile/webcam QR scanner + server check-in API | No `html5-qrcode`/`jsQR` dependency in `client/package.json`; no `/scanner` route in `App.jsx`; `POST /api/events/:id/verify-qr` returns **HTTP 404** | `client/package.json`, `client/src/App.jsx`, `evidence/sprint4_5_verification_log.txt` (`S5-CHK-04`) | **Not Implemented / Deferred (`DEF-08`)** |
| **Toast Notifications & Resilient Email Fallback** | Reliable user feedback on registration actions | `NotificationContext.jsx` + `NotificationPopup.jsx` and `emailService.js` (non-blocking SMTP with fallback warning) are fully operational | `client/src/context/NotificationContext.jsx`, `server/utils/emailService.js` | **Implemented & Verified (`ERT-02`)** |

---

## 3. Engineering Activities & Reconciliation During Sprint 5

1. **Client-Side Socket Crash Remediation (GitHub vs. EndSem Snapshot Reconciliation):**
   - In the GitHub `main` repository (`3d9a3ef`), `SocketContext.jsx` attempts `io(API_URL.replace("/api", ""))` and `axios.get("${API_URL}/api/notifications")` on mount, producing repeated 404 console errors when no WebSocket/notification backend is running (and note the double `/api/api/notifications` URL bug if `API_URL` already ends with `/api` — verified in `Navbar.jsx:95` and `SocketContext.jsx:48`!).
   - In the packaged End-Semester submission (`02_Source_Code/client/src/context/SocketContext.jsx`), the team intentionally replaced the `socket.io-client` connection with a graceful in-memory state context stub (`DEF-07`) so the SPA compiles in 4.35s (4.19s on re-verification) with zero runtime network errors.
2. **Notification UI Integration (`Navbar.jsx`, `BottomNav.jsx`):**
   - Verified desktop and mobile notification bell dropdowns in `Navbar.jsx:303-350, 550-600` gracefully handle empty `notifications` arrays (`"No notifications yet"`).
3. **Architecture & Protocol Design:**
   - Authored full technical specifications (`WebSocket_Announcement_Integration.md` and `QR_Attendance_System_Design.md`) detailing room topology, JWT socket handshake authentication, atomic MongoDB check-in (`checkedInAt` idempotency guard), and offline fallback design.

---

## 4. Verification Summary & Honest Limitations

- **Verification Harness Run (`evidence/sprint4_5_verification.mjs`):**
  - `S5-CHK-01` (`GET /api/notifications`): **HTTP 404**.
  - `S5-CHK-02` (`PUT /api/notifications/read-all`): **HTTP 404**.
  - `S5-CHK-03` (`GET /socket.io/?EIO=4&transport=polling`): **HTTP 404**.
  - `S5-CHK-04` (`POST /api/events/:id/verify-qr`): **HTTP 404**.
- **Client Production Build:** Verified `vite build` transforms all 2,121 modules cleanly with 0 errors (`4.19s`).
- **Conclusion:** Consistent with `Final_Project_Report.pdf` Section B.2 (`DEF-07`, `DEF-08`), real-time WebSocket daemon deployment and camera-based QR attendance scanning remain **deferred**; client toast notifications, graceful `SocketContext` state management, and registration placeholder tokens are verified.
