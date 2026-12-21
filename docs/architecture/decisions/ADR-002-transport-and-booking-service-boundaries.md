# ADR-002: Transport Service and Booking Service Boundaries

- **Project:** Transportation Platform
- **Status:** Accepted (Service Boundary Decision)
- **Date:** 2026-12-16
- **Decision Scope:** Coach / Scheduled Transport Booking
- **Related Services:** `transport-service`, `booking-service`

---

## 1. Context

The Transportation Platform supports multiple transportation modes, including buses, coaches, limousines, trains, metro, and taxis.

Scheduled transportation services, such as buses, coaches, and limousines, require a booking workflow involving:

- Transport providers and their services.
- Vehicles and seat layouts.
- Routes, stops, schedules, and trips.
- Seat inventory and availability.
- Booking and passenger information.
- Payment and refund processing.
- Voucher management.

These concerns have different ownership and consistency requirements.

In particular, seat inventory must support concurrent booking attempts. A customer must not be able to hold or purchase a seat that has already been reserved or sold to another customer.

The system also needs to coordinate trip information and seat availability during trip searches.

The architecture must establish clear service boundaries while keeping the initial implementation manageable for a solo developer.

## 2. Decision

The system will use two services for the initial scheduled transportation booking workflow:

1. `transport-service`: owns transport catalog and operational trip information.
2. `booking-service`: owns seat inventory and booking-related transactions, including payment and refund records.

Payment and booking will remain separate domain concepts with independent lifecycles, but they will initially be implemented within `booking-service` and share its database.

The platform will not introduce a standalone `payment-service` in this version.

## 3. Service Responsibilities

### 3.1. transport-service

Owns transport catalog, provider configuration, and scheduled trip information.

Main responsibilities:

- Manage transport providers and provider staff.
- Manage provider services.
- Manage vehicles and vehicle types.
- Manage vehicle layouts and seat definitions.
- Manage routes and route stops.
- Manage trips and schedules.
- Manage seat classes and trip fares.
- Manage pickup and drop-off configuration through route stops.
- Manage service options.
- Manage operational trip status (§16).
- Manage provider cancellation policies (§12).
- Coordinate trip cancellation with `booking-service` (§9).
- Provide trip search and trip detail APIs.

Expected domain entities include:

- `Provider`
- `ProviderStaff`
- `ProviderService`
- `Vehicle`
- `VehicleType`
- `VehicleLayout`
- `Seat`
- `Route`
- `RouteStop`
- `Stop`
- `Trip`
- `Schedule`
- `SeatClass`
- `TripFare`
- `ServiceOption` (deferred, see §17)
- `CancellationPolicy` (see §12)
- `TripCancellationRequest`

The service owns the seat layout definition, not the mutable seat availability of each individual trip.

### 3.2. booking-service

Owns transactional booking data and mutable seat inventory for scheduled trips.

Main responsibilities:

- Initialize seat inventory for trips when providers open them for sale.
- Manage per-trip seat availability.
- Manage temporary seat holds and expiration.
- Manage bookings and booking items.
- Manage passenger information.
- Manage booking options.
- Manage payment records and payment transactions.
- Manage refund records and refund transactions.
- Manage voucher definitions and voucher usage for the initial version.
- Manage booking status transitions and history.
- Manage cancellation workflows.
- Issue ticket codes through booking items.

Expected domain entities include:

- `TripInventory`
- `TripSeat`
- `InventoryHold`
- `Booking`
- `BookingItem`
- `Passenger`
- `BookingStatusHistory`
- `Cancellation`
- `Refund`
- `Payment`
- `PaymentTransaction`
- `RefundTransaction`
- `Voucher` (deferred, see §7)
- `VoucherUsage` (deferred, see §7)
- `BookingOption` (deferred, see §17)

`BookingItem` will contain `ticketCode`. A separate `Ticket` entity will not be introduced in the initial version.

Passenger details are stored on `BookingItem` in the initial version, as in the ERD. A separate `Passenger` entity is not required until passenger profiles are reused.

`TripInventory` is one record per trip in `booking-service`. It is the trip-level lock target for inventory operations, stores the trip's sale state (`OPEN`, `SALE_CLOSED`, `CANCELLED`), the `providerId` and departure time snapshot, and the idempotency key and result of a trip cancellation.

`Cancellation` records why a booking was cancelled (`CancellationReason`: `CUSTOMER_REQUEST`, `TRIP_CANCELLED`) and the refund percentage and amount that applied.

