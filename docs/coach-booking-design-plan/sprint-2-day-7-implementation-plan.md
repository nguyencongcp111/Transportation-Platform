# Sprint 2 Day 7 Implementation Plan (task 24)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách đã đăng nhập giữ các ghế đã chọn trong thời gian cấu hình (mặc định 10 phút) và thấy đồng hồ đếm ngược. Hết hạn thì ghế tự trống lại. Hai khách cùng giữ một ghế thì chỉ một người được.

**Architecture:**
- **booking-service:** thêm xác thực JWT RS256 (giống transport-service), API `POST /api/holds`, `GET /api/holds/current`, `DELETE /api/holds/{holdId}`, và một job dọn lượt giữ quá hạn.
- **Chống tranh chấp ghế:** câu `UPDATE … WHERE` có điều kiện trên từng ghế, khoá theo đúng thứ tự §9.1.
- **gateway:** route `/api/holds/**` sang booking.
- **Ghế của chính mình:** sơ đồ ghế vẫn công khai. Frontend hỏi riêng "lượt giữ của tôi" rồi phủ lên sơ đồ, để ghế mình đang giữ không bị coi là "người khác giữ" (quyết định còn treo từ review ngày 6).

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Security OAuth2 Resource Server, Spring Data JPA (native query), Flyway, PostgreSQL, Testcontainers 2, `@Scheduled`. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 24. Kịch bản demo STT 30 có cảnh "hai người tranh một ghế" và "giữ chỗ hết hạn".
- `docs/coach-booking-design-plan/coach-booking-design.md`: §6.4, §7.2, §8.4, §8.8 (đoạn cuối: lượt giữ chưa thành đơn), §9.1, §9.2, §10, §11.1, §11.4, §12.1, §13, §14.1.
- Kế hoạch ngày 6: `sprint-2-day-6-implementation-plan.md`. Bảng `inventory_hold` đã có, sơ đồ ghế đã có, Review cuối có mục "Important 3".

## Global Constraints

- **Lượt giữ:**
  - thời hạn `booking.hold-duration` = `10m`;
  - mỗi `(userId, tripId)` chỉ có một lượt `ACTIVE`; giữ lượt mới thì lượt cũ chuyển `RELEASED` và ghế cũ trống ngay;
  - tối đa `booking.max-passengers-per-booking` = 5 ghế;
  - người giữ phải đã đăng nhập, có vai trò `customer`;
  - chuyến phải `OPEN` và `now < departureTime − 30m`.
