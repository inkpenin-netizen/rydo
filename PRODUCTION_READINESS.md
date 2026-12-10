# Captain app readiness review

## Pickus administration work

The local admin can now run an isolated, populated demo of the broader operational modules. See [demo admin guide](DEMO_ADMIN.md). Demo records and simulated actions do not resolve real integration or production launch blockers.

A separate PostgreSQL-backed admin foundation and notification campaign implementation now exists in `backend` and `admin/admin-frontend`. This does not replace the Captain JSON API or resolve its launch blockers. Firebase, image storage and mobile integration remain pending. See [implementation status](IMPLEMENTATION_REPORT.md) and [implementation plan](IMPLEMENTATION_PLAN.md) for verified functionality and remaining scope.

The Captain app is a working UI prototype with a local Express API. It is **not ready for production deployment**. The API deliberately refuses to start with `NODE_ENV=production` until the service integrations and data protections below exist.

## Verified locally

- Flutter analysis and widget tests pass, including onboarding, all 24 module routes, and Google Maps destination validation.
- Express API tests pass for sign-in, authorization, the full delivery transition sequence, earnings, captain data isolation, simultaneous acceptance, support tickets, and incident reports.
- A web release build compiles from the Captain project. Release builds without `CAPTAIN_API_URL` open in demo mode; connecting a release build to an API requires an HTTPS URL.
- The API correctly refuses to start with `NODE_ENV=production`.
- An Android release APK builds locally with Flutter configured to use the JDK bundled with Android Studio (`flutter config --jdk-dir=D:/Androidstudio/jbr`). This verifies compilation, not production signing or device behavior.

## Launch blockers

| Area | Current state | Required before launch |
| --- | --- | --- |
| Sign-in | Development OTP is returned by the API; no SMS sender. Basic rate limits and seven-day sessions exist. | SMS provider, persistent OTP challenges, production abuse controls and session operations |
| Delivery proof | API accepts a `proofType` value without verifying a customer OTP or signature | Customer-issued proof, verification, audit trail, dispute handling |
| Orders | A sample order is created in the local JSON store. Order details and delivery success use accepted-order data; several other screens still show sample details. | Medical store and customer order creation, assignment, live data across every screen |
| Storage | Single-process JSON file contains captain details and KYC IDs | Transactional database, encryption, backups, migrations, retention policy |
| KYC | IDs are stored as plain metadata; no review or file verification | Secure document upload, reviewer workflow, status enforcement |
| Navigation | Pickup and delivery can open Google Maps directions from an accepted order. The sample customer has no precise address; no in-app tracking exists. | Accurate coordinates or addresses on every order, location permission and tracking workflow |
| Earnings and payouts | Earnings, history and wallet balance load API data; the balance is derived from delivered order fees, and no payouts exist. | Ledger, reconciled wallet, payout provider, tax/accounting rules |
| Safety | SOS button has no emergency dispatch | Emergency contacts, escalation service, real-world operating procedure |
| Support and notifications | Tickets can be stored; delivery and notification services are absent | Support operations, push notifications, escalation and monitoring |
| Profile and account controls | Name, email, city, photo, notification preference, and development account deletion work. Photos live in the JSON store; deletion unlinks completed orders. | Secure media storage, data retention and export process, account recovery, operator-reviewed privacy policy and disclaimer |
| Release | No production configuration or deployment pipeline | HTTPS endpoint, secrets, observability, mobile signing, device testing, release gates |

## Current development setup

Run `npm install && npm start` in `server/captain`, then run the Flutter app with `--dart-define=CAPTAIN_API_URL=<development API URL>`. Without that define, the Flutter app runs in demo mode with sample data. See the Captain and API READMEs for details.