The service will store `providerId` as a reference or snapshot in booking-related data to support provider-level access and management without cross-service database relationships.

### 3.3. Payment and Booking Relationship

Payment and booking are separate domain concepts.

However, they will initially share the same service and database because their transactional workflows are closely related.

This allows local database transactions to coordinate changes involving:

- Booking status.
- Trip seat inventory.
- Payment records.
- Voucher usage.
- Refund records.

External payment gateway operations remain outside the local database transaction.

Payment callbacks must be processed safely, including duplicate callbacks and asynchronous responses. The late-payment policy is defined in §13.

## 4. Data Ownership and Database Boundaries

Each service owns its own database and is responsible for its own data.

For local development, the system may use a single PostgreSQL container with separate databases and credentials for each service.

### 4.1. Database ownership

| Data | Owner |
|---|---|
| Provider and ProviderStaff | transport-service |
| Vehicle and VehicleLayout | transport-service |
| Seat layout definitions | transport-service |
| Route, RouteStop and Stop | transport-service |
| Trip, Schedule and TripFare | transport-service |
| SeatClass and ServiceOption | transport-service |
| TripSeat and InventoryHold | booking-service |
| Booking and BookingItem | booking-service |
| Passenger and BookingOption | booking-service |
| Payment and PaymentTransaction | booking-service |
| Refund and RefundTransaction | booking-service |
| Voucher and VoucherUsage | booking-service |
| TripInventory | booking-service |
| Cancellation and BookingStatusHistory | booking-service |
| TripCancellationRequest | transport-service |
| CancellationPolicy | transport-service |

Cross-service relationships use identifiers such as `tripId`, `providerId`, and `vehicleId`.

The services must not directly access or modify each other's databases.

### 4.2. Seat inventory initialization

**Status: Accepted**

When a Provider opens a trip for sale:

1. `transport-service` validates the trip and its assigned vehicle configuration.
2. The system obtains the seat layout associated with the trip.
3. `booking-service` initializes the corresponding `TripSeat` records.
4. The trip is considered open for sale only after inventory initialization succeeds.

Inventory initialization must be idempotent to prevent duplicate `TripSeat` records when the operation is retried.

The system will not wait until the first customer opens the seat map to initialize inventory.

Inventory initialization must never reopen a cancelled trip. If a cancellation reaches `booking-service` before any inventory exists, `booking-service` records a `TripInventory` in `CANCELLED` status (tombstone), and later initialization requests for that trip are rejected.

The initialization request carries the complete sale configuration of the trip: seat layout snapshot, fares per seat class, pickup and drop-off stops, the provider's cancellation policy, departure time and `providerId` (§12). `booking-service` then does not call `transport-service` while holding seats, creating bookings or cancelling bookings.

### 4.3. Vehicle and seat layout changes after opening for sale

**Status: Deferred / Out of Scope**

The initial version will not support changing a vehicle or its seat layout after a trip has opened for sale.

The same applies (§12) to fares, pickup and drop-off stops and the cancellation policy of that trip.

The vehicle configuration and seat layout will be treated as fixed for that trip.

A future version must define how to handle existing bookings, seat reassignment, customer notification, and refunds before supporting such changes.

## 5. Trip Search and Seat Availability

Trip search requires both catalog information and current seat availability.

`transport-service` owns trip search, while `booking-service` owns the authoritative seat inventory.

**Decision: Use synchronous batch availability queries for the initial version.**

The expected flow is:

1. The frontend sends a trip search request to `transport-service`.
2. `transport-service` queries candidate trips using origin, destination, date, and other catalog filters.
3. `transport-service` sends the candidate `tripIds` to an internal batch availability API exposed by `booking-service`.
4. `booking-service` returns the available seat count for each trip.
5. `transport-service` filters trips according to passenger count, applies sorting and pagination, and returns the search results.

An example internal API:

`POST /internal/inventory/availability/batch`

The request should contain a collection of `tripIds`.

The response should provide availability information for each requested trip.

A batch API is required to avoid making one request per trip.

### 5.1. Availability consistency

Availability returned during trip search is a point-in-time snapshot.

It does not guarantee that seats will still be available when the customer selects them.

`booking-service` must recheck availability and perform an atomic inventory hold when a customer attempts to reserve seats.

### 5.2. Booking service unavailable during search

If `booking-service` is unavailable:

- `transport-service` may still return trip catalog information.
- Seat availability must be marked as unknown or unavailable.
- The system must not infer available seats from the configured vehicle seat count.
- The frontend must not allow the customer to proceed with a booking based on unknown availability.

