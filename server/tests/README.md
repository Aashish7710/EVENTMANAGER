# Backend Testing

## Setup

Run npm install inside the server directory.

## Test Commands

- npm run test:load
- npm run test:sprint

## Testing Environment

Tests use an isolated MongoDB instance and a local Express server.
Registration email delivery is disabled in test mode.

## Verification Status

- Sprint 4 and 5 verification: syntax validated, runtime verification pending.
- Load testing: 570 benchmark requests executed.
- Catalog read testing: 450 of 450 successful requests.
- Concurrency testing: defects identified and remediation pending.
- Security audit: 18 scenarios executed locally.

Detailed security findings are maintained separately for internal review.
Generated test results are excluded from version control.
