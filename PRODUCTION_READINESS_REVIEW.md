# Production readiness review — 19 December 2026

## Follow-up fixes and verified release candidate

The original assessment below is retained as the initial audit. Subsequent work on the same day resolved all eight failing captain tests, fixed all analyzer findings, corrected the Android debug manifest merge conflict and replaced release debug signing with a dedicated production certificate.

- Captain suite: **68 passed, 0 failed, 8 skipped** (conditional tests remain skipped in this configuration).
- Captain analyzer: **no issues**.
- Backend suite against a newly initialized isolated local PostgreSQL 18 database: **38 passed, 0 failed, 0 skipped**. All 12 migrations applied successfully. Competing captain acceptance and concurrent session refresh tests passed. The local instance was stopped afterward.
- Admin real-browser tests: **3 passed** (authenticated operational pages, radius settings persistence, roles/restricted access and notification draft/approval workflow).
- Admin production build was restored to the hosted API proxy target after local browser tests; build passed.
- Signed APK built and verified: `releases/pickus-rider-1.0.9-10.apk`, 109.6 MB as reported by Flutter. `apksigner verify` passed; signer is `CN=Pickus Android Release, O=Pickus, C=IN`. Android manifest disables cleartext traffic and backup and does not declare a debuggable application.
- Keystore and passwords are local and ignored by Git. Release signing now refuses incomplete configuration. Android Maps build configuration no longer reads backend `.env`; this build uses the existing Maps key copied into ignored local signing properties. A separate restricted key has not been issued or verified.

**This is a verified local release candidate, not live production approval.** Credential rotation, signing SHA registration in Firebase/Google Cloud, physical-device FCM/maps/GPS/order verification, deployed workers and AWS-only cutover remain open. The successful database tests validate the current PostgreSQL implementation, not a DynamoDB migration.

**Assessment: 5/10. Public production launch is blocked.** This is an engineering readiness judgement based on local builds, automated tests and inspected release configuration, not a certification or a measured probability of failure.

## Verified results

| Check | Result |
| --- | --- |
| Backend TypeScript build | Pass |
| Backend compiled suite | 35 passed, 0 failed, 3 database integration tests skipped |
| Admin optimized Next.js production build | Pass, including TypeScript and page generation |
| Captain Flutter suite | 60 passed, 8 failed, 8 skipped; reproduced with structured output |
| Captain app-wide analysis | No reported errors/warnings; 3 informational brace-style findings in `test/order_offer_minimize_test.dart`; analyzer command exits nonzero |
| AWS-only cutover gate | Failed: 45 source lines still reference PostgreSQL/Prisma; this is a reference count, not a count of independent defects |
| Local AWS runtime check | Failed: `CredentialsProviderError`; local credentials are unavailable, so this does not establish that Render credentials fail |
| Deployed health endpoint | Request from this environment failed with `WebException`; live health remains unverified |

## Launch blockers, in priority order

1. **Release signing:** `app/captain/android/app/build.gradle.kts` signs release builds with the debug configuration. Configure the intended production upload key, protect it outside Git and prove a signed AAB build. A signed release artifact was not built during this review.
2. **Disclosed credentials:** earlier shared credentials must be revoked/rotated at their providers. Live rotation is unverified. Deploying security code does not rotate credentials.
3. **AWS-only requirement is incomplete:** the running code still requires PostgreSQL for orders, identities, workers and other services. DynamoDB snapshot data does not replace these runtime calls. Do not delete PostgreSQL. Complete datastore migration, final reconciliation and concurrency tests first.
4. **Release test gate fails:** resolve the eight failing captain tests and explain or re-enable skipped tests. Some failures are stale test expectations or missing plugin mocks; manual device testing must distinguish these from actual app defects.
5. **Live integration evidence is missing:** verify real-device maps/routes/distance, accurate and inaccurate GPS arrival gating, background push delivery, proof uploads, acceptance races, cancellation/returns, earnings and partner webhook retries on the deployed backend.
6. **Operations are unverified:** prove notification and delivery workers are running, backup/restore works, alerts report failures, and the backend recovers after restart. A passing `/health` would establish database reachability only, not these workflows.

## Captain test failures

| Test | Observed failure |
| --- | --- |
| capture order preview | Geolocator service update platform channel has no test implementation |
| KYC cannot submit before all required documents are selected | Expected widget not found (`Bad state: No element`) |
| real vehicle setup validates required fields at 320.0 | Expected widget not found |
| real vehicle setup validates required fields at 600.0 | Expected widget not found |
| video splash falls back to onboarding if playback fails | `Skip` text not found |
| language applies on Continue across Captain routes | Expected translated Settings text not found |
| all Captain module routes render | Old `Pickup Navigation` heading expectation not found after navigation redesign |
| profile, support, and legal pages are reachable | `Delete account` text not found |

The last two failures may reflect UI text changes. A failing assertion alone does not prove the underlying feature is unavailable on a device.

## Additional security and configuration findings

- Android maps configuration currently reads `GOOGLE_MAPS_API_KEY` from the backend `.env` or the build environment. Separate Android and server keys and restrict each to its intended API/application before release; actual Google Cloud restrictions are unverified.
- New security changes are present locally; they are not confirmed deployed. Production must use `NODE_ENV=production` and exact HTTPS browser origins.
- Rate limits are per process. Add a shared store or edge controls before scaling across processes.
- Admin status overrides intentionally bypass rider GPS/photo evidence and require permissions, reason and audit. Approve this operational policy before providing access to staff.
- Admin MFA is absent. Live IAM/bucket permissions and independent security testing remain unverified.
- The `app/medical` project was inspected only briefly and contains a welcome-screen smoke test. This review does not certify that project as a complete production pharmacy app.

## Release acceptance evidence

Require a successful signed release build; passing relevant automated suites; actual database concurrency tests; confirmed credential rotation and production environment; successful deployed AWS checks; final AWS migration reconciliation; and a real-device end-to-end booking through delivery, earnings and partner acknowledgment. Record restart recovery and backup restore results before public rollout.

No production data, credentials, release signing configuration or deployed services were changed as part of this review.