- **Hết hạn:** đúng `expiresAt` là ghế trống, không phụ thuộc job (§6.3, §7.2).
- **Thứ tự khoá:** `TripInventory` (`FOR SHARE`) → `InventoryHold` → `TripSeat` (id tăng dần). Không đọc trạng thái trong Java rồi mới ghi; mọi thay đổi trạng thái là câu lệnh có điều kiện (§9.1).
- **Thời gian:** "bây giờ" lấy từ `Clock` inject, một lần mỗi transaction, truyền vào SQL; không dùng `now()` của database.
- **Mã lỗi** (Problem Details, `code`): `TRIP_NOT_ON_SALE` 409, `SEAT_UNAVAILABLE` 409 (kèm danh sách ghế), `TOO_MANY_PASSENGERS` 422, `HOLD_EXPIRED` 409, `HOLD_NOT_FOUND` 404 (mới), `TRIP_INVENTORY_NOT_FOUND` 404.
- **Token:** RS256 qua JWKS của identity, issuer `transportation-platform-identity`, claim `roles` viết thường.
- **Test:** Testcontainers PostgreSQL, không mock DB; thời gian bằng `FixedClockConfig` (`NOW = 2026-12-16T03:00:00Z`); không `sleep`.
- **Chữ và kiểm tra:** chữ hiển thị tiếng Việt; frontend qua `npm run verify`.
- **Commit:** chỉ lấy file của task, bằng `git add <paths> && git commit -m … -- <paths>`. Index đang có file người dùng đã stage sẵn.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| H1 | **Xác thực ở booking-service** chép mẫu transport-service: `SecurityConfig`, `JwtDecoderConfig`, `BookingJwtProperties` (`booking.security.jwt.jwk-set-uri`, `.issuer`), `ProblemDetailsSecurityHandler`, `TestJwtConfig`/`TestTokens` cho test. Không cần token: `/actuator/health/**`, `/internal/**` (vẫn do `InternalTokenFilter` canh) và `GET /api/trips/*/seats`. Hai đường công khai này bỏ qua token gửi kèm, để token hết hạn không làm hỏng sơ đồ ghế. Còn lại cần token; `/api/holds/**` cần `ROLE_CUSTOMER` |
| H2 | **`POST /api/holds`** body `{tripId, tripSeatIds[]}`, trả `201`. Trình tự theo §8.4, bỏ bước kiểm tra `BOOKING_PENDING` vì bảng `booking` chưa có (ngày 8 thêm). Ghế được giữ bằng `UPDATE trip_seat … WHERE id = ? AND trip_id = ? AND (status = 'AVAILABLE' OR (status = 'HELD' AND lượt giữ của nó không còn ACTIVE hoặc expires_at <= :now))`, theo `tripSeatIds` đã sắp tăng dần. Ghế nào không cập nhật được, kể cả id không thuộc chuyến, thì rollback cả lượt và trả `409 SEAT_UNAVAILABLE` với `unavailableSeats: [{tripSeatId, seatCode?}]`. Danh sách rỗng hoặc có id trùng → `422 VALIDATION_ERROR`; nhiều hơn 5 → `422 TOO_MANY_PASSENGERS` |
| H3 | **Kết quả một lượt giữ** (`HoldResponse`): `{holdId, tripId, expiresAt, remainingSeconds, seats: [{tripSeatId, seatCode, seatClassName, price}], subtotal}`. `remainingSeconds` (số nguyên, làm tròn xuống) để đồng hồ không phụ thuộc giờ máy khách; `expiresAt` vẫn trả theo §7.2 |
| H4 | **`GET /api/holds/current?tripId=`** trả `200 HoldResponse` cho lượt `ACTIVE`, chưa quá hạn, của chính khách; không có thì `204` |
| H5 | **`DELETE /api/holds/{holdId}`**: chủ lượt giữ nhả lượt, `204`. Gọi lặp hoặc lượt đã hết hạn/đã nhả vẫn `204`. Lượt của người khác hoặc không tồn tại → `404 HOLD_NOT_FOUND`, không lộ là có tồn tại |
| H6 | **Job dọn hết hạn** `HoldExpiryJob`: chạy mỗi `booking.expiry-job.interval` = `30s`, bật/tắt bằng `booking.expiry-job.enabled` (`true`; `false` trong `application-test.yml`). Mỗi lượt lấy tối đa 100 lượt giữ `ACTIVE` có `expires_at <= now`. Mỗi lượt giữ chạy trong một transaction riêng: khoá kho `FOR SHARE` → `ACTIVE → EXPIRED` có điều kiện → ghế còn trỏ tới lượt đó `HELD → AVAILABLE`, `inventory_hold_id = null`. Ghế đã bị lượt khác lấy thì để nguyên |
| H7 | **Thời hạn chỉnh được khi demo:** `booking.hold-duration: ${BOOKING_HOLD_DURATION:10m}`. Chạy local với `BOOKING_HOLD_DURATION=1m` để demo cảnh hết hạn |
| H9 | **Bỏ bớt ghế** (G6): `DELETE /api/holds/{holdId}/seats?tripSeatId=…&tripSeatId=…`. Ghế bỏ đi trở về `AVAILABLE`, `seat_count` giảm, `expiresAt` **không đổi** (bỏ ghế không được kéo dài thời gian giữ). Còn ghế thì trả `200 HoldResponse`; bỏ hết thì lượt giữ `RELEASED`, trả `204`. Ghế không thuộc lượt giữ → `422 VALIDATION_ERROR`; lượt giữ đã hết hạn hoặc không `ACTIVE` → `409 HOLD_EXPIRED`; lượt của người khác → `404 HOLD_NOT_FOUND` |
| H8 | **Ghế của mình trên sơ đồ:** frontend gọi `GET /api/holds/current` khi đã đăng nhập, rồi dùng `withMyHold(map, hold)` biến ghế trong lượt giữ của mình thành `AVAILABLE` và đang chọn. Nhờ vậy `reconcileSelection` không bỏ ghế của mình và báo "vừa có người giữ" |

## Thiết kế UI/UX đã chốt (2026-12-28)

Bản vẽ: Figma, trang "Khách hàng & Đăng nhập · Phase 1 · v1", section **Giữ chỗ**. Task 7 dựng theo bản vẽ.

| # | Quyết định |
|---|---|
| G1 | Khách chưa đăng nhập bấm "Tiếp tục" thì chuyển sang `/login?redirectTo=<trang đặt vé>`. Quay lại thì ghế đã chọn vẫn còn (lưu tạm trong `sessionStorage` theo `tripId`) |
| G2 | Giữ xong thì vẫn ở bước 1. Thanh cuối hiện "Đang giữ chỗ · còn 09:59". Nút chính thành "Tiếp tục", đi sang bước 2 "Đón/trả" (mở ở ngày 8, hôm nay vẫn "sắp có"). Khách vẫn đổi được ghế: chọn khác thì nút chính thành "Giữ lại" và thay lượt cũ (§7.2) |
| G3 | Đồng hồ dạng `mm:ss` ở thanh cuối; còn dưới 1 phút thì chuyển đỏ |
| G4 | Hết hạn khi đang xem: thông báo vàng trên sơ đồ "Hết thời gian giữ chỗ, vui lòng chọn lại ghế."; bỏ chọn hết; sơ đồ tải lại ngay |
| G5 | Bị giành ghế đúng lúc bấm giữ (409): thông báo trên sơ đồ "Ghế A01 vừa có người giữ, vui lòng chọn ghế khác."; bỏ đúng ghế đó, giữ nguyên các ghế còn lại (chưa giữ) |
| G6 | **Nút "Bỏ ghế"** ở thanh cuối khi đang giữ. Bấm vào mở popup (cùng `RollingPopup`) có hai lựa chọn: **"Bỏ toàn bộ"**, và danh sách ghế đang giữ dạng ô tích, chọn được 1 hay nhiều ghế (ví dụ 2 trên 4), kèm nút **"Bỏ {n} ghế đã chọn"**. Bỏ một phần thì hạn giữ của các ghế còn lại không đổi (H9); bỏ hết thì lượt giữ bị nhả |

