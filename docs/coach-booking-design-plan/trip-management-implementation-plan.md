# Trip Management Implementation Plan (Sprint 1, ngày 3: task 18)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhà xe tạo chuyến theo ngày hoặc lặp theo lịch, gán xe, đặt giá theo hạng ghế, mở và đóng bán; một xe không bị xếp hai chuyến trùng giờ; chuyến vừa mở bán xuất hiện ngay khi khách tìm.

**Architecture:** `transport-service` thêm API quản lý chuyến trên bảng `trip`, `trip_fare` có sẵn và một bảng `trip_schedule` mới. Mở bán vẫn đi qua `TripOpeningService`, nhưng cấu hình bán được **đóng băng bằng một dấu đã commit** trước khi gọi booking-service. `booking-service` thêm API nội bộ đóng/mở bán. Frontend thêm trang Chuyến xe vào khu vực Nhà xe.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Data JPA và `JdbcTemplate`, Flyway, PostgreSQL 19, Testcontainers 2, `RestClient`. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 18.
- `docs/coach-booking-design-plan/coach-booking-design.md`: §5.1 (`Schedule`, `Trip`, `TripFare`), §6.1 và §6.2 (trạng thái), §7.1, §8.1 (mở bán), §9.3 (không giữ transaction khi gọi HTTP), §11.1, §11.2, §12.2.
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`: §4.3, §12, §18.
- `docs/coach-booking-design-plan/provider-catalog-implementation-plan.md`: C1, C2, C5, C6 và mục "Ghi chú cho task 18".

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| T1 | **Đường dẫn.** Quản lý chuyến nằm dưới `/api/providers/me/trips` và `/api/providers/me/trip-schedules`. Không đặt ở `GET /api/trips/...`, vì `SecurityConfig.PUBLIC_READS` coi `GET /api/trips/{một đoạn}` là công khai và bỏ qua token. Hai thao tác bán giữ đúng §11.1: `POST /api/trips/{tripId}/opening` và `POST /api/trips/{tripId}/sale-state` |
| T2 | **Giờ địa phương.** Client gửi `departureDate` (`yyyy-MM-dd`) và `departureTime` (`HH:mm`) theo `transport.search.zone` (`Asia/Ho_Chi_Minh`); server đổi sang `Instant`. Phản hồi có cả `departureAt`, `arrivalAt` (UTC) lẫn ngày, giờ địa phương |
| T3 | **Giờ đến** = giờ khởi hành + `offset_min` lớn nhất của tuyến. Tính khi đọc, không lưu cột: nếu tuyến đổi khi chuyến còn `DRAFT`, giờ đến tự đúng theo |
| T4 | **Trùng lịch xe.** Hai chuyến cùng xe trùng khi `a.departure < b.arrival` và `b.departure < a.arrival`; chuyến sau bắt đầu đúng lúc chuyến trước kết thúc thì hợp lệ. Bỏ qua chuyến `CANCELLING`, `CANCELLED`. Kiểm tra dưới khoá dòng `vehicle` (`FOR UPDATE`) → `409 VEHICLE_SCHEDULE_CONFLICT`, kèm `conflicts: [{date, departureTime, tripId}]`, trong đó `date`, `departureTime` là của chuyến **đang tạo**, `tripId` là chuyến đã có (null nếu trùng với chuyến khác trong cùng lịch). Kiểm tra lại lúc mở bán, vì tuyến có thể đã dài ra. Không tính thời gian quay đầu và vị trí của xe |
| T5 | **Lịch lặp** sinh ngay các chuyến `DRAFT`: `startDate`, `endDate` (cách nhau tối đa 62 ngày), `daysOfWeek` (1 = thứ Hai … 7 = Chủ nhật), một giờ khởi hành, một xe, một bảng giá. **Tất cả hoặc không gì cả:** có một ngày trùng lịch thì không tạo chuyến nào, trả đủ các ngày trùng. Lần chạy đã qua giờ trong ngày hôm nay được bỏ qua; không còn lần nào → `422`. Không có job sinh cuốn chiếu và không có trang danh sách lịch (YAGNI) |
| T6 | **Giá vé.** Mỗi hạng ghế có trong sơ đồ của xe phải có đúng một giá, từ 1 000 đến 100 000 000 VND. Thiếu, thừa hoặc lặp hạng → `422 VALIDATION_ERROR`, `field` = `fares` |
| T7 | **Sửa và xoá** chỉ khi chuyến là `DRAFT` và chưa bị đóng băng (T8) → ngược lại `409 TRIP_NOT_EDITABLE`. Ngoại lệ: chuyến `DRAFT` đã đóng băng nhưng đã qua giờ khởi hành thì xoá được. Huỷ chuyến đã mở bán thuộc Sprint 3 |
| T8 | **Đóng băng cấu hình bán.** Cột `trip.opening_started_at`. Mở bán gồm 3 bước: (1) `[T]` khoá theo thứ tự `trip` → `route` → `vehicle` → `vehicle_layout`, kiểm tra điều kiện, đặt dấu, đọc bản chụp; (2) gọi booking-service **ngoài** transaction; (3) `[T]` `DRAFT → ON_SALE`. `OpenTripQueries` coi chuyến `DRAFT` có dấu là đang bán cho tới giờ khởi hành. Bước (1) cũng xoá giá của hạng ghế mà xe không còn. Dấu **không** được gỡ khi booking lỗi hoặc timeout: booking có thể đã tạo kho với bản chụp đó, và lần gọi lại chỉ trả kho cũ. Nhà xe bấm mở bán lại để hoàn tất. Cách này thay cho "so phiên bản rồi khởi tạo lại" trong ghi chú của plan trước, vì cách đó không xử lý được timeout |
| T9 | **Lý do không mở được.** `409 TRIP_NOT_OPENABLE` có thêm `reason`: `NOT_DRAFT`, `PROVIDER_NOT_APPROVED`, `DEPARTED`, `NO_CANCELLATION_POLICY`, `NO_SEATS`, `MISSING_FARE`, `ROUTE_INACTIVE`, `VEHICLE_INACTIVE`, `VEHICLE_CONFLICT`. Chuyến đã `ON_SALE` mà gọi mở bán lần nữa → `200` (bấm đúp không báo lỗi) |
| T10 | **Đóng/mở bán lại.** Body `{status: "OPEN" \| "SALE_CLOSED"}`. Luôn gọi booking trước, kể cả khi trạng thái ở transport đã đúng: gọi lại sẽ sửa được trường hợp hai bên lệch nhau. Sau đó đổi `ON_SALE ⇄ SALE_CLOSED`. Chuyến không ở hai trạng thái này → `409 TRIP_SALE_STATE_NOT_CHANGEABLE`; mở lại sau giờ khởi hành cũng vậy |
| T11 | **Booking không phản hồi** → `503 BOOKING_UNAVAILABLE` cho mọi API quản lý. `transport.booking.command-timeout` giảm từ `10s` xuống `8s`, để người dùng nhận lỗi này trước khi gateway hết 10 giây |
| T12 | **Mở bán nhiều chuyến** do frontend gọi lần lượt từng chuyến, dừng khi gặp `BOOKING_UNAVAILABLE`. Không có endpoint gộp, vì 62 lần gọi booking dễ vượt timeout của gateway |

## Global Constraints

- Mã backend trong `base-backend/`, Maven chạy bằng `.\mvnw.cmd`. Frontend trong `base-frontend/`, cổng chất lượng là `npm run verify`. **Không thêm dependency.**
- Quyền: `@PreAuthorize("hasRole('PROVIDER')")` cùng `ProviderAccess.require(jwt)` (C1). Id của nhà xe khác: ở path → `404`, ở body → `422` có `field` (C2).
- Không giữ transaction khi gọi HTTP (§9.3). Thời gian lấy từ bean `Clock`.
- Tiền là số nguyên VND; ID là UUID sinh trong ứng dụng; JSON camelCase; lỗi theo Problem Details. `detail` tiếng Anh, frontend hiển thị tiếng Việt theo `code` và `reason`.
- Không sửa V1–V5 của transport hay migration đã có của booking.
- Commit bằng `git commit -- <paths>` (có thay đổi staged không liên quan của người dùng). Message kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.

## Review Focus

1. **Hai nhân viên cùng xếp một xe vào hai chuyến chồng giờ** → đúng một người thành công, người kia nhận `409 VEHICLE_SCHEDULE_CONFLICT`. *(Task 2: `concurrentTripsForOneVehicleOnlyOneWins`)*
2. **Booking timeout khi mở bán, rồi nhà xe sửa giá hoặc sửa tuyến trước khi bấm lại** → sửa bị chặn; bấm lại thì mở bán thành công với đúng cấu hình đã gửi. *(Task 4: `failedOpeningKeepsConfigurationFrozenUntilRetry`)*
3. **Chuyến qua đêm hoặc dài hơn 24 giờ:** chuyến 22:00 kéo sang hôm sau chặn chuyến 01:00; lịch hằng ngày của tuyến dài 30 giờ tự trùng với chính nó. *(Task 2: `overnightTripBlocksNextMorning`; Task 3: `dailyScheduleLongerThanADayConflictsWithItself`)*
4. **Nhà xe đổi sơ đồ xe hoặc kéo dài tuyến khi chuyến còn `DRAFT`** → mở bán bị từ chối với `MISSING_FARE` hoặc `VEHICLE_CONFLICT`, không gọi booking. *(Task 4: `draftIsRecheckedWhenOpening`)*
5. **Dữ liệu demo ở máy local:** `DemoTripGenerator` không tự mở bán chuyến nháp mà `provider@demo.local` tạo tay, và không tạo chuyến cho tuyến hoặc xe đã ngừng dùng. *(Task 2: `leavesProvidersOwnDraftsAlone`)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| A. Backend | 1–4 | Đóng/mở bán ở booking; chuyến và trùng lịch; lịch lặp; mở bán an toàn |
| B. Frontend | 5–6 | Form chuyến và lịch lặp; danh sách, mở/đóng bán |
| C. Hoàn tất | 7 | Tài liệu, end-to-end |

**Phụ thuộc:** `2 → 3`; `1, 2 → 4`; `3 → 5`; `4, 5 → 6`; tất cả `→ 7`.

Viết tắt: `B`/`BT` = `base-backend/services/booking-service/src/{main,test}/java/com/transportation/booking`; `T`/`TT` = `base-backend/services/transport-service/src/{main,test}/java/com/transportation/transport`; `P` = `base-frontend/src/areas/provider`.

---

## Phần A – Backend

### Task 1: booking – Đóng và mở bán lại kho ghế

**Files:**
- Create: `B/inventory/api/SaleStateRequest.java`, `B/inventory/domain/SaleStateService.java`
- Modify: `B/inventory/api/InternalInventoryController.java`, `B/inventory/domain/TripInventory.java`, `B/inventory/infra/TripInventoryRepository.java`, `B/inventory/InventoryErrorCodes.java`
- Test: `BT/inventory/SaleStateTest.java`

**Interfaces:**
- Produces: `PATCH /internal/trips/{tripId}/inventory/sale-state`, header `X-Internal-Token`, body `SaleStateRequest(@NotNull UUID providerId, @NotNull Target status)` với `Target { OPEN, SALE_CLOSED }` → `200 {"tripId", "status"}`. Gọi lặp lại vẫn `200`.
- Lỗi: `404 TRIP_INVENTORY_NOT_FOUND`; `403 INVENTORY_PROVIDER_MISMATCH`; `409 TRIP_INVENTORY_CANCELLED`.

- [ ] **Step 1: Viết test thất bại** `SaleStateTest`:
  - `closeThenReopen`: khởi tạo kho 2 ghế; `SALE_CLOSED` → availability trả `inventoryStatus` = `SALE_CLOSED`, `availableSeats` = 0; `OPEN` → `availableSeats` = 2.
  - `repeatedRequestIsIdempotent`: đóng hai lần → đều `200`.
  - `cancelledInventoryNeverReopens`: đặt `CANCELLED` bằng SQL → `409 TRIP_INVENTORY_CANCELLED`, trạng thái không đổi.
  - `otherProviderIsRejected`: `403`, trạng thái không đổi. `unknownTripReturns404`. `missingTokenReturns401`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/booking-service test -Dtest=SaleStateTest` → FAIL.
