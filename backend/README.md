# Pickus API

This is an **incomplete administration foundation**, separate from `server/captain`. Do not replace the existing mobile API with this service. See `../IMPLEMENTATION_PLAN.md` and `../IMPLEMENTATION_REPORT.md` for implemented and pending scope.

## Local setup

Requires Node 22.12+, PostgreSQL. The root `docker-compose.yml` supplies development PostgreSQL; set `POSTGRES_PASSWORD` before running `docker compose up -d`. Docker was not available in the implementation environment, so the container recipes are unverified.

1. Copy `.env.example` to `.env`, configure `DATABASE_URL`, a cryptographically random `JWT_SECRET`, and `ADMIN_ORIGIN`.
2. Run `npm ci`, `npm run db:generate`, `npm run db:migrate`, then `npm run build`.
3. Set `BOOTSTRAP_EMAIL` and `BOOTSTRAP_PASSWORD` (12–72 UTF-8 bytes). Run `npm run bootstrap` once. Remove these values afterward. Bootstrap refuses to run once any admin exists and uses a transaction advisory lock.
4. Start `npm run dev` or `npm start` after building. Default URL: `http://localhost:4100`.
5. Configure and start `../admin/admin-frontend` using its README.

No credentials or development users are seeded automatically. Only a Super Admin can create administrators or change access. Other roles can use assigned supported permissions. Newly created accounts should change their temporary password; forced first-login password rotation is still pending.

`GET /openapi.json` provides the implemented OpenAPI contract, suitable for importing into Swagger Editor/UI or an API client. No interactive Swagger UI is bundled.

## Firebase and notification delivery

Firebase and image storage are disabled by default, as requested. Draft preparation, approval, cancellation, audience preview and history use PostgreSQL without Firebase. Sending and scheduling return 503 until Firebase is configured. Empty audiences cannot be sent. Actual provider delivery has not been verified.

- Set `FIREBASE_PROJECT_ID`, `FIREBASE_ENABLED=true`, `REDIS_URL` and application-default credentials. Prefer workload identity; for local development point `GOOGLE_APPLICATION_CREDENTIALS` at a private service-account file outside the repository.
- For campaign images set `FIREBASE_STORAGE_BUCKET` and grant the backend least-privilege object write/read/delete access. Use a bucket dedicated to non-sensitive campaign art. Never upload KYC files to it. Uploaded images are decoded, metadata stripped, center-cropped to 1200×600 and JPEG-compressed under 1 MB. Random download-token URLs make these images device-accessible; these are not private document URLs. Storage access remains unverified until credentials exist.
- Set `NOTIFICATION_ALLOWED_HOSTS` to exact approved HTTPS hostnames for external actions. No arbitrary schemes, user-info URLs or custom ports are allowed.
- Start `npm run worker` after configuration. For a built deployment use `node dist/notifications/worker.js`. PostgreSQL schedules are the source of truth; a 15-second poll processes due campaigns directly. A dedicated PostgreSQL session holds advisory lock 601282 for the worker lifetime; only one worker runs at a time. Use a direct or session-pooler database connection, not transaction pooling. Explicit transient rejections retry up to three times per worker run with backoff; interrupted submissions remain UNKNOWN and are not automatically resent.
- Provision explicit Firebase identities using deployment-only `npm run provision-mobile`, with `MOBILE_FIREBASE_UID`, `MOBILE_APPLICATION` (`CAPTAIN` or `MEDICAL`), `MOBILE_EXTERNAL_ID`, and optional `MOBILE_CITY`/`MOBILE_ZONE`. The command checks that the Firebase user exists. It does not silently match legacy identities. Promotional opt-in defaults to false.
- The mobile client must authenticate with Firebase, register/refresh/unregister its FCM token, set consent, retrieve its inbox and report OPEN/CLICK events. Those client changes and legacy identity migration are **not implemented yet**.
- Every manual campaign currently requires approval by a different admin, and sending requires both send/schedule and bulk permissions. The approval workflow is stricter than the optional approval requested. There is no approval bypass for the sole initial Super Admin; create a second authorized reviewer.

The worker records provider acceptance, explicit failures and ambiguous submissions separately. Interrupted `SENDING` records become `UNKNOWN` and are not automatically resent. Explicit transient Firebase rejections retry up to three queue attempts. Terminal invalid tokens are disabled. Inbox entries exist independently of push success. Confirmed device-delivery telemetry is unavailable. `SENT` means processing completed, possibly with no registered devices; it never means read or device-delivered.

