# Sprint 2 Day 6 Implementation Plan (task 23)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách mở một chuyến đang bán, xem sơ đồ ghế với ba trạng thái trống / đang giữ / đã bán, chọn một hoặc nhiều ghế và thấy tổng tiền ngay.

**Architecture:** `booking-service` thêm API công khai `GET /api/trips/{tripId}/seats` đọc thẳng `trip_seat`, tính trạng thái hiển thị theo lượt giữ (bảng `inventory_hold` được tạo hôm nay, API giữ ghế làm ngày 7). Cùng một quy tắc "ghế trống" được dùng cho số ghế trống khi tìm chuyến, để hai màn hình luôn khớp nhau. Gateway route `/api/trips/*/seats` sang booking **trước** route transport. Frontend: lớp dữ liệu và logic chọn ghế là hàm thuần có test; giao diện dựng theo bản vẽ Figma (mục U).

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Data JPA (native query), Flyway, PostgreSQL, Testcontainers 2, Spring Cloud Gateway. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 23 (kịch bản demo Sprint 2: STT 30).
- `docs/coach-booking-design-plan/coach-booking-design.md`: §4 (thứ tự route gateway), §5.2 (`TripSeat`, `InventoryHold`), §6.3, §6.4, §7.2, §8.2 bước 4, §8.3, §11.1, §13.

## Global Constraints

- Tiền là số nguyên VND (`long` / `BIGINT`); thời điểm là `Instant` UTC; ID là UUID.
- Thời điểm "bây giờ" lấy từ `Clock` được inject, truyền vào câu SQL làm tham số; không dùng `now()` của database (§7.3, §14.1).
- Ghế `HELD` có lượt giữ đã quá hạn được coi là **trống** khi đếm và khi hiển thị, không phụ thuộc job dọn (§6.3).
- Chuyến chỉ bán được khi kho `OPEN` **và** `now < departureTime − booking.sale-cutoff-before-departure` (`30m`).
- Tối đa `booking.max-passengers-per-booking` = **5** ghế mỗi đơn (§13).
- Lỗi theo Problem Details của Backend Base §8, mã nghiệp vụ trong `code`.
- Test booking-service dùng Testcontainers PostgreSQL, không mock database; thời gian dùng `FixedClockConfig` (`NOW = 2026-12-16T03:00:00Z`).
- Chữ hiển thị cho người dùng bằng tiếng Việt; frontend phải qua `npm run verify`.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| S1 | **Bảng `inventory_hold` tạo hôm nay** (đúng cột §5.2) để sơ đồ ghế và số ghế trống tính đúng quy tắc hết hạn ngay từ đầu. Entity JPA và API giữ ghế làm ở ngày 7. Thêm khoá ngoại `trip_seat.inventory_hold_id → inventory_hold.id` (cùng database) và unique một phần `(trip_id, user_id) WHERE status = 'ACTIVE'` (§7.2: một lượt `ACTIVE` mỗi khách mỗi chuyến) |
| S2 | **Trạng thái hiển thị**: `SOLD` → `SOLD`; `HELD` và lượt giữ `ACTIVE` và `expires_at > now` → `HELD`; mọi trường hợp còn lại (gồm `HELD` có lượt giữ hết hạn, `EXPIRED`, `RELEASED`) → `AVAILABLE`. Sơ đồ không cho biết ai đang giữ ghế |
| S3 | **Response** `GET /api/trips/{tripId}/seats`: `{tripId, inventoryStatus, onSale, maxSeatsPerBooking, seats[]}`, mỗi ghế `{tripSeatId, seatCode, deck, rowNo, colNo, seatClassId, seatClassName, price, status}`, xếp theo `deck, rowNo, colNo`. Khoá chọn ghế là `tripSeatId` vì API giữ ghế ngày 7 nhận `tripSeatIds[]` |
| S4 | **Chuyến không bán được** (`SALE_CLOSED`, `CANCELLED`, quá mốc 30 phút) vẫn trả sơ đồ với trạng thái thật, `onSale = false`; frontend khoá việc chọn. Chuyến chưa có kho → `404 TRIP_INVENTORY_NOT_FOUND`. `tripId` không phải UUID → `400` |
| S5 | **Không cache**: response có `Cache-Control: no-store`. Frontend tải lại sơ đồ mỗi **15 giây** và khi quay lại tab |
| S6 | **Ghế đang chọn bị người khác lấy** (lần tải lại thấy không còn `AVAILABLE`, hoặc ghế biến mất) → tự bỏ khỏi lựa chọn và báo khách tên các ghế đó |
| S7 | **Giới hạn chọn**: chỉ chọn được ghế `AVAILABLE`; chọn ghế thứ 6 bị chặn và báo "Mỗi đơn tối đa 5 ghế". Thứ tự ghế đã chọn giữ theo thứ tự bấm. Tổng tiền = tổng `price` từng ghế (các hạng có giá khác nhau) |
| S8 | **Nút tiếp theo** trên thanh cuối (U3) hôm nay hiện nhưng khoá, nhãn "Tiếp tục (sắp có)", để ngày 7 nối API giữ ghế mà không đổi bố cục |
| S9 | **Lưới ghế dùng chung**: tách phần dựng lưới theo tầng/hàng/cột (có ô trống làm lối đi) từ `SeatMap` của cổng nhà xe ra `src/shared/ui/seatGrid/SeatDeckGrid.tsx`; ô ghế do từng nơi tự vẽ. Cổng nhà xe giữ nguyên giao diện |

