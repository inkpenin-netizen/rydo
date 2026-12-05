# MediRoute Captain

Flutter UI for the Captain delivery app. Run with `flutter run` from this directory.

The 24 screens are in `lib/src/features/`, one folder per module. Shared screen components and the module catalog are in `lib/src/core/`. Onboarding has four swipeable pages and opens login after the last page. The demo flow continues through registration, KYC, vehicle setup, dashboard, and the pickup/delivery steps. In demo mode, Previous/Next links follow the complete module order through Settings; the app bar's grid button opens any module directly. When connected to the API, the business action buttons drive the order flow.

This is a UI prototype with sample order, earnings, and profile data. Production SMS, documents, QR scanning, maps, payments, SOS, and support require external services or device integrations.

## Local Captain API

Start `server/captain` with `node src/index.js`, then run the app with:

```sh
flutter run --dart-define=CAPTAIN_API_URL=http://10.0.2.2:3001
```

Use `http://localhost:3001` for Flutter desktop or web, and your computer's LAN address for a physical phone. For web, set `CAPTAIN_CORS_ORIGIN` to the Flutter web origin when starting the server. The login screen displays the development OTP returned by the API. The token is kept in memory for this prototype, so signing in again is needed after restarting the app.

With the URL configured, login, profile registration, availability, dashboard counts, and order status actions call the API. Other screens still show sample data or placeholders until their device/provider integrations are added.

## Checking incoming orders

Sign in, turn **Online** on from Home, and leave Home open. It checks for requested orders every 10 seconds and shows the next order on Home. **Create test order** adds a fresh order to the local development API so this can be tested even after the seeded order was accepted. The alert sounds once per new order ID. On web, click **Enable order sound** (or turn Online on) to allow browser audio; vibration depends on browser and device support. Browser tabs in the background are not monitored by this prototype.

The default `flutter run` starts in demo mode and cannot receive API orders. For a browser, run with `--dart-define=CAPTAIN_API_URL=http://localhost:3001` and start the API with `CAPTAIN_CORS_ORIGIN` set to the exact Flutter origin shown in the address bar (for example, `http://localhost:63306`). Restart Flutter after changing a dart define.

Release startup requires an HTTPS `CAPTAIN_API_URL` and cannot run in demo mode. The current development API refuses `NODE_ENV=production`; see `PRODUCTION_READINESS.md` at the repository root before attempting a release.
