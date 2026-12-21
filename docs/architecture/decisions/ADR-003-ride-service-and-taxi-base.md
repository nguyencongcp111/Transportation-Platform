# ADR-003: Ride Service and Taxi Base

- **Project:** Transportation Platform
- **Status:** Accepted (approved by the project owner on 2026-12-17)
- **Date:** 2026-12-17
- **Decision Scope:** Taxi base – service boundary, driver onboarding, vehicles, vehicle types and fares, driver availability
- **Related Services:** `ride-service` (new), `identity-service`, `api-gateway`

---

## 1. Context

Taxi is a real-time dispatch and trip-management domain with its own lifecycle, distinct from scheduled seat
booking (Phase 0 §2.5). The taxi business flows are described in
[`taxi-booking-activity-design.md`](../../taxi-booking-design-plan/taxi-booking-activity-design.md) (UCTaxi01–04,
decisions T1–T20 and review decisions D1–D15). That document leaves open which service owns drivers, location and
fares (§7.1).

The first implementation step is a **taxi base**: the technical skeleton of the taxi service plus the data that
dispatch will need (Phase 6, task 45):

- A driver submits a profile and a vehicle; an administrator approves or rejects it.
- Platform-defined standard vehicle types and their fare rules (D4, D9).
- An approved driver switches between offline and available (D5).

Ride requests, dispatch, location, payment and partner-company drivers are not part of the base.

## 2. Decision

A new service, `ride-service`, owns the taxi domain. In the base it owns drivers, driver vehicles, standard
vehicle types, fare rules and driver availability. Later taxi capabilities (location, `Ride`, ride offers, ride
payments per D12) are added to the same service.

Partner taxi companies remain providers in `transport-service`. `ride-service` only stores a nullable
`providerId` reference, which is always empty in the base.

## 3. Service Responsibilities

### 3.1. `ride-service` (base)

- Driver profile and onboarding status.
- The driver's vehicle (one vehicle per driver).
- Standard taxi vehicle types and versioned fare rules.
- Driver availability.
- Administrator review of driver profiles and fare rule changes.

### 3.2. `identity-service`

- Grants the `driver` role when a signed-in user registers as a driver (§5.1).
- Remains the only issuer of access tokens.

### 3.3. Not owned by `ride-service`

- User accounts, roles and authentication (`identity-service`).
- Providers, including partner taxi companies (`transport-service`).
- Coach vehicles, seat layouts and coach vehicle types (`transport-service`). A taxi vehicle and a coach vehicle
  are different concepts: a taxi vehicle has no seat layout and belongs to a driver.

## 4. Data Ownership

| Data | Owner |
|---|---|
| `driver` (profile, onboarding status, availability, nullable `provider_id`) | `ride-service` |
| `driver_vehicle` | `ride-service` |
| `taxi_vehicle_type` (platform standard types) | `ride-service` |
| `fare_rule` (versioned per vehicle type) | `ride-service` |
| Users and roles | `identity-service` |
| Providers | `transport-service` |

`ride-service` has its own database `ride_db` owned by `ride_user` (not a superuser). Cross-service references are
IDs only (`driver.user_id` = identity user ID), without foreign keys.

## 5. Driver Onboarding

**Status: Accepted**

### 5.1. Role grant at registration

- A signed-in user presses **Đăng ký làm tài xế**. `identity-service` adds the `driver` role to that user. The
  operation is idempotent and needs no call between services.
- The response is a new session (access token and rotated refresh cookie, same shape as login), so the new role is
  in the token immediately.
- The `driver` role means "has access to the driver area". Whether the driver may drive is decided by
  `ride-service` through the onboarding status.

### 5.2. Profile and vehicle submission

- In the driver area the user submits a profile (full name, phone number, driving licence number) and one vehicle
  (licence plate, make and model, colour, standard vehicle type).
- The licence plate is unique across drivers, compared after normalisation (upper case, spaces, dots and dashes
  removed).
- Submission sets the profile to **PENDING**.
- While **PENDING** or **REJECTED** the driver may edit and resubmit; resubmission sets **PENDING** again and
  clears the rejection reason.
- After **APPROVED** the profile and vehicle cannot be changed in the base.

### 5.3. Review

- An administrator lists profiles by status, opens one and approves it or rejects it with a reason.
- Only a **PENDING** profile can be reviewed.
- Approval also approves the vehicle and attaches it to the driver ("gán xe", task 45).
- The reviewer and review time are stored on the profile.

### 5.4. Onboarding status

`PENDING → APPROVED` · `PENDING → REJECTED` · `REJECTED → PENDING` (resubmission).
Suspending an approved driver is out of scope for the base.

## 6. Vehicle Types and Fare Rules

**Status: Accepted**

- Standard taxi vehicle types are defined by the platform (D4) and created by a migration:
  `TAXI_4` "Taxi 4 chỗ" (4 seats) and `TAXI_7` "Taxi 7 chỗ" (7 seats).
- Each vehicle type has versioned fare rules: base fare, price per km, price per minute, minimum fare (VND, integer),
  `effective_from`, created by, created at (D9 formula:
  `max(minimum, base + per_km × km + per_minute × estimated minutes)`).
- The current rule of a type is the version with the latest `effective_from` not after now.
- An administrator changes a fare by adding a new version that takes effect immediately; versions are never
  edited or deleted, so the version history is the audit trail of fare changes.
