# Transportation Platform
## Product Definition & Initial Technical Overview

> **Document status:** Phase 0 – Initial baseline  
> **Product model:** Hybrid transportation platform  
> **Development approach:** Agile-Scrum, Solo Developer  
> **Sprint duration:** 1 week  
> **Project management:** GitHub Projects + GitHub Issues  
> **Documentation:** Notion  
> **Last updated:** 2026-12-15

---

## 1. Product Overview

Transportation Platform is a multi-modal transportation discovery, booking, and journey-planning platform. It aims to let users search, compare, book, and manage journeys across different transportation services through one unified experience.

The platform follows a **Hybrid model**:

- It connects external transportation providers, such as bus operators, limousine companies, railway services, metro operators, and taxi companies.
- It directly operates its own taxi service, including individually onboarded drivers.
- It provides a unified customer experience for searching, comparing, booking, paying for, and managing supported journeys.

The long-term product direction includes intelligent fare recommendations, multi-modal route optimization, and an LLM-powered travel assistant.

### 1.1 Product goals

1. Provide a centralized place to discover and compare transportation options.
2. Support booking and management of eligible transportation services.
3. Connect external providers with customers through a partner-facing platform.
4. Operate an in-house taxi service while also supporting third-party taxi providers.
5. Help users choose journeys based on price, duration, convenience, and preferences.
6. Gradually introduce machine learning, optimization algorithms, and an LLM assistant.

### 1.2 Product principles

- **Modular by design:** Different transportation modes have different business rules and should not be forced into one identical workflow.
- **Provider-aware:** External providers may have different data, booking, cancellation, and integration capabilities.
- **Reliable booking:** Seat availability, booking expiration, payment outcomes, and duplicate requests must be handled safely.
- **Data-grounded intelligence:** Recommendations and assistant responses must use available platform/provider data rather than inventing schedules, fares, or availability.
- **Incremental delivery:** The architecture may anticipate future capabilities, but implementation should prioritize a realistic MVP.

---

## 2. Transportation Services & Business Features

The following catalog describes the intended product scope. It is not a commitment to implement every feature in the first release.

### 2.1 Intercity bus and coach

Includes conventional intercity buses, coaches, and long-distance passenger services.

**Customer features**
- Search trips by origin, destination, departure date, and passenger count.
- Browse operators, departure times, estimated duration, boarding/drop-off points, and fares.
- View available seats where the provider supports seat-level inventory.
- Select seats and submit a booking.
- View booking details, ticket/booking code, and booking status.
- Cancel or request a refund according to the applicable policy.
- View booking history.

**Provider features**
- Manage operator profile and service information.
- Manage routes, stops, trips, schedules, and fares.
- Configure vehicle types and seat layouts.
- Manage seat inventory and booking availability.
- Review bookings and update supported trip statuses.
- Configure cancellation and refund policies.

### 2.2 Limousine and premium coach

Supports premium intercity services, including vehicles with different seat classes, layouts, and boarding arrangements.

**Features**
- Search and compare limousine services.
- Display seat type, seat position, amenities, and fare.
- Support provider-defined boarding and drop-off points.
- Manage vehicle layouts and seat availability.
- Apply provider-specific booking and cancellation rules.

### 2.3 Railway

Supports railway services where schedule, fare, and inventory data can be obtained from an operator or a supported integration.

**Potential features**
- Search trains by station pair and travel date.
- Display departure/arrival times and journey duration.
- Display available classes, coaches, berths, or seats when data is available.
- Compare fares and service options.
- Book, retrieve, and cancel tickets when the provider integration permits it.

**Integration note:** Railway booking rules and inventory are provider-specific. A simulator or controlled dataset may be used until a real integration is available.

### 2.4 Metro and urban public transport

Metro is primarily a route-planning and public-transport information capability. It should not automatically be treated as equivalent to reservable intercity inventory.

