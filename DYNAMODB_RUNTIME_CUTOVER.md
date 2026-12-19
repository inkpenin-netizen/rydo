# Full application datastore cutover

## Implemented and tested locally

`DATASTORE=dynamodb` selects the new document datastore for every generated application model. It preserves the existing service interfaces, relations, defaults, uniqueness checks, audit immutability and transaction behavior. It does not construct a PostgreSQL connection in DynamoDB mode and `DATABASE_URL` is optional in that mode.

The physical table uses `PK=MODEL#CaptainAccount`, `PK=MODEL#DeliveryOrder`, and corresponding model partitions for all 27 models. `SK=ID#...` identifies each record. These are live keys, distinct from the old `SNAPSHOT#...` inventory. Large JSON and binary document/photo fields use immutable private S3 objects referenced from their DynamoDB records, with checksum verification when read.

Existing lock-only service calls are recognized by the compatibility layer; SQL is never sent to a database in DynamoDB mode. Unknown SQL is rejected. API transactions use a fenced datastore lease plus conditional DynamoDB transaction commit. Delivery and notification workers use separate renewable DynamoDB leases in this mode. All processes must use the same table/provider. Legacy partial migration flags must remain false.

The local tests use the official DynamoDB Local emulator. Integration tests use private S3 stand-ins rather than a live AWS bucket. These results do not prove live IAM access, the existing bucket's settings or production performance.

## Live cutover procedure

1. Configure rotated AWS credentials through a local AWS profile or a backend runtime role/environment. Do not send secrets in chat. Set AWS_REGION, AWS_DYNAMODB_TABLE and AWS_S3_BUCKET. The table must have string PK and SK keys. Existing snapshot keys can remain; the new MODEL partitions must be empty.
2. Back up the PostgreSQL source and arrange a maintenance window. Pause API writes and stop both workers. Keep clients in maintenance until all processes are switched and smoke checks finish.
3. From backend, run `npm.cmd run migrate:dynamodb` for a read-only source inventory. This prints counts only.
4. With writes paused, run `npm.cmd run migrate:dynamodb -- --execute --writes-paused`. This takes a consistent source snapshot, copies all 27 models into live MODEL keys, uploads private content to S3 and reconciles destination counts and record checksums. Only a verified import marks SYSTEM#DATASTORE / STATE as ready. The startup gate rejects an absent/incomplete state. Existing live data or an earlier import marker is rejected; investigate a failed import or choose a fresh table rather than rerunning blindly.
5. Run `npm.cmd run verify:aws-runtime` with the runtime principal. It verifies S3 and DynamoDB permissions separately from data reconciliation.
6. On the API and BOTH workers, set DATASTORE=dynamodb and set AWS_SPLASH_STORAGE_ENABLED, AWS_DELIVERY_SETTINGS_ENABLED and AWS_BRIDGE_NONCE_ENABLED to false. Keep other app secrets/provider settings. Deploy/start all three processes with the same AWS configuration. DATABASE_URL is not required for these DynamoDB processes; retain its value securely for rollback and migration history.
7. Test admin login/refresh, captain login and KYC, actual private photo reads, competing acceptance, delivery, earnings/withdrawals, notifications, partner webhooks and worker restart recovery. Confirm new writes appear under MODEL keys and do not appear in PostgreSQL.
8. Take a verified AWS backup and test recovery. Retire PostgreSQL only after operational sign-off. Once DynamoDB accepts new writes, reverting to the stale PostgreSQL source requires reverse reconciliation; changing the flag alone would lose those new writes.

## Current limits and release gates

This compatibility datastore is designed for the current small application dataset. It queries model partitions and serializes units of work with a shared lease. It does not provide a high-throughput indexed access-pattern design. Load testing and dedicated indexes/repositories are required before increasing scale; monitor request latency and consumed capacity.

A single atomic unit permits up to 99 changed records plus its lease condition and enforces safe item/transaction size bounds. Oversized units fail before committing, rather than splitting financial or identity changes. Notification recipient creation is batched in groups of 50 and resumes idempotently after interruption. Large bulk account deletion/session revocation and other operations can still hit this limit and require dedicated bounded workflows before large-scale production.

S3 objects created before an aborted unit may remain unreferenced. Keep them private and apply a reviewed retention/garbage-collection policy; do not delete an object that may be referenced by a committed record or backup.

The PostgreSQL provider and schema tooling remain available for migration and rollback. The original verify:aws-cutover source-reference script therefore still fails; it is a strict package-removal gate, not a way to prove live data has moved. Do not bypass it by deleting imports or credentials before live verification.

## Current execution status

Implementation and isolated tests are available. The local environment has not had working live AWS credentials, so no live MODEL import, no production provider switch, and no PostgreSQL retirement have been performed. The existing running application must continue using PostgreSQL until the procedure above is completed.