## Review Focus

1. Hai khách cùng giữ một ghế, hoặc giữ hai bộ ghế chồng nhau theo thứ tự ngược: đúng một người được, không deadlock, không `500` (Task 2).
2. Lượt giữ đã hết hạn nhưng job chưa chạy: người khác giữ lại được ghế đó ngay; `GET /api/holds/current` của người cũ trả `204` (Task 2, Task 3).
3. Khách giữ lại lần hai trên cùng chuyến: lượt cũ `RELEASED`, ghế cũ trống, unique index không bị vi phạm (Task 2).
4. Token hết hạn hoặc identity không truy cập được: sơ đồ ghế và API nội bộ vẫn chạy; chỉ `/api/holds/**` trả `401` (Task 1).
5. Đang giữ mà sơ đồ tải lại 15 giây một lần: ghế của chính mình vẫn đang chọn, không có thông báo "vừa có người giữ" (Task 6).
6. Job chạy đúng lúc khách giữ lại ghế vừa hết hạn: ghế thuộc lượt mới không bị job trả về trống (Task 4).

---

### Task 1: Xác thực JWT ở booking-service

**Files:**
- Modify: `base-backend/services/booking-service/pom.xml` (thêm `spring-boot-starter-security`, `spring-boot-starter-oauth2-resource-server`; test: `spring-boot-starter-security-test`)
- Create trong `…/booking/common/web/`: `SecurityConfig.java`, `JwtDecoderConfig.java`, `BookingJwtProperties.java`, `ProblemDetailsSecurityHandler.java`. Chép từ `transport-service/…/common/web/`, đổi package, prefix `booking.security.jwt`, `PUBLIC_PATHS` theo H1
- Modify: `…/booking/BookingServiceApplication.java` (`@ConfigurationPropertiesScan` nếu chưa có)
- Modify: `…/booking/common/error/ApiException.java` (thêm `Map<String, Object> properties` và constructor `ApiException(HttpStatusCode, String code, String detail, Map<String, Object> properties)`), `GlobalExceptionHandler.java` (ghi từng property bằng `problem.setProperty`)
- Modify: `src/main/resources/application.yml` (`booking.security.jwt.jwk-set-uri: ${IDENTITY_JWKS_URI:http://localhost:8081/api/auth/jwks}`, `issuer: transportation-platform-identity`)
- Create (test): `…/booking/support/TestJwtConfig.java`, `TestTokens.java` (chép từ transport, dùng `com.transportation.booking.FixedClockConfig`)
- Test: `…/booking/common/web/SecurityConfigTest.java`; test hiện có vẫn qua

**Interfaces:**
- Produces:
  - `TestTokens.bearer(UUID userId, String... roles): String`
  - `TestTokens.issue(UUID userId, Instant expiresAt, String issuer, String... roles): String`
  - `ApiException(HttpStatusCode status, String code, String detail, Map<String, Object> properties)`
  - Trong mọi controller, khách hiện tại lấy bằng `@AuthenticationPrincipal Jwt jwt` → `UUID.fromString(jwt.getSubject())`

- [ ] **Step 1: Write the failing tests** (`SecurityConfigTest`: `@SpringBootTest` + MockMvc + `TestcontainersConfiguration`, `FixedClockConfig`, `TestJwtConfig`; thêm một `@RestController` chỉ có trong test, `GET /api/holds/probe`, trả `jwt.getSubject()`)

```java
@Test void holdsNeedAToken()                 // GET /api/holds/probe không token → 401, $.code == "UNAUTHORIZED"
@Test void holdsNeedTheCustomerRole()        // bearer(user, "provider") → 403, $.code == "FORBIDDEN"
@Test void customerTokenIsAccepted()         // bearer(user, "customer") → 200, body == user.toString()
@Test void expiredTokenIsRejected()          // issue(user, NOW.minusSeconds(1), ISSUER, "customer") → 401
@Test void seatMapIgnoresAnExpiredToken()    // GET /api/trips/{random}/seats + token hết hạn → 404 TRIP_INVENTORY_NOT_FOUND (không phải 401)
@Test void internalApiStillUsesItsOwnToken() // POST /internal/inventory/availability/batch có X-Internal-Token, không Bearer → 200
@Test void apiExceptionPropertiesReachTheBody() // controller probe ném ApiException(409, "X", "d", Map.of("unavailableSeats", List.of("a"))) → $.unavailableSeats[0] == "a"
```

Mã `UNAUTHORIZED`/`FORBIDDEN` lấy đúng như `ProblemDetailsSecurityHandler` của transport đặt.

- [ ] **Step 2: Run to verify they fail**