- [ ] **Step 3: Implement** `SaleStateService.change(UUID tripId, UUID providerId, TripInventoryStatus target)`: `@Transactional`, khoá dòng `trip_inventory` bằng `PESSIMISTIC_WRITE` (đúng thứ tự khoá §9.1).
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/booking-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(booking): close and reopen the sale of a trip inventory`

### Task 2: transport – Chuyến theo ngày, giá vé, chặn trùng lịch xe

**Files:**
- Create: `base-backend/services/transport-service/src/main/resources/db/migration/V6__trip_management.sql`
- Create: `T/trip/management/api/{TripManagementController, TripRequest, FareRequest, ManagedTripResponse, ManagedTripSummary}.java`, `T/trip/management/domain/{TripPlanner, TripManagementService, DepartureTimes, FareRules}.java`, `T/trip/management/infra/ManagedTripQueries.java`, `T/trip/management/TripManagementErrorCodes.java`
- Modify: `T/demo/DemoTripGenerator.java`
- Test: `TT/trip/management/FareRulesTest.java`, `TT/trip/management/TripManagementTest.java`, `TT/support/ProviderTripFixtures.java`; Modify `TT/demo/DemoTripGeneratorTest.java`

**Interfaces:**
- Consumes: `ProviderAccess.require(Jwt)`, `FleetErrors.invalidReference(code, field, detail)`, `PageResponse`.
- Produces:
  - V6:
    - bảng `trip_schedule(id uuid pk, provider_id, route_id, vehicle_id uuid fk, departure_time time, days_of_week varchar(7) (ví dụ '135'), start_date date, end_date date, created_at timestamptz)`;
    - `trip` thêm `schedule_id uuid NULL REFERENCES trip_schedule`, `opening_started_at timestamptz NULL`;
    - index `trip(provider_id, departure_time)`.
  - `DepartureTimes.toInstant(LocalDate, LocalTime): Instant`, `.localDate(Instant)`, `.localTime(Instant)` theo zone ở T2.
  - `FareRules.validate(Set<UUID> layoutClassIds, List<FareRequest> fares): List<ValidationError>` (hàm thuần, T6).
  - `TripPlanner`, dùng chung với Task 3, gọi trong transaction có sẵn (`Propagation.MANDATORY`):
    - `record Plan(UUID routeId, UUID vehicleId, int durationMin)`.
    - `prepare(UUID providerId, UUID routeId, UUID vehicleId, List<FareRequest> fares): Plan`: khoá `route` `FOR SHARE` rồi `vehicle` `FOR UPDATE`. Không thuộc nhà xe → `422 ROUTE_NOT_FOUND` / `VEHICLE_NOT_FOUND`; đang `INACTIVE` → `422 ROUTE_INACTIVE` / `VEHICLE_INACTIVE`; `field` là `routeId` / `vehicleId`. Kiểm tra giá theo `FareRules`.
    - `requireFree(Plan plan, List<Instant> departures, UUID excludeTripId): void`: áp T4, cả với các chuyến đã có lẫn giữa các `departures` với nhau.
    - `insert(UUID providerId, Plan plan, Instant departure, List<FareRequest> fares, UUID scheduleId): UUID`.
  - `TripRequest(@NotNull UUID routeId, @NotNull UUID vehicleId, @NotNull LocalDate departureDate, @NotNull LocalTime departureTime, @NotEmpty List<@Valid FareRequest> fares)`; `FareRequest(@NotNull UUID seatClassId, @NotNull @Min(1000) @Max(100000000) Long price)`.
  - `ManagedTripResponse(UUID tripId, UUID scheduleId, TripStatus status, boolean editable, boolean openingPending, UUID routeId, String routeName, UUID vehicleId, String plate, LocalDate departureDate, LocalTime departureTime, Instant departureAt, Instant arrivalAt, List<Fare> fares)`, `Fare(UUID seatClassId, String seatClassName, long price)`. `openingPending` = `DRAFT` và đã có dấu T8. `ManagedTripSummary` có cùng các trường, thay `fares` bằng `Long priceFrom`.
  - Endpoint dưới `/api/providers/me/trips`:
    - `GET ?from=&to=&routeId=&vehicleId=&scheduleId=&status=&page=&size=` → `PageResponse<ManagedTripSummary>`, sắp theo giờ khởi hành. `from` mặc định hôm nay, `to` mặc định `from + 30 ngày`, tính cả ngày `to`; khoảng quá 92 ngày hoặc `to < from` → `422`, `field` = `to`.
    - `POST` → `201`. `GET /{tripId}`. `PUT /{tripId}`. `DELETE /{tripId}` → `204`.
  - Giờ khởi hành không ở tương lai → `422 VALIDATION_ERROR`, `field` = `departureTime`.
  - Mã lỗi: `VEHICLE_SCHEDULE_CONFLICT`, `TRIP_NOT_EDITABLE`, `ROUTE_INACTIVE`, `VEHICLE_INACTIVE`; dùng lại `TRIP_NOT_FOUND`.
  - `ProviderTripFixtures` (test): nhà xe đã duyệt có chính sách huỷ, tuyến A→B 180 phút, xe 2 hạng ghế; có `tripJson(date, time)`.

- [ ] **Step 1: Viết test thất bại**
  - `FareRulesTest`: đủ hạng → không lỗi; thiếu một hạng, thừa hạng lạ, lặp hạng → lỗi `fares`.
  - `TripManagementTest` (`FixedClockConfig.NOW` = 2026-12-16 10:00 giờ Việt Nam):
    - `createsReadsAndListsTrip`: ngày 2026-12-20, 08:00 → `201`, `DRAFT`, `departureAt` = `2026-12-20T01:00:00Z`, `arrivalAt` = `2026-12-20T04:00:00Z`, `editable` = true; có trong danh sách `from=2026-12-20&to=2026-12-20`, không có ở ngày 21.
    - `overlappingTripIsRejected`: đã có 08:00–11:00; tạo 10:59 → `409 VEHICLE_SCHEDULE_CONFLICT`, `conflicts[0].tripId` là chuyến đã có; tạo 11:00 → `201`; xe khác lúc 09:00 → `201`.
    - `overnightTripBlocksNextMorning`: 23:00 ngày 20, tạo 01:00 ngày 21 cùng xe → `409`.
    - `cancelledTripDoesNotBlock`: chuyến 08:00 đổi `CANCELLED` bằng SQL, tạo 09:00 → `201`.
    - `updateExcludesItself`: đổi giờ 08:00 → 08:30 và đổi giá → `200`.
    - `onlyDraftCanBeEditedOrDeleted`: `ON_SALE` → `PUT`, `DELETE` trả `409 TRIP_NOT_EDITABLE`; `DRAFT` có `opening_started_at` cũng vậy, và `openingPending` = true; `DRAFT` thường → `DELETE` `204`, bảng `trip_fare` không còn dòng nào của chuyến.
    - `frozenDraftCanBeDeletedAfterDeparture`.
    - `pastDepartureIsRejected`: hôm nay 09:59 → `422`, `field` = `departureTime`.
    - `inactiveOrForeignReferencesAreRejected`: xe `INACTIVE` → `422 VEHICLE_INACTIVE`; tuyến của nhà xe khác → `422 ROUTE_NOT_FOUND`.
    - `otherProviderGets404`: `GET`, `PUT`, `DELETE`; danh sách không chứa chuyến.
    - `concurrentTripsForOneVehicleOnlyOneWins`: hai luồng tạo 08:00 và 09:00 → `{201, 409}`, một dòng `trip`.
    - `anonymousListingIsRejected`: `401`.
  - `DemoTripGeneratorTest`:
    - `leavesProvidersOwnDraftsAlone`: chèn một chuyến `DRAFT` của `d001` có đủ giá, giờ 11:07 → sau `runOnce()` vẫn `DRAFT`.
    - `skipsInactiveRoutesAndVehicles`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=FareRulesTest,TripManagementTest,DemoTripGeneratorTest'` → FAIL.
