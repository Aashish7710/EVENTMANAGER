# WebSocket Announcement Integration — Technical Audit & Design

**Document ID:** SPRINT5-WS-01  
**Requirement Reference:** `FR-NOTIF-01`, `DEF-07`  
**Implementation Status:** **Partially Implemented (Client Notification Interface Available; Persistent Backend WebSocket Infrastructure Deferred)**

---

## 1. Investigation of Existing Implementation

Previous repository inspection identified two client-side notification implementation variants and incomplete backend WebSocket infrastructure.

The following observations distinguish existing frontend functionality from proposed server-side implementation.

### 1.1 GitHub Client Implementation

**Reference:** `client/src/context/SocketContext.jsx`

The previously inspected GitHub implementation contains:

- Socket.IO client integration through `socket.io-client`.
- Client connection initialization using the configured backend API address.
- User information retrieval from local storage.
- A `join` event emitted after establishing a socket connection.
- A `new-notification` listener for receiving notification payloads.
- React state management for notifications and unread notification counts.
- REST-based notification retrieval as a fallback mechanism.

#### Identified Configuration Concern

The previous implementation constructs notification URLs by appending `/api/notifications` to the configured API base URL.

If the configured base URL already includes `/api`, this may produce an incorrect `/api/api/notifications` endpoint.

The API base URL should be normalized and consistently reused through the centralized Axios configuration.

#### Identified Authentication Concern

User identifiers retrieved from local storage must not independently authorize socket room membership.

The backend must authenticate each socket connection and determine authorized room membership using verified user identity.

### 1.2 End-Semester Source Code Variant

Previous inspection of the standalone End-Semester source code package identified a simplified notification context.

This variant:

- Maintains notification data using React state.
- Exposes `notifications`, `unreadCount`, `setNotifications`, and `setUnreadCount`.
- Provides fallback context values when required.
- Avoids initiating persistent WebSocket connections against a REST-only backend.

This approach was intended to prevent repeated connection failures when running the standalone application without a WebSocket server.

The simplified context supports frontend notification state management but does not implement real-time server-to-client communication.

The final submission snapshot should be reconciled with the latest repository state before release.

### 1.3 Backend Implementation Status

**References:**

- `server/index.js`
- `server/package.json`
- `server/routers/`
- `server/models/`

Previous inspection identified the following implementation limitations:

- No persistent Socket.IO server attached to the Express application.
- No dedicated notification persistence model.
- No completed notification retrieval and read-status API.
- No authenticated socket room management.
- No persistent event announcement delivery mechanism.

The backend package manifest does not currently declare the `socket.io` server dependency.

Historical verification observations reported HTTP 404 responses for notification and Socket.IO endpoints in the isolated test harness.

These observations do not independently establish the behavior of every production route.

---

## 2. Proposed WebSocket Announcement Architecture

The proposed architecture extends the existing REST-based application with authenticated, persistent real-time communication.

All components described in this section represent planned functionality.

### 2.1 Server Bootstrap

The existing Express application should be integrated with a Node.js HTTP server.

Proposed initialization:

```javascript
import http from "node:http";
import { Server } from "socket.io";

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
    cors: {
        origin: ALLOWED_ORIGINS,
        credentials: true
    }
});

httpServer.listen(PORT);
```

The Socket.IO server dependency must be installed before implementing this configuration.

The proposed bootstrap should preserve existing REST endpoints, middleware, database connectivity, and application lifecycle behavior.

### 2.2 Socket Authentication

Each incoming socket connection should be authenticated through server-side middleware.

The authentication process should:

1. Extract the authentication token from the approved cookie or handshake mechanism.
2. Validate the token using the configured JWT secret.
3. Retrieve the authenticated user's current account information.
4. Verify account status and role.
5. Reject invalid, expired, or unauthorized connections.
6. Associate the verified identity with the socket session.

The server must not trust arbitrary user identifiers supplied by the client.

Authentication secrets must remain in environment-based configuration and must not be committed to version control.

### 2.3 Authorized Room Management

The proposed room structure includes:

| Room | Purpose |
| :--- | :--- |
| `user:${userId}` | Personal registration and waitlist notifications |
| `event:${eventId}` | Event-specific announcements |
| `club:${clubId}` | Authorized club-related updates |
| `campus:all` | Institution-wide announcements |