Run (từ `base-backend`): `./mvnw -pl services/booking-service test -Dtest=SecurityConfigTest`
Expected: FAIL, không biên dịch được (`TestTokens`, `TestJwtConfig` chưa có), hoặc `/api/holds/probe` trả `200` khi không có token.

- [ ] **Step 3: Implement** theo Files, H1 và Interfaces.

- [ ] **Step 4: Run toàn bộ booking-service**

Run: `./mvnw -pl services/booking-service test`
Expected: PASS, gồm 55 test cũ (`SeatMapTest`, `AvailabilityBatchTest`, …).

- [ ] **Step 5: Commit**

```bash
git add base-backend/services/booking-service && git commit -m "feat(booking): accept identity access tokens" -- base-backend/services/booking-service
```

---

### Task 2: `POST /api/holds`: giữ ghế

**Files:**
- Create: `…/booking/hold/api/HoldController.java`, `…/hold/api/HoldRequest.java`, `…/hold/api/HoldResponse.java`
- Create: `…/booking/hold/domain/HoldService.java`, `…/hold/HoldErrorCodes.java`
- Create: `…/booking/hold/infra/HoldRepository.java` (JdbcTemplate hoặc `@Modifying` native query; không cần entity JPA)
- Modify: `…/inventory/infra/TripInventoryRepository.java` (thêm `lockForShare`)
- Modify: `src/main/resources/application.yml` (`booking.hold-duration: ${BOOKING_HOLD_DURATION:10m}`)
- Test: `…/booking/hold/HoldSeatsTest.java`, `…/booking/hold/HoldConcurrencyTest.java`

**Interfaces:**
- Consumes: `TestTokens`, `ApiException` có properties (Task 1); `SeatHolds` (test helper ngày 6); `TripInventory.isBookable(Instant, Duration)`.
- Produces:
  - `record HoldRequest(@NotNull UUID tripId, @NotEmpty List<UUID> tripSeatIds)`
  - `record HoldResponse(UUID holdId, UUID tripId, Instant expiresAt, long remainingSeconds, List<Seat> seats, long subtotal)` với `record Seat(UUID tripSeatId, String seatCode, String seatClassName, long price)`
  - `HoldResponse HoldService.hold(UUID userId, UUID tripId, List<UUID> tripSeatIds)` (`@Transactional`)
  - `Optional<TripInventory> TripInventoryRepository.lockForShare(UUID tripId)` (`@Lock(PESSIMISTIC_READ)`)
  - `HoldErrorCodes`: `TRIP_NOT_ON_SALE`, `SEAT_UNAVAILABLE`, `TOO_MANY_PASSENGERS`, `HOLD_EXPIRED`, `HOLD_NOT_FOUND`
  - `HoldResponse.of(...)` được Task 3 dùng lại

- [ ] **Step 1: Write the failing tests** (`HoldSeatsTest`: mở chuyến qua `PUT /internal/trips/{id}/inventory` như `SeatMapTest`, ghế A01–A06, A01 giá 200.000, B01 giá 350.000)

```java
@Test void holdsSeatsForTenMinutes()          // POST {tripId, [A01, B01]} khách C → 201; expiresAt == NOW+10m; remainingSeconds == 600; subtotal == 550000; seats theo thứ tự id; GET seats → A01, B01 HELD
@Test void secondHoldReplacesTheFirst()       // C giữ [A01] rồi giữ [A02] → lượt 1 RELEASED trong DB; A01 AVAILABLE; A02 HELD
@Test void takenSeatIsRefusedWithItsCode()    // C1 giữ A01; C2 giữ [A01, A02] → 409 SEAT_UNAVAILABLE, $.unavailableSeats[0].seatCode == "A01"; A02 vẫn AVAILABLE (rollback); C2 không có lượt ACTIVE
@Test void expiredHoldDoesNotBlock()          // SeatHolds.hold(A01, expiresAt = NOW, ACTIVE) → C giữ A01 → 201
@Test void soldSeatIsRefused()                // SeatHolds.sell(A01) → 409 SEAT_UNAVAILABLE
@Test void seatOfAnotherTripIsRefused()       // id ghế của chuyến khác → 409 SEAT_UNAVAILABLE
@Test void closedOrCutoffTripIsRefused()      // SALE_CLOSED → 409 TRIP_NOT_ON_SALE; chuyến khởi hành NOW+30m → 409 TRIP_NOT_ON_SALE
@Test void unknownTripIsNotFound()            // 404 TRIP_INVENTORY_NOT_FOUND
@Test void rejectsBadSeatLists()              // [] → 422 VALIDATION_ERROR; [A01, A01] → 422 VALIDATION_ERROR; 6 ghế → 422 TOO_MANY_PASSENGERS
@Test void needsACustomer()                   // không token → 401; token provider → 403
```

```java
// HoldConcurrencyTest — gọi HoldService trực tiếp từ 2 luồng, xuất phát cùng lúc bằng CyclicBarrier, lặp 20 lần, mỗi lần một chuyến mới
@RepeatedTest(20) void twoCustomersSameSeatOnlyOneWins()   // đúng 1 kết quả, 1 ApiException SEAT_UNAVAILABLE; A01 HELD bởi đúng lượt thắng
@RepeatedTest(20) void overlappingSetsInReverseOrderNeverDeadlock() // C1 [A01, A02], C2 [A02, A01] → đúng 1 thắng, bên kia SEAT_UNAVAILABLE, không có lỗi khác
```