- [ ] **Step 3: Implement.** Bắt `DuplicateKeyException` của `UNIQUE (vehicle_id, departure_time)` → `VEHICLE_SCHEDULE_CONFLICT`. `DemoTripGenerator` đặt id chuyến bằng `UUID.nameUUIDFromBytes("demo-trip-<vehicleId>-<epochSecond>")`, chỉ mở bán các id đó, và chỉ chèn khi tuyến và xe `ACTIVE`, xe không trùng lịch.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let providers plan trips with fares and no double-booked vehicle`

### Task 3: transport – Lịch chạy lặp

**Files:**
- Create: `T/trip/management/api/{TripScheduleController, TripScheduleRequest, TripScheduleResponse}.java`, `T/trip/management/domain/{ScheduleDates, TripScheduleService}.java`
- Modify: `T/trip/management/infra/ManagedTripQueries.java`
- Test: `TT/trip/management/ScheduleDatesTest.java`, `TT/trip/management/TripScheduleTest.java`

**Interfaces:**
- Consumes: Task 2 `TripPlanner`, `DepartureTimes`, `FareRequest`, `ProviderTripFixtures`.
- Produces:
  - `ScheduleDates.between(LocalDate start, LocalDate end, Set<Integer> isoDays): List<LocalDate>` (tính cả hai đầu).
  - `TripScheduleRequest(@NotNull UUID routeId, @NotNull UUID vehicleId, @NotNull LocalTime departureTime, @NotNull LocalDate startDate, @NotNull LocalDate endDate, @NotEmpty Set<@Min(1) @Max(7) Integer> daysOfWeek, @NotEmpty List<@Valid FareRequest> fares)`.
  - `POST /api/providers/me/trip-schedules` → `201 TripScheduleResponse(UUID scheduleId, int tripCount, List<LocalDate> dates)`.
  - `endDate` trước `startDate` hoặc cách quá 62 ngày → `422`, `field` = `endDate`; không còn lần chạy nào ở tương lai → `422`, `field` = `daysOfWeek`.

- [ ] **Step 1: Viết test thất bại**
  - `ScheduleDatesTest`: 2026-12-21 (thứ Hai) → 2027-01-03 với `{1, 5}` → 21, 25, 28/12 và 01/01; một ngày duy nhất khớp thứ → 1 ngày; không ngày nào khớp → rỗng.
  - `TripScheduleTest`:
    - `createsOneDraftPerMatchingDay`: 4 chuyến `DRAFT` cùng `scheduleId`, đủ giá, giờ 08:00 địa phương; lọc `scheduleId` ở danh sách ra đúng 4 chuyến.
    - `anyConflictCreatesNothing`: xe đã có chuyến ngày 25 và 28 → `409`, `conflicts[*].date` = 25 và 28; không thêm dòng nào vào `trip` và `trip_schedule`.
    - `dailyScheduleLongerThanADayConflictsWithItself`: tuyến 1 800 phút, chạy hằng ngày → `409`, `conflicts[0].tripId` null.
    - `todaysPassedDepartureIsSkipped`: từ hôm nay đến ngày mai, 08:00, cả 7 ngày → chỉ tạo chuyến ngày mai.
    - `rangeAndDaysAreValidated`: 63 ngày → `endDate`; thứ không có trong khoảng → `daysOfWeek`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=ScheduleDatesTest,TripScheduleTest'` → FAIL.