## Thiết kế UI/UX đã chốt (2026-12-28)

Bản vẽ Figma: file "FE Transportation Platform", trang **Khách hàng & Đăng nhập · Phase 1 · v1**, section **Đặt vé – Chọn ghế** (khung 09 tầng 1, 09b tầng 2, 09c ghế vừa có người giữ, 09d chạm giới hạn 5 ghế, 09e chuyến ngừng bán). Nút trên các khung kết quả 04, 04b, 05, 08b đã đổi thành "Đặt vé". Task 6 dựng đúng theo bản vẽ: khung tóm tắt chuyến bên phải sơ đồ, thanh bước ở góc phải tiêu đề, dòng "↑ Đầu xe" trên lưới ghế.

| # | Quyết định |
|---|---|
| U1 | **Một nút duy nhất "Đặt vé"** thay cho "Xem chi tiết" ở thẻ chuyến (`TripCard`) và bảng so sánh (`TripComparison`), dẫn tới `/trips/:tripId` (giữ URL). Trang này thành **trang đặt vé** có thanh bước: **1. Chọn ghế** → **2. Đón/trả** (dịch vụ đón trả: chọn điểm đón và điểm trả, hoặc tự đến bến) → **3. Thanh toán** (ngày 8). Hôm nay chỉ bước 1 hoạt động; bước 2, 3 hiện nhưng khoá. Thông tin chuyến thu gọn thành một khung tóm tắt đầu trang; danh sách điểm đón/trả rời sang bước 2 |
| U2 | **Ghế trống**: màu theo hạng ghế như sơ đồ của cổng nhà xe (nút `light`). **Đang chọn**: đảo màu (nút `filled` cùng màu hạng ghế). **Đang giữ / đã bán**: đen trắng (xám), không bấm được; đang giữ xám nhạt, đã bán xám đậm, phân biệt trong chú thích |
| U3 | **Thanh cố định cuối màn hình**: ghế đã chọn (theo thứ tự bấm), tổng tiền, nút bước tiếp theo |
| U4 | **Xe hai tầng chia tab** "Tầng 1" / "Tầng 2", mỗi tab ghi số ghế đang chọn ở tầng đó. Xe một tầng không hiện tab |
| U5 | **Ô ghế là nút có mã/tên ghế** (`seatCode`). Giá theo hạng ghế nằm trong chú thích |
| U6 | **Thông báo ngay trên sơ đồ** (`Alert` phía trên lưới ghế, có nút đóng), không dùng toast: chạm giới hạn 5 ghế, ghế đang chọn vừa bị người khác lấy, chuyến ngừng bán |

**Để ngày 8 (không làm hôm nay):** "tự đến bến" chưa có trong thiết kế tạo đơn (§8.5 bắt buộc `pickupStopId`, `dropoffStopId`). Khi lập plan ngày 8 cần chốt: tự đến bến = điểm đón là điểm đi và điểm trả là điểm đến của chặng khách tìm.

## Review Focus

