# Architecture Documentation — Universal Delivery Management System (UDMS)

## 1. Architectural Overview

The Universal Delivery Management System (UDMS) is designed as a **Modular Monolith** in Node.js (CommonJS), Express.js, and MongoDB (via Mongoose). It eliminates third-party logistics dependencies (Shiprocket, Swiggy, Uber Direct, Delhivery) by implementing all critical delivery mechanics entirely in-house:

- Dynamic pricing engine in integer minor currency units.
- Geospatial Haversine calculation and ETA estimation.
- Nearby rider candidate discovery and normalized ranking engine.
- Concurrency-safe atomic offer claims and workload capping.
- Strict finite state machines for orders, offers, deliveries, and payments.
- Real-time GPS tracking and event fan-out via authenticated Socket.IO rooms.
- Cryptographic OTP verification for proof-of-delivery.
- Reliable outbox pattern for notification persistence and background retries.

```mermaid
graph TD
    Client[Web / Mobile Clients] -->|REST API /api/v1| Express[Express HTTP Server]
    Client <-->|WebSocket| SocketIO[Socket.IO Server]

    subgraph Core Modules
        Auth[Authentication & JWT]
        Pricing[Pricing Engine]
        Orders[Order Management]
        Dispatch[Custom Dispatch Engine]
        Deliveries[Delivery State Machine]
        Riders[Rider Management]
        Tracking[Tracking & Socket Subscriptions]
        Payments[Payments & Mock Gateway]
        Notifications[Outbox & Notifications]
        Admin[Admin & Analytics]
    end

    subgraph Data Layer
        MongoDB[(MongoDB Database)]
    end

    subgraph Background Jobs
        ExpiryJob[Offer Expiry & Reassignment]
        ScheduledJob[Scheduled Orders Dispatch]
        RetryJob[Notification Outbox Retry]
        StaleJob[Stale Delivery Monitor]
    end

    Express --> Auth
    Express --> Pricing
    Express --> Orders
    Express --> Dispatch
    Express --> Deliveries
    Express --> Riders
    Express --> Payments
    Express --> Notifications
    Express --> Admin

    SocketIO --> Tracking

    Auth --> MongoDB
    Orders --> MongoDB
    Dispatch --> MongoDB
    Deliveries --> MongoDB
    Riders --> MongoDB
    Payments --> MongoDB
    Notifications --> MongoDB

    ExpiryJob --> Dispatch
    ScheduledJob --> Dispatch
    RetryJob --> Notifications
```

## 2. Key Modules & Separation of Concerns

### 2.1 Pricing Engine (`src/modules/pricing`)

Calculates delivery fees without floating-point arithmetic errors by utilizing integer minor units (paise for INR). The formula calculates:

1. `baseFare`: Base pickup charge.
2. `distanceCharge`: Kilometers multiplied by per-km rate.
3. `weightCharge`: Extra tier per kg above 1kg.
4. `handlingFee`: Fixed package handling charge.
5. Clamps between `minimumFee` and `maximumFee`.
6. Surge Multiplier (1.0x to 5.0x).
7. GST / Tax calculation.
   Generates cryptographically validated time-limited `PricingQuote` records. Orders verify quote freshness and lock quotes upon creation.

### 2.2 Dispatch & Candidate Ranking (`src/modules/dispatch`)

Calculates candidate suitability using a composite normalized penalty score:
$$\text{Score} = (0.50 \times \text{NormDistance}) + (0.30 \times \text{Workload}) + (0.20 \times \text{RatingPenalty})$$

- $\text{NormDistance} = \min(\text{DistanceMeters} / (\text{RadiusKm} \times 1000), 1.0)$
- $\text{Workload} = \text{ActiveDeliveries} / \text{MaxCapacity}$
- $\text{RatingPenalty} = (5.0 - \text{Rating}) / 4.0$
  **Lower score is strictly better.** The candidate with the lowest penalty score receives an exclusive, time-limited offer (`DeliveryOffer`).

### 2.3 Delivery State Machine (`src/modules/deliveries`)

Guarantees strictly forward status transitions:
`PENDING_ASSIGNMENT` $\to$ `OFFERED` $\to$ `ACCEPTED` $\to$ `ARRIVED_AT_PICKUP` $\to$ `PICKED_UP` $\to$ `IN_PROGRESS` $\to$ `ARRIVED_AT_DROPOFF` $\to$ `DELIVERED`.
Alternative branches: `CANCELLED`, `FAILED`, `RETURN_REQUIRED`, `RETURNED`.

### 2.4 Real-Time Tracking & Proof of Delivery (`src/modules/tracking`)

- Sockets require JWT authentication during handshake.
- Clients can only join tracking room `delivery:<id>` if verified as the ordering customer, the assigned rider, or an administrator.
- Proof of delivery requires the rider to submit the 6-digit customer OTP. The backend validates the SHA-256 hash before closing the delivery and releasing rider capacity.