- [ ] **Step 3: Implement** trong một transaction: `prepare` → `requireFree` cho mọi ngày → chèn lịch và các chuyến.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): create repeating trips from a weekly schedule`

### Task 4: transport – Mở bán an toàn, đóng và mở bán lại

**Files:**
- Create: `T/trip/api/{TripSaleController, SaleStateRequest}.java`, `T/trip/domain/{TripOpeningPreparation, TripSaleService}.java`
- Modify: `T/trip/domain/TripOpeningService.java`, `T/trip/infra/TripOpeningQueries.java`, `T/trip/TripErrorCodes.java`, `T/common/trip/OpenTripQueries.java`, `T/common/error/GlobalExceptionHandler.java`, `T/inventory/infra/BookingInventoryClient.java`, `T/fleet/domain/SeatLayoutService.java`, `T/fleet/infra/SeatLayoutQueries.java`, `application.yml` (T11)
- Test: `TT/trip/TripSaleTest.java`, `TT/trip/OpeningFreezeTest.java`; Modify `TT/trip/TripOpeningServiceTest.java`, `TT/fleet/SeatLayoutTest.java`

**Interfaces:**
- Consumes: Task 1 (hợp đồng PATCH); Task 2 (`opening_started_at`, `TripPlanner.requireFree`, `ManagedTripResponse`, `ProviderTripFixtures`).
- Produces:
  - `TripOpeningPreparation.freeze(UUID tripId): Optional<InitInventoryPayload>`: bước (1) của T8, `@Transactional`; trả rỗng khi chuyến đã `ON_SALE`. Đặt dấu bằng `coalesce(opening_started_at, now)`.
  - `TripOpeningService.open(UUID tripId): void` giữ chữ ký cũ cho `DemoTripGenerator`, chạy đủ 3 bước. `openFor(UUID providerId, UUID tripId): void` kiểm tra chủ sở hữu trước → `404 TRIP_NOT_FOUND`.
  - `TripSaleService.changeSaleState(UUID providerId, UUID tripId, SaleState target): void` theo T10; `enum SaleState { OPEN, SALE_CLOSED }`.
  - `BookingInventoryClient.changeSaleState(UUID tripId, UUID providerId, SaleState target): void`. `409` → `TRIP_INVENTORY_CANCELLED`; lỗi mạng hoặc 5xx → `BookingUnavailableException`.
  - `GlobalExceptionHandler`: `BookingUnavailableException` → `503 BOOKING_UNAVAILABLE`.
  - `POST /api/trips/{tripId}/opening` (không body) và `POST /api/trips/{tripId}/sale-state` → `200 ManagedTripResponse`.
  - `SeatLayoutQueries.lock(UUID providerId, UUID layoutId): Optional<String>` (`FOR UPDATE`, trả tên); `SeatLayoutService.assign` dùng nó thay `name(...)`.

- [ ] **Step 1: Viết test thất bại**
  - `TripSaleTest` (booking giả bằng `StubBooking`):
    - `openedTripIsImmediatelySearchable`: trước khi mở, `/api/trips/search` không có chuyến; `POST opening` → `200`, `ON_SALE`; tìm lại → có chuyến. Booking nhận đúng số ghế và giá.
    - `openingTwiceSucceeds`: lần hai `200`.
    - `closeAndReopenSale`: `SALE_CLOSED` → không còn trong tìm chuyến, booking nhận `PATCH` với `providerId`; `OPEN` → có lại.
    - `saleStateIsUnchangedWhenBookingIsDown`: `503 BOOKING_UNAVAILABLE`, vẫn `ON_SALE`.
    - `saleStateHealsAMismatch`: chuyến đã `ON_SALE`, gửi `OPEN` → booking vẫn nhận `PATCH`, `200`.
    - `draftHasNoSaleState` và `departedTripCannotReopen`: `409 TRIP_SALE_STATE_NOT_CHANGEABLE`.
    - `otherProviderGets404` cho cả hai endpoint, booking không nhận request nào; ẩn danh → `401`, `customer` → `403`.
  - `OpeningFreezeTest`:
    - `failedOpeningKeepsConfigurationFrozenUntilRetry`: booking sập → `503`; chuyến `DRAFT`, `openingPending` = true. Sửa chuyến → `409 TRIP_NOT_EDITABLE`; đổi điểm dừng → `ROUTE_IN_USE`; đổi sơ đồ xe → `VEHICLE_IN_USE`; đổi hạng ghế → `SEAT_LAYOUT_IN_USE`. Booking chạy lại, bấm mở → `ON_SALE`, hai payload giống hệt nhau.
    - `editDuringBookingCallIsRejected`: handler của `StubBooking` giữ request bằng `CountDownLatch`; trong lúc đó đổi điểm dừng của tuyến → `409 ROUTE_IN_USE`; thả latch → `ON_SALE`.
    - `draftIsRecheckedWhenOpening`: xe đổi sang sơ đồ có hạng chưa có giá → `reason` = `MISSING_FARE`; tuyến kéo dài làm trùng chuyến sau của cùng xe → `VEHICLE_CONFLICT`; tuyến hoặc xe `INACTIVE` → `ROUTE_INACTIVE` / `VEHICLE_INACTIVE`. Booking không nhận request nào và `opening_started_at` vẫn null.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=TripSaleTest,OpeningFreezeTest'` → FAIL.
