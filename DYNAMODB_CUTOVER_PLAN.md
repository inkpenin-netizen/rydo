# PostgreSQL removal: DynamoDB cutover checklist

## Current state

Update on 19 December 2026: a complete model compatibility datastore and renewable worker leases are now implemented behind `DATASTORE=dynamodb`. See `DYNAMODB_RUNTIME_CUTOVER.md` for the verified import procedure, limitations and exact switch settings. Local DynamoDB integration tests pass. Live AWS copying and the running provider switch have not been performed; the notes below record the original migration baseline and remaining production gates.

`Rydo_App` exists in AWS account `542672133448`, region `ap-south-1`. A first snapshot of all 27 application models (221 rows) was copied and row counts reconciled on 18 December 2026 using `backend/scripts/snapshot-postgres-to-dynamo.mjs --execute`. Binary document and photo fields were copied to private S3 keys under `migration-private/`. **This is a snapshot, not live replication.** The running backend still uses PostgreSQL through Prisma. Setting a DynamoDB table name in `.env` or deleting `DATABASE_URL` today will stop the API and workers. Do not retire the PostgreSQL database until the cutover checks below pass.

## Scope of the rewrite

The Prisma schema has 27 models. Backend code uses the database across admin accounts and sessions, RBAC, captain accounts and wallets, KYC documents, notifications, demo records, partner bookings, tracking and photos. The code also uses relational joins, unique constraints, ordered queries, transactions, row locks and PostgreSQL advisory locks. DynamoDB has different query and transaction rules; it cannot run these Prisma calls as they stand.

The `Rydo_App` table has string `PK` and `SK` keys and on-demand billing. Each access pattern needs a deliberate key/index design. Examples:

A read-only check of the current database succeeded on 18 December 2026. The application has 27 model tables; the largest measured table is `CaptainDocument` (about 3.5 MB including indexes), followed by `DeliveryPhoto` and `DeliveryOrder`. This is a small data set, but the application code still has to be rewritten before the data can be used safely in DynamoDB. Supabase's internal authentication/storage tables are outside the application's 27-model scope and must not be blindly copied.

| Workflow | Required DynamoDB access pattern |
| --- | --- |
| Login | Unique email/phone/Firebase UID lookup; session and token lookup; atomic failed-attempt updates. |
| Rider dispatch | Pending orders by environment and deadline; available riders by area; atomic single-rider acceptance and active-order uniqueness. |
| Pickup/delivery | Conditional status/version transitions, fresh-location validation, photos, idempotent wallet credit. |
| Partner API | Unique `(environment, externalOrderId)` and quote usage; event order and retries. |
| Notifications | Due campaigns, recipients, submissions, ordered retry queue and single-worker coordination. |
| Admin | Filtered and paginated lists, audit logs, role permissions and counters. |

Admin authentication currently performs email lookup, password failure increments and timed lockout, session creation, one-time refresh-token rotation, logout-all, password change, RBAC joins, admin listing, and the last-active-super-admin invariant in `backend/src/app.ts`. These operations must be migrated together. In particular, refresh rotation needs a conditional write and super-admin deactivation needs an atomic invariant; replacing only the login read would split identity state between databases.

Records with binary content (`CaptainDocument.content`, `DeliveryPhoto.content`) and potentially large JSON must move to private S3 objects: DynamoDB items have a size limit. Public notification artwork and splash video use the private media bucket through the backend's limited public media route. The S3 bucket has now been created.

## Safe implementation order

1. Configure backend IAM access to the new S3 bucket; test private object access and the limited public media route separately.
2. Design DynamoDB keys and secondary indexes from all existing API queries. Establish conditional writes and transaction boundaries for financial and delivery state changes. Avoid table scans in live request paths.
3. Replace each Prisma-backed service behind a repository interface, beginning with auth/config, then captain/order workflow, then notifications, admin and partner webhooks. Replace PostgreSQL worker locks with DynamoDB conditional leases.
4. Build a repeatable data migration for every model. Export from PostgreSQL, copy binary objects to S3, import to DynamoDB, and verify counts, IDs, relationships and media checksums. Do not copy active credentials into logs.
5. Run the full backend test suite against DynamoDB Local or isolated AWS test tables. Test concurrency: two riders accepting one order, duplicate webhook/booking, exactly-once wallet credit, session refresh, retries and restart recovery.
6. Pause writes, perform final sync and reconciliation, switch API and both workers together, and keep the PostgreSQL backup available for rollback. Remove Prisma, `pg` and `DATABASE_URL` only after the app and workers operate entirely on DynamoDB.

