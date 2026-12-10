# Pickus implementation report — 9 December 2026

## Subsequent demo expansion — 10 December 2026

At the user's request, a populated, persistent sandbox now demonstrates the broader admin experience with fictional data. See [demo guide](DEMO_ADMIN.md) for modules, workflow controls, test coverage and explicit simulation boundaries. This changes the local demo experience; the production gaps documented below still apply to real operations.

## Overall status

**Partial implementation. The complete requested platform is not finished and is not production-ready.** This delivery establishes a working PostgreSQL-backed administration system and a substantial notification campaign implementation. Existing Captain Flutter files and the legacy API were preserved.

The original admin directory contained only `.gitkeep`. The existing API uses Express JavaScript, JSON persistence and a limited lowercase delivery state machine. It was not safe to expose those records as production administration data or silently migrate identities.

## Implemented and verified

- Next.js App Router administration frontend with strict TypeScript, Tailwind, TanStack Query/Table, React Hook Form, permission-aware navigation, responsive layout, accessible forms, pending/error/empty states and error boundaries.
- Express TypeScript API, Prisma 7 PostgreSQL schema, two SQL migrations, database constraints and indexes.
- Deployment-only first Super Admin bootstrap, bcrypt password hashing, signed access tokens, HTTP-only cookies, persistent failed-login lockout counters, IP request limits, transactionally rotated refresh sessions, logout/all-device logout and password change with session revocation.
- Super Admin creation of administrator accounts, account activation/deactivation and role assignment, custom role permission matrix, backend permission enforcement, password reauthentication for account-access changes, and a row-lock-protected last-active-Super-Admin invariant.
- Actual administration counts, integration-pending status, administrator search and server pagination, audit history, session history and password controls.
- Append-only database audit trigger and audit records for supported security/campaign operations.
- Campaign draft create/read/edit, category/application/audience validation, consent-aware account and device estimates, independent approval, cancellation and analytics APIs/UI.
- Two-column campaign editor with Android/iOS/in-app illustrative previews, expanded preview, image selection/removal, upload progress and reusable media selector.
- Firebase/Redis send and scheduling gates. No actual send succeeds while integrations are disabled. UTC persistence and explicit Asia/Kolkata display/input conversion.
- Tested notification processor with persistent inbox creation, per-device idempotency constraints, provider acceptance/failure distinction, opt-out enforcement, invalid-token cleanup and conservative UNKNOWN handling after interruption.
- OpenAPI contract at `/openapi.json`, environment examples, deployment/bootstrap/provisioning commands and setup documentation.

## Implemented but requiring external verification

- BullMQ/Redis worker polling persisted schedules, controlled retries and explicit transient-failure retry API. Redis execution/recovery has not been exercised locally.
- Firebase Admin SDK integration with application-default credentials, Android/APNs payload configuration and device token register/refresh/unregister APIs. No Firebase project credentials exist; real provider submissions are untested.
- Firebase Storage media adapter with validated raster decode, pixel and file limits, metadata removal, center cropping and compression below 1 MB. Cloud IAM, real uploads, download URLs and iOS rendering require configured services and device tests.
- Firebase-authenticated inbox, consent, read/all-read and idempotent open/click APIs. The mobile client and Firebase identity migration are not connected yet.
- Explicit deployment-only legacy-to-Firebase identity provisioning. This requires a real Firebase user and has not run with credentials.
- Dockerfiles and PostgreSQL/Redis Compose infrastructure definitions. Docker was unavailable; container execution is unverified.

## Pending requested modules

