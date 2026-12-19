# Security deployment and verification

## Implemented controls

The backend applies a 300-request per minute per-IP limit to `/api`, in addition to the existing login limits. Compressed requests are refused before body parsing. Oversized JSON receives HTTP 413. Mobile API responses default to `Cache-Control: no-store`; API responses use a no-referrer policy. Public media routes may explicitly override caching for public artwork.

Production browser origins must be exact HTTPS origins. Flutter web production clients must use `MOBILE_ORIGIN`; native apps authenticate with bearer tokens and do not require a browser origin. Development retains local browser support.

The HTTP server bounds header receipt to 15 seconds and request receipt to 30 seconds. Android release apps disallow cleartext HTTP and app backup. Captain release builds reject non-HTTPS API endpoints before loading stored sessions. Debug Android builds retain their existing local HTTP override. iOS transport security has no arbitrary-load exception in the inspected manifests.

Existing controls include bcrypt password hashing, admin login lockout, short admin access tokens, refresh rotation, session revocation, role permissions, upload validation, protected private documents, delivery GPS validation and audit logs. Authorized admin delivery overrides explicitly bypass rider GPS/photo evidence and record that exception with the reason.

## Required deployment configuration

- Set `NODE_ENV=production`, exact HTTPS `ADMIN_ORIGIN`, and `MOBILE_ORIGIN` if publishing Flutter web.
- Rotate previously disclosed AWS credentials, database password, JWT secret and Supabase secret in their issuing services. Update the backend environment; JWT rotation signs existing sessions out. Rotation has not been performed by this code change.
- Apply `backend/aws-runtime-policy.json` to the runtime principal and keep the media bucket private. The application policy file does not prove that the live AWS account has this policy applied.
- Restrict the mobile Google Maps key to the app package/signing certificate; use a separate restricted server key. Confirm live settings in Google Cloud.
- Deploy the backend changes and distribute updated release mobile builds. Retain PostgreSQL until the AWS cutover gates pass.

## Verification and remaining limits

On 19 December 2026, backend build and compiled tests passed: 35 passed, 0 failed, 3 database integration tests skipped. Production dependency audits for backend and admin reported zero known vulnerabilities at that time. This does not establish that deployed services use the new controls or that every dependency is free of defects.

The API limiter uses per-process memory. Multi-instance deployments need a shared rate-limit store or an edge rate limit; restarting a process resets counters. Proxy configuration currently trusts one hop only on Render.

Admin MFA, device attestation and independent penetration testing have not been implemented or verified by this change. Live IAM/bucket policy, credential rotation, database integration/concurrency tests and the unfinished DynamoDB cutover remain separate deployment checks.