1. Ghế `HELD` có lượt giữ đã hết hạn nhưng job chưa dọn: sơ đồ hiện **trống** và trang tìm chuyến **đếm là trống** (Task 1, Task 2).
2. Ghế khách đang chọn bị người khác giữ hoặc bán trong lúc khách còn chọn: lần tải lại tự bỏ ghế đó và báo tên ghế (Task 4, Task 6).
3. Chuyến vừa bị đóng bán hoặc vào mốc 30 phút trước giờ chạy: sơ đồ vẫn hiện, mọi ghế không chọn được, lựa chọn cũ bị xoá (Task 2, Task 6).
4. `/api/trips/{id}/seats` bị route nhầm sang transport (thứ tự route): khách nhận 404 của transport thay vì sơ đồ (Task 3).
5. Hai hạng ghế giá khác nhau: tổng tiền là tổng từng ghế, không phải giá một ghế × số ghế (Task 4).
6. Ghế đang chọn ở tầng 2 trong khi khách đang xem tab tầng 1: thanh cuối vẫn tính đủ, tab tầng 2 ghi số ghế đã chọn (Task 6).

---

### Task 1: Bảng `inventory_hold` và quy tắc "ghế trống" khi đếm

**Files:**
- Create: `base-backend/services/booking-service/src/main/resources/db/migration/V3__inventory_hold.sql`
- Modify: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/domain/TripInventory.java`
- Modify: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/domain/AvailabilityService.java`
- Modify: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/infra/TripSeatRepository.java`
- Create: `base-backend/services/booking-service/src/test/java/com/transportation/booking/inventory/SeatHolds.java`
- Test: `base-backend/services/booking-service/src/test/java/com/transportation/booking/inventory/AvailabilityBatchTest.java`

**Interfaces:**
- Produces: bảng `inventory_hold(id uuid PK, trip_id uuid NOT NULL REFERENCES trip_inventory, user_id uuid NOT NULL, status varchar(20) NOT NULL CHECK IN ('ACTIVE','CONVERTED','EXPIRED','RELEASED'), expires_at timestamptz NOT NULL, seat_count smallint NOT NULL CHECK (seat_count > 0), created_at timestamptz NOT NULL)`; FK `trip_seat.inventory_hold_id`; unique index một phần S1.
- Produces: `boolean TripInventory.isBookable(Instant now, Duration saleCutoff)` — `status == OPEN && now.isBefore(departureTime.minus(saleCutoff))`.
- Produces: `List<TripSeatCount> TripSeatRepository.countFreeByTripIdIn(Collection<UUID> tripIds, Instant now)` (native query, quy tắc S2 phía "trống").
- Produces (test helper): `SeatHolds.hold(JdbcTemplate jdbc, UUID tripId, Instant expiresAt, String status, String... seatCodes): UUID` — chèn một lượt giữ và đặt các ghế đó `HELD` trỏ vào nó; `SeatHolds.sell(JdbcTemplate jdbc, UUID tripId, String... seatCodes)`.

- [ ] **Step 1: Write the failing tests** trong `AvailabilityBatchTest`

```java
@Test
void heldSeatWithLiveHoldIsNotFree() throws Exception {
    UUID trip = openTrip(Duration.ofDays(1), 3);
    SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "ACTIVE", "A01");
    batch(ids(trip)).andExpect(jsonPath(item(trip, "availableSeats")).value(2));
}

@Test
void heldSeatWithExpiredHoldCountsAsFree() throws Exception {
    UUID trip = openTrip(Duration.ofDays(1), 3);
    SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW, "ACTIVE", "A01");            // expires_at == now → hết hạn
    SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "RELEASED", "A02");
    batch(ids(trip)).andExpect(jsonPath(item(trip, "availableSeats")).value(3));
}

@Test
void secondActiveHoldForSameCustomerAndTripIsRejectedBySchema() // chèn 2 dòng ACTIVE cùng (trip_id, user_id) → DataIntegrityViolationException
```

`SeatHolds.hold` dùng một `user_id` ngẫu nhiên mỗi lần; test thứ ba chèn trực tiếp bằng `jdbc` với cùng `user_id`.

- [ ] **Step 2: Run tests to verify they fail**

Run (từ `base-backend`): `./mvnw -pl services/booking-service test -Dtest=AvailabilityBatchTest`
Expected: FAIL — `relation "inventory_hold" does not exist`.

- [ ] **Step 3: Viết `V3__inventory_hold.sql`** theo Interfaces: bảng, `ALTER TABLE trip_seat ADD CONSTRAINT fk_trip_seat_inventory_hold FOREIGN KEY (inventory_hold_id) REFERENCES inventory_hold (id)`, `CREATE UNIQUE INDEX uq_inventory_hold_active ON inventory_hold (trip_id, user_id) WHERE status = 'ACTIVE'`, `CREATE INDEX idx_inventory_hold_expiry ON inventory_hold (status, expires_at)` (cho job hết hạn ngày 8). Comment đầu file như V2.

- [ ] **Step 4: Thêm `countFreeByTripIdIn`, `isBookable`; `AvailabilityService` dùng cả hai** (bỏ `countByTripIdInAndStatus` nếu không còn ai dùng)

```sql
select s.trip_id as tripId, count(*) as seats
from trip_seat s left join inventory_hold h on h.id = s.inventory_hold_id
where s.trip_id in (:tripIds)
  and (s.status = 'AVAILABLE'
       or (s.status = 'HELD' and (h.id is null or h.status <> 'ACTIVE' or h.expires_at <= :now)))