Room membership must be assigned or validated by the backend.

Event-specific rooms should be restricted to eligible participants and authorized organizers.

Club-specific rooms should follow membership and role authorization rules.

Campus-wide announcements should be published only by appropriately authorized administrators.

### 2.4 Proposed Notification Persistence Model

A dedicated notification model should support persistent announcement storage.

```text
Notification {
    notificationId: ObjectId
    senderId: ObjectId
    eventId: ObjectId
    clubId: ObjectId
    title: String
    message: String
    category: String
    audienceType: String
    createdAt: Date
    expiresAt: Date
}
```

A separate recipient or notification receipt model may maintain per-user delivery and read status.

```text
NotificationReceipt {
    notificationId: ObjectId
    userId: ObjectId
    deliveredAt: Date
    readAt: Date
}
```

Appropriate database indexes and uniqueness constraints should support efficient retrieval and prevent duplicate receipt records.

This design is proposed and has not been implemented in the current application.

---

## 3. Announcement Delivery Workflow

### 3.1 Event Announcement Publishing

**Proposed Endpoint:** `POST /api/events/:eventId/announce`

The backend should:

1. Authenticate the requesting organizer.
2. Verify authorization to manage the specified event.
3. Validate the announcement title and message.
4. Determine the eligible notification audience.
5. Persist the notification.
6. Dispatch the notification to authorized connected clients.
7. Return a controlled response containing the notification reference.

Notification persistence should occur before real-time dispatch so that disconnected users can retrieve missed announcements later.

### 3.2 Proposed Sequence Diagram

```mermaid
sequenceDiagram
    participant C as Club Coordinator
    participant API as Express REST API
    participant DB as MongoDB
    participant IO as Socket.IO Server
    participant S as Connected Students

    C->>API: Submit event announcement
    API->>API: Authenticate and authorize organizer
    API->>API: Validate announcement payload
    API->>DB: Persist notification
    DB-->>API: Notification reference
    API->>IO: Dispatch to authorized event room
    IO-->>S: Deliver new-notification event
    API-->>C: Announcement accepted
```

Actual delivery latency must be measured after implementation.

No real-time latency guarantee is established by the current system.

### 3.3 Supported Announcement Categories

The proposed notification service may support:

- Event venue changes.
- Event schedule modifications.
- Registration deadline reminders.
- Waitlist promotion notifications.
- Event cancellation announcements.
- Club activity updates.
- Institution-wide administrative announcements.

Each category should follow appropriate audience selection and authorization rules.

---

## 4. REST Fallback and Offline Notification Handling

Real-time socket communication should complement rather than replace persistent REST-based notification retrieval.

### 4.1 Proposed REST Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/notifications` | Retrieve notifications for the authenticated user |
| PUT | `/api/notifications/:id/read` | Mark an authorized notification as read |
| PUT | `/api/notifications/read-all` | Mark eligible notifications as read |
| POST | `/api/events/:eventId/announce` | Publish an authorized event announcement |

These endpoints are proposed interfaces and are not claimed as completed functionality.

### 4.2 Offline Recovery

When a student reconnects:

1. Authenticate the socket session.
2. Restore authorized room subscriptions.
3. Retrieve missed notifications through the REST API.
4. Merge persisted and newly received notifications.
5. Remove duplicate entries using notification identifiers.
6. Recalculate unread notification counts.

The frontend should not assume that every emitted socket event has been successfully received.

### 4.3 Graceful Degradation

If the WebSocket connection is unavailable:

- Existing REST-based application functionality should remain accessible.
- Event discovery and registration should continue operating.
- The notification interface should display an appropriate connection state.
- Reconnection attempts should use controlled retry behavior.
- Persisted notifications should remain retrievable when the REST notification API is available.

---

## 5. Security and Scalability Considerations

### 5.1 Authentication and Authorization

- Authenticate all socket connections.
- Validate room membership on the server.
- Restrict announcement publishing to authorized roles.
- Prevent cross-user notification access.
- Handle expired or revoked authentication sessions.

### 5.2 Input Validation

- Validate announcement titles and message lengths.
- Reject malformed payloads.
- Apply rate limits to announcement publishing.
- Render notification content safely.
- Avoid exposing sensitive user or registration information.