The detailed response format and fallback behavior will be defined during API design.

### 5.3. Rejected alternatives

**Option B: Push availability updates from booking-service to transport-service**

Not selected for the initial version because it introduces replicated availability data, synchronization delays, retry requirements, and eventual consistency.

**Option C: Let the frontend call both services and merge the results**

Rejected because it moves business composition logic to the frontend and makes server-side filtering, sorting, and pagination difficult to implement consistently.

## 6. Cross-Service References and Provider Access

`Provider` and `ProviderStaff` belong to `transport-service`.

`booking-service` stores `providerId` as a reference or snapshot in booking-related records.

This allows provider-facing features to identify bookings belonging to a particular provider without introducing cross-service foreign keys.

Authorization must be enforced by the relevant backend service. The frontend and API Gateway must not be treated as the only authorization boundary.

Provider-facing booking views go through `transport-service`: it checks `ProviderStaff` membership and then calls an internal `booking-service` API (`GET /internal/providers/{providerId}/trips/{tripId}/bookings`), which checks the `providerId` against `TripInventory`. Provider membership is therefore checked in one place.

The `provider` role is held by `identity-service`. When an administrator approves a provider, `transport-service` grants the role through an internal `identity-service` API, and it resolves staff email addresses to user IDs the same way (§18). Access to a specific provider's data is always checked through `ProviderStaff`, not only through the role in the token.

## 7. Voucher Management

**Status: Accepted (rules) — implementation Deferred until after the initial MVP sprints**

For the initial version, both voucher definitions and voucher usage will be owned by `booking-service`.

This includes:

- Voucher code.
- Expiration date.
- Usage limits.
- Eligibility conditions.
- Voucher application to bookings.
- Voucher usage records.

This keeps voucher usage close to booking and payment lifecycle management.

Voucher usage rules:

| Event | Voucher usage |
|---|---|
| Customer creates a booking | Reserve one usage (`VoucherUsage = RESERVED`, `Voucher.reserved_count + 1`) with a conditional update ensuring `reserved_count + used_count < usage_limit` |
| Payment succeeds and the booking is confirmed | `RESERVED → REDEEMED` (`reserved_count - 1`, `used_count + 1`) |
| Payment fails while the booking is still valid | No change; the reservation remains until the booking ends |
| Booking expires | `RESERVED → RELEASED` |
| A confirmed booking is cancelled (customer or trip cancellation) | `REDEEMED → RELEASED` (`used_count - 1`) |
| Payment succeeds after the booking has expired or been cancelled | No usage is redeemed; the payment is refunded (§13) |

The voucher validity period is checked only when the booking is created; the reservation is honoured until the booking ends. One voucher per booking. Per-customer limits remain a later option.

The initial MVP keeps `Booking.discountAmount = 0` and does not implement vouchers.

## 8. Payment Gateway Simulator

**Status: Accepted**

The initial system will use a simulated payment gateway rather than a real external payment provider.

The simulator is a **standalone Spring Boot application** (`payment-gateway-simulator`) in `base-backend`, used only in local development and tests. It keeps its state in memory.

Rationale: the scenarios the platform must handle (delayed callbacks, duplicate callbacks, lost refund responses) require real HTTP callbacks. A standalone simulator keeps the `booking-service` integration code identical to a future real gateway integration and keeps simulator code out of `booking-service`.

Minimum simulator behaviour:

- Create payment requests with a deadline and reject payment after that deadline.
- Let the frontend choose the result in local development, optionally with delay or duplicate callbacks.
- Send signed callbacks (HMAC-SHA256 over timestamp and body, shared secret from an environment variable) through the API Gateway route `/api/payment-callbacks/**`.
- Accept refunds with an idempotency key, return the original result for a repeated key, and allow querying a refund by key.

The alternatives (a module inside `booking-service`, or a direct "choose result" endpoint in `booking-service`) were rejected because they bypass the HTTP callback path or place simulator code in the production service.

External gateway operations cannot be assumed to participate in the local PostgreSQL transaction.

## 9. Trip Cancellation

**Status: Accepted**

Providers must be able to cancel trips because of operational problems such as vehicle failure or schedule changes. All affected bookings must be handled consistently.

### 9.1. Business rules