- [ ] **Step 3: Implement.** `TripOpeningPreparation` là bean riêng để `@Transactional` có hiệu lực; `TripOpeningService` không có transaction. Bước (3) đổi 0 dòng mà chuyến đã `ON_SALE` thì coi là thành công.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): open and close trip sales with a frozen sale configuration`

---

## Phần B – Frontend

### Task 5: Form tạo và sửa chuyến, lịch lặp

**Files:**
- Create: `P/trips/{api.ts, types.ts, tripErrors.ts, tripRules.ts, testData.ts, FareFields.tsx}`, `P/pages/TripFormPage.tsx`, `P/pages/TripFormPage.test.tsx`
- Modify: `P/fleet/api.ts` (`useSeatLayout(layoutId: string | undefined)`, không gọi khi undefined), `P/routes.tsx` (`trips/new`, `trips/:tripId`)

**Interfaces:**
- Consumes: Task 2–3; có sẵn `useRoutes`, `useVehicles`, `useSeatLayout`.
- Produces: `useTrips(filter)`, `useTrip(id)`, `useTripActions()` trả `{ saveTrip(id | null, input), createSchedule(input), deleteTrip(id), openTrip(id), changeSaleState(id, status) }`; `tripErrorMessage(error)` theo `code`, và theo `reason` khi là `TRIP_NOT_OPENABLE`; `FareFields({ classes, values, errors, onChange, disabled })`.

Nội dung trang:
- Chọn tuyến và xe (chỉ hiện loại `ACTIVE`). Chọn xe thì hiện một ô giá cho mỗi hạng ghế của sơ đồ xe đó; bên dưới ô hiện số đã định dạng, ví dụ "250.000 ₫".
- Chọn kiểu "Một ngày" (`input type="date"`, `type="time"`) hoặc "Lặp theo lịch" (từ ngày, đến ngày, các thứ T2–CN). Kiểu lặp hiện trước số chuyến sẽ tạo.
- `VEHICLE_SCHEDULE_CONFLICT` hiện "Xe đã có chuyến trùng giờ vào: 25/12/2026, 28/12/2026."
- Trang sửa: chuyến không `editable` thì khoá mọi ô, kèm lý do.
- Sau khi lưu: về `/provider/trips`; tạo lịch thì về `/provider/trips?scheduleId=<id>`.

- [ ] **Step 1: Viết test thất bại** `TripFormPage.test.tsx`:
  - `tạo chuyến một ngày gửi đúng body`;
  - `đổi xe thì hiện ô giá theo hạng ghế của xe đó`;
  - `lặp theo lịch hiện số chuyến và gửi daysOfWeek`;
  - `thiếu giá hoặc giá dưới 1.000 thì không gọi API`;
  - `trùng lịch hiện các ngày bị trùng`;
  - `chuyến đang bán khoá form`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/TripFormPage.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** `tripRules.ts` có `scheduleDates(start, end, days): string[]`, cùng kết quả với `ScheduleDates`; tính trên chuỗi `yyyy-MM-dd` bằng `Date.UTC` để không lệch ngày theo múi giờ của trình duyệt.
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let providers plan single and repeating trips`

