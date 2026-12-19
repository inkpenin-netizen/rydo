# Supabase to AWS migration

**Current target is complete PostgreSQL removal using DynamoDB.** Follow [DYNAMODB_CUTOVER_PLAN.md](DYNAMODB_CUTOVER_PLAN.md) for that work. The RDS steps below describe a PostgreSQL-compatible alternative and are not the selected cutover path.

The backend now writes new notification images and splash videos to Amazon S3. Its PostgreSQL code still uses `DATABASE_URL`; it does **not** use DynamoDB. A standard PostgreSQL RDS instance can host the existing schema without an ORM rewrite. **A first 221-row snapshot has been copied into DynamoDB with binary content in private S3; the running app still points to Supabase PostgreSQL. Do not deploy the S3 code before configuring AWS media storage in the hosted environment.**

## Provisioning status (18 December 2026)

- AWS account `542672133448`, region `ap-south-1`: DynamoDB table `Rydo_App` is **ACTIVE**, on-demand billing, with string partition key `PK` and sort key `SK`. It is empty and is not connected to the app.
- S3 bucket `rydo-media-542672133448-ap-south-1`: **created**, with public access blocked, server-side encryption and versioning. Upload/read-back and the backend public media route (including range requests and private-prefix rejection) were verified locally. The provisioning script is `backend/scripts/create-aws-resources.mjs`. The hosted backend still needs runtime object permissions and environment variables.
- “All data in DynamoDB” requires redesigning the Prisma/PostgreSQL data layer, query patterns, transactions, migrations, and worker locks. Creating a table does not migrate the existing relational data. If the goal is simply to leave Supabase, RDS PostgreSQL is the compatible AWS target for the current application.

## AWS resources to create

1. Create an **RDS for PostgreSQL** instance in the chosen AWS region if retaining the existing application data layer. Use a private network path from the backend if hosting on AWS. If the backend remains on Render, provide a secure network path to RDS and allow only the backend's outbound addresses. Require TLS for connections.
2. Create a private **S3 bucket** for public app artwork (`notification-media/` JPG files and `splash-videos/` MP4 files). Do not use public object ACLs.
3. Serve public notification images and splash videos through the backend's `/api/public/media/` endpoint. It reads those two prefixes from the private S3 bucket; other object keys are not exposed. Use the backend's HTTPS URL plus `/api/public/media` as `AWS_PUBLIC_MEDIA_BASE_URL`. Keep private delivery photos and documents outside the public media endpoint.
4. Give the backend an IAM role with `s3:PutObject` and `s3:DeleteObject` on only those two prefixes. For local development, use an AWS profile or temporary credentials. The AWS SDK default credential chain reads these automatically.

## Backend environment for cutover

```dotenv
DATABASE_URL=postgresql://<user>:<password>@<rds-endpoint>:5432/<database>?sslmode=require
AWS_REGION=<bucket-region>
AWS_S3_BUCKET=<bucket-name>
AWS_PUBLIC_MEDIA_BASE_URL=https://<backend-domain>/api/public/media
```

Set these in the hosted backend and notification/delivery workers. Do not place AWS credentials in the frontend, repository, or `.env.example`. When running outside AWS, supply credentials through a secure environment/credential provider. The backend needs `s3:GetObject`, `s3:PutObject`, and `s3:DeleteObject` on the two public media prefixes. `AWS_PUBLIC_MEDIA_BASE_URL` must serve objects at `/<storagePath>`; verify both image and video URLs over HTTPS. Keep the existing Firebase configuration for push notifications; it is unrelated to Supabase.

## Data migration and cutover order

1. Back up the current Supabase PostgreSQL database and record row counts for key tables. Use PostgreSQL `pg_dump`/`pg_restore` with credentials supplied through secure local environment or password files, never in shell history or committed scripts.
2. Restore into RDS, run `npm run db:migrate`, and compare row counts and representative records. Check the captain app, admin login, orders, notification jobs, and partner delivery data against RDS in a staging deployment.
3. Copy existing objects from the Supabase media bucket to S3 under their existing `storagePath` values. Verify content type, byte size, and public backend media GET for sample JPG and MP4 objects. Existing database `url` fields still point to Supabase; update them to `AWS_PUBLIC_MEDIA_BASE_URL + '/' + storagePath` **only after** each object is verified in S3. Include `NotificationMedia` and `SplashVideo` rows and any historical campaign references that store a URL directly.
4. Pause writes briefly, take a final database backup/delta, sync the latest rows and media, and then switch backend and workers together to the RDS `DATABASE_URL` and S3 variables. Check that image/video upload, cleanup on failed database writes, media playback, push notification images, and the delivery worker work end to end.
5. Keep the Supabase project and backup available until the AWS deployment and historical links are verified. Only then plan retirement and credential rotation.

## Current implementation boundary

- S3 upload, rollback deletion and read-only public media serving are implemented. The S3 bucket exists and remains private. No RDS instance was created.
- Existing database rows and old media are **not** automatically migrated. Updating `DATABASE_URL` alone would point at an empty database.
- Until `AWS_REGION`, `AWS_S3_BUCKET`, and `AWS_PUBLIC_MEDIA_BASE_URL` are configured, new media uploads return HTTP 503. Existing rows may still contain Supabase URLs until the copy and URL update are completed.