- Only provider staff of the provider that owns the trip may cancel it, and only before the departure time. The provider staff position allowed to cancel is open; the default is `MANAGER`.
- `CONFIRMED` bookings become `CANCELLED` with a 100% refund (`RefundReason = TRIP_CANCELLED`). The provider's cancellation policy does not apply.
- `PENDING_PAYMENT` bookings become `CANCELLED` and their seats are released. No refund is created when no payment has succeeded. A payment success that arrives later is refunded according to §13.
- Active holds that have not become bookings are released.
- Voucher usage is released according to §7.
- Customers are notified when notification delivery exists (§17).

### 9.2. Trip state

The trip moves to `CANCELLING` before `booking-service` is called and to `CANCELLED` only after `booking-service` confirms the cancellation. A trip in `CANCELLING` is hidden from search and never returns to `ON_SALE`.

Seat holds are strictly blocked from the moment `booking-service` closes the trip inventory. Between the transition to `CANCELLING` and that moment, the trip is hidden from search, and any hold or booking created in that window is cancelled, with a refund where a payment succeeded, when the cancellation is processed. This window was accepted instead of having `booking-service` call `transport-service` on every hold.

### 9.3. Integration

The integration uses a synchronous internal API call from `transport-service` to `booking-service`, with retries in `transport-service`:

1. `transport-service` validates the request, moves the trip to `CANCELLING` with a conditional update, and stores a `TripCancellationRequest` (unique `tripId`, `PENDING`) in the same transaction.
2. `transport-service` calls `POST /internal/trips/{tripId}/cancellation` with `cancellationId`, `providerId`, `reason`, `requestedBy` and `requestedAt`.
3. `booking-service` processes the whole trip in one local transaction: locks `TripInventory`, sets it to `CANCELLED`, cancels the affected bookings, releases holds and seats, releases voucher usage and creates `Refund` records in `PENDING` status.
4. On success `transport-service` marks the request `SUCCEEDED` and the trip `CANCELLED`. Refunds are executed later by the refund worker; the trip does not wait for them.
5. On timeout, connection error or `5xx`, the request stays `PENDING` and a retry job resends the same `cancellationId` with backoff (30 s, 1, 2, 5, 10 minutes, then every 15 minutes, at most 12 attempts). A `4xx` response or exhausted retries move the request to `MANUAL_REVIEW`; an administrator can retry it. The trip stays in `CANCELLING` in all these cases.

Idempotency is per `tripId`: `transport-service` relies on the unique `TripCancellationRequest.tripId` and the conditional trip update; `booking-service` relies on locking `TripInventory` and returns the stored cancellation result with `replayed = true` for repeated requests.

RabbitMQ, Outbox and polling were considered and rejected for this flow in the current version. The initial Backend Base does not include a message broker.

Batch processing of very large trips is deferred; a coach trip is processed within one transaction.

## 10. Reconciliation and Commission

**Status: Deferred**

Provider reconciliation, platform commission calculation, and settlement workflows are outside the scope of this ADR's initial implementation.

These concerns will be designed in a later version.

## 11. Future Extraction of Payment Service

A standalone `payment-service` may be considered in the future if the platform develops multiple independent payment workflows, such as:

- Scheduled transport bookings.
- Taxi rides.
- Other transportation services.

The initial architecture will not introduce this service solely in anticipation of future reuse.

If extraction becomes necessary, the migration must define payment ownership, service communication, transaction consistency, and the required Saga or event-driven workflows.

## 12. Sale Configuration Snapshot

**Status: Accepted**

When a provider opens a trip for sale, `transport-service` sends the complete sale configuration of the trip to `booking-service` as part of inventory initialization: seat layout snapshot, fares per seat class, pickup and drop-off stops, the provider's cancellation policy, the departure time and `providerId`.

In the initial version, these values cannot be changed after the trip has opened for sale.

`transport-service` stores provider cancellation policies in a new `CancellationPolicy` entity (thresholds of hours before departure and refund percentages).

Rationale: `booking-service` can hold seats, create bookings and calculate customer refunds without synchronous calls to `transport-service`, and every booking uses the configuration that was published when the trip opened.

## 13. Late Payment and Refund Policy

**Status: Accepted**

