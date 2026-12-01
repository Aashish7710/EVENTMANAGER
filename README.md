# EVENTMANAGER

EVENTMANAGER is a centralized campus event discovery, club coordination, and student participation platform developed as part of the Software Engineering and Project Management (SEPM) course at Motilal Nehru National Institute of Technology Allahabad.

The platform replaces fragmented social media announcements and bulletin boards with a unified, role-aware portal for browsing campus events, managing student clubs, handling registrations, and coordinating administrative activities.

---

## 1. Problem Statement & Motivation

Campus extracurricular activities often suffer from fragmented communication across WhatsApp groups, social media pages, posters, and email threads.

This creates several operational challenges:

- Students miss registration deadlines and important event announcements.
- Club coordinators rely on manual registration tracking and spreadsheets.
- Students face difficulties discovering relevant clubs and upcoming events.
- Administrators lack centralized visibility into event participation and club activities.

EVENTMANAGER addresses these challenges through an integrated web application for campus event discovery, registration, club management, and administrative oversight.

---

## 2. Project Objectives

- Provide a centralized and searchable catalog of campus events.
- Enable students to discover clubs and their activities.
- Support customizable event registration forms.
- Provide capacity-based registration and waitlisting.
- Deliver role-based interfaces for students, club coordinators, and administrators.
- Facilitate registration confirmations and event participation tracking.
- Improve maintainability through modular architecture, testing, and technical documentation.

---

## 3. Implemented Features

### Authentication & User Management

- Student account registration and login.
- Password hashing using bcrypt.
- JWT-based authentication and cookie-based session handling.
- User profile retrieval and modification.
- Role-based application workflows.

### Event Discovery & Management

- Centralized event catalog.
- Event search and filtering.
- Filtering by event status, organizing club, month, and year.
- Dynamic year filtering based on available event data.
- Categorization of live, upcoming, and past events.
- Event cards displaying event details, venue, schedule, fees, and seat availability.
- Event creation with customizable registration fields.
- Event details retrieval using slugs or MongoDB identifiers.
- Capacity-based registration and waitlisting.
- Event deletion through administrative workflows.

Sequential registration and waitlisting have been successfully tested. Concurrent registration correctness remains an unresolved limitation.

### Club Management

- Centralized student club directory.
- Club profile pages.
- Club category filtering.
- Coordinator and faculty advisor information.
- Club-specific event discovery.

### Administrative Controls

- Dashboard statistics and platform activity summaries.
- Club creation and modification.
- Coordinator management.
- Club activation and deactivation.
- Event participation data export.

### Communication & Calendar Integration

- HTML registration confirmation emails.
- Calendar event export using `.ics` files.
- Google Calendar event links.
- Frontend notification interface.

---

## 4. Sprint Implementation Status

| Sprint | Focus Area | Current Status |
| :--- | :--- | :--- |
| Sprint 1–3 | Authentication, event management, club management, and administrative workflows | Major workflows implemented |
| Sprint 4 | Payment integration and cryptographic ticketing | Partially implemented |
| Sprint 5 | Real-time notifications and QR attendance | Partially implemented |
| Sprint 6 | Load testing, security auditing, and release verification | Testing executed; remediation pending |

### Partially Implemented & Deferred Features

| Feature | Current Implementation | Remaining Work |
| :--- | :--- | :--- |
| Razorpay Payment Integration | Frontend SDK loader and checkout interface | Backend order creation, payment verification, and webhook processing |
| PDF Ticket Generation | Registration confirmation and calendar export | PDF generation and ticket download |
| Cryptographic Ticket Verification | Technical design documented | Signed ticket generation and verification API |
| Real-time Notifications | Frontend notification and socket context references | Persistent WebSocket server and event dispatch |
| Manual Payout Processing | Backend placeholder responses | Financial ledger and payout settlement |
| QR Attendance | Static QR placeholder | Dynamic signed QR codes and attendance scanner |
| Concurrent Registration | Sequential registration works | Atomic capacity allocation and duplicate prevention |

Proposed designs and placeholder responses are not considered completed functionality.

---

## 5. Technology Stack

### Frontend

| Technology | Purpose |
| :--- | :--- |
| React | Component-based user interface |
| Vite | Development server and build tooling |
| React Router | Client-side navigation |
| Tailwind CSS | Application styling |
| Lucide React | Interface icons |
| Axios | REST API communication |

### Backend

