# MediRoute Captain

Flutter UI for the Captain delivery app. Run with `flutter run` from this directory.

## Firebase configuration

Android uses `android/app/google-services.json`; iOS bundles
`ios/Runner/GoogleService-Info.plist` as a Runner resource. Both register
`app.pickus.pickus` in Firebase project `pickus-e9a85`. Firebase Core initializes
before app startup on Android and iOS. Other platforms skip initialization until
their own Firebase configuration is added. iOS requires version 15 or later and
must be built on macOS with Xcode. These files configure the client SDK; they do
not enable backend Firebase Admin credentials, Google sign-in, or push messaging.

The 24 screens are in `lib/src/features/`, one folder per module. Shared screen components and the module catalog are in `lib/src/core/`. Onboarding has four swipeable pages and opens login after the last page. The demo flow continues through registration, KYC, vehicle setup, dashboard, and the pickup/delivery steps. In demo mode, Previous/Next links follow the complete module order through Settings; the app bar's grid button opens any module directly. When connected to the API, the business action buttons drive the order flow.

This is a UI prototype with sample order, earnings, and profile data. Production SMS, documents, QR scanning, payments, SOS, and support require external services or device integrations.

## Google Maps navigation

After accepting an order, **Navigate to Pickup** opens the pickup navigation screen. **Open Google Maps** launches driving directions from the device's current location. The delivery navigation screen does the same for the customer after pickup. Google Maps may open in its app or browser, depending on the device. This uses [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started), so no Maps API key is needed.

Supply `latitude` and `longitude` (or `lat` and `lng`) on the order's `store` and `customer` objects for precise destinations. A full `address` also works. Pickup can search by shop name and area when no precise location is present, but the captain must confirm the result in Google Maps. Delivery does not offer navigation from a customer name or area alone; a real address or coordinates are required. The current sample order has no customer address, so delivery navigation stays disabled until that data is supplied. The app does not provide an embedded map or its own turn-by-turn guidance.

## Local Captain API

Start `server/captain` with `node src/index.js`, then run the app with:

```sh
flutter run --dart-define=CAPTAIN_API_URL=http://10.0.2.2:3001
```

Use `http://localhost:3001` for Flutter desktop or web, and your computer's LAN address for a physical phone. For web, set `CAPTAIN_CORS_ORIGIN` to the Flutter web origin when starting the server. The login screen displays the development OTP returned by the API. The token is kept in memory for this prototype, so signing in again is needed after restarting the app.

With the URL configured, login, profile registration, availability, dashboard counts, and order status actions call the API. Other screens still show sample data or placeholders until their device/provider integrations are added.

Profile lets a signed-in captain change their name, email, city, and photo. Settings saves the notification preference and offers logout and account deletion. Help & Support stores tickets in the local API and shows their status; no staffed support team is connected. The Privacy policy and Disclaimer pages are development notices and require an operator identity, contact details, retention decisions, and legal review before public release.

## Checking incoming orders

Sign in, turn **Online** on from Home, and leave Home open. It checks for requested orders every 2 seconds and shows the next order on Home. **Create test order** adds a fresh order to the local development API so this can be tested even after the seeded order was accepted. The alert repeats while the request is live and stops when it expires or is accepted. On web, click **Enable order sound** (or turn Online on) to allow browser audio; vibration depends on browser and device support. Browser tabs in the background are not monitored by this prototype.

The default `flutter run` starts in demo mode and cannot receive API orders. For a browser, run with `--dart-define=CAPTAIN_API_URL=http://localhost:3001` and start the API. The development server accepts Flutter web on changing localhost ports. Restart Flutter after changing a dart define.

An APK built without `CAPTAIN_API_URL` opens in demo mode with sample data and cannot receive live orders. A release build connected to an API requires an HTTPS `CAPTAIN_API_URL`. The current development API refuses `NODE_ENV=production`; see `PRODUCTION_READINESS.md` at the repository root before attempting a production release.

## Admin-managed splash video

In the admin panel, open **Splash video**, upload a portrait H.264 MP4 (maximum
20 MB; recommended length under 20 seconds), preview it, then choose **Publish
this video**. Uploading alone does not replace the live video. **Restore bundled
video** returns to the original asset. The app checks the published setting on
startup, allows Skip, and falls back to the bundled asset on network/playback
failure. Startup remains bounded by a 30-second safety timer.

The admin backend is separate from the development Captain API. Set both when
running on the Android emulator:

```sh
flutter run --dart-define=CAPTAIN_API_URL=http://10.0.2.2:3001 --dart-define=ADMIN_API_URL=http://10.0.2.2:4100
```

For a physical phone, use backend addresses reachable from that phone. Use HTTPS
in production. Rebuild the installed app once to include this integration; later
video publications require no app rebuild. If `ADMIN_API_URL` is omitted, the app
tries `CAPTAIN_API_URL`; if neither is set, it uses the bundled video.