- [ ] **Step 2: Run to verify they fail**

Run: `./mvnw -pl services/booking-service test -Dtest='HoldSeatsTest,HoldConcurrencyTest'`
Expected: FAIL, không biên dịch được hoặc `404 NOT_FOUND` cho `POST /api/holds`.

- [ ] **Step 3: Implement `HoldService.hold`** theo H2, đúng thứ tự:
  1. kiểm tra danh sách ghế (rỗng, trùng, quá 5);
  2. `lockForShare` (không có → 404);
  3. `isBookable` (sai → 409 `TRIP_NOT_ON_SALE`);
  4. nhả lượt cũ: `UPDATE inventory_hold SET status = 'RELEASED' WHERE trip_id = ? AND user_id = ? AND status = 'ACTIVE' RETURNING id`, rồi trả ghế của lượt đó về `AVAILABLE`;
  5. thêm lượt `ACTIVE` mới, `expires_at = now + holdDuration`;
  6. giữ từng ghế theo id tăng dần;
  7. có ghế hỏng thì ném `ApiException` 409 kèm `unavailableSeats`; Spring rollback cả transaction;
  8. đọc lại ghế để trả `HoldResponse`.

  Controller trả `ResponseEntity.status(201)`.

- [ ] **Step 4: Run to verify they pass**

Run: `./mvnw -pl services/booking-service test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-backend/services/booking-service && git commit -m "feat(booking): hold seats for a customer with no double holds" -- base-backend/services/booking-service
```

---

### Task 3: Lượt giữ của tôi, nhả lượt giữ, bỏ bớt ghế

**Files:**
- Modify: `…/hold/api/HoldController.java`, `…/hold/domain/HoldService.java`, `…/hold/infra/HoldRepository.java`
- Test: `…/booking/hold/CurrentHoldTest.java`

**Interfaces:**
- Consumes: `HoldResponse.of(...)`, `HoldErrorCodes.HOLD_NOT_FOUND` (Task 2).
- Produces:
  - `Optional<HoldResponse> HoldService.current(UUID userId, UUID tripId)`
  - `void HoldService.release(UUID userId, UUID holdId)`
  - `GET /api/holds/current?tripId=` → `200` hoặc `204` (H4)
  - `DELETE /api/holds/{holdId}` → `204` (H5)
  - `Optional<HoldResponse> HoldService.releaseSeats(UUID userId, UUID holdId, List<UUID> tripSeatIds)`: rỗng nghĩa là đã bỏ hết
  - `DELETE /api/holds/{holdId}/seats?tripSeatId=` → `200` hoặc `204` (H9)
  - `release` khoá kho `FOR SHARE`, rồi `ACTIVE → RELEASED` có điều kiện, rồi ghế còn trỏ tới lượt đó về `AVAILABLE`

- [ ] **Step 1: Write the failing tests**

```java
@Test void currentReturnsMyActiveHold()       // C giữ [A01] → GET current?tripId → 200, holdId đúng, remainingSeconds == 600, seats[0].seatCode == "A01"
@Test void currentIsEmptyWithoutHold()        // → 204
@Test void currentIgnoresExpiredHold()        // SeatHolds.hold(A01, NOW, ACTIVE, user = C) → 204 (cần overload SeatHolds.hold(..., UUID userId, ...))
@Test void currentIsPerCustomer()             // C1 giữ; C2 hỏi current → 204
@Test void releaseFreesTheSeats()             // C giữ [A01, A02] → DELETE → 204; DB status RELEASED; GET seats → A01, A02 AVAILABLE
@Test void releaseTwiceIsFine()               // DELETE lần 2 → 204
@Test void cannotReleaseSomeoneElsesHold()    // C2 DELETE lượt của C1 → 404 HOLD_NOT_FOUND; ghế vẫn HELD
@Test void releasedSeatCanBeHeldByOthers()    // C1 nhả → C2 giữ A01 → 201
@Test void releaseSomeSeatsKeepsTheDeadline() // C giữ [A01, A02, A03, A04] → DELETE seats?tripSeatId=A01&tripSeatId=A02 → 200, seats == [A03, A04], expiresAt không đổi, subtotal giảm; A01, A02 AVAILABLE; seat_count == 2
@Test void releasingEverySeatReleasesTheHold() // giữ [A01] → DELETE seats?tripSeatId=A01 → 204; lượt RELEASED
@Test void releasingASeatOutsideTheHoldFails() // giữ [A01] → DELETE seats?tripSeatId=A02 → 422 VALIDATION_ERROR; A01 vẫn HELD
@Test void releasingSeatsOfAnExpiredHoldFails() // SeatHolds.hold(A01, NOW, ACTIVE, user = C) → DELETE seats → 409 HOLD_EXPIRED
```

- [ ] **Step 2: Run to verify they fail**

Run: `./mvnw -pl services/booking-service test -Dtest=CurrentHoldTest`
Expected: FAIL, `404`/`405` cho các endpoint mới.

