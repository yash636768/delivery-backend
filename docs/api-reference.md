# API Reference Guide — UDMS

Interactive Swagger OpenAPI 3.0 documentation is served at `/api-docs`.

## Summary of Core API Endpoints

### 1. System & Health

- `GET /api/v1/health` — Liveness status and server uptime.
- `GET /api/v1/ready` — Readiness check verifying MongoDB connectivity.

### 2. Authentication & Profile

- `POST /api/v1/auth/register` — Public registration (`CUSTOMER`, `RIDER`, `MERCHANT`).
- `POST /api/v1/auth/login` — Authenticate and receive JWT tokens.
- `POST /api/v1/auth/refresh` — Refresh access token with rotation and reuse detection.
- `POST /api/v1/auth/logout` — Revoke active refresh token.
- `POST /api/v1/auth/logout-all` — Revoke all device sessions for current user.
- `GET /api/v1/auth/me` — Retrieve current user profile.
- `POST /api/v1/auth/change-password` — Change password and invalidate existing sessions.
- `POST /api/v1/auth/forgot-password` — Generate secure password reset token.
- `POST /api/v1/auth/reset-password` — Reset password using token.
- `PATCH /api/v1/users/me` — Update user profile details.

### 3. Addresses

- `POST /api/v1/addresses` — Create and save address with GeoJSON coordinates.
- `GET /api/v1/addresses` — List user's saved addresses.
- `GET /api/v1/addresses/:id` — Retrieve address details.
- `PATCH /api/v1/addresses/:id` — Update saved address.
- `DELETE /api/v1/addresses/:id` — Remove saved address.

### 4. Pricing Engine

- `POST /api/v1/pricing/quote` — Generate delivery quote with minor units breakdown.
- `GET /api/v1/pricing/config` — (Admin) View current pricing parameters.
- `PATCH /api/v1/pricing/config` — (Admin) Update pricing parameters.

### 5. Orders

- `POST /api/v1/orders` — Create delivery order (supports `Idempotency-Key`).
- `GET /api/v1/orders` — List user's orders with pagination and status filters.
- `GET /api/v1/orders/:id` — Retrieve order by ID.
- `GET /api/v1/orders/number/:orderNumber` — Retrieve order by unique order number.
- `POST /api/v1/orders/:id/confirm` — Confirm order.
- `POST /api/v1/orders/:id/cancel` — Cancel eligible order with reason.
- `GET /api/v1/orders/:id/timeline` — Chronological status transition history.

### 6. Dispatch & Delivery Offers

- `POST /api/v1/orders/:id/dispatch` — Trigger dispatch candidate search.
- `GET /api/v1/deliveries/:id/offers` — List offers for delivery.
- `POST /api/v1/deliveries/:id/accept` — Rider accepts exclusive delivery offer.
- `POST /api/v1/deliveries/:id/reject` — Rider rejects delivery offer.
- `POST /api/v1/admin/deliveries/:id/reassign` — (Admin) Manually reassign delivery.

### 7. Delivery Lifecycle & Proof of Delivery

- `GET /api/v1/deliveries/:id` — Retrieve delivery details.
- `POST /api/v1/deliveries/:id/arrive-pickup` — Rider arrives at pickup location.
- `POST /api/v1/deliveries/:id/confirm-pickup` — Rider confirms package pickup.
- `POST /api/v1/deliveries/:id/start-transit` — Rider begins transit to destination.
- `POST /api/v1/deliveries/:id/arrive-dropoff` — Rider arrives at dropoff location.
- `POST /api/v1/deliveries/:id/proof-of-delivery` — Verify customer OTP and close delivery.
- `POST /api/v1/deliveries/:id/fail` — Report delivery failure with reason.
- `POST /api/v1/deliveries/:id/return` — Initiate package return to sender.
- `POST /api/v1/deliveries/:id/complete-return` — Complete package return to sender.

### 8. Tracking & Real-Time Socket

- `GET /api/v1/deliveries/:id/tracking` — REST polling fallback for location & ETA.
- `GET /api/v1/deliveries/:id/history` — Historical GPS breadcrumb trail.
- Socket event: `delivery:subscribe` / `delivery:unsubscribe` (room `delivery:<id>`).
- Socket event: `rider:location` (live GPS telemetry).
- Socket event: `delivery:status_changed` (broadcast on state transitions).

### 9. Payments

- `POST /api/v1/payments/create` — Create payment record / intent.
- `GET /api/v1/payments/:id` — Retrieve payment details.
- `POST /api/v1/payments/:id/verify` — Verify gateway HMAC signature or COD.
- `POST /api/v1/payments/:id/refund` — (Admin) Process partial or full refund.
- `GET /api/v1/orders/:id/payment` — Retrieve payment linked to order.

### 10. Reviews & Performance

- `POST /api/v1/deliveries/:id/review` — Submit review (1-5 rating) for completed delivery.
- `GET /api/v1/riders/:id/reviews` — Retrieve rider's reviews and aggregate rating.

### 11. Administration & Analytics

- `GET /api/v1/admin/dashboard` — High-level operational metrics and financials.
- `GET /api/v1/admin/orders` — Search and filter all system orders.
- `GET /api/v1/admin/deliveries` — Search deliveries and manual queue.
- `GET /api/v1/admin/merchants` — List merchants and onboarding status.
- `PATCH /api/v1/admin/merchants/:id/verification` — Approve / reject merchant.
- `PATCH /api/v1/admin/users/:id/status` — Suspend / activate user account.
- `GET /api/v1/admin/analytics` — Duration and volume metrics.
- `GET /api/v1/admin/audit-logs` — Search audit trail of administrative actions.