**Decision:** Metro is **lookup-only** on the platform: no metro ticket booking or payment. The initial dataset is modeled on **Hanoi Metro** (the lines in operation at the time of data entry, such as Line 2A Cát Linh – Hà Đông and the operating section of Line 3 Nhổn – Ga Hà Nội). Lines, stations, travel times, and fares are entered manually from Hanoi Metro's publicly available information, verified at entry time, and shown with their source and last-updated date as reference information.

**Features**
- Browse metro lines, stations, and interchange stations.
- Search routes between stations.
- Display transfers, estimated travel time, and reference fares.
- Combine metro with walking, bus, or taxi legs in a multi-modal journey.
- Display service alerts entered by administrators; real-time information only if a reliable data source becomes available.

### 2.5 Taxi and ride-hailing

The platform supports two supply models.

**A. Partner taxi companies**
- Onboard external taxi companies as providers on the platform.
- Partner drivers use the platform's own driver app; there is no integration with the company's own booking system or API.
- A driver belongs either to a partner taxi company or directly to the platform; dispatch, ride lifecycle, fares, and payment follow the same platform rules for both.
- Partner companies manage their own drivers and vehicles, view their rides, and see revenue after the platform commission.

**B. Platform-operated taxi**
- Onboard and manage individual drivers.
- Maintain driver profiles and verification status.
- Manage vehicles and driver-vehicle assignments.
- Receive ride requests and dispatch eligible drivers.
- Allow drivers to accept or reject requests.
- Track ride status and driver location, subject to consent and operational rules.
- Calculate fare estimates and final fares using configured pricing rules.
- Handle trip completion, cancellation, and payment status.
- Provide operational tools for support and administration.

**Important distinction:** Taxi is a real-time dispatch and trip-management domain, not simply a scheduled-seat booking workflow. It should have its own lifecycle and domain rules.

### 2.6 Unified search and journey planning

- Search supported transportation options from an origin to a destination.
- Compare options across providers and modes where data is available.
- Present price, duration, departure time, transfers, and other relevant attributes.
- Build multi-modal journeys, such as bus → metro → walking → taxi.
- Allow sorting or filtering by price, duration, number of transfers, and preferences.
- Display the data source and freshness where useful.
- Handle incomplete provider coverage without presenting unavailable data as confirmed.

### 2.7 Booking and payment

- Create and retrieve bookings.
- Temporarily hold inventory where the service supports reservation.
- Expire holds that are not completed within the configured time.
- Confirm bookings after the required provider and payment conditions are met.
- Support cancellation and refund workflows according to service policy.
- Maintain booking and payment status histories.
- Protect critical operations against duplicate requests and concurrent booking attempts.
- Support payment simulation in the initial development environment; real payment gateway integration is a later decision.

### 2.8 Notifications

Potential notification events include:
- Account registration and security events.
- Booking created, confirmed, changed, or cancelled.
- Payment success, failure, or refund updates.
- Trip reminders and service changes.
- Taxi driver assignment and ride-status updates.
- Provider or operational alerts.

Initial channels may include email and in-app notifications. Other channels can be considered later.

### 2.9 Customer support and chat

- Customers, providers, and drivers can open a support request (ticket), optionally linked to a booking or a ride.
- Each ticket has a real-time chat between the requester and the assigned support staff member.
- Support staff can receive and assign tickets, reply in chat, look up the related booking or ride, and resolve or close the ticket.
- Support staff can send warnings to accounts through in-app or push notifications and escalate unusual cases to administrators.
- Ticket status (open, in progress, resolved, closed) and the full message history are kept for follow-up and dispute handling.
- Chat content may contain personal data: retention and access rules must be defined before release.

### 2.10 Promotions and vouchers

- Administrators create platform-wide voucher codes with a discount type (fixed amount or percentage), discount value, maximum discount, minimum order amount, validity period, and total usage limit.
- Customers can apply one voucher to a seat booking or a taxi ride at checkout; the discount is shown before payment.
- The platform validates the code, validity period, minimum amount, and remaining usage at checkout and again when the payment is confirmed.
- Usage is counted only when the booking or ride is paid; a cancelled or expired booking returns the usage.
- Booking and ride records store the subtotal, the discount amount, and the voucher used.
- Provider-specific vouchers and per-customer usage limits are later options.