- [ ] **Step 3: Implement** theo Interfaces.

- [ ] **Step 4: Run** `./mvnw -pl services/booking-service test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-backend/services/booking-service && git commit -m "feat(booking): show and release a customer's seat hold" -- base-backend/services/booking-service
```

---

### Task 4: Job dọn lượt giữ quá hạn

**Files:**
- Create: `…/hold/domain/HoldExpiryService.java`, `…/hold/domain/HoldExpiryJob.java`
- Modify: `…/hold/infra/HoldRepository.java`
- Modify: `src/main/resources/application.yml` (`booking.expiry-job.enabled: true`, `booking.expiry-job.interval: 30s`), `src/test/resources/application-test.yml` (`booking.expiry-job.enabled: false`)
- Test: `…/booking/hold/HoldExpiryTest.java`

**Interfaces:**
- Produces:
  - `int HoldExpiryService.expireDue(int limit)`: trả số lượt đã chuyển `EXPIRED`; mỗi lượt giữ một transaction (`TransactionTemplate`), theo H6.
  - `HoldExpiryJob`: `@Component`, `@EnableScheduling`, `@ConditionalOnProperty(name = "booking.expiry-job.enabled", havingValue = "true")`, `@Scheduled(fixedDelayString = "${booking.expiry-job.interval:30s}")` gọi `expireDue(100)`.

- [ ] **Step 1: Write the failing tests**

```java
@Test void expiresDueHoldsAndFreesSeats()     // SeatHolds.hold(A01, NOW, ACTIVE), hold(A02, NOW+60s, ACTIVE) → expireDue(100) == 1; lượt 1 EXPIRED, A01 AVAILABLE + inventory_hold_id null; lượt 2 ACTIVE, A02 HELD
@Test void leavesSeatsTakenByANewHold()       // lượt 1 hết hạn giữ A01; C giữ lại A01 bằng POST (lượt 2) → expireDue → lượt 1 EXPIRED, A01 vẫn HELD bởi lượt 2
@Test void ignoresReleasedAndConvertedHolds() // RELEASED hết hạn → không đổi; expireDue == 0
@Test void respectsTheLimit()                 // 3 lượt hết hạn → expireDue(2) == 2, gọi lại == 1
@Test void runningTwiceIsHarmless()           // expireDue lần 2 == 0
```

- [ ] **Step 2: Run to verify they fail**

Run: `./mvnw -pl services/booking-service test -Dtest=HoldExpiryTest`
Expected: FAIL, không biên dịch được.

- [ ] **Step 3: Implement.** Lấy danh sách `SELECT id, trip_id FROM inventory_hold WHERE status = 'ACTIVE' AND expires_at <= :now ORDER BY expires_at LIMIT :limit`. Với từng lượt giữ: khoá kho `FOR SHARE` → `UPDATE … SET status = 'EXPIRED' WHERE id = ? AND status = 'ACTIVE' AND expires_at <= :now`; nếu cập nhật được 1 dòng thì `UPDATE trip_seat SET status = 'AVAILABLE', inventory_hold_id = NULL WHERE inventory_hold_id = ? AND status = 'HELD'`.

- [ ] **Step 4: Run** `./mvnw -pl services/booking-service test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-backend/services/booking-service && git commit -m "feat(booking): expire overdue seat holds in the background" -- base-backend/services/booking-service
```

---

### Task 5: Route gateway cho `/api/holds/**`

**Files:**
- Modify: `base-backend/api-gateway/src/main/resources/application.yml`: route `id: booking`, `Path=/api/holds/**`, trỏ `BOOKING_SERVICE_URL`. Ngày 8 thêm `/api/bookings/**`, `/api/payments/**` vào route này.
- Test: `base-backend/api-gateway/src/test/java/com/transportation/gateway/TripSeatRoutingTest.java` (thêm test)

- [ ] **Step 1: Write the failing tests**

```java
@Test void holdsGoToBooking()                 // POST /api/holds → booking.lastPath() == "/api/holds"
@Test void holdRequestsKeepTheAuthorizationHeader() // GET /api/holds/current kèm "Authorization: Bearer x" → booking.lastHeader("Authorization") == "Bearer x"
```