| Area | Remaining work |
| --- | --- |
| Authentication and RBAC | MFA, secure recovery/reset workflow and pages, forced initial-password change, device/session revocation by Super Admin, refresh-family replay policy, regional/resource access, dashboard/sidebar preferences, full default operational roles, approval policy configuration, distributed IP limits |
| Captain and KYC | PostgreSQL migration of current identities, full directory/profile/vehicle/documents, private secure storage and signed previews, review/resubmission/expiry, authorized KYC-provider adapter, assignment eligibility |
| Medical shops | Shop/staff accounts, licence verification, operating hours/holidays, pickup coordinates, acceptance and preparation workflows |
| Orders and third-party API | Provider adapter/mock contract, webhook signatures, persistent idempotency, normalized items/packages/order state machine and status synchronization |
| Dispatch and deliveries | Transactional eligible assignment, timeout/reassignment, atomic acceptance against PostgreSQL, pickup/delivery proof verification, custody, failed-delivery/returns workflows and mobile migration |
| Maps and live tracking | Google Maps keys/SDKs, permitted GPS collection, authenticated Socket.IO updates, routes/ETA/history, stale-location indicators and map-based service zones |
| Finance | Versioned pricing/calculator, integer-money snapshots, immutable ledger, earnings adjustments, COD, payouts/settlements/approvals and provider reconciliation |
| Communications | Real FCM/APNs/device validation, Captain/Medical Firebase authentication and notification handling, inbox UI/deep links, iOS Notification Service Extension, SMS/email providers |
| Notification enhancements | Recurring schedules, scheduled editing/rescheduling, test-send isolation, templates, new/expiry/performance targeting, recipient picker UI, individual-send permission path, configurable approval requirements, interactive crop controls, full media-library management/pagination, per-campaign report export and confirmed-device telemetry where available |
| Operations and content | Support conversations, SOS dispatch/escalation, incentives/flags, app configuration/version publication, legal review/publication/consent, reports/exports, system health/integration monitoring, operational dashboard charts and global search |
| Release | Full security/privacy review, tested backup/restore, observability, retention/export/deletion, provider secrets and least-privilege IAM/DB roles, HTTPS, CI/CD, mobile signing and production device tests |

Only implemented routes appear as functional navigation. This avoids presenting sample operational pages as completed modules.

## Database migrations

1. `backend/prisma/migrations/202612090001_initial/migration.sql`: Admin, Role, AdminRole, Session, AuditLog, explicit MobileAccount identity directory, DeviceToken, NotificationMedia, NotificationCampaign, InAppNotification and NotificationSubmission, enums/indexes/relations/unique constraints.
2. `backend/prisma/migrations/202612090002_integrity/migration.sql`: append-only audit protection and application/platform/media/schedule integrity checks.

Both applied successfully to a dedicated local PostgreSQL 18 test database. No existing application database was modified. The isolated test cluster is stored in ignored `backend/.test-postgres`; it is not application configuration or production data. The test server was stopped after verification.

## API inventory

Base: `/api`. See `/openapi.json` for request details.

- Authentication: `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`; `GET /auth/me`, `/auth/sessions`.
- Administration: `GET /dashboard`, `/permissions`, `/audit`; `GET/POST /admins`, `PATCH /admins/:id`; `GET/POST /roles`, `PATCH /roles/:id`.
- Campaigns: `GET/POST /admin/notifications`, `GET /admin/notifications/summary`, `POST /admin/notifications/preview-audience`, `GET/PATCH /admin/notifications/:id`; `POST` actions `submit`, `approve`, `send`, `schedule`, `cancel`, `retry`; `GET /admin/notifications/:id/analytics`.
- Media: `GET /admin/media`, `POST /admin/notifications/upload-image`.
- Firebase mobile: `POST/DELETE /devices/register-token`, `PATCH /notifications/preferences`, `GET /captains/notifications`, `PATCH /captains/notifications/read-all`, `PATCH /captains/notifications/:id/read`, `POST /notifications/events`.
- Public infrastructure: `GET /health`, `GET /openapi.json`.

## Verification results

- Backend TypeScript build: passed.
- New backend tests: **9 passed, none skipped** with the isolated PostgreSQL database. Includes HTTP CSRF/auth guards, URL/audience validation, JWT/session checks, DB-backed authorization and campaign state checks, concurrent refresh compare-and-set, append-only audit protection, and notification processing using an explicit test-only provider.
- Existing Captain API tests: **9 passed**.
- Next.js production build/type checking: passed.
- Chrome browser E2E: **1 passed**, covering login, custom role creation, restricted admin creation, notification live preview/draft/submission/cancellation, 390px responsive navigation/overflow, logout and restricted-account access denial.
- Desktop and mobile notification screenshots generated and visually inspected. Screenshots are ignored test artifacts under `backend/test-results`.
- Dependency installation audits after compatible Effect/WebSocket overrides: **zero vulnerabilities** in each new project. Preserve these overrides and review them on upgrades.
- No actual FCM, cloud-storage, APNs, Google Maps, Redis recovery or mobile device test is claimed. Flutter tests were not rerun because Flutter source/dependencies were unchanged.

## Setup and deployment

Use `backend/README.md` for database migrations, secure bootstrap, Firebase/storage/Redis configuration, API contract and destructive-test-database precautions. Use `admin/admin-frontend/README.md` for frontend build and cookie/domain requirements. External integrations remain disabled as requested. Do not deploy this partial platform as a completed operational medical-delivery system.
