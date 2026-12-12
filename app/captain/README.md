# Pickus Captain

Flutter app using one API for registration, deliveries and admin-managed content.
Default backend: https://rydo-k9sq.onrender.com. Run only the service in backend;
the former standalone server code has been removed.

## Local development

Start PostgreSQL and run npm run db:generate, npm run db:migrate, then npm run dev
from backend. For Android emulator:

    flutter run --dart-define=CAPTAIN_API_URL=http://10.0.2.2:4100

Desktop/web can use http://localhost:4100. A phone needs a reachable LAN or HTTPS
address. Use an empty CAPTAIN_API_URL only for the existing offline demo flow.
Release API URLs must use HTTPS. Splash configuration uses the same API URL;
ADMIN_API_URL and a second Captain service are no longer used.

## Firebase authentication

Android uses android/app/google-services.json and iOS uses
 ios/Runner/GoogleService-Info.plist, for project pickus-e9a85 and bundle/package
app.pickus.pickus. Firebase initializes on Android and iOS. Configure Firebase
web initialization before using phone auth on web. Native desktop phone auth is
not configured. Use firebase_auth to send/verify SMS; test numbers use the code
set in Firebase. Ten-digit numbers default to +91, others need a country code.
The Firebase ID token is verified by /api/v1/auth/firebase; PostgreSQL owns the
captain account and signed sessions. Credentials are stored as password hashes.
See ../../backend/README.md for backend Admin SDK credentials and migrations.

Register the Android signing SHA fingerprints in Firebase. For iOS, configure
APNs, Push Notifications and background remote notifications on macOS/Xcode.
The reCAPTCHA return scheme is included. iOS device behavior is not verified on
Windows. Production mobile signing remains a separate deployment requirement.

## Shared app/admin records

KYC uploads four private JPEG/PNG/PDF documents (5 MB each maximum; selfie must
be an image) to the backend. Vehicle setup saves actual registration/model/type.
Admin App captains reviews these same accounts/documents. KYC approval is an
explicit admin action. Live order acceptance requires approval and online status.
Admin App deliveries and partner bookings use the same DeliveryOrder records as
the app. No synthetic orders are seeded in the live API. Configure pricing and
partner ordering as described in the backend. Order transitions require package
seal confirmation and pickup/delivery photos. Google Maps launches directions;
it does not provide an embedded live tracking service.

Earnings and wallet use delivered-order fees in integer paise. Payouts are not
implemented. Support tickets persist and admin App support can update their
status; no emergency dispatch is connected. Notifications read existing admin
campaign inboxes via the same verified identity. Push delivery requires its own
Firebase messaging configuration and worker.

The admin Splash video page publishes a video fetched at app startup from
/api/public/captain/splash. Bundled video is the fallback when unavailable.

Legacy JSON-store accounts/orders are not automatically imported into this
backend. The old files are preserved for explicit migration and identity review.
