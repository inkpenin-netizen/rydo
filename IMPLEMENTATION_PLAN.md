# Pickus implementation plan

## Existing system and compatibility

The Captain Flutter app uses `server/captain`, an Express JavaScript development API with a single-process JSON store, bearer sessions and lowercase delivery states. The admin directory is empty. No production database, Redis, Firebase configuration, storage credentials or external order contract is present. Preserve the existing API and mobile routes while implementing a separate production service under `backend` and Next.js under `admin/admin-frontend`.

The new service is not a replacement for the Captain API until authentication, identity mapping, order-state migration and mobile contract tests pass. Never connect new admin records to the legacy JSON store by matching phone numbers implicitly.

## Ordered delivery

1. PostgreSQL/Prisma foundation, secure deployment bootstrap, admin login and rotating sessions, backend permissions, audit records, Next.js authenticated layout and admin/role management.
2. Captain and medical-shop identities, private document storage, KYC review and external-order adapter. External integrations remain disabled until configured.
3. Validated order state machine, transactional dispatch and acceptance, verifiable custody events, authenticated Socket.IO tracking and mobile migration.
4. Versioned integer-money pricing, immutable ledger, approval and idempotent settlements; no simulated payouts.
5. Notification campaigns and durable recipient records, Redis/BullMQ delivery, Firebase provider, media processing, mobile inbox, support, SOS, legal and versioned configuration.
6. Operational reports, audit UI, security review, integration and browser/device tests, backup/restore and deployment validation.

## Notification acceptance criteria

Persist campaign drafts, permissions, audience filters and schedules before queueing. Snapshot authorized recipients; create inbox entries even when push fails. Use unique campaign/recipient/device constraints. Retry only known retryable failures, invalidate rejected tokens, distinguish provider acceptance from device delivery/open events, and document the unavoidable ambiguity when an FCM request succeeds but the worker crashes before committing its result. Do not claim exactly-once external delivery.

Images require validated raster bytes, compression below provider limits, cloud object storage and device-retrievable HTTPS URLs. iOS image support requires a Notification Service Extension. Display Asia/Kolkata times and store UTC.

## Release gates

No production launch until PostgreSQL migrations, concurrency and authorization tests, Redis worker recovery, secrets, provider credentials, storage policies, HTTPS, signing, mobile permissions and device notification tests are verified. Development test results must not be described as production verification.
