# Order & Delivery Lifecycle State Machine — UDMS

## 1. Unified State Flow Diagram

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Customer creates order
    DRAFT --> CONFIRMED : Customer confirms & selects payment
    CONFIRMED --> DISPATCHING : Submitted to Dispatch Engine

    state Dispatch_Subsystem {
        DISPATCHING --> CANDIDATE_RANKING : Geospatial Discovery
        CANDIDATE_RANKING --> OFFERED : Exclusive Time-Limited Offer
        OFFERED --> REJECTED : Rider Declines / Times Out
        REJECTED --> CANDIDATE_RANKING : Next Best Candidate
        OFFERED --> MANUAL_QUEUE : Max Attempts Exceeded
    }

    OFFERED --> ASSIGNED : Top Rider Accepts

    state Active_Delivery {
        ASSIGNED --> ARRIVED_AT_PICKUP : Rider reaches origin
        ARRIVED_AT_PICKUP --> PICKED_UP : Package collected & OTP generated
        PICKED_UP --> IN_TRANSIT : Rider departs with parcel
        IN_TRANSIT --> ARRIVED_AT_DROPOFF : Rider reaches destination
    }

    ARRIVED_AT_DROPOFF --> DELIVERED : Valid 6-digit OTP verified
    DELIVERED --> REVIEWED : Customer submits rating (1-5)
    DELIVERED --> [*]

    state Exception_Branches {
        ASSIGNED --> CANCELLED : Cancelled before pickup
        PICKED_UP --> FAILED : Recipient unreachable / damaged
        FAILED --> RETURN_REQUIRED : Return initiated
        RETURN_REQUIRED --> RETURNED : Handed back to origin
    }
```

## 2. Transition Guard Rules

1. **Order Confirmation:**
   - Precondition: Valid pickup and drop coordinates, package dimensions, verified quote.
   - Actor: Customer (owner) or Admin.
2. **Offer Acceptance:**
   - Precondition: Offer status is `PENDING`, `expiresAt > now`, Rider has available capacity (`activeDeliveryCount < maximumConcurrentDeliveries`).
   - Concurrency Guarantee: Handled atomically via conditional `findOneAndUpdate`. If two riders concurrently race to accept or claim capacity, exactly one succeeds and the other receives `409 Conflict`.
3. **Proof of Delivery OTP Verification:**
   - Precondition: Delivery status is `IN_PROGRESS` or `ARRIVED_AT_DROPOFF`.
   - Evidence Requirement: SHA-256 hash of submitted 6-digit OTP must match `proofOfDelivery.otpHash`.
   - Post-condition: Atomically decrements rider's `activeDeliveryCount` by 1 and increments `totalCompletedDeliveries` by 1.
4. **Cancellation Post-Pickup:**
   - Direct cancellation is prohibited once package is `PICKED_UP` or `IN_PROGRESS`. It must transition to `FAILED` and `RETURN_REQUIRED` to preserve custody and physical package accountability.