- [ ] **Step 2: Run** `./mvnw -pl api-gateway test -Dtest=TripSeatRoutingTest`. Expected: FAIL (404 ở gateway).
- [ ] **Step 3: Add the route.**
- [ ] **Step 4: Run** `./mvnw -pl api-gateway test`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add base-backend/api-gateway && git commit -m "feat(gateway): route seat holds to booking-service" -- base-backend/api-gateway
```

---

### Task 6: Frontend: dữ liệu lượt giữ, đồng hồ, ghế của mình

**Files:**
- Modify: `base-frontend/src/areas/customer/booking/types.ts` (thêm `SeatHold`)
- Modify: `base-frontend/src/areas/customer/booking/api.ts` (thêm hook)
- Create: `base-frontend/src/areas/customer/booking/holds.ts`
- Create: `base-frontend/src/areas/customer/booking/useCountdown.ts`
- Modify: `base-frontend/src/areas/customer/booking/testData.ts` (thêm `seatHold(overrides?)`)
- Test: `base-frontend/src/areas/customer/booking/holds.test.ts`, `useCountdown.test.ts`

**Interfaces:**
- Produces:
  - `SeatHold = {holdId, tripId, expiresAt, remainingSeconds, seats: {tripSeatId, seatCode, seatClassName, price}[], subtotal}`
  - `useCurrentHold(tripId: string, enabled: boolean)`: key `['holds', 'current', tripId]`, `GET /holds/current?tripId=`; `204` thành `null`
  - `useHoldSeats(tripId: string)`: mutation `POST /holds`; thành công thì `setQueryData(['holds','current',tripId], hold)` và invalidate `['trips','seats',tripId]`
  - `useReleaseHold(tripId: string)`: mutation `DELETE /holds/{holdId}`; xong thì đặt current về `null`, invalidate sơ đồ
  - `useReleaseSeats(tripId: string)`: mutation `DELETE /holds/{holdId}/seats?tripSeatId=…`; `200` thì đặt current = hold mới, `204` thì `null`; invalidate sơ đồ
  - `withMyHold(map: TripSeatMap, hold: SeatHold | null): TripSeatMap`: ghế thuộc `hold` thành `AVAILABLE`
  - `unavailableFrom(error: unknown): {tripSeatId: string; seatCode?: string}[]`: đọc `ApiError.body.unavailableSeats` khi `code === 'SEAT_UNAVAILABLE'`, ngoài ra trả `[]`
  - `formatCountdown(seconds: number): string`: `605 → '10:05'`, `59 → '00:59'`, `0` và số âm → `'00:00'`
  - `useCountdown(remainingSeconds: number | null, receivedAt: number): number | null`: giây còn lại, tính lại mỗi giây bằng `performance.now()` so với `receivedAt`; `null` khi không có lượt giữ

- [ ] **Step 1: Write the failing tests**

```ts
// holds.test.ts
it('ghế mình đang giữ hiện là trống để vẫn được chọn')  // map A01 HELD, hold có A01 → A01 AVAILABLE, A02 giữ nguyên
it('không có lượt giữ thì sơ đồ giữ nguyên')            // withMyHold(map, null) === map
it('ghế người khác giữ vẫn là HELD')                    // map A02 HELD, hold có A01 → A02 HELD
it('đọc danh sách ghế bị giành từ lỗi 409')              // new ApiError({status: 409, code: 'SEAT_UNAVAILABLE', body: {unavailableSeats: [{tripSeatId: 'seat-A01', seatCode: 'A01'}]}}) → [{tripSeatId: 'seat-A01', seatCode: 'A01'}]
it('lỗi khác thì không có ghế nào')                      // 500 → []; Error thường → []
it('định dạng đồng hồ')                                  // 605 → '10:05'; 59 → '00:59'; 0 → '00:00'; -3 → '00:00'
// useCountdown.test.ts — vi.useFakeTimers() (cả performance), renderHook
it('đếm lùi mỗi giây')                                   // (600, now) → 600; advance 1000 ms → 599; advance 599000 ms → 0, không âm
it('không có lượt giữ thì null')                         // (null, …) → null
it('lượt giữ mới thì đếm lại từ đầu')                    // rerender với (300, mốc mới) → 300
```

- [ ] **Step 2: Run** `npx vitest run src/areas/customer/booking/holds.test.ts src/areas/customer/booking/useCountdown.test.ts`. Expected: FAIL, không tìm thấy module.
- [ ] **Step 3: Implement** theo Interfaces.
- [ ] **Step 4: Run** `npx vitest run src/areas/customer/booking`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add base-frontend/src/areas/customer/booking && git commit -m "feat(frontend): add seat hold data, countdown and own-hold overlay" -- base-frontend/src/areas/customer/booking
```

---

### Task 7: Frontend: giữ chỗ trên trang đặt vé (theo Figma "Giữ chỗ")

**Files:**
- Modify: `base-frontend/src/areas/customer/booking/TripSeatSection.tsx`
- Modify: `base-frontend/src/areas/customer/booking/SeatSelectionBar.tsx` (+ `.module.css`)
- Create: `base-frontend/src/areas/customer/booking/pendingSelection.ts` (lưu/đọc lựa chọn trong `sessionStorage` theo `tripId`, cho G1)
- Create: `base-frontend/src/areas/customer/booking/ReleaseSeatsPopup.tsx` (+ `.module.css`) (G6, dùng `RollingPopup`, `side="auto"`)
- Test: `base-frontend/src/areas/customer/booking/TripSeatSection.test.tsx`, `pendingSelection.test.ts`

**Interfaces:**
- Consumes: mọi thứ Task 6 produces; `useAuth()`; `safeRedirect`; reducer `picking` hiện có (thêm action `{type: 'heldElsewhere', tripSeatIds}` và `{type: 'expired'}`).
- Copy (theo G):
  - đồng hồ: `Đang giữ chỗ · còn {mm:ss}`;
  - hết hạn: `Hết thời gian giữ chỗ, vui lòng chọn lại ghế.`;
  - nút chính: `Tiếp tục` (chưa giữ hoặc giữ đúng các ghế đang chọn), `Giữ lại` (đã giữ nhưng đổi ghế);
  - popup G6: nút `Bỏ ghế`, lựa chọn `Bỏ toàn bộ`, ô tích từng ghế `{seatCode} · {giá}`, nút `Bỏ {n} ghế đã chọn` (khoá khi chưa tích ghế nào).

