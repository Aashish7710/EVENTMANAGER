# QR Attendance System — Design and Implementation Audit

**Document ID:** SPRINT5-QR-01  
**Requirement Reference:** `FR-QR-01`, `DEF-08`  
**Implementation Status:** **Partially Implemented (Static QR Placeholder Available; Dynamic QR Generation, Camera Scanner, and Attendance Verification Deferred)**

---

## 1. Current Repository State (As-Built Audit)

The following observations are based on previous repository inspection and historical verification evidence.

### 1.1 Registration Endpoint

**Reference:** `server/controllers/event.js`

The existing registration controller returns a registration status, confirmation message, and placeholder QR code.

```javascript
return res.json({
    status,
    message: isFull
        ? "Added to waitlist"
        : "Registered successfully",
    qrCode: "SAMPLE_QR_CODE",
});
```

Previous verification observations (`S4-CHK-06`) identified the literal `SAMPLE_QR_CODE` value in the registration response.

This placeholder does not represent a unique, cryptographically signed, or independently verifiable attendance ticket.

### 1.2 Event Registration Schema

**Reference:** `server/models/event.js`

The existing registration schema maintains:

- Registration identifier.
- User identifier.
- External participant name and email.
- Registration form responses.
- Registration status (`REGISTERED`, `WAITLISTED`, `CANCELLED`).
- Registration timestamp.

Previous inspection identified the absence of dedicated QR ticket and attendance verification fields, including:

- `qrToken`
- `ticketHash`
- `checkedIn`
- `checkedInAt`
- `checkedInBy`

These fields represent proposed schema extensions rather than existing implementation.

### 1.3 Frontend Interface

**References:**

- `client/src/pages/EventDetails.jsx`
- `client/src/pages/Profile.jsx`
- `client/src/App.jsx`

The existing frontend provides:

- Event registration confirmation.
- Navigation to the My Events section.
- Registered event cards.
- Registration status indicators.
- Event information and calendar export functionality.

The registration interface references ticket and QR code availability, but previous inspection identified no functional dynamic QR rendering or camera-based attendance scanner.

A dedicated gate-scanner interface and supporting camera-scanning library remain deferred.

### 1.4 Backend Attendance Verification

Historical verification scenario `S5-CHK-04` reported HTTP 404 for the following endpoint in an isolated test harness:

`POST /api/events/:id/verify-qr`

This observation indicates that the endpoint was unavailable within the tested harness.

The updated Sprint 4–5 verification script is available at:

`server/tests/sprint4_5_verification.mjs`

Syntax validation has been completed, while runtime re-verification remains pending.

---

## 2. Proposed QR Attendance Architecture

The proposed architecture integrates signed ticket generation, QR rendering, organizer authentication, attendance verification, and duplicate check-in prevention.

All functionality described in this section represents planned implementation.

### 2.1 Dynamic Signed QR Token Generation

Each confirmed registration should receive a unique ticket token.

The proposed token should contain only the information necessary for secure verification.

Example logical token payload:

```json
{
    "eid": "<eventId>",
    "rid": "<registrationId>",
    "tid": "<ticketId>",
    "iat": "<issuedAt>",
    "exp": "<expiresAt>",
    "kid": "<signingKeyVersion>"
}
```

The canonical payload should be signed using HMAC-SHA256 or another appropriately selected digital signature mechanism.

```text
signature = HMAC_SHA256(
    TICKET_SIGNING_SECRET,
    canonicalPayload
)
```

The complete cryptographic signature should be retained for machine-readable verification.

Shortened human-readable ticket references must not independently authorize admission.

The signing key must remain exclusively within trusted backend infrastructure.

### 2.2 Ticket Eligibility Rules

| Registration Status | QR Ticket Eligibility |
| :--- | :--- |
| REGISTERED | Eligible for a valid attendance ticket |
| WAITLISTED | Not eligible until confirmed |
| CANCELLED | Existing ticket must be invalidated |

Ticket generation should be idempotent so that repeated requests do not create multiple active tickets for the same registration.

### 2.3 QR Code Rendering

A suitable library such as `qrcode` may be used to generate PNG or SVG representations of the signed ticket token.

Proposed display locations include:

- My Events section.
- Event registration confirmation page.
- Downloadable PDF ticket.
- Registration confirmation email.

The QR code should not directly expose attendee email addresses, registration form responses, or other unnecessary personal information.

QR rendering must occur only after successful ticket issuance.

---

## 3. Gate Coordinator Scanner Design

### 3.1 Proposed Scanner Route

`/scanner/:eventId`

The scanner interface should be accessible only to authenticated users authorized to manage attendance for the specified event.

Frontend route protection should be supported by independent backend authorization checks.

A user possessing a coordinator role must not automatically receive access to attendance management for unrelated events.

### 3.2 Camera-Based QR Scanning

The proposed scanner may use browser camera access through `navigator.mediaDevices.getUserMedia` and a suitable QR decoding library, such as:

- `html5-qrcode`
- `@zxing/browser`

The interface should support:

- Camera permission requests.
- Camera selection.
- Real-time QR decoding.
- Controlled scanning frequency.
- Clear success and failure indicators.
- Manual token entry as a fallback.
- Graceful handling of unavailable cameras.