- Default fares created by the migration:

| Type | Base fare | Per km | Per minute | Minimum |
|---|---|---|---|---|
| `TAXI_4` | 12 000 | 11 000 | 500 | 25 000 |
| `TAXI_7` | 15 000 | 14 000 | 600 | 30 000 |

- The commission rate is out of scope for the base; it is designed with settlement (D11).

## 7. Driver Availability

**Status: Accepted**

- Availability values: `OFFLINE`, `AVAILABLE`, `ON_RIDE` (D5). The base only uses `OFFLINE` and `AVAILABLE`;
  `ON_RIDE` exists in the model for dispatch.
- Only an **APPROVED** driver can switch between `OFFLINE` and `AVAILABLE`. A new profile starts `OFFLINE`.
- Location freshness and the other dispatch eligibility rules of D5 apply when dispatch is built.

## 8. Partner Company Drivers

**Status: Deferred**

The base supports platform drivers only. `driver.provider_id` and the vehicle's ownership through the driver keep
room for partner drivers. Linking a driver to a partner company, the company's driver management and reading the
company's status from `transport-service` are decided when partner drivers are built, after provider management
(Sprint 1).

## 9. Authentication and Authorization

**Status: Accepted**

- `ride-service` is an OAuth2 resource server: it validates RS256 access tokens with the public keys from
  `identity-service` (`/api/auth/jwks`) and maps the `roles` claim to authorities, as ADR-002 §19 prescribes.
- `driver` role: the driver's own profile, vehicle and availability (`/api/drivers/me/**`). A driver can only
  access their own data; the driver is identified by the token subject.
- `admin` role: driver review and fare rule changes.
- Signed-in users may read the vehicle types and current fares.

## 10. API Routes

| Gateway route | Target |
|---|---|
| `/api/drivers/**` | `ride-service` (driver self-service and administrator review) |
| `/api/taxi/**` | `ride-service` (vehicle types and fare rules) |
| `/api/health/ride` | `/actuator/health` of `ride-service` |

`identity-service` adds `POST /api/users/me/driver-registration` under the existing `/api/users/**` route.

## 11. Infrastructure

- Port **8084**, database `ride_db`, user `ride_user`, password from `RIDE_DB_PASSWORD` (no default in the
  repository), init script `docker/postgres/init/04-ride.sh` that can be rerun on an existing volume.
- The service skeleton copies the Backend Base conventions from the existing services with its own package
  `com.transportation.ride` (request ID filter, Problem Details errors, `Clock` bean, Testcontainers configuration).
- Local demo data (profile `local` only, repeatable Flyway migration): `driver@demo.local` has an **APPROVED**
  profile with one `TAXI_4` vehicle.

## 12. Out of Scope for the Base

Location sharing and storage, ride requests, fare estimation for customers, dispatch and ride offers, `Ride`, ride
payments and settlement, partner company drivers, suspending drivers, changing the vehicle after approval,
commission configuration, notifications about review results.

## 13. Consequences

### Positive consequences

- Taxi data that dispatch needs lives in one service, so dispatch will not depend on synchronous calls to other
  services for driver eligibility.
- Driver onboarding needs no call between services.
- Fare changes are auditable without a separate audit table.
- Coach catalog code in `transport-service` is unaffected.

### Negative consequences

- A fifth application to run locally and in CI.
- "Vehicle" exists in two services with different meanings (coach vehicle with seat layout, taxi vehicle of a
  driver).
- A user with the `driver` role may not yet be allowed to drive; every driver operation must check the onboarding
  status.
- Partner company drivers require a later decision on how `ride-service` learns a provider's status.

## 14. Decision Summary

| Decision | Status |
|---|---|
| New `ride-service` owns the taxi domain (base: drivers, vehicles, vehicle types, fare rules, availability) | Accepted |
| Base scope: taxi skeleton plus driver and fare data (task 45); no rides or dispatch | Accepted |
| Platform drivers only; nullable `provider_id`; partner drivers deferred | Accepted |
| `driver` role granted by `identity-service` at self-registration; approval owned by `ride-service` | Accepted |
| Driver declares their own vehicle; approved together with the profile; one vehicle per driver | Accepted |
| Platform standard vehicle types `TAXI_4`, `TAXI_7`; versioned fare rules with default values | Accepted |
| Availability `OFFLINE` / `AVAILABLE` / `ON_RIDE`; only approved drivers switch | Accepted |
| JWT validation in `ride-service` via identity JWKS | Accepted |
| Gateway routes `/api/drivers/**`, `/api/taxi/**`, `/api/health/ride` | Accepted |
| Port 8084, `ride_db` / `ride_user`, `RIDE_DB_PASSWORD` | Accepted |
| Commission rate, partner drivers, driver suspension | Deferred |

## 15. Related Documents

- [Product Definition](../../product/transportation-platform-phase-0-product-definition.md) (§2.5, §4.3, §5.2, §5.6, §9)
- [Taxi activity design](../../taxi-booking-design-plan/taxi-booking-activity-design.md) (UCTaxi01–04, D1–D15)
- [ADR-002](ADR-002-transport-and-booking-service-boundaries.md) (§18, §19)
- [Backend Base Design](../../backend-base-design-plan/backend-base-design.md)
- Task sheet `docs/product/task-de-tai-transportation-platform.xlsx` (task 45)