group by s.trip_id
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `./mvnw -pl services/booking-service test -Dtest=AvailabilityBatchTest,DatabaseIntegrationTest`
Expected: PASS (các test cũ của file vẫn xanh).

- [ ] **Step 6: Commit**

```bash
git add base-backend/services/booking-service
git commit -m "feat(booking): add inventory holds and count expired holds as free seats"
```

---

### Task 2: API công khai sơ đồ ghế theo chuyến

**Files:**
- Create: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/api/TripSeatMapController.java`
- Create: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/api/SeatMapResponse.java`
- Create: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/domain/SeatMapService.java`
- Modify: `base-backend/services/booking-service/src/main/java/com/transportation/booking/inventory/infra/TripSeatRepository.java`
- Modify: `base-backend/services/booking-service/src/main/resources/application.yml`
- Test: `base-backend/services/booking-service/src/test/java/com/transportation/booking/inventory/SeatMapTest.java`

**Interfaces:**
- Consumes: `TripInventory.isBookable(Instant, Duration)`, `SeatHolds` (Task 1); `InventoryErrorCodes.TRIP_INVENTORY_NOT_FOUND`.
- Produces: `GET /api/trips/{tripId}/seats` → `200 SeatMapResponse` (S3), header `Cache-Control: no-store`.
- Produces: `record SeatMapResponse(UUID tripId, String inventoryStatus, boolean onSale, int maxSeatsPerBooking, List<Seat> seats)` với `record Seat(UUID tripSeatId, String seatCode, int deck, int rowNo, int colNo, UUID seatClassId, String seatClassName, long price, String status)`.
- Produces: `SeatMapResponse SeatMapService.seatMap(UUID tripId)` (`@Transactional(readOnly = true)`); `List<SeatMapRow> TripSeatRepository.findSeatMap(UUID tripId, Instant now)` (native, cột `display_status` theo S2, `order by deck, row_no, col_no`).
- Produces: cấu hình `booking.max-passengers-per-booking: 5` (Task 4 frontend đọc qua `maxSeatsPerBooking`; ngày 7 dùng lại cho giữ ghế).

- [ ] **Step 1: Write the failing tests** trong `SeatMapTest` (cùng khung `@SpringBootTest` + `FixedClockConfig` như `AvailabilityBatchTest`; mở chuyến qua `PUT /internal/trips/{id}/inventory` với ghế A01, A02 giá 200.000 và B01 giá 350.000 hạng khác, ghế đặt ở `deck/rowNo/colNo` khác nhau)

```java
@Test void returnsSeatsInLayoutOrderWithPriceAndClass()   // seats[*].seatCode == [A01, A02, B01]; price, seatClassName, deck/rowNo/colNo đúng; maxSeatsPerBooking == 5; onSale == true; inventoryStatus == "OPEN"
@Test void showsHeldAndSoldSeats()                         // hold A01 (ACTIVE, NOW+60s), sell A02 → status HELD, SOLD, B01 AVAILABLE
@Test void expiredOrReleasedHoldShowsAvailable()           // hold A01 (ACTIVE, expires NOW), hold A02 (RELEASED) → cả hai AVAILABLE
@Test void closedSaleStillShowsMapButNotOnSale()           // PATCH sale-state SALE_CLOSED → 200, onSale == false, inventoryStatus == "SALE_CLOSED"
@Test void insideSaleCutoffIsNotOnSale()                   // mở chuyến khởi hành NOW + 29 phút → onSale == false
@Test void unknownTripIsNotFound()                         // 404, $.code == "TRIP_INVENTORY_NOT_FOUND"
@Test void malformedTripIdIsBadRequest()                   // GET /api/trips/abc/seats → 400
@Test void isPublicAndNotCached()                          // không gửi token nào → 200; header Cache-Control == "no-store"
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `./mvnw -pl services/booking-service test -Dtest=SeatMapTest`
Expected: FAIL — 404 `NOT_FOUND` (chưa có handler).