### 2.11 Ratings and reviews

- After a completed trip or ride, the customer can rate it from 1 to 5 stars and add a comment.
- A review belongs to one completed booking or ride, and each booking or ride can be reviewed once, so only real passengers can review.
- A review targets the provider (for seat bookings) or the driver (for taxi rides); average ratings are calculated from reviews and shown in search results and profiles.
- Providers and drivers can view the reviews and complaints about their own services.
- Support staff can view all reviews, handle complaints raised in reviews, and hide content that breaks the review policy, with the action recorded.

### 2.12 Commission and settlement

- Each provider has a commission rate configured by the platform; administrators also configure the commission applied to taxi rides.
- Provider and driver revenue reports show gross amounts, the platform commission, and net amounts.
- The platform produces settlements per period (for example weekly) for each provider and for each platform driver, listing the gross amount, commission, net amount, and status (draft, confirmed, paid).
- Rides by drivers of a partner taxi company are settled with that company, not with the individual driver.
- Administrators review and confirm settlements and see the platform's GMV and commission revenue on the operations dashboard.
- Payouts are recorded in the platform in the initial version; real money transfers are outside the initial scope.

---

## 3. AI, Recommendation & Optimization

The AI direction combines **machine learning, deterministic algorithms, and an LLM assistant**. These components have different responsibilities and should not be treated as one generic AI service.

### 3.1 Algorithm and optimization engine

Initial and potential capabilities:
- Shortest-path and route search using algorithms such as Dijkstra or A*.
- Multi-modal route construction across supported transport networks.
- Ranking routes using travel time, cost, transfers, and walking distance.
- Multi-objective optimization for fastest, cheapest, or most convenient journeys.
- Rule-based recommendation when an ML model is unnecessary.

### 3.2 Machine learning engine

Potential capabilities, dependent on sufficient and reliable data:
- Fare prediction for eligible services.
- Fare or trip ranking based on user preferences and historical observations.
- Demand or booking-pattern analysis.
- Recommendation personalization.
- Model evaluation and monitoring.

ML must not claim to know live seat availability, confirmed fares, or schedules unless those facts come from a reliable provider/platform source.

### 3.3 LLM Travel Assistant

Potential capabilities:
- Understand natural-language travel requests.
- Ask for missing journey details.
- Convert user intent into structured search criteria.
- Call platform search, route-planning, and recommendation functions.
- Explain why a journey is recommended.
- Summarize alternatives and trade-offs.

The assistant should rely on tools and verified platform data for schedules, fares, availability, and booking actions. It should not independently invent these facts or perform a booking without explicit user confirmation.

---

## 4. User Groups & Roles

Roles should be separated from user identity. A user may have more than one role if the authorization model allows it.

### 4.1 Customer

A person using the platform to discover and book transportation.

**Typical permissions**
- Register, sign in, and manage their profile.
- Search services and journeys.
- View provider and trip details.
- Create and manage their own bookings.
- Pay for eligible bookings and view payment history.
- Cancel bookings or request refunds according to policy.
- Save preferences and review recommendations.
- Use the travel assistant.
- Apply voucher codes at checkout.
- Rate and review their own completed trips and rides.
- Open support requests and chat with support staff.

### 4.2 External provider / partner

An organization that supplies transportation services through the platform.