| Technology | Purpose |
| :--- | :--- |
| Node.js | JavaScript runtime |
| Express.js | REST API framework |
| MongoDB | Document-oriented database |
| Mongoose | Database modeling and validation |
| JSON Web Tokens | Authentication |
| bcrypt | Password hashing |
| Nodemailer | Email communication |
| Cookie Parser | Cookie handling |
| CORS | Cross-origin request configuration |

### Testing & Development

| Technology | Purpose |
| :--- | :--- |
| MongoDB Memory Server | Isolated database testing |
| Node.js Test Scripts | Feature verification and load testing |
| Nodemon | Development server reload |
| Git & GitHub | Version control and collaboration |

---

## 6. Architecture Overview

EVENTMANAGER follows a decoupled three-tier client-server architecture.

```mermaid
flowchart TD
    A["Presentation Layer - React, Vite, Tailwind CSS"]
    B["Application Layer - Node.js and Express"]
    C["Persistence Layer - MongoDB and Mongoose"]
    D["Authentication Middleware"]
    E["Email Service"]

    A -->|REST API Requests| B
    B -->|JSON Responses| A
    B --> D
    B --> E
    B -->|Database Operations| C
```

### Presentation Layer

Provides student, club coordinator, and administrative interfaces through reusable React components and route-based pages.

### Application Layer

Processes REST API requests, authentication, registration workflows, administrative operations, and email communication.

### Persistence Layer

Stores user accounts, event information, club details, and registration records using MongoDB and Mongoose schemas.

---

## 7. Repository Structure

```text
EVENTMANAGER/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── Api/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── controllers/
│   ├── lib/
│   ├── middleware/
│   ├── models/
│   ├── routers/
│   ├── utils/
│   ├── tests/
│   │   ├── load_test_runner.mjs
│   │   ├── sprint4_5_verification.mjs
│   │   └── README.md
│   ├── Razorpay_Webhook_Integration.md
│   ├── Ticket_Generation_and_Cryptographic_Verification.md
│   ├── index.js
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

Generated test results, private security audit scripts, local environment files, and newly generated dependencies are excluded from version control.

Previously tracked dependency files may still exist in the repository.

---

## 8. Prerequisites

- Node.js 22.12 or later, preferably a supported LTS release.
- npm.
- MongoDB Community Server or MongoDB Atlas.
- Git.
- A modern web browser.

The December 1, 2026 backend testing environment used Node.js v24.19.0 and npm v11.17.0.

---

## 9. Environment Configuration

### Backend Configuration

Create a local `server/.env` file.

```env
PORT=8000
NODE_ENV=development

MONGODB_URI=mongodb://127.0.0.1:27017/eventmanager

JWT_SECRET=replace_with_a_unique_development_secret

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_email@example.com
SMTP_PASS=your_email_app_password
```

These values are configuration examples and do not represent working production credentials.

Verify the environment variable names against `server/lib/db.js`, `server/index.js`, and `server/utils/emailService.js` before starting the application.

Use a dedicated development database rather than an existing production database.

### Frontend Configuration

Create a local `client/.env` file if a custom backend configuration is required.

```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_MAINTENANCE_MODE=false
```

Verify the API URL configuration in `client/src/config/` and `client/src/Api/` before changing the default backend address.

### Configuration Security

- Never commit actual `.env` files.
- Use unique JWT secrets for each environment.
- Never expose SMTP passwords or database credentials.
- Remove hardcoded credential fallbacks before production deployment.
- Rotate any previously exposed credentials.

Credential sanitization and rotation require separate verification before release.

---

## 10. Installation & Execution

### Clone the Repository

```bash
git clone https://github.com/Aashish7710/EVENTMANAGER.git
cd EVENTMANAGER
```

### Backend Setup

From the repository root:

```bash
cd server
npm install
npm start
```

For development with automatic reload:

```bash
npm run dev
```

The configured backend port is normally `8000`.

Ensure MongoDB is running and the database configuration is correct before starting the backend.

### Frontend Setup

Open a separate terminal from the repository root:

```bash
cd client
npm install
npm run dev
```

Open the local URL displayed by Vite, normally:

```text
http://localhost:5173
```

### Frontend Production Build

```bash
cd client
npm run build
```

### Database Initialization

Configure a dedicated development MongoDB database before running the application.

Mongoose creates collections as records are inserted. Student accounts can be created through the registration workflow.

Administrative and club coordinator accounts require authorized initialization.

A complete reproducible seed-data and administrative account initialization procedure remains a release verification requirement.

Do not use real student records or production credentials as demonstration data.

---

## 11. API Overview

The following table summarizes the principal REST API interfaces documented in the project.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| POST | `/api/auth/register` | Register a student account |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/logout` | Clear authentication cookies |
| GET | `/api/auth/me` | Retrieve authenticated user profile |
| PUT | `/api/auth/profile/:id` | Update user profile |
| GET | `/api/events` | Retrieve event catalog |
| POST | `/api/events` | Create an event |
| GET | `/api/events/:slug` | Retrieve event details |
| POST | `/api/events/:eventId/register` | Register for an event |
| DELETE | `/api/events/:id` | Delete an event |
| GET | `/api/clubs` | Retrieve club directory |
| GET | `/api/admin/dashboard/stats` | Retrieve dashboard statistics |
| GET | `/api/admin/coordinators` | Retrieve coordinators |
| POST | `/api/admin/coordinators` | Create coordinator account |
| GET | `/api/admin/events/export` | Export participation data |

