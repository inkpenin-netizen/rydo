# Captain app readiness review

The Captain app is a working UI prototype with a local Express API. It is **not ready for production deployment**. The API deliberately refuses to start with `NODE_ENV=production` until the service integrations and data protections below exist.

## Verified locally

- Flutter analysis and widget tests pass, including the four onboarding pages and navigation through all 24 modules.
- Express API tests pass for sign-in, authorization, order transitions, validation, data isolation, support tickets, and incident reports.
- A web build compiles from the Captain project. Release startup now requires an HTTPS `CAPTAIN_API_URL`.
- An Android build could not be verified in this environment because Java/JAVA_HOME is unavailable.

## Launch blockers

| Area | Current state | Required before launch |
| --- | --- | --- |
| Sign-in | Development OTP is returned by the API; no SMS sender | SMS provider, abuse controls, persistent OTP challenges, secure session lifecycle |
| Delivery proof | API accepts a `proofType` value without verifying a customer OTP or signature | Customer-issued proof, verification, audit trail, dispute handling |
| Orders | A sample order is created in the local JSON store; screens still contain sample details | Medical store and customer order creation, assignment, live order data across every screen |
| Storage | Single-process JSON file contains captain details and KYC IDs | Transactional database, encryption, backups, migrations, retention policy |
| KYC | IDs are stored as plain metadata; no review or file verification | Secure document upload, reviewer workflow, status enforcement |
| Navigation | Map artwork is a placeholder | Mapping provider, location permissions, route and tracking logic |
| Earnings and payouts | Calculated sample earnings; no payout provider | Ledger, reconciled wallet, payout provider, tax/accounting rules |
| Safety | SOS button has no emergency dispatch | Emergency contacts, escalation service, real-world operating procedure |
| Support and notifications | Tickets can be stored; delivery and notification services are absent | Support operations, push notifications, escalation and monitoring |
| Release | No production configuration or deployment pipeline | HTTPS endpoint, secrets, observability, mobile signing, device testing, release gates |

## Current development setup

Run `npm install && npm start` in `server/captain`, then run the Flutter app with `--dart-define=CAPTAIN_API_URL=<development API URL>`. Without that define, the Flutter app runs in demo mode with sample data. See the Captain and API READMEs for details.