### 5.3 Reliability

- Persist announcements before dispatch.
- Use unique notification identifiers.
- Prevent duplicate notification rendering.
- Handle temporary network failures.
- Maintain consistent read-status information.

### 5.4 Deployment and Scalability

A single Socket.IO server may be sufficient for initial development and academic demonstration.

For multi-instance deployments, the architecture may require:

- A shared Socket.IO adapter, such as a Redis-based adapter.
- Compatible reverse proxy configuration.
- Session affinity when required by the selected transport.
- Connection monitoring and controlled resource usage.

These deployment components are future scalability considerations rather than current infrastructure.

---

## 6. Verification Matrix

| Check ID | Target | Historical Observation | Current Verification Status |
| :--- | :--- | :--- | :--- |
| `S5-CHK-01` | `GET /api/notifications` | HTTP 404 in isolated harness | Deferred |
| `S5-CHK-02` | `PUT /api/notifications/read-all` | HTTP 404 in isolated harness | Deferred |
| `S5-CHK-03` | Socket.IO polling endpoint | HTTP 404 in isolated harness | Deferred |
| `S5-UI-01` | Navbar notification bell and dropdown | Previously reported UI rendering | Frontend available |
| `S5-UI-02` | Notification context and toast alerts | Previously reported UI behavior | Frontend available |

The historical observations were recorded before the latest documentation updates.

The updated Sprint 4–5 verification script is available at:

`server/tests/sprint4_5_verification.mjs`

Syntax validation has been completed. Runtime re-verification against the updated harness remains pending.

Historical HTTP 404 responses establish endpoint unavailability within the tested harness and should not be treated as exhaustive production verification.

---

## 7. Proposed Acceptance Test Cases

| Test ID | Test Scenario | Expected Result | Execution Status |
| :--- | :--- | :--- | :--- |
| WS-01 | Connect using valid authentication | Connection accepted | Not Executed |
| WS-02 | Connect using invalid authentication | Connection rejected | Not Executed |
| WS-03 | Request another user's personal room | Unauthorized membership rejected | Not Executed |
| WS-04 | Publish announcement as authorized organizer | Notification persisted and dispatched | Not Executed |
| WS-05 | Publish announcement as unauthorized student | Request rejected | Not Executed |
| WS-06 | Retrieve notifications after reconnecting | Missed notifications retrieved | Not Executed |
| WS-07 | Receive duplicate notification payload | Single notification displayed | Not Executed |
| WS-08 | Mark notification as read | Read status updated | Not Executed |
| WS-09 | Disconnect WebSocket connection | Core REST functionality remains available | Not Executed |
| WS-10 | Broadcast event announcement | Only eligible recipients receive notification | Not Executed |
| WS-11 | Submit malformed announcement | Validation error returned | Not Executed |
| WS-12 | Measure announcement delivery latency | Performance metrics recorded | Not Executed |

These test cases represent proposed acceptance criteria and must not be counted as executed or passed tests.

---

## 8. Final Implementation Status

| Component | Status |
| :--- | :--- |
| Frontend notification interface | Available |
| Notification state management | Available |
| Toast notification support | Available |
| Persistent Socket.IO server | Deferred |
| Authenticated socket room management | Deferred |
| Notification database persistence | Deferred |
| Notification retrieval API | Deferred |
| Event announcement publishing | Deferred |
| Offline notification synchronization | Deferred |
| Real-time performance verification | Not Executed |

The current implementation provides frontend notification components and notification state management.

Persistent real-time communication, authenticated announcement delivery, and database-backed notification synchronization remain deferred Sprint 5 requirements.

This document establishes the current implementation boundary and provides a technical design for completing WebSocket announcement integration.

### Supporting Repository References

- `client/src/context/SocketContext.jsx`
- `client/src/context/NotificationContext.jsx`
- `client/src/components/Navbar.jsx`
- `client/src/config/api.js`
- `server/index.js`
- `server/package.json`
- `server/tests/sprint4_5_verification.mjs`
- `server/tests/README.md`

---

**Document Classification:** Technical Audit and Proposed System Design

**Release Status:** Partial implementation; backend integration and runtime verification pending.