Refer to the corresponding router and middleware files for actual authentication and authorization requirements.

The payment and cryptographic ticket verification endpoints described in the technical design documents are proposed interfaces, not currently implemented APIs.

---

## 12. Automated Testing

Backend testing infrastructure uses an isolated MongoDB instance and a local Express application.

### Available Test Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run test:load` | Catalog performance and concurrent registration testing |
| `npm run test:sprint` | Sprint 4 and 5 feature verification |

### Running Tests on Windows PowerShell

From the repository root:

```powershell
cd server
npm install

$env:NODE_ENV = "test"
$env:JWT_SECRET = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()

npm run test:load
npm run test:sprint
```

Use a separate terminal for automated testing to avoid affecting the normal development environment.

Registration email delivery is disabled when `NODE_ENV` is set to `test`.

MongoDB Memory Server may require downloading a compatible MongoDB binary during its first execution.

### Testing Documentation

See [Backend Testing Guide](server/tests/README.md) for additional information.

### Verification Status

- Load testing script: executed successfully on December 1, 2026.
- Sprint 4–5 verification script: syntax validation completed; runtime re-verification pending.
- Local security audit: 18 scenarios executed.
- Complete release regression testing: pending final verification.

Successful script execution does not necessarily indicate that every tested business requirement passed.

---

## 13. Load Testing Results

**Execution Date:** December 1, 2026

**Environment:** Local Express server with an isolated MongoDB instance.

**Total Benchmark Requests:** 570, excluding setup requests.

### Event Catalog Performance

| Concurrency | Requests | HTTP Success | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 150 | 150/150 | 448.13 | 20.26 | 35.05 | 44.08 |
| 25 | 150 | 150/150 | 535.50 | 44.79 | 61.87 | 72.21 |
| 50 | 150 | 150/150 | 552.57 | 84.82 | 111.74 | 128.81 |

All 450 catalog read requests returned HTTP 200.

### Registration Concurrency Testing

| Scenario | Requests | Expected Registrations | Actual Registrations | Status |
| :--- | ---: | ---: | ---: | :--- |
| Sequential registration | 20 | 10 | 10 | PASS |
| Moderate concurrent registration | 30 | 15 | 30 | FAIL |
| High concurrent registration | 60 | 20 | 60 | FAIL |
| Concurrent duplicate registration | 10 | 1 | 10 | FAIL |

Sequential registration correctly registered 10 participants and waitlisted the remaining 10.

Concurrent testing identified overbooking, inconsistent registration counters, and duplicate registration defects.

All benchmark requests returned HTTP 200, but three registration scenarios failed their functional correctness criteria.

These results represent local benchmark observations and should not be interpreted as production deployment performance guarantees.

---

## 14. Security Audit Summary

A local security audit was executed on December 1, 2026.

| Classification | Scenarios |
| :--- | ---: |
| Total scenarios executed | 18 |
| Flagged potential vulnerabilities | 8 |
| Safe or protected classifications | 5 |
| HTTP 500 responses | 5 |

These results represent preliminary automated audit classifications.

Further validation is required to confirm individual findings, authentication setup, authorization behavior, and database state.

The audit harness used a replicated CORS configuration rather than directly importing the production application configuration.

Detailed security findings and reproduction scripts are maintained separately for authorized internal review.

The identified issues must not be considered resolved without implementation changes and successful retesting.

---

## 15. Technical Documentation

| Document | Description |
| :--- | :--- |
| [Backend Testing Guide](server/tests/README.md) | Testing environment and available verification commands |
| [Razorpay Payment & Webhook Integration](server/Razorpay_Webhook_Integration.md) | Current payment implementation boundary and proposed backend architecture |
| [Ticket Generation & Cryptographic Verification](server/Ticket_Generation_and_Cryptographic_Verification.md) | Proposed PDF ticket generation, signed token verification, and attendance integration |