- [ ] **Step 3: Implement** repository query, `SeatMapService` (đọc `TripInventory` bằng `findById`, không khoá; không có → `ApiException(404, TRIP_INVENTORY_NOT_FOUND, "Trip inventory not found.")`; `now = clock.instant()` một lần), controller trả `ResponseEntity.ok().cacheControl(CacheControl.noStore())`. Thêm `max-passengers-per-booking: 5` vào khối `booking:` của `application.yml`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `./mvnw -pl services/booking-service test`
Expected: PASS toàn bộ booking-service.

- [ ] **Step 5: Commit**

```bash
git add base-backend/services/booking-service
git commit -m "feat(booking): show the seat map of a trip with held and sold seats"
```

---

### Task 3: Route gateway cho sơ đồ ghế

**Files:**
- Modify: `base-backend/api-gateway/src/main/resources/application.yml`
- Test: `base-backend/api-gateway/src/test/java/com/transportation/gateway/TripSeatRoutingTest.java`

**Interfaces:**
- Consumes: `StubUpstream` (`url()`, `lastPath()`, `respond(...)`) có sẵn.
- Produces: route `id: booking-trip-seats`, `uri: ${BOOKING_SERVICE_URL:http://localhost:8083}`, `Path=/api/trips/*/seats`, khai báo **trước** route `transport`.

- [ ] **Step 1: Write the failing test** — test riêng vì `RoutingTest` trỏ mọi service vào một stub; ở đây `BOOKING_SERVICE_URL` trỏ stub `booking`, `TRANSPORT_SERVICE_URL` trỏ stub `transport`

```java
@Test void seatMapGoesToBooking()        // GET /api/trips/1111/seats → booking.lastPath() == "/api/trips/1111/seats", transport.lastPath() == null
@Test void tripDetailStaysOnTransport()  // GET /api/trips/1111 → transport.lastPath() == "/api/trips/1111", booking.lastPath() == null
@Test void searchStaysOnTransport()      // GET /api/trips/search → transport
```

Hai stub là `static final StubUpstream`, đăng ký bằng `@DynamicPropertySource` như `RoutingTest`; `@BeforeEach` gọi `reset()` trên cả hai.

- [ ] **Step 2: Run test to verify it fails**

Run: `./mvnw -pl api-gateway test -Dtest=TripSeatRoutingTest`
Expected: FAIL ở `seatMapGoesToBooking` (request đến transport).

- [ ] **Step 3: Thêm route** vào `application.yml`, ngay trước `- id: transport`, kèm comment "phải đứng trước transport: `/api/trips/**` cũng khớp".

- [ ] **Step 4: Run tests to verify they pass**

Run: `./mvnw -pl api-gateway test`
Expected: PASS (gồm `RoutingTest` cũ).

- [ ] **Step 5: Commit**

```bash
git add base-backend/api-gateway
git commit -m "feat(gateway): route trip seat maps to booking-service"
```

---

### Task 4: Frontend — kiểu dữ liệu, hook và logic chọn ghế

**Files:**
- Create: `base-frontend/src/areas/customer/booking/types.ts`
- Create: `base-frontend/src/areas/customer/booking/api.ts`
- Create: `base-frontend/src/areas/customer/booking/seatSelection.ts`
- Create: `base-frontend/src/areas/customer/booking/testData.ts`
- Test: `base-frontend/src/areas/customer/booking/seatSelection.test.ts`

**Interfaces:**
- Consumes: response S3 (Task 2); `apiFetch` từ `@/shared/api/client`.
- Produces (`types.ts`): `SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD'`; `TripSeatView = {tripSeatId, seatCode, deck, rowNo, colNo, seatClassId, seatClassName, price: number, status: SeatStatus}`; `TripSeatMap = {tripId, inventoryStatus: 'OPEN' | 'SALE_CLOSED' | 'CANCELLED', onSale: boolean, maxSeatsPerBooking: number, seats: TripSeatView[]}`.
- Produces (`api.ts`): `useTripSeatMap(tripId: string)` — `queryKey: ['trips', 'seats', tripId]`, `GET /trips/{tripId}/seats`, `refetchInterval: 15_000`, `refetchOnWindowFocus: true`, `staleTime: 0`, `meta: { errorHandledByPage: true }`.
- Produces (`seatSelection.ts`, hàm thuần, không đổi tham số):
  - `toggleSeat(selected: readonly string[], seat: TripSeatView, max: number): { selected: string[]; refused?: 'NOT_AVAILABLE' | 'LIMIT_REACHED' }`
  - `selectionTotal(seats: readonly TripSeatView[], selected: readonly string[]): number`
  - `reconcileSelection(selected: readonly string[], map: TripSeatMap): { selected: string[]; lost: TripSeatView[] }` — giữ ghế còn `AVAILABLE`; `onSale = false` thì bỏ hết (`lost` rỗng vì không phải bị người khác lấy).
