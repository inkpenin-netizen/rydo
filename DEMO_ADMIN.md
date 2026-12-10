# Pickus full admin demonstration

The local admin now opens a populated, interactive **demo workspace**. Sign in at `http://localhost:3000/login` with the existing local account. The live administration and notification backend remain separate.

## Available screens

- Dashboard: populated KPI cards, all operational metrics, order/revenue/earnings charts, outcome distribution, city demand, recent orders, fleet overview and attention queues. Date, city, shop and captain filters drive record-derived analytics.
- Captains: directory, filters, sorting, pagination, create/edit profiles, availability/suspension controls, KYC samples, vehicle, delivery history, earnings, masked bank/payout information, performance and activity.
- KYC: review, approve, reject and request resubmission using explicitly fictional documents. Approval requires mandatory samples. Existing uploaded documents are never used.
- Shops and zones: create/edit, operating details, coordinates and activation controls.
- Orders and dispatch: create requests, assign active shops and eligible captains, progress preparation/pickup/delivery, verify fictional custody, cancel only at eligible stages, and handle failed delivery/return workflows. The demo verification code is `123456`.
- Tracking: schematic fleet map, captain selection, current assignments, route illustration, pan/zoom/fullscreen, sample service boundary, stale stored-location indicators and optional simulated movement. It is not Google Maps or live GPS.
- Finance: pricing editor/calculator with integer-paise totals, immutable existing order fee snapshots, earning adjustments, payment/refund reconciliation, COD submissions, settlement approval/simulated processing, and incentives.
- Communication: fictional campaign create/edit/send/schedule/cancel, support assignment/replies/escalation/resolution, and SOS acknowledgement/responder/resolution. These actions never send messages or dispatch emergency services.
- Analytics and reports: trends, peak hours, delivery efficiency, captain/shop performance, CSV downloads and browser Print/PDF export.
- Administration: actual existing admin/role/security controls, demo dashboard card visibility, app configuration publication/rollback, legal drafts/versions, integration health simulation, activity history, system health and editable sandbox settings.
- Shared controls: grouped/collapsible sidebar, mobile navigation, global record search, alert/account dropdowns, record detail pages, internal notes and CSV export.

## Data and persistence

The initial dataset contains **480 orders, 36 captains, 12 shops and related records** across Chennai, Coimbatore and Madurai. Orders span roughly 60 days; choose “Last 60 days” to include the entire initial history. Default charts show 30 days. Totals and charts derive from the same records rather than unrelated hardcoded counters.

Changes persist in the PostgreSQL `DemoWorkspace` sandbox row and survive page refreshes and server restarts. Mutations use a row lock, preventing concurrent demo dispatch from double-booking a captain. The real `AuditLog` records that a sandbox action occurred. A failed transaction restores the previous workspace.

“Reset demo” requires typing `RESET DEMO`. It replaces fictional operational records and demo changes only; real administrator accounts, roles, sessions and live campaigns are untouched. New fictional identities use `example.test` email addresses and intentionally non-dialable phone labels.

## Enable or disable

In `backend/.env`, set `DEMO_MODE=true` and restart the API. Set it to `false` to return to the original administration overview and hide sandbox data. Demo mode defaults off in `.env.example` and the API refuses to start with both `DEMO_MODE=true` and `NODE_ENV=production`.

Migration `202612090003_demo_workspace` adds the isolated JSONB table. This compact persistence model is deliberate for a demo; it is not the normalized production domain database. The `demo.view` and `demo.manage` permissions grant sandbox-wide read/write access. Production per-module/regional permissions remain separate work.

The root dashboard requires `demo.view` while demo mode is enabled. Existing Super Admins automatically receive the supported permissions; restricted roles can be edited through the existing permission matrix.

## Boundaries

This is a broad functional demonstration, **not a finished production medical-delivery system**. Real Firebase/APNs, Google Maps/GPS/ETA, payment/payout/SMS/KYC providers, third-party order ingestion and mobile-app synchronization remain pending. Demo scheduling records dates for exploration and supports manual simulated sending; it does not run a real recurring scheduler. Cloud media uploads remain in the separately configured live campaign manager, accessible from the account menu. No real identity images are included.

CSV and browser Print/PDF exports are available; native XLSX export is not implemented. The map uses fictional geometry; zone polygon drawing is not implemented. Real financial reconciliation, regional authorization, compliance review, retention, MFA/recovery and provider/device tests remain required for launch. Refer to the original implementation report for production gaps.

## Verification

- Backend and Next.js builds/type checking.
- 16 backend tests, including the PostgreSQL suites, cover custody/eligibility, duplicate credit prevention, KYC gates, return/finance transitions, analytics consistency, pricing snapshots, production demo lockout, transaction rollback and concurrent dispatch.
- Chrome demo E2E exercises all sandbox routes, dashboard charts, global search, profile history, pricing, persistent support replies, CSV download and 390px navigation/overflow. A separate browser suite checks the original live admin workflows.
- Screenshot artifacts are generated in ignored `backend/test-results`.

Run database tests only against a migrated, disposable `TEST_DATABASE_URL` ending in `_test`; the original database suite resets fixture tables. Run `npm run test:e2e:demo` from `backend` after building both projects. Browser test servers use ports 3000 and 4100, so stop the local admin servers before running them, then restart afterward.
