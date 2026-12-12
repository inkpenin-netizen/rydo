# Captain API

Express REST backend for the MediRoute Captain Flutter app. Requires Node.js 20 or newer.

```sh
cd server/captain
npm install
node src/index.js
npm test
```

The API listens on `http://localhost:3001`. Set `PORT` and `CAPTAIN_DATA_FILE` to change the port and JSON database location. Data is saved atomically to `data/captain.json` by default. Keep that file and directory private to the API process. For Flutter web, localhost and 127.0.0.1 origins on any development port are accepted; set `CAPTAIN_CORS_ORIGIN` for another exact origin.

OTP requests are limited per client IP and per phone number; verification attempts are limited too. Successful sign-in replaces the captain's previous session, and tokens expire after seven days. When using a reverse proxy, configure it to preserve the real client address and enforce HTTPS before the API is exposed to clients.

## API

New registrations appear in the admin Captain approvals queue. Existing accounts without a review decision also require approval. Pending and rejected accounts can sign in and complete their profile, but cannot go online or accept orders.

Set `CAPTAIN_ADMIN_KEY` to the same random secret (at least 32 characters) used by `backend`, and configure `CAPTAIN_SERVICE_URL` in `backend` to point here. The service-only `/internal/captains` routes use that key. The mobile app must never receive it. The admin permissions are `captains.view` and `captains.approve`. Decisions and reviewer history persist in the Captain data file. This bridge retains the existing single-process storage limitation.

All paths except `/health` and the OTP routes require `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Sign-in | `POST /api/v1/auth/login`, `POST /api/v1/auth/credentials`, `POST /api/v1/auth/otp/request`, `POST /api/v1/auth/otp/verify`, `POST /api/v1/auth/logout` |
| Captain | `GET/PATCH/DELETE /api/v1/captain/me`, `PATCH /api/v1/captain/availability`, `PUT /api/v1/captain/vehicle`, `PUT /api/v1/captain/kyc`, `GET/PATCH /api/v1/captain/settings` |
| Work | `GET /api/v1/dashboard`, `GET /api/v1/orders`, `GET /api/v1/orders/:id`, `POST /api/v1/orders/:id/actions/:action` |
| Test fixtures | `POST /api/v1/dev/orders` is enabled only when tests explicitly pass `demoOrders: true` to `createApp` |
| Account | `GET /api/v1/earnings`, `GET /api/v1/wallet`, `GET /api/v1/notifications` |
| Wallet history | `GET /api/v1/wallet/transactions?month=YYYY-MM&after=<cursor>` |
| Notification read state | `GET /api/v1/notifications?summary=1`, `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all` |

The original notifications GET returns the signed-in captain’s stored records. The summary returns the total unread count. Read updates persist a timestamp, return the current feed, and accept retries. Supported display metadata includes category, creation time, order or transaction reference, and allowlisted account destinations. For delivery earnings a verified transaction can be retrieved with `GET /api/v1/wallet/transactions?id=<id>`. The captain app polls the in-app feed while in the foreground. The captain API has no device push connection or notification record deletion route.

The wallet adds integer-paise balance and earnings fields, payout availability, and full-month earnings summaries to the existing response. Months follow Asia/Kolkata and use the delivered event timestamp. Older delivered records without a timestamp appear under `undated`. Transaction pages return up to 20 delivered-order credits and a nullable `nextCursor`. The wallet and history endpoints are read-only and scoped to the authenticated captain. The development API reports zero withdrawable funds because payout operations are unavailable.

Support tickets use the existing authenticated `GET /api/v1/support/tickets` and `POST /api/v1/support/tickets`. POST accepts the existing subject and message plus optional category, assigned order ID, and a 32-character lowercase hexadecimal request identifier. An identical retry with the same identifier returns the saved ticket for that captain. Tickets are stored locally with status `open`. Agent replies, attachments, and a status-change history are unavailable.
| Support | `GET/POST /api/v1/support/tickets`, `POST /api/v1/safety/incidents` |

Order actions follow `accepted → at_pickup → picked_up → at_delivery → delivered`. `failed → return_requested` branches from `at_delivery`. Pickup requires `{"sealIntact":true}`; delivery requires `{"proofType":"otp"}` or `"signature"`.

This is a **local development backend**. In development, the OTP request response contains `devOtp` so you can test sign-in, and any signed-in captain can create a test order. There is no SMS sender, file storage, mapping, payout provider, or emergency dispatch integration. Do not deploy it as a production medical delivery service. Replace the development OTP and test-order routes, add those providers, and use a transactional database before deployment. The JSON store supports only one API process; multiple processes could accept the same order.

The Orders tab polls `GET /api/v1/orders?status=requested` while online. Unassigned requests expose only the drop-off locality in `customer.area`. The assignee can fetch the full delivery details after acceptance.

The Orders tab can display optional `pickupRouteKm`, `deliveryRouteKm`, and `estimatedMinutes` values supplied by a routing integration. A pickup estimate must be scoped to the requesting captain and their current location. The client also recognizes `pickupDistanceStatus` values of `location_off` and `permission_denied`. The development API does not compute or populate these values. Legacy sample `pickupKm` and `deliveryKm` values do not appear as route estimates on the Orders tab.

Profile updates accept `name`, `email`, `city`, and an optional `photoData` JPEG/PNG/WebP data URL up to 256 KB. Photos are stored in the development JSON file. Account deletion revokes sessions and removes the captain profile, support tickets, incidents, and notifications. Completed order records are unlinked from the captain. Deletion is refused while an accepted delivery remains unresolved. Production retention and financial audit requirements need a separate design.

Riders can sign in by sending `identifier` (username or verified phone number)
and `password` to `POST /api/v1/auth/login`. After verifying their phone, new
riders and existing OTP-only riders create credentials by sending `username`
and `password` to `POST /api/v1/auth/credentials` with their bearer token.
Usernames are case insensitive. Once credentials are set up, OTP verification
no longer issues sessions for that account.