These documents distinguish implemented functionality, placeholder components, proposed architecture, and deferred requirements.

Additional academic reports, test evidence, and sprint documentation are maintained in the end-semester submission package.

---

## 16. Known Limitations

### Concurrent Registration

Concurrent requests may result in overbooking, duplicate registrations, and inconsistent persisted counters.

Atomic database operations or transactions are required to address these defects.

### Payment Processing

The Razorpay frontend checkout flow exists, but backend order creation, payment verification, webhook processing, and financial reconciliation remain deferred.

### Ticketing & Attendance

PDF ticket generation, cryptographic verification, dynamic QR codes, and automated attendance recording are not implemented.

### Real-time Notifications

Frontend notification interfaces exist, but persistent server-side WebSocket communication remains incomplete.

### Security Hardening

Preliminary audit findings require validation, remediation, and retesting.

Environment configuration and previously exposed credential rotation must be verified before deployment.

### Release Reproducibility

Fresh installation, database initialization, configuration consistency, and full regression testing require final release verification.

---

## 17. Troubleshooting

| Issue | Recommended Action |
| :--- | :--- |
| MongoDB connection failure | Verify database availability and connection configuration |
| Backend port already in use | Stop the conflicting process or update the configured port |
| Frontend cannot reach backend | Verify backend startup, API URL, and CORS configuration |
| Authentication failure | Verify JWT configuration and cookie handling |
| Email delivery failure | Verify SMTP credentials and provider configuration |
| MongoDB Memory Server startup failure | Check binary download availability and platform compatibility |
| Unexpected test emails | Ensure `NODE_ENV=test` before executing test scripts |
| Dependency installation failure | Verify Node.js compatibility and reinstall dependencies |

Do not disable browser security or expose private credentials as a troubleshooting measure.

---

## 18. Future Improvements

- Atomic event registration and capacity management.
- Reliable duplicate registration prevention.
- Server-side Razorpay integration.
- Payment reconciliation and refund handling.
- Cryptographically signed PDF tickets.
- Dynamic QR-based attendance verification.
- Real-time WebSocket announcements.
- Automated certificate generation.
- Stronger input validation and authorization controls.
- Expanded automated regression testing.
- Continuous integration and reproducible deployment workflows.

---

## 19. Project Team

**Institute:** Motilal Nehru National Institute of Technology Allahabad

**Course:** Software Engineering and Project Management

**Section:** A

**Group:** 04

| Team Member | Registration Number | Major Contribution Areas |
| :--- | :--- | :--- |
| Abhijeet Patel | 20243006 | Event management frontend, event discovery and filtering, backend testing infrastructure, sprint verification, load testing, local security auditing, and technical documentation |
| Adarsh Kumar | 20243010 | Authentication frontend, club management interfaces, and administrative frontend workflows |
| Aashish | 20243004 | Backend architecture, REST APIs, database models, authentication, registration workflows, and administrative services |

Individual contributions are supported by repository commit history and academic project documentation.

Repository: [EVENTMANAGER on GitHub](https://github.com/Aashish7710/EVENTMANAGER)

Contribution History: [GitHub Contributors](https://github.com/Aashish7710/EVENTMANAGER/graphs/contributors)

---

## 20. Development Guidelines

1. Create a separate branch for each feature or improvement.
2. Follow consistent JavaScript and React development practices.
3. Use meaningful commit messages.
4. Test changes locally before opening a pull request.
5. Do not commit environment files, private credentials, or sensitive audit evidence.
6. Document implementation limitations and unresolved defects.
7. Distinguish proposed functionality from completed and verified implementation.

Example:

```bash
git checkout -b feature/event-improvement
```

---

## 21. Acknowledgements

EVENTMANAGER was developed as an academic group project under the Software Engineering and Project Management course.

The project uses open-source frameworks and libraries, including React, Express.js, MongoDB, Mongoose, Vite, Tailwind CSS, and other dependencies listed in the package manifests.

Generative AI tools, including Antigravity and ChatGPT, assisted with documentation, code review, testing infrastructure, debugging guidance, and technical design refinement.

AI-assisted outputs were reviewed and adapted by team members. Executed tests, repository history, and available verification evidence are used to distinguish confirmed results from proposed work.

Detailed AI usage disclosure is included in the academic submission report.

---

## 22. License

The backend package specifies the ISC license in `server/package.json`.

This project was developed for academic purposes.