Camera access requires an appropriate secure browser context, such as HTTPS or localhost.

### 3.3 Scanner Interface States

| State | Expected Interface Behavior |
| :--- | :--- |
| Ready | Camera available and waiting for QR code |
| Processing | Verification request in progress |
| Approved | Valid ticket and successful attendance recording |
| Rejected | Invalid, expired, or unauthorized ticket |
| Duplicate | Attendance already recorded |
| Connection Error | Verification unavailable; retry required |
| Camera Unavailable | Manual token entry offered |

The scanner must not display an approved attendance result until the backend confirms successful verification and recording.

---

## 4. Backend Attendance Verification

### 4.1 Proposed API Endpoint

`POST /api/events/:eventId/verify-qr`

Example request:

```json
{
    "token": "<signedTicketToken>"
}
```

The proposed verification process should:

1. Authenticate the requesting organizer.
2. Verify authorization for the specified event.
3. Validate the submitted token format.
4. Verify the cryptographic signature.
5. Check token expiration and revocation status.
6. Confirm that the ticket belongs to the requested event.
7. Retrieve the corresponding registration.
8. Confirm that registration status is `REGISTERED`.
9. Perform an atomic attendance update.
10. Return a controlled verification result.

### 4.2 Proposed Attendance Metadata

The registration schema may be extended with:

```text
AttendanceMetadata {
    ticketId: String
    ticketHash: String
    issuedAt: Date
    expiresAt: Date
    revokedAt: Date
    keyVersion: String
    checkedIn: Boolean
    checkedInAt: Date
    checkedInBy: ObjectId
}
```

The `checkedIn` field should default to `false`.

Existing registration records must be migrated appropriately before enabling attendance verification.

### 4.3 Atomic Attendance Update

To prevent concurrent redemption of the same valid ticket, attendance recording should use an atomic conditional database update.

Illustrative proposed implementation:

```javascript
const updated = await Event.findOneAndUpdate(
    {
        _id: eventId,
        registrations: {
            $elemMatch: {
                _id: registrationId,
                ticketId: verifiedTicketId,
                status: "REGISTERED",
                checkedIn: false,
                revokedAt: null,
                expiresAt: { $gt: new Date() }
            }
        }
    },
    {
        $set: {
            "registrations.$.checkedIn": true,
            "registrations.$.checkedInAt": new Date(),
            "registrations.$.checkedInBy": req.user._id
        }
    },
    {
        new: true
    }
);
```

This example assumes that authentication, organizer authorization, token validation, signature verification, and schema initialization have already been completed.

The conditional update is intended to ensure that only one concurrent request successfully records attendance for the same eligible registration.

If no document matches, the backend should inspect the relevant registration state before determining the rejection reason.

A failed update must not automatically be classified as duplicate attendance because other conditions may also have failed.

### 4.4 Verification Decision Table

| Condition | Proposed HTTP Status | Result |
| :--- | :--- | :--- |
| Missing authentication | 401 | Authentication required |
| Unauthorized organizer | 403 | Access denied |
| Malformed or invalid signature | 400 | Invalid ticket |
| Ticket belongs to another event | 400 | Wrong event |
| Registration not found | 404 | Registration unavailable |
| Waitlisted or cancelled registration | 403 | Registration not confirmed |
| Expired or revoked ticket | 403 | Ticket no longer valid |
| Attendance already recorded | 409 | Duplicate check-in |
| Valid and unused ticket | 200 | Attendance recorded |

---

## 5. Proposed Attendance Workflow

```mermaid
flowchart TD
    A["Student Completes Registration"] --> B{"Registration Confirmed?"}
    B -->|No| C["No Valid Entry Ticket"]
    B -->|Yes| D["Generate Signed Ticket"]
    D --> E["Render QR Code"]
    E --> F["Authorized Organizer Scans Ticket"]
    F --> G{"Signature and Eligibility Valid?"}
    G -->|No| H["Reject Ticket"]
    G -->|Yes| I["Atomic Attendance Update"]
    I --> J{"Update Successful?"}
    J -->|Yes| K["Attendance Recorded"]
    J -->|No| L["Inspect State and Return Rejection"]
```

The attendance workflow should maintain consistency between registration eligibility, ticket validity, and attendance status.

---

## 6. Security and Reliability Considerations

### 6.1 Registration Concurrency Dependencies

Load testing performed on December 1, 2026 identified unresolved registration concurrency defects.

| Scenario | Expected Confirmed Registrations | Actual Confirmed Registrations | Status |
| :--- | ---: | ---: | :--- |
| Sequential registration | 10 | 10 | PASS |
| Moderate concurrent registration | 15 | 30 | FAIL |
| High concurrent registration | 20 | 60 | FAIL |
| Concurrent duplicate registration | 1 | 10 | FAIL |

These defects may affect ticket issuance by allowing duplicate or excess confirmed registrations.

Registration capacity management and duplicate registration prevention must be corrected before enabling reliable automated attendance ticket issuance.

Supporting test implementation:

`server/tests/load_test_runner.mjs`