Retries of explicitly rejected transient submissions are supported by the API. Campaigns already processing cannot be cancelled. Large audience snapshotting, recurring schedules, test-send isolation and campaign templates require further work. Run only the documented worker; manually running the processor concurrently bypasses BullMQ’s job lock.

## Verification

`npm test` runs unit/HTTP tests; the database suite is skipped unless `TEST_DATABASE_URL` exists. It **truncates fixture tables** and refuses database names that do not end in `_test`. Use a dedicated disposable database, migrate it first, then run:

```powershell
$env:TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/pickus_admin_test'
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npm run db:migrate
npm test
npm run build
# Build the frontend first. E2E starts dedicated servers on 3000/4100.
npm run test:e2e
```

Browser tests use an installed Chrome channel. Database notification tests use an explicitly injected test provider; they do not claim actual Firebase delivery. The E2E database retains test audit evidence. Never use a production database for tests.

## Deployment and operations

### Captain approvals

Set `CAPTAIN_SERVICE_URL` to the Captain API origin and `CAPTAIN_ADMIN_KEY` to a random secret of at least 32 characters in this backend. Set the same `CAPTAIN_ADMIN_KEY` in the Captain service. Keep this key server-side. Production connections require HTTPS.

The Captain approvals page reads registrations directly from the Captain service. New and legacy accounts without an approval decision are pending. Administrators need `captains.view` to see the queue and `captains.approve` to review it. Super Admins receive both permissions automatically. Review reasons and reviewer IDs persist with the decision in the Captain store. Conflicting reviews return 409. Retrying the same decision is idempotent.

The mobile app can sign in and complete its profile while pending. Going online and accepting orders require approval enforced by the Captain API. Pulling down on the home screen refreshes approval status. Rejected accounts require operator follow-up. Existing Captain file-store and production deployment limitations still apply.

For the native Node.js web service on Render, use these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Build Command | `npm run build:render` |
| Start Command | `npm start` |

Set `DATABASE_URL` in the Render service environment so Prisma can load its configuration during the build. The build command installs dependencies from `package-lock.json`, generates the Prisma client, and compiles `dist/index.js` before the service starts.

The Dockerfile builds a non-root API image. Run migrations as a separate deployment job before starting API/worker replicas. Run bootstrap as a controlled one-time job. Build and host the frontend separately behind HTTPS using a same-site API domain, configure exact CORS origin, and inject runtime secrets through your platform. Do not expose PostgreSQL publicly.

Back up PostgreSQL using `pg_dump` and test restoration into an isolated database using `pg_restore` before release. Enable managed database encryption, retention policies, alerting and restricted database roles. Audit triggers reject UPDATE/DELETE, but database owners can bypass triggers; application roles must not own audit tables in production.

Dependency audits currently report zero vulnerabilities in both new projects. Compatible `effect` and `ws` overrides address advisories in transitive dependencies; retain and review these overrides when upgrading.

**Release is blocked:** optional MFA and recovery, distributed IP rate limiting, zone/resource-scoped permissions, forced password change, full security review, cloud image testing, worker crash/restart recovery tests, real-device FCM/APNs tests, mobile inbox/deep links, and the operational modules listed in the implementation report. Current HTTP errors intentionally mask internal database and provider details.

## Captain splash video

Run `npm run db:generate` and `npm run db:migrate` after updating the backend.
The new `SplashVideo` and `AppSplash` tables store uploads and the published
selection. Uploads use the existing Supabase storage credentials and public
`SUPABASE_STORAGE_BUCKET`; that bucket must allow `video/mp4` and files up to
20 MB, in addition to existing image formats.

The admin **Splash video** page requires `app-content.view` to view and
`app-content.manage` to upload, publish, or reset. Super Admins automatically
have both; grant them explicitly to other roles as needed. All mutations are
authenticated, origin checked, and audited. Uploads are limited to 20 MB and
checked for MP4 container structure; admins should preview H.264 videos before
publishing. Old uploads remain available for rollback.

- `GET /api/public/captain/splash`: unauthenticated published video URL or null.
- `GET /api/admin/splash`: current selection, recent uploads and storage status.
- `POST /api/admin/splash/upload`: multipart `video` file; upload without publishing.
- `PUT /api/admin/splash`: `{ "videoId": "uploaded UUID" }`, or null to restore the asset.

Build the Captain app with `--dart-define=ADMIN_API_URL=https://your-admin-api`
pointing to this backend. The app uses a two-second configuration timeout and
falls back to its bundled video if configuration or playback is unavailable.