### Task 6: Danh sách chuyến, mở và đóng bán

**Files:**
- Create: `P/pages/TripListPage.tsx`, `P/pages/TripListPage.test.tsx`
- Modify: `P/routes.tsx` (`trips`), `P/ProviderLayout.tsx` (mục "Chuyến xe", icon `IconCalendarEvent`, đứng sau "Tổng quan")

**Interfaces:**
- Consumes: Task 5 (`useTrips`, `useTripActions`, `tripErrorMessage`); Task 4 (API).

Nội dung trang:
- Bộ lọc từ ngày, đến ngày, tuyến, trạng thái; đọc `scheduleId` từ URL. Phân trang.
- Bảng: giờ đi → giờ đến, tuyến, biển số, giá từ, trạng thái (Nháp, Đang bán, Đã đóng bán, Đã khởi hành, Hoàn thành, Đang huỷ, Đã huỷ).
- Hành động: "Mở bán", "Đóng bán", "Mở bán lại", "Sửa", "Xoá" (có xác nhận). Chuyến `openingPending` có nhãn "Đang chờ mở bán" và nút "Thử mở bán lại".
- Chọn nhiều chuyến nháp → "Mở bán N chuyến" gọi lần lượt, hiện "Đã mở 3/10". Gặp `BOOKING_UNAVAILABLE` thì dừng; lỗi khác thì ghi lại lý do của chuyến đó và đi tiếp.