### 6.2 Replay Prevention

A valid cryptographic signature does not independently prevent repeated ticket presentation.

The proposed atomic attendance update should prevent multiple successful check-ins against the same registration.

However, preventing duplicate redemption does not independently prevent ticket sharing or impersonation.

Additional identity verification may be required according to event admission policies.

### 6.3 Ticket Expiration and Revocation

Tickets should support:

- Controlled validity periods.
- Cancellation-based revocation.
- Signing key version tracking.
- Secure ticket reissuance.
- Invalidation of previously issued tickets when required.

### 6.4 Organizer Authorization

The backend must verify both the authenticated user's role and their authorization to manage the selected event.

Frontend route restrictions alone are insufficient.

### 6.5 Attendee Privacy

The verification response should expose only information necessary for authorized attendance management.

Sensitive registration details, personal contact information, and payment information must not be returned unnecessarily.

### 6.6 Network Failure and Offline Limitations

The proposed attendance verification workflow requires backend connectivity.

If connectivity is unavailable, the scanner should display a controlled error rather than approve attendance without verification.

Offline authenticity verification would require a separate trusted mechanism.

Offline operation cannot independently guarantee current revocation status or prevent duplicate redemption across disconnected scanner devices.

---

## 7. Verification Matrix

| Check ID | Component | Historical Observation | Current Status |
| :--- | :--- | :--- | :--- |
| S4-CHK-06 | Registration QR response | Static `SAMPLE_QR_CODE` returned | Placeholder |
| S5-CHK-04 | QR verification endpoint | HTTP 404 in isolated harness | Deferred |
| QR-UI-01 | My Events interface | Registered event cards available | Frontend available |
| QR-UI-02 | Dynamic QR rendering | Not identified in previous inspection | Deferred |
| QR-UI-03 | Camera scanner interface | Not identified in previous inspection | Deferred |
| QR-SEC-01 | Cryptographic token verification | Proposed design | Not Implemented |
| QR-SEC-02 | Atomic attendance recording | Proposed design | Not Implemented |
| QR-SEC-03 | Duplicate attendance prevention | Proposed design | Not Implemented |

Historical observations are retained as supporting evidence.

Runtime verification of the updated Sprint 4–5 harness remains pending.

---

## 8. Proposed Acceptance Test Cases

| Test ID | Test Scenario | Expected Result | Execution Status |
| :--- | :--- | :--- | :--- |
| QR-01 | Generate ticket for confirmed registration | Valid signed QR token generated | Not Executed |
| QR-02 | Generate ticket for waitlisted registration | Ticket generation rejected | Not Executed |
| QR-03 | Scan valid unused ticket | Attendance recorded | Not Executed |
| QR-04 | Scan modified ticket token | Signature verification fails | Not Executed |
| QR-05 | Scan ticket for another event | Ticket rejected | Not Executed |
| QR-06 | Scan expired ticket | Ticket rejected | Not Executed |
| QR-07 | Scan revoked ticket | Ticket rejected | Not Executed |
| QR-08 | Scan previously redeemed ticket | Duplicate attendance prevented | Not Executed |
| QR-09 | Scan same ticket concurrently | Only one successful check-in | Not Executed |
| QR-10 | Access scanner without authentication | Access rejected | Not Executed |
| QR-11 | Coordinator scans unrelated event ticket | Unauthorized access rejected | Not Executed |
| QR-12 | Camera permission denied | Manual input fallback available | Not Executed |
| QR-13 | Backend connection unavailable | Controlled error without false approval | Not Executed |
| QR-14 | Scan cancelled registration ticket | Ticket rejected | Not Executed |
| QR-15 | Request ticket repeatedly | Single active ticket maintained | Not Executed |

These scenarios represent future acceptance criteria and must not be counted as executed or passed tests.

---

## 9. Final Implementation Status

| Component | Status |
| :--- | :--- |
| Event registration persistence | Implemented |
| Registration confirmation response | Implemented |
| My Events interface | Implemented |
| Static QR response | Placeholder |
| Dynamic signed QR generation | Deferred |
| QR ticket rendering | Deferred |
| Camera-based scanner | Deferred |
| Backend ticket verification | Deferred |
| Atomic attendance recording | Deferred |
| Duplicate check-in prevention | Deferred |
| Attendance security verification | Not Executed |

The current system provides event registration and frontend registration management functionality.

Dynamic QR ticket generation, authenticated camera-based scanning, cryptographic ticket verification, and atomic attendance recording remain deferred Sprint 5 requirements.

The proposed architecture provides a technical foundation for future implementation without representing these features as completed functionality.

### Supporting Repository References

- `client/src/pages/EventDetails.jsx`
- `client/src/pages/Profile.jsx`
- `client/src/App.jsx`
- `server/controllers/event.js`
- `server/models/event.js`
- `server/tests/sprint4_5_verification.mjs`
- `server/tests/load_test_runner.mjs`
- `server/Ticket_Generation_and_Cryptographic_Verification.md`
- `server/tests/README.md`

---

**Document Classification:** Technical Audit and Proposed System Design

**Release Status:** Partial implementation; dynamic QR attendance integration and verification pending.