## Cutover gates still open

Runtime IAM role policy: `backend/aws-runtime-policy.json` restricts access to the Rydo DynamoDB table and S3 bucket. The existing backend URL is on Render. For a Pro or higher Render workspace, use Render's AWS OIDC integration to attach the role to the service via `AWS_ROLE_ARN`; Render provides `AWS_WEB_IDENTITY_TOKEN_FILE` automatically. See https://render.com/docs/oidc. A regular EC2 instance profile cannot be attached to a Render web service. Once the role is active, run `npm run verify:aws-runtime` inside the backend service; this writes, reads and deletes one temporary item/object. This local workspace currently has no AWS credential provider, so the command fails with `CredentialsProviderError` here.

For a Render free web service without Shell/SSH, set `AWS_RUNTIME_CHECK_ON_START=true` in the backend service environment and deploy this code. Startup performs the same temporary S3 and DynamoDB read/write/delete check. The Render log `AWS S3 and DynamoDB read/write verified` confirms runtime access; `AWS S3 or DynamoDB runtime check failed (...)` stops startup. Do not share credential values or full environment dumps. This verifies access only; PostgreSQL remains the application datastore until the cutover gates below pass.

`npm run migrate:aws-settings` inventories the existing DynamoDB snapshot without writing. After the final PostgreSQL snapshot and media checks, `npm run migrate:aws-settings -- --execute` copies splash metadata/videos, delivery pricing and dispatch settings into their live DynamoDB keys, rejecting conflicts. Do not enable the feature flags until this command and runtime verification pass.

On Windows, `cd backend && npm run test:compiled` runs the backend suite without the `tsx` OS-user lookup failure observed in this workspace. On 18 December 2026 it reported 35 tests: 32 pass, 0 fail, 3 PostgreSQL integration tests skipped because no isolated `TEST_DATABASE_URL` was configured. These tests do not validate a DynamoDB cutover; add equivalent AWS datastore and concurrency integration tests before switching.

The splash metadata service now has a DynamoDB implementation (`backend/src/app-content/store.ts`) with atomic video/audit and publish/audit writes. It is gated by `AWS_SPLASH_STORAGE_ENABLED=false` because existing splash metadata and its video URLs must be migrated and checked first. The rest of the backend still uses PostgreSQL. Do not enable this flag as a substitute for the complete cutover.

Delivery pricing and dispatch settings have a DynamoDB implementation with conditional pricing version updates and atomic audit writes. `AWS_DELIVERY_SETTINGS_ENABLED=false` until current settings have been copied and checked. Quotes, rider radius checks and the admin delivery settings endpoint use it when enabled; orders and riders still use PostgreSQL.

Delivery bridge replay nonces now have a DynamoDB conditional-write implementation. `AWS_BRIDGE_NONCE_ENABLED=false` until the backend has verified DynamoDB runtime credentials. The old PostgreSQL nonce path remains the active fallback. A nonce expires logically after 120 seconds; DynamoDB TTL cleanup should be enabled for the `expiresAtEpoch` attribute before production use to prevent indefinite storage growth.

Run `cd backend && npm run verify:aws-cutover` before deleting PostgreSQL. As of 18 December 2026 it fails with 43 direct PostgreSQL/Prisma references across runtime source. This is an intentionally failing release gate; a passing build alone does not establish AWS-only storage. The repository audit also found about 291 database operation sites across 24 runtime files. The current backend has no DynamoDB runtime repository, so do not delete `DATABASE_URL` yet.

- Hosted IAM credentials and public media deployment. Private document/photo objects were copied into S3 in the first snapshot; their production read paths still need implementation.
- DynamoDB repository implementation and secondary indexes.
- Replacement of Prisma queries/transactions across all 27 models. The first data snapshot is present in AWS, but later PostgreSQL writes need a final sync.
- Full DynamoDB integration and concurrency tests.
- Production data copy and final reconciliation.

This is a database-engine migration, not a connection-string change. The active PostgreSQL URL remains necessary until these gates are closed.
