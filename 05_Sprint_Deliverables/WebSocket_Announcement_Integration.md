# WebSocket Announcement Integration — Technical Audit & Design

**Document ID:** SPRINT5-WS-01  
**Requirement Reference:** `FR-NOTIF-01`, `DEF-07`  
**Implementation Status:** **Partially Implemented (Client SocketContext & Notification UI Present; Backend Socket.IO Server Deferred)**

---

## 1. Investigation of Existing `SocketContext` and Server Implementation

A detailed inspection across both the live GitHub repository (`HEAD 3d9a3ef`) and the End-Semester `02_Source_Code` archive reveals two distinct client variants and an absent backend WebSocket tier:

### 1.1 Client Implementation Variant A — GitHub `main` (`client/src/context/SocketContext.jsx`, 74 lines)
- Imports `io` from `socket.io-client` (`^4.8.4` in `client/package.json:19`).
- On mount (`useEffect`), reads `user` / `admin` from `localStorage` and opens a Socket.IO client connection to `API_URL.replace("/api", "")`.
- Emits `"join"` with `user._id || user.id` on `"connect"`, and listens for `"new-notification"` to prepend to `notifications` and increment `unreadCount`.
- Issues a REST fallback query `axios.get("${API_URL}/api/notifications")` for roles `["member", "club", "facultyCoordinator", "admin", "student"]`.
- **Observed Code Defect in Variant A:** `client/src/config/api.js` defines `API_URL` (let's note: when `API_URL` includes `/api` or root, calling `${API_URL}/api/notifications` in `SocketContext.jsx:48` and `Navbar.jsx:95` produces `/api/api/notifications` if `API_URL` already ends with `/api`).

### 1.2 Client Implementation Variant B — EndSem Package (`02_Source_Code/client/src/context/SocketContext.jsx`, 36 lines)
- Removes `socket.io-client` from `client/package.json` and exposes `{ notifications, unreadCount, setUnreadCount, setNotifications }` backed by React `useState`.
- Provides a safe default fallback object in `useSocket()` if consumed outside `SocketProvider`.
- **Why Variant B Was Adopted for EndSem Submission:** Eliminated continuous WebSocket handshake errors (`ERR_CONNECTION_REFUSED` / `HTTP 404`) when running the standalone Express REST server without a WebSocket daemon, matching `Final_Project_Report.pdf` Section B.2 (`DEF-07`).

### 1.3 Backend Server State (`server/index.js`)
- `server/package.json` contains **no** `socket.io` dependency.
- `server/index.js:90` uses `app.listen(PORT, ...)` directly rather than wrapping Express in `http.createServer(app)` and attaching `new Server(httpServer, { cors: ... })`.
- No `Notification` Mongoose schema or `/api/notifications` Express router exists.
- Live verification (`evidence/sprint4_5_verification_log.txt`) confirmed `GET /api/notifications`, `PUT /api/notifications/read-all`, and `GET /socket.io/?EIO=4&transport=polling` all return **HTTP 404**.

---

## 2. Target Architecture for Instantaneous Event Announcements

When persistent WebSocket infrastructure (sticky-session reverse proxy or Redis adapter) is provisioned, the following architecture completes Sprint 5:

### 2.1 Server Bootstrap & JWT Socket Authentication
1. Wrap Express in Node's `http.createServer(app)` and attach `Socket.IO` (`io = new Server(httpServer, { cors: { origin: ALLOWED_ORIGINS, credentials: true } })`).
2. Add an `io.use()` handshake middleware parsing the HTTP-only `jwt` cookie (or `socket.handshake.auth.token`) via `jwt.verify()` so clients cannot spoof arbitrary `join(userId)` rooms without valid authentication.
3. Auto-join authenticated sockets into:
   - Personal room: `user:${user._id}` (for waitlist promotion & registration alerts).
   - Event rooms: `event:${eventId}` (for venue shifts, schedule delays, and live announcements).
   - Role/broadcast room: `campus:all`.

### 2.2 Announcement & Notification Persistence Flow
```mermaid
sequenceDiagram
    participant C as Club Coordinator
    participant API as Express POST /api/events/:id/announce
    participant DB as MongoDB (Notification)
    participant IO as Socket.IO Server
    participant S as Connected Students
    C->>API: Announcement payload (title, message)
    API->>DB: Insert Notification document
    API->>IO: io.to("event:" + id).emit("new-notification", doc)
    IO-->>S: Instant WebSocket push (< 50ms)
```

### 2.3 Graceful Fallback Behavior
- If a student is offline during broadcast, persisted `Notification` documents are retrieved upon next login via `GET /api/notifications` (`unreadCount` computed from `readBy` array).

---

## 3. Verification Matrix

| Check ID | Target | Observed Output | Status |
| :--- | :--- | :--- | :--- |
| `S5-CHK-01` | `GET /api/notifications` | HTTP 404 Not Found | Deferred (`DEF-07`) |
| `S5-CHK-02` | `PUT /api/notifications/read-all` | HTTP 404 Not Found | Deferred (`DEF-07`) |
| `S5-CHK-03` | `GET /socket.io/?EIO=4&transport=polling` | HTTP 404 Not Found | Deferred (`DEF-07`) |
| `S5-UI-01` | `Navbar.jsx` Notification Bell & Dropdown | Renders gracefully (`"No notifications yet"`) | Verified (UI) |
| `S5-UI-02` | `NotificationContext.jsx` Toast Alerts | Displays registration & validation toasts | Verified (`AUE-01`) |