- The payment deadline at the gateway is one minute earlier than the booking hold expiry.
- A payment success is processed by the booking confirmation transaction. The booking is confirmed only if, at the time the transaction runs, the booking is `PENDING_PAYMENT`, its `expiresAt` has not passed, the trip inventory is not `CANCELLED` and the hold still owns all seats.
- The decision uses the processing time (taken once from the application's injected `Clock` inside the transaction), not the gateway's `paidAt`. Both `paidAt` and `callbackReceivedAt` are stored for support and audit.
- Otherwise the payment is recorded as `SUCCEEDED`, the booking is not restored and a `Refund` of 100% of the paid amount is created. The refund reason is derived from the booking: `LATE_PAYMENT` (expired, or cancelled by the customer), `TRIP_CANCELLED` (cancelled because of the trip), `DUPLICATE_PAYMENT` (already confirmed by another payment).
- Refunds with reasons `LATE_PAYMENT`, `DUPLICATE_PAYMENT` and `TRIP_CANCELLED` are not deducted from provider reconciliation.
- Restoring an expired booking when seats are still available, and extending holds while a payment is pending, were considered and deferred.

## 14. Booking, Payment and Refund Lifecycle

**Status: Accepted**

| Entity | States |
|---|---|
| `Booking` | `PENDING_PAYMENT → CONFIRMED → CANCELLED`; `PENDING_PAYMENT → EXPIRED`; `PENDING_PAYMENT → CANCELLED` (trip cancellation). `EXPIRED` is final. |
| `Payment` | `PENDING → SUCCEEDED / FAILED / EXPIRED`; `EXPIRED → SUCCEEDED`. Only gateway results change a payment. |
| `Refund` | `PENDING → SUCCEEDED / MANUAL_REVIEW` |
| `RefundReason` | `LATE_PAYMENT`, `DUPLICATE_PAYMENT`, `CUSTOMER_CANCELLATION`, `TRIP_CANCELLED` |
| `InventoryHold` | `ACTIVE → CONVERTED / EXPIRED / RELEASED` |
| `TripSeat` | `AVAILABLE → HELD → SOLD`; `HELD → AVAILABLE`; `SOLD → AVAILABLE` |
| `TripInventory` | `OPEN ⇄ SALE_CLOSED → CANCELLED` |

Relationships:

- A booking has one or more payments (attempts), with at most one `PENDING` payment at a time.
- A payment has one or more `PaymentTransaction` records: an append-only log of requests to and callbacks from the gateway, used for duplicate detection and audit.
- A payment has at most one refund (unique `Refund.paymentId`).
- A refund has one or more `RefundTransaction` records, one per attempt sent to the gateway, all using the refund ID as idempotency key.

The hold expiry is stored on `InventoryHold`, not on `TripSeat`. Seat holds last 10 minutes, one fixed value for the whole system. A customer has at most one active hold per trip, a booking contains at most 5 passengers, a hold is invalid from its expiry time regardless of when the expiry job runs, and the countdown shown to customers uses the server's `expiresAt`. Holds are rejected less than 30 minutes before departure.

## 15. Transaction Boundaries, Locking and Idempotency

**Status: Accepted**

- External calls (gateway, other services) never run inside a database transaction.
- Payment callback processing, booking expiry and trip cancellation are each one local transaction in `booking-service`.
- Refunds are created as `PENDING` records inside those transactions and executed by a refund worker outside them. The `PENDING` record is the durable work item; an Outbox is not required in the current version.
- Lock order in `booking-service`: `TripInventory → Booking → InventoryHold → TripSeat → Voucher → Payment → Refund`. Seat holds, booking creation, payment creation, callbacks, expiry and customer cancellation lock `TripInventory` `FOR SHARE`; trip cancellation and sale-state changes lock it `FOR UPDATE`.
- State changes use conditional updates; idempotency never relies on in-memory flags.
- Duplicate protection: unique `PaymentTransaction` gateway event ID for callbacks; unique `Refund.paymentId`, one refund idempotency key per refund and conditional status updates for refunds; unique `TripCancellationRequest.tripId` and the `TripInventory` lock for trip cancellation.
- Background workers claim work with a lease column, so two workers never process the same item.

## 16. Trip Status

**Status: Accepted**

`Trip` uses a single `TripStatus` enum and the ERD column `is_open_for_sale` is removed:

`DRAFT → ON_SALE ⇄ SALE_CLOSED → DEPARTED → COMPLETED`; `DRAFT / ON_SALE / SALE_CLOSED → CANCELLING → CANCELLED`.

Opening, closing and reopening sales update `TripInventory` in `booking-service` through the same internal API family as cancellation. `transport-service` changes the trip status only after `booking-service` succeeds (except `CANCELLING`, which is set before the call).

## 17. Initial MVP Scope

**Status: Accepted**

The coach booking MVP follows the Base week and Sprints 1–3 of the project task list. Vouchers, bank transfer payments and service options with additional prices are deferred until after Sprint 3. The data model keeps room for them (`Booking.discountAmount`, `Payment.method`).

Notification delivery is designed with the notification work in Sprint 3. Until then, booking status history and cancellation records are the durable source of information for customers.

## 18. Internal API Authentication

**Status: Accepted**

- Internal endpoints (`/internal/**`) have no route in the API Gateway and are called directly between services.
- Each calling service has its own secret, provided through environment variables and sent in the `X-Internal-Token` header.
- `booking-service` additionally checks the `providerId` of trip-level requests against `TripInventory`.
- This applies to inventory initialization, sale-state changes, batch availability, provider booking views and trip cancellation.
- `transport-service` also calls internal `identity-service` APIs to grant or revoke the `provider` role and to look up a user by email, with its own secret for that target.

## 19. User Authentication

**Status: Accepted**

`identity-service` signs access tokens with RS256 and publishes its public keys (JWKS). `transport-service` and `booking-service` validate tokens themselves as resource servers. The API Gateway is not the only security boundary, and services never trust user identity or roles sent by the client.

## 20. Consequences

### Positive consequences

- Clear separation between transport catalog and transactional booking responsibilities.
- Seat inventory has one authoritative owner.
- Seat holds and booking operations can use local PostgreSQL transactions.
- Payment and booking can coordinate local state changes without introducing a distributed transaction between separate services.
- Trip search can combine catalog and availability data through a batch API.
- The initial architecture remains manageable for a solo developer.
- Future extraction of payment responsibilities remains possible.

### Negative consequences

- Trip search depends on synchronous communication with `booking-service` for availability.
- Availability may be unavailable even when trip catalog information is accessible.
- `booking-service` initially owns several related but distinct business concerns.
- Future extraction of payment or voucher management will require additional integration and migration work.
- Cross-service workflows, including trip cancellation, require explicit failure and retry handling.

## 21. Decision Summary

| Decision | Status |
|---|---|
| Separate `transport-service` and `booking-service` | Accepted |
| `transport-service` owns vehicle and seat layout definitions | Accepted |
| `booking-service` owns per-trip seat inventory (`TripInventory`, `TripSeat`, `InventoryHold`) | Accepted |
| Payment remains inside `booking-service` initially | Accepted |
| Payment and booking remain separate domain concepts | Accepted |
| Initialize `TripSeat` when Provider opens a trip for sale; never reopen a cancelled trip | Accepted |
| No vehicle or seat layout changes after opening for sale in the initial version | Deferred / Out of Scope |
| Sale configuration snapshot at opening (fares, stops, cancellation policy) and `CancellationPolicy` entity | Accepted |
| Synchronous batch availability API for trip search | Accepted |
| Voucher definition and usage owned by `booking-service`; reserve on booking creation | Accepted (implementation deferred) |
| `ProviderStaff` owned by `transport-service` | Accepted |
| Store `providerId` in booking-related data | Accepted |
| Seat hold: 10 minutes, one active hold per customer and trip, at most 5 passengers | Accepted |
| Payment Gateway Simulator as a standalone application | Accepted |
| Late payment: refund 100%, never restore an expired booking; gateway deadline one minute earlier | Accepted |
| Booking, Payment, Refund, InventoryHold, TripSeat, TripInventory lifecycles | Accepted |
| Lock order, conditional updates, refund worker without Outbox | Accepted |
| Provider trip cancellation: synchronous internal call with retries, `CANCELLING` state | Accepted |
| Single `TripStatus` enum | Accepted |
| MVP scope: vouchers, bank transfer and service options deferred | Accepted |
| Internal API authentication with per-caller secret | Accepted |
| RS256 access tokens validated by each service | Accepted |
| Provider staff position allowed to cancel trips | Open (default `MANAGER`) |
| Refund retry count and backoff | Open (default 5 attempts: 1, 2, 4, 8, 16 minutes) |
| Provider view of bookings per trip through `transport-service` | Accepted |
| `provider` role granted through internal `identity-service` API on provider approval | Accepted |
| Operations and reporting pages (task 34) | Separate design for Sprint 3 |
| Reconciliation and commission | Deferred |
| Notification delivery | Deferred (Sprint 3) |

## 22. Related Documents

- Product Definition
- Overall Use Case
- Coach Booking Use Cases
- Backend Base Design
- Coach Booking Design (`docs/coach-booking-design-plan/coach-booking-design.md`)
- Database / ERD Design (to be updated after domain decisions are finalized)

---

**Note:** This ADR defines the initial service boundaries and records the current architectural decisions. Open and proposed topics must be resolved before their corresponding detailed implementation designs are finalized.