- [ ] **Step 1: Write the failing tests** (`renderRoute` như ngày 6; `signedInAs: 'customer'` khi cần; `vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })` cho đồng hồ)

```tsx
it('chưa đăng nhập bấm Tiếp tục thì sang trang đăng nhập và nhớ ghế đã chọn') // chọn A01 → Tiếp tục → location /login?redirectTo=/trips/…; pendingSelection có ['seat-A01']
it('quay lại sau đăng nhập vẫn còn ghế đã chọn')         // pendingSelection có A01, signedInAs customer → A01 aria-pressed true
it('giữ chỗ thành công thì hiện đồng hồ đếm ngược')       // POST /holds → seatHold(remainingSeconds 600) → thấy 'Đang giữ chỗ · còn 10:00'; advance 1 s → '09:59'
it('ghế của mình không bị báo là người khác giữ')         // sau khi giữ, sơ đồ tải lại có A01 HELD, current có A01 → không có alert, A01 vẫn aria-pressed
it('bị giành ghế lúc giữ thì báo và bỏ đúng ghế đó')       // POST → 409 SEAT_UNAVAILABLE [A01] với A01, B01 đang chọn → alert 'Ghế A01 vừa có người giữ…'; B01 vẫn chọn
it('hết giờ thì báo trên sơ đồ và bỏ chọn')               // remainingSeconds 2 → advance 2 s → alert 'Hết thời gian giữ chỗ, vui lòng chọn lại ghế.'; 'Chưa chọn ghế'
it('Bỏ toàn bộ thì gọi DELETE lượt giữ')                  // đang giữ A01, B01 → 'Bỏ ghế' → 'Bỏ toàn bộ' → DELETE /holds/{holdId}; 'Chưa chọn ghế'; đồng hồ biến mất
it('chọn 2 trên 4 ghế để bỏ')                             // đang giữ A01–A04 → 'Bỏ ghế' → tích A01, A03 → 'Bỏ 2 ghế đã chọn' → DELETE /holds/{holdId}/seats?tripSeatId=seat-A01&tripSeatId=seat-A03; còn chọn A02, A04; đồng hồ giữ nguyên số giây
it('chưa tích ghế nào thì nút bỏ bị khoá')                 // mở popup → 'Bỏ 0 ghế đã chọn' disabled
it('đồng hồ dưới 1 phút chuyển đỏ')                      // remainingSeconds 59 → phần tử đồng hồ có data-urgent
```

- [ ] **Step 2: Run** `npx vitest run src/areas/customer/booking`. Expected: FAIL ở các test mới; các test ngày 6 vẫn PASS.
- [ ] **Step 3: Implement** theo bản Figma đã chốt.
- [ ] **Step 4: Run** `npx vitest run src/areas/customer`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add base-frontend/src && git commit -m "feat(frontend): hold the chosen seats with a countdown" -- base-frontend/src
```

---

### Task 8: Kiểm tra toàn bộ và chạy thật

**Files:** không thêm; chỉ sửa nếu phát hiện lỗi.

- [ ] **Step 1:** `./mvnw -pl services/booking-service,api-gateway -am test` (từ `base-backend`). Expected: `BUILD SUCCESS`.
- [ ] **Step 2:** `npm run verify` (từ `base-frontend`). Expected: qua hết.
- [ ] **Step 3: Chạy thật với `BOOKING_HOLD_DURATION=1m`** (identity, transport, booking, gateway, Vite). Mở hai tab. Tab 1 dùng `customer@demo.local` (seed `R__local_demo_accounts.sql`). Tab 2 dùng một tài khoản khách đăng ký tại `/register` trên máy local, trong cửa sổ riêng tư hoặc profile khác:
  - **Tranh ghế:** cả hai chọn cùng ghế A05 rồi bấm Tiếp tục. Một bên thấy đồng hồ, bên kia thấy "Ghế A05 vừa có người giữ…". Trang tìm chuyến giảm đúng số ghế.
  - **Tải lại khi đang giữ:** bên đang giữ đợi lần tải lại 15 giây. Ghế vẫn là của mình, không có thông báo sai.
  - **Hết hạn:** đợi hết 1 phút. Bên giữ thấy "Hết thời gian giữ chỗ…"; bên kia thấy A05 trống lại và giữ được ngay. Trong vòng 30 giây job chuyển lượt cũ sang `EXPIRED` trong DB.
  - **Bỏ ghế:** giữ 4 ghế, bỏ 2: tab còn lại thấy đúng 2 ghế trống lại sau lần tải lại kế tiếp, đồng hồ bên giữ không đổi. Bỏ toàn bộ thì cả 4 ghế trống lại.
- [ ] **Step 4: Commit** các sửa lỗi phát sinh (nếu có), mỗi lỗi một commit `fix(...)`.