- [ ] **Step 1: Viết test thất bại** `TripListPage.test.tsx`:
  - `mở bán gọi opening rồi hiện Đang bán`;
  - `đóng bán gửi SALE_CLOSED`;
  - `mở bán nhiều chuyến gọi lần lượt và hiện kết quả`;
  - `dừng mở bán hàng loạt khi hệ thống đặt vé không phản hồi`;
  - `lý do MISSING_FARE hiện tiếng Việt`;
  - `chuyến chờ mở bán hiện nút thử lại`;
  - `xoá chuyến nháp cần xác nhận`;
  - `lọc theo scheduleId từ URL`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/TripListPage.test.tsx` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let providers open and close trip sales`

---

## Phần C – Hoàn tất

### Task 7: Tài liệu và kiểm tra end-to-end

**Files:** Modify `README.md` (dòng 3c "Đã có"), `docs/coach-booking-design-plan/coach-booking-design.md` (§8.1: bước đóng băng T8; §13: timeout 8 giây; §14: task 18 theo plan này), `docs/coach-booking-design-plan/provider-catalog-implementation-plan.md` (mục "Ghi chú cho task 18": đã xử lý theo T8).

- [ ] **Step 1:** Chạy song song `.\mvnw.cmd verify` (backend) và `npm run verify` (frontend) → đều pass.
- [ ] **Step 2: End-to-end** trên stack local, đăng nhập `provider@demo.local`:
  1. Tạo một chuyến 11:07 ngày kia trên tuyến `c001` bằng một xe mới → `DRAFT`; chuyến vẫn `DRAFT` sau khi khởi động lại transport-service (bộ sinh demo chạy lại).
  2. Tạo chuyến trùng giờ cho cùng xe → bị chặn.
  3. Mở bán → khách ẩn danh tìm Mỹ Đình → Niệm Nghĩa thấy ngay, có số ghế trống.
  4. Đóng bán → biến mất; mở lại → xuất hiện.
  5. Tạo lịch lặp 2 tuần, mở bán hàng loạt từ giao diện.
  6. Tắt booking-service, mở bán một chuyến → báo lỗi, chuyến "Đang chờ mở bán"; bật lại, thử lại → thành công.
