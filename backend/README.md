# Universal Delivery Management System (UDMS) — Backend

[![Node.js Version](https://img.shields.io/badge/Node.js-v20%2B%20LTS-brightgreen.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.21-blue.svg)](https://expressjs.com/)
[![MongoDB](<https://img.shields.io/badge/MongoDB-7.0%2B%20(Mongoose%208)-green.svg>)](https://mongoosejs.com/)
[![Socket.IO](<https://img.shields.io/badge/Socket.IO-4.8%20(Realtime%20GPS)-black.svg>)](https://socket.io/)
[![Validation](https://img.shields.io/badge/Validation-Zod%203.24-orange.svg)](https://zod.dev/)
[![Tests](<https://img.shields.io/badge/Tests-48%2F48%20Passing%20(Jest)-success.svg>)](https://jestjs.io/)
[![Linter](https://img.shields.io/badge/ESLint-Clean-blueviolet.svg)](https://eslint.org/)
[![Code Style](https://img.shields.io/badge/Code%20Style-Prettier-pink.svg)](https://prettier.io/)
[![License](https://img.shields.io/badge/License-ISC-lightgrey.svg)](LICENSE)

A production-grade, highly scalable, multi-vertical delivery management and logistics backend built from scratch in **Node.js (CommonJS), Express, MongoDB (Mongoose), Socket.IO, and Zod**.

Designed for parcels, grocery deliveries, restaurant food runs, e-commerce, and courier networks. **Every single feature**—including dynamic surge pricing, geospatial dispatch ranking, atomic double-booking prevention, forward-only finite state machines, cryptographic OTP proof of delivery, outbox notification retries, and live GPS tracking—is implemented with **custom, server-authoritative code without relying on any third-party logistics SaaS platforms** (such as Shiprocket, Swiggy, Delhivery, or Uber Direct).

---

## 📑 Table of Contents

- [1. System Architecture](#1-system-architecture)
- [2. Core Engineering Philosophy & Invariants](#2-core-engineering-philosophy--invariants)
- [3. Deep Dive: Core Engines & Workflows](#3-deep-dive-core-engines--workflows)
  - [3.1 Dynamic Server-Authoritative Pricing Engine](#31-dynamic-server-authoritative-pricing-engine)
  - [3.2 Custom Geospatial Dispatch & Multi-Factor Ranking](#32-custom-geospatial-dispatch--multi-factor-ranking)
  - [3.3 Delivery Finite State Machine & Proof of Delivery (POD)](#33-delivery-finite-state-machine--proof-of-delivery-pod)
  - [3.4 Real-Time GPS Tracking, Telemetry & Socket.IO Security](#34-real-time-gps-tracking-telemetry--socketio-security)
  - [3.5 Concurrency Control & Atomic Idempotency Guard](#35-concurrency-control--atomic-idempotency-guard)
  - [3.6 Transactional Notification Outbox & Background Jobs](#36-transactional-notification-outbox--background-jobs)
  - [3.7 Payments, Mock Gateway & HMAC Webhook Signatures](#37-payments-mock-gateway--hmac-webhook-signatures)
- [4. Role-Based Access Control (RBAC)](#4-role-based-access-control-rbac)
- [5. Database Modeling & Indexing Strategy](#5-database-modeling--indexing-strategy)
- [6. REST API Directory & Swagger Docs](#6-rest-api-directory--swagger-docs)
- [7. Environment Configuration Reference](#7-environment-configuration-reference)
- [8. Installation & Quickstart Guide](#8-installation--quickstart-guide)
- [9. Operational CLI Tools & Simulator](#9-operational-cli-tools--simulator)
- [10. Automated Testing & Verification](#10-automated-testing--verification)
- [11. Repository Structure](#11-repository-structure)
- [12. Production Deployment & Security Best Practices](#12-production-deployment--security-best-practices)

---

## 1. System Architecture

UDMS is structured as a **Modular Monolith** with strict boundary separation between domains. Each domain manages its own models, validation rules, business logic services, and Express controllers, while sharing core cross-cutting infrastructure (authentication, rate limiting, logging, socket broadcasting, and database connections).

```mermaid
flowchart TD
    subgraph Clients["Clients & Outer Integrations"]
        CustomerClient["Customer Web / Mobile App"]
        RiderClient["Rider Telemetry Mobile App"]
        AdminDashboard["Admin Management Console"]
        WebhookCaller["External Payment Webhooks"]
    end

    subgraph Gateway["API Gateway & Security Layer"]
        HelmetCors["Helmet + Dynamic CORS"]
        ReqId["Request Correlation ID (X-Request-Id)"]
        RateLimiter["IP / Token Sliding-Window Rate Limiter"]
        AuthZod["JWT Auth + Zod Request Validation"]
        Idempotency["Atomic Idempotency Lock & Response Cache"]
    end

    subgraph DomainServices["Core Domain Services"]
        PricingEngine["Dynamic Pricing Engine\n(Integer Minor Units)"]
        OrderService["Order Service\n(Immutable Snapshots)"]
        DispatchEngine["Geospatial Dispatch Engine\n(Multi-Factor Scoring)"]
        StateMachine["State Machine & POD\n(Strict Forward-Only)"]
        FailureEngine["Failure & Return Engine"]
        PaymentService["Payment Service & HMAC Verifier"]
        MerchantCatalog["Merchant & Multi-Tenant Catalog"]
        AnalyticsService["Business Analytics & Reviews"]
    end

    subgraph AsyncAndRealtime["Asynchronous & Real-Time Layer"]
        SocketIO["Socket.IO Server\n(Handshake JWT & Room Scoping)"]
        OutboxQueue["Transactional Notification Outbox"]
        CronWorkers["Scheduled Cron Jobs\n(Expiry, Retries, Scheduled Orders)"]
    end

    subgraph Storage["Persistence Layer"]
        MongoStorage[("MongoDB 7+\n• GeoJSON 2dsphere Indexes\n• Compound Unique Indexes\n• 7-Day TTL Location History")]
    end

    Clients --> Gateway
    Gateway --> DomainServices
    DomainServices --> AsyncAndRealtime
    DomainServices --> Storage
    AsyncAndRealtime --> Storage
    AsyncAndRealtime -.->|Socket Events| RiderClient
    AsyncAndRealtime -.->|Live Tracking| CustomerClient
```

---

## 2. Core Engineering Philosophy & Invariants

1. **Zero External Logistics SaaS:** No proprietary third-party dispatch APIs. The Haversine distance, geospatial candidate discovery, multi-factor scoring, wave-based offers, and driver assignment run entirely within our custom codebase.
2. **Server-Authoritative Pricing in Integer Minor Units:** All financial values (quotes, delivery fees, order totals, surcharges, refunds) are computed and persisted in integer minor currency units (paise for INR; e.g., ₹150.50 is stored as `15050`). Floating-point arithmetic errors are strictly avoided.
3. **Immutable Snapshots at Order Placement:** When an order is created, the customer's pickup and drop addresses and the accepted pricing quote are deep-copied into the order document. Subsequent modifications to the user's address book or changes to admin pricing configurations will **never** alter existing order records.
4. **Strict Forward-Only Finite State Machine:** Order and delivery statuses can only advance along deterministic valid paths. Illegal backward or jumping transitions throw a 409 Conflict.
5. **Double-Booking Defense via Atomic Conditional Updates:** Offers are accepted using atomic MongoDB queries (`findOneAndUpdate({ _id, status: 'SEARCHING_FOR_RIDER' })`). Overlapping concurrent requests never result in multiple riders assigned to the same delivery.
6. **Strict Cryptographic Proof of Delivery (POD):** Deliveries cannot be marked `DELIVERED` without supplying a server-generated 6-digit OTP provided to the recipient.
7. **Complete Auditability:** Every state transition is recorded in an immutable `OrderEvent` collection with actor metadata, timestamps, and reason payloads.

---

## 3. Deep Dive: Core Engines & Workflows

### 3.1 Dynamic Server-Authoritative Pricing Engine

The pricing engine calculates instant, deterministic quotes based on active database configuration rules ([`src/modules/pricing/pricing.service.js`](file:///e:/delivery%20backend/src/modules/pricing/pricing.service.js)).

#### Mathematical Formula

$$\text{Distance Fee} = \text{Distance (km)} \times \text{Per-Km Rate}$$
$$\text{Weight Fee} = \max(0, \text{Weight (kg)} - \text{Base Weight Allowance}) \times \text{Per-Kg Rate}$$
$$\text{Subtotal} = \text{Base Fee} + \text{Distance Fee} + \text{Weight Fee} + \text{Handling Fee}$$
$$\text{After Express} = \text{Subtotal} \times \text{Express Multiplier}$$
$$\text{Final Delivery Fee} = \operatorname{clamp}\Big(\text{After Express} \times \text{Surge Multiplier}, \ \text{Min Fee}, \ \text{Max Fee}\Big)$$

- **Quote Expiration:** Quotes are issued with a 15-minute validity window (`expiresAt`). Orders placed against expired quotes are rejected with HTTP 400.
- **Integer Clamping:** Clamped between configurable `minDeliveryFee` and `maxDeliveryFee` thresholds.

---

### 3.2 Custom Geospatial Dispatch & Multi-Factor Ranking

When an order enters `PENDING_DISPATCH`, the dispatch engine ([`src/modules/dispatch/dispatch.service.js`](file:///e:/delivery%20backend/src/modules/dispatch/dispatch.service.js)) initiates candidate discovery and ranking:

```mermaid
sequenceDiagram
    autonumber
    participant OrderSvc as Order Service
    participant Dispatch as Dispatch Engine
    participant DB as MongoDB (2dsphere)
    participant Rider1 as Nearest Rider
    participant Rider2 as Secondary Rider

    OrderSvc->>Dispatch: dispatchOrder(orderId)
    Dispatch->>DB: $nearSphere query (Online, Approved, within 15 km)
    DB-->>Dispatch: Candidate pool [Rider1, Rider2]
    Dispatch->>Dispatch: Calculate multi-factor composite scores
    Dispatch->>DB: Create exclusive DeliveryOffer for Rider1 (90s expiry)
    Dispatch->>Rider1: Emit socket event "delivery:offer_received"
    alt Rider1 Accepts within 90s
        Rider1->>Dispatch: POST /api/v1/dispatch/offers/:id/accept
        Dispatch->>DB: Atomic findOneAndUpdate({ status: 'SEARCHING_FOR_RIDER' })
        Dispatch-->>Rider1: 200 OK (Assigned)
    else Rider1 Rejects or Timer Expires
        Dispatch->>DB: Mark offer REJECTED / EXPIRED
        Dispatch->>DB: Create next wave offer for Rider2
        Dispatch->>Rider2: Emit socket event "delivery:offer_received"
    end
```

#### Multi-Factor Candidate Ranking Formula

Candidates are sorted in ascending order of composite score (lower is better):

$$\text{Composite Score} = (0.50 \times \text{Normalized Distance}) + (0.30 \times \text{Workload Penalty}) + (0.20 \times \text{Rating Penalty})$$

Where:

- $\text{Normalized Distance} = \min\left(\frac{\text{Distance to Pickup (km)}}{\text{Max Search Radius (15 km)}}, \ 1.0\right)$
- $\text{Workload Penalty} = \frac{\text{Current Active Deliveries}}{\text{Max Concurrent Capacity (3)}}$
- $\text{Rating Penalty} = \frac{5.0 - \text{Rider Rating}}{4.0}$ (with 5.0 default for new riders)
- **Deterministic Tie-Breaking:** If two riders produce the identical composite score, the rider with the oldest last assignment timestamp is prioritized.

---

### 3.3 Delivery Finite State Machine & Proof of Delivery (POD)

Every delivery progresses through a strictly monitored forward-only state machine ([`src/modules/deliveries/delivery.service.js`](file:///e:/delivery%20backend/src/modules/deliveries/delivery.service.js)):

```mermaid
stateDiagram-v2
    [*] --> PENDING: Order Placed
    PENDING --> OFFERED: Candidate Found & Offered
    OFFERED --> ASSIGNED: Rider Accepts Offer
    OFFERED --> PENDING: Offer Expired / Rejected (Re-dispatch)
    ASSIGNED --> AT_PICKUP: Rider Arrives at Sender
    AT_PICKUP --> PICKED_UP: Package Collected
    PICKED_UP --> IN_TRANSIT: Rider En Route to Recipient
    IN_TRANSIT --> ARRIVED: Rider Reaches Delivery Address
    ARRIVED --> DELIVERED: Recipient 6-digit OTP Verified
    DELIVERED --> [*]

    IN_TRANSIT --> FAILED: Customer Unavailable / Damaged
    ARRIVED --> FAILED: Customer Rejected
    FAILED --> RETURNING_TO_SENDER: Return Initiated
    RETURNING_TO_SENDER --> RETURNED_TO_SENDER: Delivered Back to Merchant
    RETURNED_TO_SENDER --> [*]
```

#### State Transition Rules

| From Status           | Permitted Next Statuses  | Actor Permitted                             |
| :-------------------- | :----------------------- | :------------------------------------------ |
| `PENDING`             | `OFFERED`, `CANCELLED`   | System, Customer, Admin                     |
| `OFFERED`             | `ASSIGNED`, `PENDING`    | System, Rider                               |
| `ASSIGNED`            | `AT_PICKUP`, `CANCELLED` | Assigned Rider, Admin                       |
| `AT_PICKUP`           | `PICKED_UP`, `CANCELLED` | Assigned Rider, Admin                       |
| `PICKED_UP`           | `IN_TRANSIT`             | Assigned Rider                              |
| `IN_TRANSIT`          | `ARRIVED`, `FAILED`      | Assigned Rider, Admin                       |
| `ARRIVED`             | `DELIVERED`, `FAILED`    | Assigned Rider (OTP required for DELIVERED) |
| `FAILED`              | `RETURNING_TO_SENDER`    | Assigned Rider, Admin                       |
| `RETURNING_TO_SENDER` | `RETURNED_TO_SENDER`     | Assigned Rider, Admin                       |

#### Cryptographic OTP Verification

- Generated upon order placement using `crypto.randomInt(100000, 1000000)`.
- Disclosed exclusively to the order creator and recipient via secure notification.
- To transition from `ARRIVED` $\to$ `DELIVERED`, the rider's client must submit the OTP:
  ```json
  POST /api/v1/deliveries/:deliveryId/complete
  {
    "otp": "482910",
    "notes": "Delivered to recipient in person"
  }
  ```
- Fails with HTTP 400 if the OTP is invalid. Upon successful verification, the delivery is marked `DELIVERED`, the order status becomes `COMPLETED`, and the rider's active capacity is freed.

---

### 3.4 Real-Time GPS Tracking, Telemetry & Socket.IO Security

Real-time telemetry runs on an authenticated Socket.IO layer ([`src/modules/tracking/tracking.socket.js`](file:///e:/delivery%20backend/src/modules/tracking/tracking.socket.js)).

1. **Handshake JWT Authentication:** The client must supply an `auth: { token: "<JWT>" }` during the Socket.IO connection handshake. Anonymous socket connections are rejected at the TCP level.
2. **Room Scoping & Authorization:**
   - To track a package, the client emits `subscribe:delivery` with a `deliveryId`.
   - The server inspects the delivery document: only the **order customer**, the **assigned rider**, or a platform **admin** are permitted to join the `delivery:<deliveryId>` room. Unauthorized subscription attempts receive a `tracking:error` event.
3. **Staleness Defense:** Rider telemetry updates submitted via `PUT /api/v1/riders/me/location` validate the client timestamp. If the GPS timestamp is older than 120 seconds or set in the future, the API rejects it with HTTP 400.
4. **7-Day Automatic TTL Purge:** Historical GPS points stream into `RiderLocationHistory`. A native MongoDB TTL index (`expireAfterSeconds: 604800`) purges historical logs automatically without background maintenance scripts.

---

### 3.5 Concurrency Control & Atomic Idempotency Guard

1. **Double-Booking Defense:**
   When an offer is accepted, the database update executes with atomic conditional query criteria:
   ```javascript
   const updatedDelivery = await Delivery.findOneAndUpdate(
     { _id: deliveryId, status: DELIVERY_STATUS.OFFERED },
     { status: DELIVERY_STATUS.ASSIGNED, riderId },
     { new: true }
   );
   ```
   If another rider accepted first, `updatedDelivery` returns `null` and the secondary caller receives a 409 Conflict error.
2. **Atomic Idempotency Middleware (`Idempotency-Key`):**
   Critical mutation endpoints (e.g., `POST /api/v1/orders`) support an optional or required `Idempotency-Key` header ([`src/middleware/requireIdempotency.js`](file:///e:/delivery%20backend/src/middleware/requireIdempotency.js)):
   - **First Request:** An `Idempotency` record is inserted with status `PROCESSING`.
   - **Concurrent Duplicate:** If a parallel request arrives with the identical key before completion, the server returns HTTP 409 Conflict.
   - **Replay Request:** Once finished, the response body and HTTP status are cached in MongoDB. Future identical requests within 24 hours immediately return the cached response without re-executing business logic.

---

### 3.6 Transactional Notification Outbox & Background Jobs

To guarantee reliable delivery notifications without coupling API response times to external messaging providers, UDMS implements the **Transactional Outbox Pattern** ([`src/modules/notifications/notification.service.js`](file:///e:/delivery%20backend/src/modules/notifications/notification.service.js)).

```mermaid
flowchart LR
    EventTrigger["State Transition Event"] -->|Insert Transaction| NotifDoc["Notification Doc (Status: QUEUED)"]
    NotifDoc --> SocketEmit["Immediate In-App Socket Broadcast"]
    NotifDoc -.->|Failure / Offline| OutboxWorker["Notification Retry Cron Job"]
    OutboxWorker -->|Exponential Backoff| Retry["Retry Dispatch (Max 5 Attempts)"]
    Retry -->|Success| Sent["Status: SENT"]
    Retry -->|Exceeded| Failed["Status: FAILED"]
```

#### Scheduled Cron Jobs

Configured in [`src/jobs/index.js`](file:///e:/delivery%20backend/src/jobs/index.js) and run automatically when the server boots:

| Job Name                      | Interval  | Purpose                                                                                                 |
| :---------------------------- | :-------- | :------------------------------------------------------------------------------------------------------ |
| **`assignmentExpiryJob`**     | Every 30s | Finds expired `PENDING` delivery offers, marks them `EXPIRED`, and triggers next-wave candidate offers. |
| **`notificationRetryJob`**    | Every 60s | Fetches `QUEUED` or failed notifications with backoff criteria and re-attempts delivery.                |
| **`scheduledOrdersJob`**      | Every 60s | Scans for future-scheduled orders whose dispatch window is now active and initiates dispatch.           |
| **`staleDeliveryMonitorJob`** | Every 5m  | Detects active deliveries (`IN_TRANSIT`) that have had no rider GPS location update for >15 minutes.    |

---

### 3.7 Payments, Mock Gateway & HMAC Webhook Signatures

The payments module ([`src/modules/payments/payment.service.js`](file:///e:/delivery%20backend/src/modules/payments/payment.service.js)) supports:

- **Cash on Delivery (COD):** Marked `PENDING` on creation and collected during OTP delivery verification.
- **Mock Payment Gateway:** A local adapter ([`src/integrations/payments/mockPaymentGateway.js`](file:///e:/delivery%20backend/src/integrations/payments/mockPaymentGateway.js)) simulating razorpay-style digital payments with cryptographic signature validation:
  - Generates transaction intent with `gatewayOrderId`.
  - Signature verification formula:
    $$\text{Expected Signature} = \text{HMAC-SHA256}(\text{orderId} + "|" + \text{paymentId}, \ \text{GATEWAY\_SECRET})$$
  - Uses `crypto.timingSafeEqual` with buffer length validation to prevent side-channel timing attacks.
  - Supports full and partial refunds with balance ledger validation.

---

## 4. Role-Based Access Control (RBAC)

The system enforces four distinct roles defined in [`src/common/constants/roles.js`](file:///e:/delivery%20backend/src/common/constants/roles.js):

| Resource / Action                               | Customer |             Rider              | Merchant | Admin |
| :---------------------------------------------- | :------: | :----------------------------: | :------: | :---: |
| **Register & Manage Saved Addresses**           |    ✅    |               ❌               |    ✅    |  ✅   |
| **Generate Pricing Quotes**                     |    ✅    |               ✅               |    ✅    |  ✅   |
| **Place & Cancel Own Orders**                   |    ✅    |               ❌               |    ✅    |  ✅   |
| **Apply for Rider Onboarding**                  |    ❌    |               ✅               |    ❌    |  ❌   |
| **Toggle Availability (`ONLINE`/`OFFLINE`)**    |    ❌    | ✅ (Requires Approved Account) |    ❌    |  ❌   |
| **Transmit GPS Telemetry**                      |    ❌    |    ✅ (Assigned Rider Only)    |    ❌    |  ❌   |
| **Accept / Reject Dispatch Offers**             |    ❌    |               ✅               |    ❌    |  ❌   |
| **Progress Delivery State (`ARRIVED`, etc.)**   |    ❌    |    ✅ (Assigned Rider Only)    |    ❌    |  ✅   |
| **Verify OTP & Complete Delivery**              |    ❌    |    ✅ (Assigned Rider Only)    |    ❌    |  ✅   |
| **Create Storefront Products & SKUs**           |    ❌    |               ❌               |    ✅    |  ✅   |
| **Approve / Suspend Riders & Users**            |    ❌    |               ❌               |    ❌    |  ✅   |
| **Manual Reassignment & Force State Overrides** |    ❌    |               ❌               |    ❌    |  ✅   |
| **View System Financials & Audit Logs**         |    ❌    |               ❌               |    ❌    |  ✅   |

---

## 5. Database Modeling & Indexing Strategy

All models use **strict schemas** and **indexed access paths** ([`docs/database-design.md`](file:///e:/delivery%20backend/docs/database-design.md)):

```
┌─────────────────────────┐       ┌─────────────────────────┐
│          User           │       │          Rider          │
├─────────────────────────┤       ├─────────────────────────┤
│ _id                     │◄──────┤ userId (Unique)         │
│ email (Unique)          │       │ currentLocation (2dsph) │
│ role                    │       │ availabilityStatus      │
└────────────┬────────────┘       └────────────┬────────────┘
             │                                 │
             ▼                                 ▼
┌─────────────────────────┐       ┌─────────────────────────┐
│          Order          │       │        Delivery         │
├─────────────────────────┤       ├─────────────────────────┤
│ _id                     │◄──────┤ orderId (Unique)        │
│ customerId              │       │ riderId                 │
│ pickupAddressSnapshot   │       │ status                  │
│ dropAddressSnapshot     │       │ deliveryOtpHash         │
└─────────────────────────┘       └─────────────────────────┘
```

### Key Indexes & Purpose

- `users`: `{ email: 1 }` (Unique).
- `riders`: `{ currentLocation: "2dsphere" }` for high-performance spatial candidate discovery, and `{ availabilityStatus: 1, verificationStatus: 1 }`.
- `rider_location_histories`: `{ location: "2dsphere" }`, `{ recordedAt: 1 }` (TTL: `expireAfterSeconds: 604800`).
- `orders`: `{ orderNumber: 1 }` (Unique), `{ customerId: 1, createdAt: -1 }`.
- `deliveries`: `{ deliveryNumber: 1 }` (Unique), `{ orderId: 1 }` (Unique), `{ status: 1, riderId: 1 }`.
- `delivery_offers`: `{ deliveryId: 1, riderId: 1 }` (Unique compound to prevent duplicate offers), `{ expiresAt: 1 }`.
- `products`: `{ merchantId: 1, sku: 1 }` (Unique compound per merchant).
- `idempotency_keys`: `{ idempotencyKey: 1 }` (Unique, TTL: 86400s).

---

## 6. REST API Directory & Swagger Docs

The interactive OpenAPI / Swagger UI is served natively at:
👉 **`http://localhost:5000/api-docs`**

A complete, ready-to-import Postman Collection is also provided in [`docs/postman_collection.json`](file:///e:/delivery%20backend/docs/postman_collection.json).

### Summary of REST Endpoints

#### Authentication & User Profiles (`/api/v1/auth`, `/api/v1/users`)

- `POST /api/v1/auth/register` — Register new user (`CUSTOMER`, `RIDER`, `MERCHANT`).
- `POST /api/v1/auth/login` — Authenticate and receive access + refresh tokens.
- `POST /api/v1/auth/refresh-token` — Rotate refresh token and issue new access token.
- `POST /api/v1/auth/logout` — Revoke active refresh token family.
- `POST /api/v1/auth/forgot-password` — Issue password reset token.
- `POST /api/v1/auth/reset-password` — Verify reset token and set new password.
- `GET /api/v1/users/me` — Retrieve current authenticated user profile.
- `PATCH /api/v1/users/me` — Update name, phone, or preferences.

#### Saved Addresses (`/api/v1/addresses`)

- `POST /api/v1/addresses` — Save GeoJSON coordinate address.
- `GET /api/v1/addresses` — List user's saved addresses.
- `DELETE /api/v1/addresses/:id` — Soft-delete saved address.

#### Dynamic Pricing (`/api/v1/pricing`)

- `POST /api/v1/pricing/quote` — Generate a 15-minute guaranteed price quote.
- `GET /api/v1/pricing/config` — View active pricing rules (Admin only).
- `PUT /api/v1/pricing/config` — Update base fee, distance rates, surge multipliers (Admin only).

#### Orders (`/api/v1/orders`)

- `POST /api/v1/orders` — Create order with immutable snapshots (Supports `Idempotency-Key`).
- `GET /api/v1/orders` — List orders with status and date filters.
- `GET /api/v1/orders/:id` — Get complete order details, timeline events, and snapshots.
- `POST /api/v1/orders/:id/cancel` — Cancel pending/unassigned order.

#### Rider Management & Telemetry (`/api/v1/riders`)

- `POST /api/v1/riders/register` — Submit vehicle registration & driver details.
- `PATCH /api/v1/riders/me/availability` — Toggle `ONLINE` / `OFFLINE` status.
- `PUT /api/v1/riders/me/location` — Transmit real-time GPS location (validates timestamp freshness).
- `GET /api/v1/riders/me/active-delivery` — Fetch current active assigned delivery.
- `PATCH /api/v1/riders/admin/riders/:id/verification` — Approve or reject rider account (Admin only).

#### Dispatch Engine (`/api/v1/dispatch`)

- `POST /api/v1/dispatch/orders/:orderId` — Manually trigger dispatch discovery for an order.
- `GET /api/v1/dispatch/my-offers` — View pending delivery offers for authenticated rider.
- `POST /api/v1/dispatch/offers/:offerId/accept` — Atomically accept offer and lock assignment.
- `POST /api/v1/dispatch/offers/:offerId/reject` — Reject offer and trigger failover to next candidate.
- `POST /api/v1/dispatch/deliveries/:id/reassign` — Force reassign delivery to another rider (Admin only).

#### Deliveries & Proof of Delivery (`/api/v1/deliveries`)

- `GET /api/v1/deliveries/:id` — View delivery status and timestamps.
- `PATCH /api/v1/deliveries/:id/status` — Advance state (`AT_PICKUP`, `PICKED_UP`, `IN_TRANSIT`, `ARRIVED`).
- `POST /api/v1/deliveries/:id/complete` — Complete delivery with 6-digit OTP verification.
- `POST /api/v1/deliveries/:id/fail` — Report failed delivery attempt with reason code.
- `POST /api/v1/deliveries/:id/return` — Initiate return-to-sender workflow.
- `POST /api/v1/deliveries/:id/complete-return` — Complete return of goods back to merchant.

#### Tracking & Real-Time Telemetry (`/api/v1/tracking`)

- `GET /api/v1/tracking/:deliveryId` — REST snapshot of live tracking, rider location, and ETA.
- _WebSockets:_ `subscribe:delivery`, `unsubscribe:delivery`, `rider:location_update`, `delivery:status_changed`.

#### Notifications (`/api/v1/notifications`)

- `GET /api/v1/notifications` — Fetch user notification feed.
- `GET /api/v1/notifications/unread-count` — Count unread alerts.
- `PATCH /api/v1/notifications/:id/read` — Mark notification as read.

#### Payments & Mock Gateway (`/api/v1/payments`)

- `POST /api/v1/payments/create` — Initialize payment intent for order.
- `POST /api/v1/payments/:id/verify` — Verify gateway HMAC signature.
- `POST /api/v1/payments/:id/refund` — Issue full or partial refund.

#### Merchants & Multi-Tenant Catalog (`/api/v1/merchants`, `/api/v1/products`)

- `POST /api/v1/merchants/register` — Onboard merchant business profile.
- `GET /api/v1/merchants/me` — Fetch merchant profile and metrics.
- `POST /api/v1/merchants/products` — Add product to catalog (enforces unique SKU per merchant).
- `GET /api/v1/merchants/products` — List catalog products.
- `GET /api/v1/products/:id` — Public product details.

#### Customer Reviews (`/api/v1/reviews`)

- `POST /api/v1/reviews` — Rate and review completed delivery (1 to 5 stars).
- `GET /api/v1/reviews/riders/:riderId` — View public rider ratings and review feed.

#### Administration & Analytics (`/api/v1/admin`, `/api/v1/analytics`)

- `GET /api/v1/analytics/dashboard` — Platform revenue, active deliveries, and fulfillment rates.
- `GET /api/v1/admin/audit-logs` — Query immutable administrative audit logs.
- `PATCH /api/v1/admin/users/:id/status` — Suspend or activate user accounts.

---

## 7. Environment Configuration Reference

The application uses Zod to validate all environment variables on startup ([`src/config/env.js`](file:///e:/delivery%20backend/src/config/env.js)). If any required variable is missing or invalid, the process exits immediately with a descriptive error.

| Variable                    |   Type   |           Default           | Description                                                                        |
| :-------------------------- | :------: | :-------------------------: | :--------------------------------------------------------------------------------- |
| `NODE_ENV`                  | `string` |        `development`        | Environment mode (`development`, `test`, `production`).                            |
| `PORT`                      | `number` |           `5000`            | HTTP and WebSocket server listening port.                                          |
| `MONGODB_URI`               | `string` |         _Required_          | MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/delivery_management`). |
| `JWT_ACCESS_SECRET`         | `string` |         _Required_          | Secret key for signing 15-minute access tokens.                                    |
| `JWT_REFRESH_SECRET`        | `string` |         _Required_          | Secret key for signing rotating refresh tokens.                                    |
| `JWT_ACCESS_EXPIRES_IN`     | `string` |            `15m`            | Access token lifespan.                                                             |
| `JWT_REFRESH_EXPIRES_IN`    | `string` |            `7d`             | Refresh token lifespan.                                                            |
| `CORS_ORIGIN`               | `string` |             `*`             | Allowed CORS origins (comma-separated or wildcard).                                |
| `LOG_LEVEL`                 | `string` |           `info`            | Pino logging level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`).           |
| `MOCK_PAYMENT_SECRET`       | `string` | `mock_secret_key_udms_2026` | Shared secret for payment HMAC-SHA256 signature verification.                      |
| `DISPATCH_SEARCH_RADIUS_KM` | `number` |            `15`             | Maximum geospatial radius for candidate rider discovery.                           |
| `OFFER_EXPIRY_SECONDS`      | `number` |            `90`             | Time window before a wave-based dispatch offer expires.                            |

---

## 8. Installation & Quickstart Guide

### Step 1: Clone & Install Dependencies

```bash
git clone <repository_url>
cd "delivery backend"
npm install
```

### Step 2: Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Ensure your local MongoDB instance is running at `mongodb://127.0.0.1:27017`.

### Step 3: Seed Database & Create Administrator

```bash
# Provision System Administrator
npm run create-admin

# Seed realistic customers, approved riders, merchants, products, and default pricing config
npm run seed
```

### Step 4: Launch the Server

```bash
# Development mode (with live reload via nodemon)
npm run dev

# Or production mode
npm start
```

### Step 5: Explore & Verify

- **Interactive Swagger UI:** Visit [http://localhost:5000/api-docs](http://localhost:5000/api-docs) in your browser.
- **Health Check:** `curl http://localhost:5000/api/v1/health`
- **Readiness Check:** `curl http://localhost:5000/api/v1/ready`

---

## 9. Operational CLI Tools & Simulator

The `scripts/` directory contains standalone utilities for operational management and testing:

### 1. Administrator Account Generator

```bash
npm run create-admin -- --email=admin@delivery.internal --password=AdminSecure123! --name="Platform Director"
```

### 2. Idempotent Enterprise Data Seeder

```bash
npm run seed
```

Creates:

- Super Admin (`admin@delivery.com` / `Password123!`)
- Demo Customer (`customer@example.com` / `Password123!`)
- Approved Online Rider (`rider.approved@example.com` / `Password123!`)
- Pending Unverified Rider (`rider.pending@example.com` / `Password123!`)
- Organic Foods Merchant (`merchant@organicfoods.com` / `Password123!`)
- Catalog Products with unique SKUs
- Base Pricing Configuration rule

### 3. Database Reset Tool (Development Only)

```bash
npm run reset-data
```

Safely wipes all collections in development without dropping the database structure.

### 4. Real-Time Rider Telemetry Simulator

```bash
npm run simulate:rider
```

Connects to the database, finds an approved rider, marks them `ONLINE`, and transmits simulated GPS coordinates step-by-step from Connaught Place toward India Gate every 2 seconds over Socket.IO, demonstrating live tracking behavior.

---

## 10. Automated Testing & Verification

The test suite uses **Jest**, **Supertest**, and **`mongodb-memory-server`** to execute fast, deterministic, fully isolated integration tests without requiring an active external MongoDB daemon.

```bash
# Run all 9 integration suites (48 tests)
npm test

# Run tests with code coverage analysis
npm run test:coverage

# Run ESLint validation
npm run lint

# Verify Prettier code style
npm run format:check
```

### Test Suite Map

1. [`tests/integration/health.test.js`](file:///e:/delivery%20backend/tests/integration/health.test.js): Health probes, readiness checks, request IDs, 404 handler, malformed JSON.
2. [`tests/integration/auth.test.js`](file:///e:/delivery%20backend/tests/integration/auth.test.js): Registration, bcrypt hashing, rate limiting, rotating refresh tokens with reuse detection.
3. [`tests/integration/orders_pricing.test.js`](file:///e:/delivery%20backend/tests/integration/orders_pricing.test.js): Pricing quotes, integer minor units, immutable snapshots, atomic idempotency caching.
4. [`tests/integration/riders.test.js`](file:///e:/delivery%20backend/tests/integration/riders.test.js): Rider onboarding, admin approval gate, location updates, and timestamp staleness validation.
5. [`tests/integration/dispatch.test.js`](file:///e:/delivery%20backend/tests/integration/dispatch.test.js): Geospatial candidate discovery, multi-factor ranking, atomic offer acceptance, and double-booking defense.
6. [`tests/integration/delivery_tracking.test.js`](file:///e:/delivery%20backend/tests/integration/delivery_tracking.test.js): Forward-only state progression, 6-digit cryptographic OTP verification, and Socket.IO room security.
7. [`tests/integration/notifications_failures.test.js`](file:///e:/delivery%20backend/tests/integration/notifications_failures.test.js): Outbox pattern, retry jobs, delivery failure handling, and return-to-sender workflow.
8. [`tests/integration/payments_merchants.test.js`](file:///e:/delivery%20backend/tests/integration/payments_merchants.test.js): Mock payment intent creation, timing-safe HMAC verification, refunds, and merchant catalog SKU uniqueness.
9. [`tests/integration/admin_analytics_jobs.test.js`](file:///e:/delivery%20backend/tests/integration/admin_analytics_jobs.test.js): Platform analytics, review aggregations, audit logs, and background cron jobs.

---

## 11. Repository Structure

```
e:\delivery backend\
├── .env.example              # Sample environment configuration
├── .gitignore                # Git exclusions
├── .prettierrc               # Prettier styling rules
├── eslint.config.js          # ESLint flat config
├── jest.config.js            # Jest testing configuration
├── package.json              # Project manifest and scripts
├── README.md                 # Complete system documentation
│
├── docs/                     # Engineering Guides & API Specs
│   ├── api-reference.md      # Detailed REST endpoint documentation
│   ├── architecture.md       # High-level system architecture and patterns
│   ├── database-design.md    # Database collections, schemas, and indexing
│   ├── deployment.md         # Production deployment, Docker, and clustering
│   ├── local-setup.md        # Step-by-step developer onboarding
│   ├── order-lifecycle.md    # State machine transition matrix and POD
│   ├── postman_collection.json # Ready-to-import Postman API collection
│   ├── security.md           # Security controls, rate limits, and defenses
│   └── swagger.json          # Complete OpenAPI 3.0 specification
│
├── scripts/                  # Operational CLI Utilities
│   ├── createAdmin.js        # Administrator provisioning script
│   ├── resetDevelopmentData.js # Development database reset script
│   ├── riderSimulator.js     # Live GPS telemetry emitter
│   └── seed.js               # Enterprise sample data seeder
│
├── src/                      # Source Code
│   ├── app.js                # Express application factory and middleware
│   ├── server.js             # HTTP and Socket.IO bootstrap entry point
│   ├── common/               # Shared Constants, Errors, and Utilities
│   │   ├── constants/        # Roles, statuses, payment methods
│   │   ├── errors/           # AppError hierarchy (BadRequest, NotFound, etc.)
│   │   └── utils/            # Haversine distance, token, standard response
│   ├── config/               # Configuration Modules
│   │   ├── cors.js           # Dynamic CORS settings
│   │   ├── database.js       # Mongoose connection manager
│   │   ├── env.js            # Zod environment variable schema
│   │   ├── logger.js         # Pino structured logging instance
│   │   └── socket.js         # Socket.IO initialization and registry
│   ├── integrations/         # External Adapters
│   │   └── payments/         # MockPaymentGateway with HMAC-SHA256
│   ├── jobs/                 # Scheduled Background Cron Jobs
│   │   ├── assignmentExpiry.job.js
│   │   ├── notificationRetry.job.js
│   │   ├── scheduledOrders.job.js
│   │   ├── staleDeliveryMonitor.job.js
│   │   └── index.js
│   ├── middleware/           # Express Middlewares
│   │   ├── authenticate.js   # JWT verification middleware
│   │   ├── authorize.js      # Role-based access control guard
│   │   ├── errorHandler.js   # Global error handling and normalization
│   │   ├── notFound.js       # 404 Route handler
│   │   ├── rateLimiter.js    # Sliding window rate limiter
│   │   ├── requestId.js      # Correlation ID injection
│   │   ├── requireIdempotency.js # Atomic idempotency lock and cache
│   │   └── validate.js       # Zod schema validation middleware
│   ├── modules/              # Modular Monolith Domain Modules
│   │   ├── addresses/        # GeoJSON saved addresses
│   │   ├── admin/            # Administrative actions and auditing
│   │   ├── analytics/        # Business revenue and performance metrics
│   │   ├── audit/            # Immutable audit logs
│   │   ├── auth/             # Login, register, token rotation
│   │   ├── catalog/          # Storefront products and SKU control
│   │   ├── deliveries/       # Delivery state machine, POD, failures
│   │   ├── dispatch/         # Geospatial discovery and ranking engine
│   │   ├── health/           # Health and readiness probes
│   │   ├── idempotency/      # Idempotency storage model
│   │   ├── merchants/        # Merchant onboarding and profiles
│   │   ├── notifications/    # Transactional outbox pattern
│   │   ├── orders/           # Order placement and lifecycle events
│   │   ├── payments/         # Payment records and gateway integration
│   │   ├── pricing/          # Dynamic pricing quotes and config
│   │   ├── reviews/          # Customer delivery reviews
│   │   ├── riders/           # Rider onboarding, availability, telemetry
│   │   ├── tracking/         # Socket.IO room security and telemetry
│   │   └── users/            # User profiles and status
│   └── routes/               # Central API Route Registry (`/api/v1`)
│
└── tests/                    # Integration Test Suites
    ├── fixtures/             # In-memory MongoDB setup and teardown
    └── integration/          # 9 Comprehensive test suites (48 tests)
```

---

## 12. Production Deployment & Security Best Practices

1. **Horizontal Scaling:** When scaling horizontally across multiple Node.js instances or Kubernetes pods:
   - Attach the **`@socket.io/redis-adapter`** so Socket.IO rooms and tracking events broadcast seamlessly across all server replicas.
   - Run the background cron runner (`src/jobs/index.js`) as a dedicated singleton worker container to avoid redundant job triggers.
2. **MongoDB Replica Set:** Use a production MongoDB replica set (`mongodb+srv://...`) to enable transaction support and read-preference load balancing.
3. **Strict Secrets & HTTPS:** Ensure `NODE_ENV=production`, configure strong 64+ character random keys for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, and enforce TLS/SSL at the load balancer or reverse proxy (Nginx / Cloudflare).
4. **Log Forwarding:** In production, Pino emits newline-delimited JSON with correlation IDs (`reqId`). Ingest logs directly into Datadog, Grafana Loki, or AWS CloudWatch for structured distributed tracing.

---

## 📄 License

This project is licensed under the **ISC License**.
