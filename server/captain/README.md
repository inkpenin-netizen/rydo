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

All paths except `/health` and the OTP routes require `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Sign-in | `POST /api/v1/auth/login`, `POST /api/v1/auth/credentials`, `POST /api/v1/auth/otp/request`, `POST /api/v1/auth/otp/verify`, `POST /api/v1/auth/logout` |
| Captain | `GET/PATCH/DELETE /api/v1/captain/me`, `PATCH /api/v1/captain/availability`, `PUT /api/v1/captain/vehicle`, `PUT /api/v1/captain/kyc`, `GET/PATCH /api/v1/captain/settings` |
| Work | `GET /api/v1/dashboard`, `GET /api/v1/orders`, `GET /api/v1/orders/:id`, `POST /api/v1/orders/:id/actions/:action` |
| Local testing | `POST /api/v1/dev/orders` creates a new sample requested order for a signed-in captain |
| Account | `GET /api/v1/earnings`, `GET /api/v1/wallet`, `GET /api/v1/notifications` |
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