- [ ] **Step 3: Commit** `docs: document trip management`

---

## Đối chiếu với tài liệu thiết kế

| Yêu cầu | Task |
|---|---|
| Tạo chuyến theo ngày (xlsx 18) | 2, 5 |
| Lặp theo lịch (xlsx 18, §5.1 `Schedule`) | 3, 5 |
| Gán xe, đặt giá theo hạng ghế (xlsx 18) | 2, 5 |
| Mở/đóng bán (xlsx 18, §6.1, §6.2, §8.1, §11.2) | 1, 4, 6 |
| Chặn xe trùng lịch (xlsx 18) | 2, 3, 4 (T4) |
| Chuyến mở bán xuất hiện ngay khi khách tìm (xlsx 18) | 4 (`openedTripIsImmediatelySearchable`) |
| Không đổi cấu hình của chuyến đã mở bán (§7.1, ADR-002 §12) | 4 (T8) |
| Tài nguyên `INACTIVE` không dùng cho chuyến mới (C6) | 2, 4 |

## Ghi chú cho Sprint 3 (huỷ chuyến)

- `UNIQUE (vehicle_id, departure_time)` của V2 vẫn tính cả chuyến đã huỷ. Trước khi có chức năng huỷ, cần thay bằng unique index một phần bỏ qua `CANCELLING`, `CANCELLED`, và bắt `DuplicateKeyException` khi tạo lịch lặp.
- Đóng hoặc mở bán bị timeout có thể làm hai service lệch trạng thái. Gửi lại yêu cầu sẽ sửa được, nhưng giao diện chưa báo cho nhà xe biết.