- Produces (`testData.ts`): `seatView(overrides?)`, `seatMap(overrides?)` — mặc định 2 tầng, A01–A04 tầng 1 hạng "Giường nằm tầng dưới" 250.000, B01–B02 tầng 2 hạng "Giường nằm tầng trên" 220.000, `onSale: true`, `maxSeatsPerBooking: 5`, `tripId` trùng `detail()` của `trips/testData.ts`.

- [ ] **Step 1: Write the failing tests** (`seatSelection.test.ts`)

```ts
it('chọn rồi bỏ chọn một ghế trống')               // toggle A01 → ['A01-id']; toggle lại → []
it('giữ thứ tự theo lần bấm')                      // A03 rồi A01 → [A03, A01]
it('không chọn được ghế đang giữ hoặc đã bán')     // refused === 'NOT_AVAILABLE', selected không đổi
it('chặn ghế thứ sáu')                             // 5 ghế đã chọn, max 5 → refused === 'LIMIT_REACHED'
it('bỏ chọn vẫn được khi đã đủ giới hạn')          // bỏ một trong 5 ghế → còn 4, không refused
it('tổng tiền cộng giá từng ghế')                  // A01 (250.000) + B01 (220.000) → 470000
it('bỏ ghế bị người khác lấy và trả về ghế đó')    // A01 đổi sang HELD → selected bỏ A01, lost = [A01]
it('bỏ ghế không còn trong sơ đồ')                 // id không có trong map → bỏ, nằm trong lost
it('chuyến hết bán thì bỏ hết lựa chọn')           // onSale false → selected [], lost []
```

- [ ] **Step 2: Run test to verify it fails**

Run (từ `base-frontend`): `npx vitest run src/areas/customer/booking/seatSelection.test.ts`
Expected: FAIL — không tìm thấy module `./seatSelection`.

- [ ] **Step 3: Implement** `types.ts`, `api.ts`, `seatSelection.ts`, `testData.ts` theo Interfaces.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/areas/customer/booking`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src/areas/customer/booking
git commit -m "feat(frontend): add seat map data and seat selection rules"
```

---

### Task 5: Tách lưới ghế dùng chung

**Files:**
- Create: `base-frontend/src/shared/ui/seatGrid/SeatDeckGrid.tsx`
- Create: `base-frontend/src/shared/ui/seatGrid/SeatDeckGrid.module.css` (chuyển từ `SeatMap.module.css`)
- Modify: `base-frontend/src/shared/ui/index.ts` (export)
- Modify: `base-frontend/src/areas/provider/fleet/SeatMap.tsx`
- Delete: `base-frontend/src/areas/provider/fleet/SeatMap.module.css`
- Test: `base-frontend/src/shared/ui/seatGrid/SeatDeckGrid.test.tsx`

**Interfaces:**
- Produces: `SeatDeckGrid<T extends { deck: number; rowNo: number; colNo: number }>(props: { seats: readonly T[]; seatWidth: number; renderSeat: (seat: T) => ReactNode; seatKey: (seat: T) => string })` — mỗi tầng một khối có tiêu đề "Tầng {n}", lưới `rowNo × colNo` của tầng đó, ô không có ghế là ô trống (lối đi); các tầng cùng chiều rộng như `SeatMap` hiện tại (hằng `GAP = 8`).

- [ ] **Step 1: Write the failing test**

```tsx
it('vẽ mỗi tầng một khối có tiêu đề')        // ghế ở deck 1 và 2 → thấy "Tầng 1", "Tầng 2"
it('để ô trống ở vị trí không có ghế')        // 1 hàng × 3 cột, ghế ở cột 1 và 3 → lưới có 3 ô, ô giữa rỗng
it('đặt ghế theo hàng rồi cột')               // thứ tự renderSeat trong DOM: (1,1), (1,2), (2,1)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/shared/ui/seatGrid`
Expected: FAIL — không tìm thấy module.

