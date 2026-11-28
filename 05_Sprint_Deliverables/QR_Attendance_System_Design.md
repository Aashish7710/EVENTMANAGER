# QR Attendance System — Design and Implementation Audit

**Document ID:** SPRINT5-QR-01  
**Requirement Reference:** `FR-QR-01`, `DEF-08`  
**Implementation Status:** **Partially Implemented (Static Placeholder Token Returned; Dynamic QR Generation & Gate Camera Scanner Deferred)**

---

## 1. Current Repository State (As-Built Audit)

1. **Registration Endpoint (`server/controllers/event.js:260-266`):**
   - Upon registering a student, `registerForEvent` returns:
     ```js
     return res.json({
       status,
       message: isFull ? "Added to waitlist" : "Registered successfully",
       qrCode: "SAMPLE_QR_CODE",
     });
     ```
   - Live verification (`evidence/sprint4_5_verification_log.txt`, `S4-CHK-06`) confirmed `qrCode` is always the literal string `"SAMPLE_QR_CODE"`.
2. **Event Registration Schema (`server/models/event.js:3-32`):**
   - `registrationSchema` tracks `userId`, `externalEmail`, `externalName`, `formResponses`, `status` (`REGISTERED | WAITLISTED | CANCELLED`), and `registeredAt`.
   - It does **not** currently store `qrToken`, `ticketHash`, `checkedIn` (boolean), `checkedInAt` (Date), or `checkedInBy` (coordinator ID).
3. **Frontend UI (`client/src/pages/EventDetails.jsx:600`, `client/src/pages/Profile.jsx`, `client/src/App.jsx`):**
   - `EventDetails.jsx:600` references `<Link to="/my-events">` to *"view your full ticket and QR code"*.
   - `App.jsx:82` routes `/my-events` to `Profile.jsx`, which displays registered event cards and `REGISTERED`/`WAITLISTED` badges without QR rendering.
   - No camera-scanning library (`html5-qrcode`, `@zxing/browser`) or gate-scanner page route exists in `client/`.
4. **Backend Check-In Endpoint (`S5-CHK-04`):**
   - `POST /api/events/:id/verify-qr` returns **HTTP 404** (unimplemented).

---

## 2. Target QR Attendance Architecture (Planned Design)

When Sprint 5 QR attendance scanning is completed, the end-to-end gate workflow requires four interlocking mechanisms:

### 2.1 Dynamic Signed QR Payload Generation
Rather than embedding raw user IDs (trivially guessable) or static strings (`"SAMPLE_QR_CODE"`), each confirmed (`REGISTERED`) entry generates a compact signed JWT or HMAC token:
```json
{
  "eid": "<eventId>",
  "rid": "<registrationSubdocId>",
  "uid": "<userId>",
  "sig": "<16-char HMAC-SHA256 prefix>"
}
```
- Encoded into a PNG/SVG QR data URI via the `qrcode` npm package (`QRCode.toDataURL(...)`) for display on `/my-events` and inside confirmation emails.
- Waitlisted registrations (`status === "WAITLISTED"`) receive **no** valid entry QR token until promoted.

### 2.2 Gate Coordinator Camera Scanner
- Protected route `/scanner/:eventId` restricted to `role === "coordinator" || role === "admin"`.
- Uses browser `navigator.mediaDevices.getUserMedia` via `html5-qrcode` to decode QR frames in real time, plus a manual fallback text input for damaged screens or low-light venues.

### 2.3 Atomic Attendance Validation & Duplicate Check-In Prevention
To prevent two gate volunteers from scanning the same student pass simultaneously (or pass-sharing at the auditorium door), validation uses an atomic conditional MongoDB update (`findOneAndUpdate`):

```js
// Atomic check-in guard: succeeds ONLY if status === "REGISTERED" AND checkedIn === false
const updated = await Event.findOneAndUpdate(
  {
    _id: eventId,
    registrations: {
      $elemMatch: {
        _id: registrationId,
        status: "REGISTERED",
        checkedIn: false,
      },
    },
  },
  {
    $set: {
      "registrations.$.checkedIn": true,
      "registrations.$.checkedInAt": new Date(),
      "registrations.$.checkedInBy": req.user._id,
    },
  },
  { new: true }
);
```

- **Decision Table on Scan:**
  1. Invalid HMAC / malformed token -> `HTTP 400 Invalid Ticket`.
  2. Event mismatch (`eid !== scannerEventId`) -> `HTTP 400 Wrong Event`.
  3. Registration status is `WAITLISTED` or `CANCELLED` -> `HTTP 403 Ticket Not Confirmed`.
  4. `checkedIn === true` (atomic update matches 0 docs) -> `HTTP 409 Already Checked In at <timestamp>`.
  5. Valid & unused -> `HTTP 200 Entry Approved` with attendee name, roll number, and branch displayed in green on the coordinator's screen.

---

## 3. Honest Status Summary

- **Placeholder Response (`qrCode: "SAMPLE_QR_CODE"`):** Verified present (`server/controllers/event.js:265`).
- **Dynamic QR Generation, Camera Scanner & Duplicate Check-In Guard:** **Not Implemented / Deferred (`DEF-08`)**, matching `Final_Project_Report.pdf` Section B.2 and E.5.