Examples:
- Bus or coach operator.
- Limousine company.
- Railway or metro data/service partner.
- Partner taxi company (its drivers use the platform's driver app).

**Typical permissions**
- Manage organization and service profiles.
- Manage authorized staff accounts.
- Create and maintain supported routes, schedules, fares, and inventory.
- Receive and process bookings where the integration model allows.
- Update trip/service status.
- View reviews and complaints about their own services.
- View revenue after the platform commission and their own settlements.

Provider permissions must be scoped to that provider's own data.

### 4.3 Individual driver

A taxi driver who uses the platform's driver app, either onboarded directly to the platform's own taxi operation or belonging to a partner taxi company.

**Typical permissions**
- Manage permitted profile information.
- Submit required onboarding or verification information.
- Manage availability.
- Receive and respond to ride offers.
- View assigned rides.
- Update ride status.
- Share location while on duty and when required for an active ride.
- View relevant trip and earnings summaries, after the platform commission.
- View reviews and complaints about their own rides.

Drivers should only access their own permitted information and assigned operational data.

### 4.4 Platform administrator

An internal operator responsible for platform configuration and oversight.

**Typical permissions**
- Manage users, roles, and access.
- Review and manage provider onboarding.
- Review driver and vehicle onboarding.
- Manage platform-level configuration, including taxi fares per km and commission rates.
- Manage platform-wide vouchers.
- Review and confirm settlements with providers and drivers.
- Monitor bookings, payments, and operational exceptions.
- Handle support cases, disputes, and policy-based interventions.
- View system and business reports.
- Manage supported service categories and reference data.

Sensitive administrative actions should be permission-controlled and auditable.

### 4.5 Operations / support staff

A possible distinct role for staff handling day-to-day operations.

**Potential permissions**
- Review bookings and ride incidents.
- Assist with cancellations and disputes.
- View all reviews, handle complaints, and hide reviews that break the review policy.
- Receive support tickets and chat with customers, providers, and drivers.
- Send warnings to accounts through in-app or push notifications.
- Contact providers or drivers through approved workflows.
- Monitor dispatch and service exceptions.
- Escalate cases to administrators.

This role may be introduced separately from Administrator when the permission model is defined.

### 4.6 Tester / QA

A role or test account profile used to verify system behavior.

**Typical access**
- Use designated test environments and test data.
- Execute customer, provider, driver, and administrative test scenarios as authorized.
- Verify API behavior, business rules, and UI workflows.
- Report defects and regression results.

Tester is primarily an environment/team responsibility, not necessarily a production business role. Production access should not be granted merely because someone is a tester.

---

## 5. Core Domain Entities

The following is an initial domain inventory for Phase 0. It is **not** a final database schema or a one-table-per-entity instruction. Some concepts may become value objects, aggregates, read models, or external integration models rather than standalone database tables.

### 5.1 Identity & access

| Entity / concept | Purpose |
|---|---|
| User | Core account identity |
| UserProfile | Customer or personal profile details |
| Role | Named authorization role |
| Permission | Granular allowed action |
| UserRole | User-to-role assignment |
| RolePermission | Role-to-permission assignment |
| Session / RefreshToken | Session and token lifecycle, if applicable |
| AuditLog | Record of sensitive or important actions |

### 5.2 Provider & operations

| Entity / concept | Purpose |
|---|---|
| Provider | External organization or service supplier |
| ProviderStaff | Staff account associated with a provider |
| ProviderIntegration | Integration configuration and capability metadata |
| ProviderService | A service/product supplied by a provider |
| Driver | Driver profile and operational status; linked to a partner taxi company or, if empty, to the platform |
| DriverVerification | Driver onboarding and verification records |
| Vehicle | Vehicle information |
| VehicleType | Vehicle category or capacity/type definition |
| DriverVehicleAssignment | Driver-to-vehicle assignment history |
| Fleet | Optional grouping of platform-operated vehicles |

### 5.3 Transport network & schedules

| Entity / concept | Purpose |
|---|---|
| TransportMode | Bus, coach, limousine, rail, metro, taxi, walking, etc. |
| Location | Geographic or service location |
| Stop / Station | Boarding, drop-off, or interchange point |
| Route | A defined service route or network path |
| RouteStop | Ordered stops belonging to a route |
| Trip / ServiceRun | A scheduled execution of a service |
| Schedule | Planned departure/arrival and recurrence information |
| Fare | Price or fare rule for a service |
| ServiceClass | Class or service tier, where applicable |
| VehicleLayout | Vehicle seating/layout definition |
| Seat | A reservable seat or berth, where applicable |
| ServiceAlert | Disruption or service notice |

The metro network adds MetroLine, MetroLineStation (ordered stations with travel time and distance to the next station), and MetroFareRule. Interchanges are stations shared by more than one line. Data follows Hanoi Metro (see 2.4).

### 5.4 Inventory & booking

| Entity / concept | Purpose |
|---|---|
| InventoryItem | Reservable capacity or availability unit |
| SeatInventory | Seat-level availability for a trip, where applicable |
| InventoryHold | Temporary reservation/lock with expiration |
| Booking | Customer's booking aggregate |
| BookingItem | A booked leg, passenger, or service item |
| Passenger | Passenger details associated with a booking |
| Ticket | Issued travel entitlement or ticket reference |
| BookingStatusHistory | Booking state transitions |
| Cancellation | Cancellation request and outcome |
| Refund | Refund request and processing status |

The exact model must account for services that do not have assigned seats, such as some metro or bus fare products.

### 5.5 Payment & settlement

| Entity / concept | Purpose |
|---|---|
| Payment | Payment attempt or payment record |
| PaymentTransaction | Provider/gateway transaction reference and result |
| RefundTransaction | Refund processing record |
| PaymentMethod | Supported payment method reference |
| Settlement | Per-period gross amount, commission, and net amount owed to a provider or a platform driver |
| PricingRule | Configurable pricing logic, such as taxi fare per km and commission rates |
| Voucher | Platform-wide discount code with value, limits, and validity period |
| Invoice / Receipt | Customer-facing payment document, if required |

Payment records should be modeled separately from booking state. A booking and its payment can have related but distinct lifecycles.

### 5.6 Taxi & ride dispatch

| Entity / concept | Purpose |
|---|---|
| RideRequest | Customer request for a taxi |
| Ride | Accepted and managed taxi trip |
| RideOffer | Offer sent to a driver |
| DriverAvailability | Driver's availability state |
| DriverLocation | Time-stamped location observations, subject to retention rules |
| DispatchAssignment | Driver assignment and reassignment history |
| FareEstimate | Estimated fare and calculation context |
| RideFare | Final fare calculation |
| RideStatusHistory | Ride lifecycle transitions |
| RideIncident | Operational issue or incident |

Taxi-specific entities should remain distinct from scheduled seat-booking concepts.

### 5.7 Journey planning & geospatial data

| Entity / concept | Purpose |
|---|---|
| JourneyQuery | Origin, destination, time, and user constraints |
| JourneyPlan | A candidate end-to-end journey |
| JourneyLeg | One segment of a multi-modal journey |
| JourneyTransfer | Connection between journey legs |
| GeoPoint | Geographic coordinate value |
| GeoArea | Optional service zone or coverage area |
| RouteMetric | Duration, distance, transfers, and other ranking metrics |
| MapProviderReference | External map/network identifiers |

A JourneyPlan may combine several modes and providers. It is a planning result and does not necessarily mean that all legs can be booked in one transaction.

### 5.8 AI & recommendation

| Entity / concept | Purpose |
|---|---|
| RecommendationRequest | Input and constraints for a recommendation |
| RecommendationResult | Ranked suggestions and explanation metadata |
| ModelVersion | Model identity and version |
| PredictionRecord | Prediction output and relevant metadata |
| ModelEvaluation | Evaluation metrics and experiment results |
| UserPreference | Explicit user preferences, if personalization is enabled |
| AssistantConversation | Conversation metadata, subject to privacy policy |
| AssistantToolCall | Structured record of tool invocation where needed |

Avoid storing unnecessary personal conversation data. Define retention, consent, and access policies before implementing personalization.

### 5.9 Notifications & support

| Entity / concept | Purpose |
|---|---|
| Notification | Notification content and delivery state |
| NotificationPreference | User's channel preferences |
| NotificationTemplate | Reusable message template |
| SupportTicket | Support request from a customer, provider, or driver, optionally linked to a booking or ride |
| ChatMessage | Message in a support ticket's chat between the requester and support staff |
| Review | Customer rating and comment for one completed booking or ride, targeting a provider or a driver |
| Dispute | Booking, payment, or ride dispute |
| AttachmentReference | Reference to an uploaded support document, if supported |

---

## 6. Initial Technology Stack

The stack below distinguishes technologies already selected from candidates that may be introduced later. A technology listed as a candidate is not considered adopted until its use case is confirmed.

### 6.1 Confirmed / selected technologies

| Area | Technology | Intended use |
|---|---|---|
| Backend language | Java 21 | Main backend development language |
| Backend framework | Spring Boot | REST APIs and backend services |
| Architecture | Microservices | Independently structured business capabilities |
| Frontend | ReactJS | Web application interfaces |
| Frontend build tool | Vite | Development server and build tooling |
| Code quality | ESLint | JavaScript/TypeScript linting |
| Version control | Git + GitHub | Source control and collaboration workflow |
| Project tracking | GitHub Projects + Issues | Backlog and task tracking |
| Documentation | Notion | Product and technical documentation |
| Delivery method | Agile-Scrum | One-week Sprints, Solo Developer |

Spring Cloud is a candidate family for microservice infrastructure; individual components should be selected during Phase 2–3 rather than assumed to be mandatory.

### 6.2 Planned or strong candidates

| Area | Candidate technology | Potential use |
|---|---|---|
| Backend framework ecosystem | Spring Cloud | Gateway, service communication, and related distributed-system capabilities |
| Database | PostgreSQL | Transactional relational data |
| Geospatial database | PostGIS | Spatial queries and geographic operations |
| Cache / coordination | Redis | Caching, temporary holds, and distributed coordination where appropriate |
| Messaging | RabbitMQ | Asynchronous events and background workflows |
| API documentation | OpenAPI / Swagger | API contracts and interactive documentation |
| Containerization | Docker | Packaging services and dependencies |
| Local orchestration | Docker Compose | Multi-service development environment |
| CI/CD | GitHub Actions | Build, test, and deployment automation |
| Monitoring | Prometheus | Metrics collection |
| Visualization | Grafana | Dashboards and operational visibility |
| Security | Spring Security | Authentication and authorization |
| Token format | JWT | Stateless access-token mechanism, if selected |
| Testing | JUnit 5, Mockito, Testcontainers | Unit and integration testing |
| API testing | Postman or Bruno | Manual and automated API workflows |

### 6.3 Mapping, routing & transport data

| Technology / data source | Potential use |
|---|---|
| OpenStreetMap | Base geographic data |
| OSRM | Road-network routing |
| GraphHopper | Routing engine and route customization |
| GTFS Schedule | Public-transport routes, stops, and schedules |
| GTFS Realtime | Supported real-time public-transport updates |
| MapLibre GL JS | Map rendering in the frontend |
| Hanoi Metro public information | Reference data for metro lines, stations, travel times, and fares (entered manually) |

Availability, licensing, coverage, freshness, and provider terms must be checked before selecting a production data source. GTFS is a data standard, not a guarantee that a particular operator publishes data in that format.

### 6.4 AI / ML technologies to consider later

| Area | Candidate technology | Potential use |
|---|---|---|
| ML language | Python | Data processing and model development |
| Data analysis | pandas, NumPy | Data preparation and analysis |
| Classical ML | scikit-learn | Regression, ranking baselines, and evaluation |
| Gradient boosting | XGBoost or LightGBM | Tabular prediction tasks, if justified by data |
| Deep learning | PyTorch | Only if the problem and dataset justify it |
| Experiment tracking | MLflow | Experiment and model lifecycle tracking |
| Optimization | OR-Tools | Constraint and route-related optimization |
| Graph algorithms | Java implementations or a graph library | Shortest path and network analysis |
| LLM integration | Spring AI or LangChain4j | Model integration and tool calling |
| Vector search | pgvector or another vector store | Only if semantic retrieval is required |

The first route-planning implementation should favor deterministic graph algorithms and measurable ranking rules. ML should be introduced when suitable historical data exists. The LLM assistant should call trusted application functions for schedules, fares, availability, and booking operations.

### 6.5 Potential future integrations

These are integration categories, not confirmed vendors:

- Payment gateway.
- Email delivery provider.
- SMS or push-notification provider.
- Map tiles and geocoding provider.
- External bus, limousine, railway, metro, and taxi APIs.
- Object storage for permitted documents and media.
- Error tracking and centralized log aggregation.

Provider API access, commercial terms, rate limits, and data rights must be evaluated before implementation.

---

## 7. Scope Boundaries & Assumptions

### 7.1 Initial MVP direction

The first practical booking MVP should prioritize:
- Customer account and access management.
- Provider onboarding and management.
- Bus and limousine routes, trips, schedules, and fares.
- Seat layout and availability where applicable.
- Seat holding and expiration.
- Booking creation, confirmation, and cancellation.
- Simulated payment and refund workflows.
- Basic notifications.
- Provider-facing booking management.

This provides a coherent end-to-end product slice before expanding to every transportation mode.

### 7.2 Later expansion

Potential subsequent capabilities:
- Railway integrations and ticketing.
- Metro network and fare information.
- Multi-modal journey planning.
- Platform-operated taxi dispatch.
- Partner taxi companies with drivers on the platform's driver app.
- Live location and ride tracking.
- Fare prediction and recommendation.
- LLM travel assistant.

### 7.3 Assumptions requiring validation

1. External providers may not expose public APIs. Provider simulators and controlled datasets may be needed.
2. Not every transportation mode supports seat-level booking or real-time availability.
3. Metro is lookup-only (route planning and reference fares), based on Hanoi Metro's public information; this data must be kept up to date manually.
4. Real payment processing is outside the initial simulator scope until a provider is selected.
5. Provider cancellation, refund, and settlement rules may differ.
6. Real-time taxi dispatch requires location permissions, operational safeguards, and clear driver/customer workflows.
7. ML quality depends on the availability, quality, and lawful use of historical data.
8. The platform should distinguish estimated information from provider-confirmed information.

---

## 8. Development Method

The project will use a lightweight Scrum-inspired workflow suitable for a Solo Developer.

| Practice | Decision |
|---|---|
| Sprint duration | 1 week |
| Development model | Solo Developer |
| Work tracking | GitHub Projects + GitHub Issues |
| Documentation | Notion |
| Sprint Planning | At the beginning of each Sprint |
| Development | During the Sprint |
| Review | At the end of each Sprint |
| Retrospective | At the end of each Sprint |
| Definition of Done | Code, review, tests, and relevant documentation meet the agreed criteria |

The project roadmap may be organized into Phases 0–8, while each Phase contains one or more Sprints. A Phase is a planning milestone; it is not the same thing as a Sprint.

---

## 9. Open Decisions

The following decisions should be resolved in later analysis and design work:

- Final MVP feature list and acceptance criteria.
- Exact role and permission matrix.
- Provider integration contract and simulator strategy.
- Whether bookings can contain multiple transport legs in one checkout.
- Inventory reservation and expiration policy.
- Payment gateway and refund policy.
- Commission rates, settlement period, and payout method for providers and drivers.
- Voucher rules beyond the initial version (provider-specific vouchers, per-customer limits, combining discounts).
- Review moderation policy.
- Taxi dispatch strategy and driver eligibility rules.
- Location-data retention and privacy policy.
- Exact microservice boundaries and database ownership.
- Messaging and consistency strategy.
- Map, routing, and public-transport data providers.
- ML target variables, dataset, baseline, and evaluation metrics.
- LLM provider, tool permissions, and conversation retention policy.
- Deployment target and operational budget.

---

## 10. Phase 0 Exit Criteria

Phase 0 can be considered complete when:

- [ ] Product vision and hybrid operating model are documented.
- [ ] Transportation modes and intended capabilities are listed.
- [ ] User groups and initial roles are identified.
- [ ] Core domain entity inventory is documented.
- [ ] Confirmed technologies are separated from future candidates.
- [ ] MVP direction and later expansion are distinguished.
- [ ] Major assumptions and open decisions are recorded.
- [ ] Initial Product Backlog can be created for Phase 1.