- [ ] **Step 3: Implement** `SeatDeckGrid`, rồi viết lại `SeatMap` của nhà xe dùng nó (giữ legend hạng ghế và nút ghế như cũ; bỏ comment "Sprint 2 reuses it").

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/shared/ui/seatGrid src/areas/provider`
Expected: PASS, test cổng nhà xe (`SeatLayoutDetailPage`, `FleetSettingsPage`) không đổi.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src
git commit -m "refactor(frontend): share the seat grid layout between provider and customer"
```

---

### Task 6: Trang đặt vé — bước chọn ghế (theo bản vẽ Figma)

**Files:**
- Create: `base-frontend/src/areas/customer/booking/CustomerSeatMap.tsx` (+ `.module.css`)
- Create: `base-frontend/src/areas/customer/booking/SeatSelectionBar.tsx` (+ `.module.css`)
- Create: `base-frontend/src/areas/customer/booking/BookingSteps.tsx`
- Create: `base-frontend/src/areas/customer/booking/TripSeatSection.tsx`
- Modify: `base-frontend/src/areas/customer/pages/TripDetailPage.tsx` (thành trang đặt vé: tóm tắt chuyến + `BookingSteps` + `TripSeatSection`; bỏ bảng điểm đón/trả)
- Modify: `base-frontend/src/areas/customer/trips/TripCard.tsx`, `TripComparison.tsx` (nút "Xem chi tiết" → "Đặt vé")
- Test: `base-frontend/src/areas/customer/booking/TripSeatSection.test.tsx`
- Modify test: `base-frontend/src/areas/customer/pages/TripDetailPage.test.tsx`, `SearchResultsPage.test.tsx` (tên nút mới; bỏ test "chưa mở chọn ghế trước Sprint 2" và test điểm đón/trả)

**Interfaces:**
- Consumes: `useTripSeatMap`, `toggleSeat`, `selectionTotal`, `reconcileSelection`, `seatMap()` (Task 4); `SeatDeckGrid` (Task 5); `formatVnd`.
- Produces: `BookingSteps(props: { active: 1 | 2 | 3 })` — Mantine `Stepper` ba bước "Chọn ghế", "Đón/trả", "Thanh toán"; bước khác `active` không bấm được.
- Produces: `CustomerSeatMap(props: { seats: TripSeatView[]; selected: readonly string[]; onToggle: (seat: TripSeatView) => void; disabled: boolean })` — tab theo tầng (U4, nhãn "Tầng {n}" + " · {k} đã chọn" khi k > 0); mỗi ghế là nút ghi `seatCode`, màu U2, `aria-pressed` khi đang chọn, `disabled` khi `HELD`/`SOLD` hoặc `disabled`, `aria-label` = `Ghế {seatCode}, {seatClassName}, {giá}, {còn trống | đang có người giữ | đã bán}`; chú thích: các hạng ghế kèm giá, rồi "Đang chọn", "Đang giữ", "Đã bán".
- Produces: `SeatSelectionBar(props: { seats: TripSeatView[]; selected: readonly string[] })` — thanh cố định cuối màn hình (U3): "Đã chọn: A01, B01" hoặc "Chưa chọn ghế", "Tổng tiền" + `formatVnd`, nút "Tiếp tục (sắp có)" luôn khoá (S8). Trang chừa khoảng trống cuối bằng chiều cao thanh để không che ghế cuối.
- Produces: `TripSeatSection(props: { tripId: string })` — giữ `selected` và `notice` trong state; mỗi lần dữ liệu mới thì `reconcileSelection`. Thông báo hiện bằng `Alert` trên sơ đồ (U6), có nút đóng, chỉ một thông báo mỗi lúc (cái mới thay cái cũ):
  - `lost` không rỗng → vàng: "Ghế {codes} vừa có người giữ, vui lòng chọn ghế khác."
  - `refused === 'LIMIT_REACHED'` → xanh: "Mỗi đơn tối đa {max} ghế."
  - `onSale = false` → xám, không đóng được: "Chuyến đã ngừng bán vé." và khoá sơ đồ.
  - lỗi 404 → `EmptyState` "Chuyến này chưa mở chọn ghế"; lỗi khác → `ErrorFallback` có nút thử lại.

Lưu ý test: URL sơ đồ ghế cũng chứa `/trips/1111`, nên trong `extra` của `renderRoute` phải kiểm tra `url.endsWith('/seats')` **trước** điều kiện chi tiết chuyến.

