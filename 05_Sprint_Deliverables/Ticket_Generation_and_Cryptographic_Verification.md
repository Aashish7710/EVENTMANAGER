# Ticket Generation & Cryptographic Verification — Design and Audit

**Document ID:** SPRINT4-TKT-01  
**Requirement Reference:** `FR-CERT-01`, `FR-QR-01`, `FR-CAL-01`  
**Implementation Status:** **Deferred (Calendar `.ics` Export Implemented; PDF Ticket Generation & Cryptographic Hash Verification Not Implemented)**

---

## 1. Current Repository State (As-Built Audit)

An end-to-end inspection of `server/` and `client/` establishes the exact boundary between implemented capabilities and deferred Sprint 4 ticketing features:

### 1.1 What Exists Today
1. **Registration Subdocument Persistence (`server/models/event.js:3-32`):**
   - Each registration entry embeds `{ _id: ObjectId, userId, externalEmail, externalName, formResponses, status: ["REGISTERED", "WAITLISTED", "CANCELLED"], registeredAt }`.
2. **Registration Response (`server/controllers/event.js:260-266`):**
   - `registerForEvent` returns:
     ```json
     {
       "status": "REGISTERED",
       "message": "Registered successfully",
       "qrCode": "SAMPLE_QR_CODE"
     }
     ```
   - Verified via `evidence/sprint4_5_verification.mjs` (`S4-CHK-06`): no `ticketPdf`, `ticketUrl`, `verificationHash`, or `registrationId` field is returned.
3. **Certificate Flag (`server/models/event.js:136-139`, `client/src/pages/CreateEvent.jsx`):**
   - Events persist `provideCertificate: Boolean` (`default: false`), indicating organizer intent, but no backend PDF generator consumes this flag.
4. **Client UI References (`client/src/pages/EventDetails.jsx:587-602`, `client/src/pages/Profile.jsx:232-305`):**
   - `EventDetails.jsx:600` displays a post-registration notice linking to `/my-events` (*"You can view your full ticket and QR code in the My Events section"*).
   - `App.jsx:82` maps `/my-events` to `<Profile />`.
   - `Profile.jsx:232-305` renders cards showing event title, club name, venue, start time, entry fee, and `REGISTERED`/`WAITLISTED` badge, without rendering a QR code or PDF ticket download button.
5. **Working Alternative Implemented (`client/src/utils/calendar.js`):**
   - RFC 5545 `.ics` calendar file generation (`generateICSFile()`, `downloadICS()`) and Google Calendar deep-linking (`generateGoogleCalendarLink()`) are fully implemented and verified (`UT-04`, `AUE-01`).
6. **Asynchronous Email Confirmation (`server/utils/emailService.js`):**
   - Generates a styled HTML registration confirmation email containing event title, club name, venue, date/time, fee, and status, without PDF attachments.

### 1.2 What Is Missing (Deferred)
- **PDF Generation Engine:** Neither `pdfkit`, `jspdf`, nor `puppeteer` is present in `server/package.json` or `client/package.json`.
- **Cryptographic Ticket Hashing:** No `crypto` HMAC-SHA256 signature, verification hash field on `registrationSchema`, or public verification endpoint (`GET /api/tickets/verify/:hash`) exists.
- This aligns strictly with `Final_Project_Report.pdf` Section E.6 (*Future Enhancements*): *"Automated PDF certificate generation with cryptographic verification hashes."*

---

## 2. Cryptographic Ticket Verification Design (Planned Architecture)

To guarantee tamper-proof offline and online ticket authenticity when Sprint 4 ticketing is completed:

### 2.1 Canonical Payload & HMAC-SHA256 Hash Construction
Instead of storing an unsigned sequential ID or static `"SAMPLE_QR_CODE"` string, each `REGISTERED` attendee receives a deterministic cryptographic token derived from:

```text
canonicalPayload = `${eventId}:${registrationId}:${userId}:${issuedAtIso}`
hmacHex = HMAC_SHA256(secret = process.env.TICKET_SIGNING_SECRET, data = canonicalPayload)
verificationCode = hmacHex.slice(0, 16).toUpperCase()   // 64-bit human-readable code
```

- **Why HMAC-SHA256 over plain SHA-256:** A plain SHA-256 hash of predictable fields (`eventId`, `userId`) could be forged by anyone knowing those IDs. Keyed HMAC-SHA256 prevents forgery without `TICKET_SIGNING_SECRET`, while storing `ticketHash` in `registrationSchema` enables O(1) lookup and constant-time comparison (`crypto.timingSafeEqual`).

### 2.2 PDF Generation Pipeline (`GET /api/events/:eventId/ticket`)
1. **Authorization Check:** `verifyToken` ensures `req.user._id === registration.userId` (or admin/coordinator). Waitlisted or cancelled registrations are rejected (`HTTP 403`) so unconfirmed attendees cannot download entry passes.
2. **PDF Rendering (`pdfkit` streaming):**
   - Streams `Content-Type: application/pdf` with `Content-Disposition: attachment; filename="EVENTMANAGER-Ticket-${slug}.pdf"` directly from memory (zero temp-file disk leak).
   - Embeds: MNNIT/EVENTMANAGER header, Event Title, Club Name, Venue, Start/End Time, Attendee Name & Roll No, Registration Status (`REGISTERED`), embedded QR PNG buffer encoding `{ eventId, registrationId, hmac: verificationCode }`, and the 16-character verification hash footer.
3. **Verification Portal Endpoint (`GET /api/tickets/verify/:verificationCode`):**
   - Queries `Event.findOne({ "registrations.ticketHash": verificationCode })` and returns `{ valid: true, attendeeName, eventTitle, status, checkedInAt }` without exposing private email or form answers.

---

## 3. Honest Status Summary

- **RFC 5545 `.ics` Calendar Pass:** Implemented and verified (`UT-04`).
- **HTML Email Confirmation:** Implemented with graceful SMTP fallback (`ERT-02`).
- **PDF Ticket Generation & Cryptographic Hash:** **Not Implemented / Deferred** (`Final_Project_Report.pdf` Section E.6).