- [ ] **Step 1: Write the failing tests** (`TripSeatSection.test.tsx`, dùng `renderRoute` như `TripDetailPage.test.tsx`)

```tsx
it('hiện ghế trống, đang giữ, đã bán')                 // A02 HELD, A03 SOLD → nút "Ghế A02…đang có người giữ" và "Ghế A03…đã bán" bị disabled
it('chọn hai ghế khác hạng ở hai tầng thì thấy tổng tiền') // bấm A01, sang tab "Tầng 2", bấm B01 → "Đã chọn: A01, B01", tổng 470.000; tab "Tầng 1 · 1 đã chọn"
it('bấm lại để bỏ chọn')                               // bấm A01 hai lần → "Chưa chọn ghế"
it('chặn ghế thứ sáu và báo ngay trên sơ đồ')           // map 6 ghế trống một tầng, bấm 6 → alert "Mỗi đơn tối đa 5 ghế.", vẫn 5 ghế
it('ghế đang chọn bị người khác giữ thì tự bỏ')         // lần tải thứ hai trả A01 HELD (invalidate qua queryClient) → alert có "A01", tổng về 0
it('chuyến ngừng bán thì không chọn được')             // onSale false → mọi nút ghế disabled, alert "Chuyến đã ngừng bán vé."
it('xe một tầng không có tab')                         // mọi ghế deck 1 → không có role tab
it('chuyến chưa có kho ghế')                           // 404 TRIP_INVENTORY_NOT_FOUND → "Chuyến này chưa mở chọn ghế", không có toast lỗi chung
it('nút tiếp tục chưa mở, bước 2 và 3 khoá')            // "Tiếp tục (sắp có)" disabled; bước "Đón/trả", "Thanh toán" không bấm được
```

Thêm ở `SearchResultsPage.test.tsx`: thẻ chuyến có link "Đặt vé" trỏ tới `/trips/{tripId}?origin=…&destination=…` và không còn "Xem chi tiết".

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/areas/customer`
Expected: FAIL — không tìm thấy module `./TripSeatSection`; test tên nút "Đặt vé" fail.

- [ ] **Step 3: Implement** các component theo Interfaces và bản vẽ Figma; sửa `TripDetailPage`, `TripCard`, `TripComparison`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/areas/customer`
Expected: PASS.

- [ ] **Step 5: So với bản vẽ** — `npm run dev`, mở trang đặt vé ở 1440px và 375px, đối chiếu khung Figma (màu ba trạng thái, tab tầng, thanh cuối không che ghế, alert trên sơ đồ).

- [ ] **Step 6: Commit**

```bash
git add base-frontend/src
git commit -m "feat(frontend): turn the trip page into a booking page with seat selection"
```

---

### Task 7: Kiểm tra toàn bộ và chạy thử thật

**Files:** không thêm file; chỉ sửa nếu phát hiện lỗi.

- [ ] **Step 1: Backend** — từ `base-backend`: `./mvnw -pl services/booking-service,api-gateway -am test`
Expected: `BUILD SUCCESS`.

- [ ] **Step 2: Frontend** — từ `base-frontend`: `npm run verify`
Expected: typecheck, lint, format, test, build đều qua.

- [ ] **Step 3: Chạy thật** — bật PostgreSQL (`docker compose up -d` trong `base-backend`), identity, transport, booking, gateway và `npm run dev`. Dùng một chuyến đang bán (nhà xe demo mở bán nếu cần), mở trang chi tiết chuyến:
  - thấy đủ ghế theo đúng sơ đồ xe, hai tầng nếu có;
  - trong `booking_db` làm giống `SeatHolds` bằng SQL tay (chèn `inventory_hold` ACTIVE hạn +5 phút, đặt một ghế `HELD`; đặt một ghế `SOLD`) → trong 15 giây sơ đồ đổi trạng thái, và trang tìm chuyến giảm đúng 2 ghế;
  - đổi `expires_at` lượt giữ về quá khứ → ghế hiện trống lại, số ghế trống ở tìm chuyến tăng lại;
  - từ kết quả tìm bấm "Đặt vé" → vào trang đặt vé ở bước "Chọn ghế";
  - chọn 2 ghế khác hạng ở hai tầng → tổng tiền đúng; chọn tới ghế thứ 6 → thông báo trên sơ đồ.

- [ ] **Step 4: Commit** các sửa lỗi phát sinh (nếu có), mỗi lỗi một commit `fix(...)`.
