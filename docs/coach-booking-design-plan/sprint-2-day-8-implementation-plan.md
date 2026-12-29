# Sprint 2 Day 8 Implementation Plan (task 25, 26)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách đang giữ ghế nhập hành khách, chọn điểm đón/trả, xem lại rồi tạo đơn. Sau đó khách thanh toán qua cổng giả lập: thành công thì đơn được xác nhận, thất bại thì thử lại khi còn hạn, hết hạn thì ghế được nhả.

**Architecture:**
- **booking-service:** thêm đơn (`booking`, `booking_item`, lịch sử trạng thái) và thanh toán (`payment`, nhật ký trao đổi với cổng, lệnh hoàn). Trạng thái thanh toán tách khỏi trạng thái đơn.
- **payment-gateway-simulator (mới, cổng 8090):** đóng vai cổng thanh toán. Nhận yêu cầu, chờ người dùng chọn kết quả, rồi gọi lại booking-service qua gateway bằng HTTP có chữ ký.
- **Frontend:** bước 2 (thông tin và xem lại), bước 3 (thanh toán và kết quả), cùng một trang "Ngân hàng mô phỏng" nằm ngoài giao diện đặt vé.

**Tech Stack:** Java 21, Spring Boot 4.2, `JdbcClient`, Flyway, PostgreSQL, Testcontainers, `RestClient`, `@Scheduled`. Frontend: React 19, TypeScript, Mantine 9.9.1 (có sẵn `QRCode`), TanStack Query, React Router, Vitest. Không thêm thư viện ngoài.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, STT 25 (7 điểm) và 26 (6 điểm). Kịch bản demo: STT 30.
- `docs/coach-booking-design-plan/coach-booking-design.md`: §5.2, §6.4–6.7, §7.2–7.5, §8.5–8.8, §9, §10, §11, §12.5, §13.
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`: §8, §13, §14.
- Sơ đồ hoạt động UCBus02, UCBus03 trong `docs/diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml`.
- Giao diện: `docs/superpowers/specs/2026-12-28-redesign-khach-hang-design.md` §3 (màu, chữ, khoảng cách, vùng bấm).

---

## Các phương án thanh toán giả lập

### 1. Bộ giả lập nằm ở đâu

| Phương án | Được | Mất | Tình trạng |
|---|---|---|---|
| **A. Ứng dụng riêng** `payment-gateway-simulator`, gọi lại bằng HTTP có chữ ký | Giống cổng thật: kết quả về trễ, về lặp, cổng chết đều xảy ra thật. Sau này đổi sang cổng thật thì chỉ thay phần gọi cổng. Taxi (ngày 24) và tàu (ngày 17) dùng lại được | Thêm một ứng dụng phải chạy ở local, nhiều việc nhất | **Đề xuất.** Đã Accepted ở ADR-002 §8 |
| B. Module trong booking-service | Bớt một ứng dụng | Code giả lập nằm trong service thật; taxi không dùng chung được | Đã loại ở ADR-002 §8 |
| C. API "chọn kết quả" đổi thẳng trạng thái đơn | Nhanh nhất | Không có callback, nên không kiểm thử được "thanh toán lặp" của task 28; phải viết lại khi nối cổng thật | Đã loại ở ADR-002 §8 |
| D. Sandbox thật (VNPay, MoMo) | Trải nghiệm thật nhất | Cần đăng ký merchant và địa chỉ callback công khai; demo phụ thuộc mạng ngoài | Ngoài phạm vi: đề bài yêu cầu giả lập |

Kế hoạch viết theo **A**. Chọn B thì Task 3 chuyển thành package trong booking-service. Chọn C thì bỏ Task 3, 11 và phần chữ ký của Task 5, và phải sửa ADR-002.

### 2. Khách "trả tiền" bằng cách nào

| Phương án | Được | Mất |
|---|---|---|
| **M1. Trang "Ngân hàng mô phỏng" riêng** (đề xuất). Trang thanh toán hiện mã QR thật chứa link tới trang này, kèm nút "Mở ngân hàng mô phỏng" (mở tab mới) | Đúng kiểu quét QR; hai màn hình chạy song song nên demo rõ việc trang thanh toán tự cập nhật | Thêm một trang. Quét bằng điện thoại chỉ được khi điện thoại vào được máy chạy web; ở local dùng nút |
| M2. Nút Thành công/Thất bại ngay trên trang thanh toán | Ít việc | Công cụ demo lẫn vào giao diện khách hàng |
| M3. Simulator tự phục vụ trang HTML ở cổng 8090 | Tách hẳn khỏi frontend | Làm giao diện ở nơi thứ hai, không dùng được theme và bộ test sẵn có |

### 3. Các tình huống giả lập được

| Tình huống | Cách tạo trên trang ngân hàng | Kết quả mong đợi |
|---|---|---|
| Thành công | "Thanh toán thành công" | Đơn `CONFIRMED`, ghế `SOLD`, có mã vé |
| Thất bại | "Thanh toán thất bại" | Đơn vẫn chờ, khách bấm "Thử lại" |
| Hết hạn | "Để giao dịch hết hạn", hoặc không làm gì tới hạn | Lượt thanh toán `EXPIRED`; còn giờ thì tạo lượt mới được |
| Tiền về trễ | "Tình huống khác" → trễ N giây | Quá hạn đơn: đơn không sống lại, có lệnh hoàn 100% |
| Kết quả gửi lặp | "Tình huống khác" → gửi lặp | Chỉ xử lý một lần |

---

## Cần bạn chốt

Kế hoạch đang viết theo cột "Mặc định". Đổi dòng nào thì sửa đúng task ghi ở cột cuối.

| # | Câu hỏi | Mặc định | Phương án khác | Task |
|---|---|---|---|---|
| T1 | Bộ giả lập ở đâu | A: ứng dụng riêng | B, C | 3, 5 |
| T2 | Khách trả tiền thế nào | M1: trang ngân hàng riêng và mã QR | M2, M3 | 10, 11 |
| T3 | Thông tin mỗi hành khách | Họ tên bắt buộc cho mọi khách; số điện thoại bắt buộc cho khách đầu tiên. Khách đầu tiên điền sẵn từ tài khoản, sửa được | Số điện thoại bắt buộc cho mọi khách | 1, 8 |
| T4 | "Tự đến bến" (còn treo từ ngày 6) | Không phải lựa chọn riêng: điểm khách đã tìm được chọn sẵn, các điểm khác nằm cùng danh sách kèm giờ | Nút chuyển "Tự đến bến / Chọn điểm đón" | 9 |
| T5 | Tên bước 2 trên thanh bước | Đổi "Đón/trả" thành **"Thông tin"**, vì bước này có cả hành khách | Giữ "Đón/trả" | 9 |
| T6 | Đã tạo đơn mà muốn sửa hoặc bỏ | Theo thiết kế §7.2: thanh toán tiếp hoặc chờ hết hạn (tối đa 10 phút). Vì vậy có bước xem lại trước khi tạo đơn | Thêm nút huỷ đơn chưa thanh toán: cần thêm lý do huỷ vào thiết kế, nên làm cùng task 31 | – |

---

## Global Constraints

- **Nhánh:** `feature/sprint-2-day-8`, tạo từ `origin/develop`.
- **Thời gian giữ:** `Booking.expiresAt = InventoryHold.expiresAt`, không gia hạn. Hạn trả tiền `gatewayDeadline = Booking.expiresAt − booking.payment-deadline-margin` (mặc định `1m`).
- **Tiền:** `BIGINT` VND; `totalAmount = subtotal − discountAmount`, `discountAmount = 0`. Giá lấy từ `trip_seat.price`, không bao giờ nhận từ client.
- **Tối đa 5 khách mỗi đơn;** số hành khách bằng số ghế đang giữ. Phương thức chỉ có `QR`.
- **Trạng thái đơn:** `PENDING_PAYMENT → CONFIRMED | EXPIRED | CANCELLED`; `EXPIRED` không bao giờ về `CONFIRMED`. Hôm nay chưa có luồng nào tạo `CANCELLED`.
- **Trạng thái thanh toán:** `PENDING → SUCCEEDED | FAILED | EXPIRED`; `EXPIRED → SUCCEEDED`. Chỉ kết quả từ cổng, hoặc cổng từ chối lúc tạo, mới đổi được trạng thái này.
- **Thứ tự khoá:** `TripInventory` (`FOR SHARE`) → khoá khách (`HoldRepository.serializeCustomer`, chỉ ở giữ ghế và tạo đơn) → `Booking` → `InventoryHold` → `TripSeat` (id tăng dần) → `Payment` → `Refund`.
- **Không gọi HTTP bên trong transaction.** Đổi trạng thái luôn bằng câu lệnh có điều kiện.
- **Thời gian:** lấy từ `Clock` **sau khi** đã có khoá, một lần mỗi transaction, cắt tới mili giây, truyền vào SQL. Không dùng `now()` của database.
- **Quyền:** đơn của người khác trả `404 BOOKING_NOT_FOUND`, không phải `403`.
- **Riêng tư:** không ghi họ tên, số điện thoại hành khách vào log. `payment_transaction.payload` chỉ chứa dữ liệu của cổng.
- **Secret:** `PAYMENT_SIMULATOR_SECRET` lấy từ biến môi trường, không có giá trị mặc định; thiếu thì booking-service và simulator dừng khi khởi động.
- **Test:** Testcontainers PostgreSQL, không mock database; `FixedClockConfig.NOW = 2026-12-16T03:00:00Z`; không `sleep`.
- **Giao diện:** chữ tiếng Việt, cỡ chữ ≥ 14px, vùng bấm ≥ 44px, không cuộn ngang ở 360px; `npm run verify` phải qua.
- **Figma trước:** chưa viết Task 9–11 khi người dùng chưa duyệt bản vẽ ở Task 7.
- **Commit:** chỉ lấy file của task, `git add <paths> && git commit -m … -- <paths>`. Index đang có file người dùng đã stage sẵn. Không đụng `.idea/`, `docs/assets/`, `docs/private/`.

**Không làm hôm nay**
- Danh sách đơn và trang chi tiết vé (task 27), mã QR trên vé (task 29): ngày 9.
- Worker gửi lệnh hoàn sang cổng (§8.10): ngày 9, cùng phần kiểm thử thanh toán lặp. Hôm nay chỉ ghi lệnh hoàn `PENDING`, nên khách thấy "đang được hoàn" nhưng chưa có bước hoàn xong.
- Voucher, chuyển khoản, email.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| D1 | **Bấm thanh toán khi đã có lượt `PENDING`** thì trả lại đúng lượt đó (`200`), không trả `409 PAYMENT_IN_PROGRESS`. Hai mục §10 và §11.4 của thiết kế đang nói khác nhau; theo §10 vì khách hay tải lại trang. Task 6 sửa §11.4 |
| D2 | **Đơn quá hạn mà job chưa chạy** thì API trả `status: EXPIRED`, cùng nguyên tắc với ghế giữ quá hạn |
| D3 | **Lượt giữ đã có đơn chờ thanh toán** thì không đổi, không nhả ghế được: `409 BOOKING_PENDING` kèm `bookingId`. `HoldResponse` có thêm `bookingId` để trang chọn ghế biết trước |
| D4 | **Chuyến bị đóng bán sau khi khách đã giữ ghế** thì khách vẫn tạo đơn và trả tiền được. Chỉ kho `CANCELLED` mới chặn |
| D5 | **Giờ đón và giờ trả** được chụp vào đơn: giờ khởi hành + `offsetMin` của điểm dừng |
| D6 | **Khoảng trả tiền phải lớn hơn 0:** `payment-deadline-margin ≥ hold-duration` thì booking-service dừng khi khởi động với thông báo rõ. README đang hướng dẫn demo bằng `BOOKING_HOLD_DURATION=1m`, sẽ rơi đúng vào trường hợp này; đổi hướng dẫn thành `2m` với margin `30s` |
| D7 | **Mã đơn** `TP` + 8 ký tự, **mã vé** `VE` + 10 ký tự, lấy ngẫu nhiên (`SecureRandom`) từ `23456789ABCDEFGHJKMNPQRSTUVWXYZ` |
| D8 | **Đồng hồ ở bước 2 và 3** đếm tới hạn trả tiền (sớm hơn hạn giữ ghế 1 phút). Từ mốc đó không tạo đơn được nữa (`409 HOLD_EXPIRED`), vì đơn tạo ra sẽ không còn giờ để trả. Trang tự nhả lượt giữ, đưa khách về bước 1 với các ghế vẫn được chọn để giữ lại. `HoldResponse` có thêm `paySecondsLeft` |
| D9 | **Simulator nhận thêm kết quả `EXPIRED`**, để demo hết hạn mà không phải chờ 9 phút |

## Review Focus

1. Mất phản hồi khi tạo đơn rồi bấm lại, bấm đúp, hoặc mở hai tab: chỉ có một đơn và khách tới được đơn đó (Task 1, Task 9).
2. Đã có đơn chờ thanh toán mà quay lại trang chọn ghế để đổi hoặc bỏ ghế: ghế của đơn không bị nhả, khách thấy nút "Thanh toán tiếp" (Task 2, Task 9).
3. Simulator chưa chạy khi khách tới bước 3: báo lỗi có "Thử lại"; bật simulator rồi bấm lại thì thanh toán được trên cùng một lượt (Task 4, Task 10).
4. Tiền về đúng lúc hoặc sau khi đơn hết hạn, có thể ghế đã sang người khác: tiền được ghi nhận, có đúng một lệnh hoàn, ghế không bị bán hai lần (Task 5).
5. Khách nhập hành khách lâu, gần hết giờ mới xác nhận, hoặc phiên đăng nhập hết giữa chừng: không tạo ra đơn không trả được, và những gì đã nhập vẫn còn (Task 1, Task 9).

---

## Đọc lại code: phần nào phải đổi

| Chỗ hiện có | Vì sao phải đổi |
|---|---|
| `HoldService.hold`, `release`, `releaseSeats` | Chưa biết tới đơn. Giữ nguyên thì khách có thể nhả ghế của đơn đang chờ thanh toán |
| `HoldRepository.findDue` | Job sẽ khoá lượt giữ của đơn trước khi khoá đơn, ngược thứ tự §9.1. Lượt giữ của đơn phải do job của đơn xử lý |
| `HoldResponse` | Thiếu `bookingId` (D3) và `paySecondsLeft` (D8) |
| `SecurityConfig.TOKEN_FREE` | Callback không có access token, xác thực bằng chữ ký |
| `TripInventory` | Chưa có getter cho `routeStops` |
| `TripSeatSection.tsx:128` | Nút đang là "Tiếp tục (sắp có)" và bị khoá |
| `BookingHeader.tsx` | Bước đang ghi cứng là 1, nút quay lại luôn về Kết quả |
| `holds.ts` `receiveHold` | Cách giữ đồng hồ không nhảy giây cần dùng lại cho đơn |

---

### Task 1: Tạo đơn và xem đơn (booking-service)

**Files** (gốc `base-backend/services/booking-service/src/main/java/com/transportation/booking/`):
- Create: `src/main/resources/db/migration/V5__booking.sql`
- Create: `order/BookingErrorCodes.java`; `order/api/{BookingController,CreateBookingRequest,BookingResponse}.java`; `order/domain/{BookingService,Codes}.java`; `order/infra/BookingRepository.java` (dùng `JdbcClient` như `HoldRepository`)
- Modify: `inventory/domain/TripInventory.java` (`getRouteStops()` trả JSON), `common/web/SecurityConfig.java` (`/api/bookings/**` cần `CUSTOMER`)
- Modify: `application.yml`: `booking.payment-deadline-margin: ${BOOKING_PAYMENT_DEADLINE_MARGIN:1m}`
- Create (test): `order/BookingTestSupport.java` (kế thừa `HoldTestSupport`; đổi lớp đó và các hàm của nó thành `public`/`protected`), `order/CreateBookingTest.java`, `order/BookingConcurrencyTest.java`

**Interfaces:**
- Consumes: `HoldRepository.{findOwned, lockHold, serializeCustomer, seatsOf}`, `TripInventoryRepository.lockForShare`
- Produces:
  - `booking(id, booking_code UNIQUE, user_id, trip_id FK, provider_id, inventory_hold_id UNIQUE FK, departure_time, pickup_stop_id, pickup_stop_name, pickup_time, dropoff_stop_id, dropoff_stop_name, dropoff_time, subtotal, discount_amount DEFAULT 0, total_amount, status CHECK, expires_at, idempotency_key uuid, created_at, confirmed_at NULL)`, `UNIQUE (user_id, idempotency_key)`, index `(status, expires_at)`
  - `booking_item(id, booking_id FK, trip_seat_id FK, seat_code, seat_class_name, passenger_name varchar(100), passenger_phone varchar(11) NULL, price, ticket_code UNIQUE NULL)`, `UNIQUE (booking_id, trip_seat_id)`
  - `booking_status_history(id bigint identity, booking_id FK, from_status NULL, to_status, reason varchar(50), actor varchar(50), occurred_at)`; `actor` là `CUSTOMER`, `SYSTEM` hoặc `PAYMENT_GATEWAY`
  - `POST /api/bookings`, header `Idempotency-Key: <uuid>`, body `{holdId, pickupStopId, dropoffStopId, passengers: [{tripSeatId, fullName, phone?}]}` → `201` đơn mới, `200` khi gửi lặp
  - `GET /api/bookings/{bookingId}` → `200`, `Cache-Control: no-store`
  - `BookingResponse {bookingId, bookingCode, tripId, status, departureTime, pickup: {stopId, name, time}, dropoff: {…}, items: [{tripSeatId, seatCode, seatClassName, passengerName, passengerPhone, price, ticketCode}], subtotal, discountAmount, totalAmount, createdAt, expiresAt, remainingSeconds, paySecondsLeft, confirmedAt}`; `items` theo thứ tự sơ đồ ghế; hai số giây làm tròn xuống, bằng 0 khi đơn không còn chờ
  - `BookingRepository.findPending(UUID userId, UUID tripId, Instant now): Optional<UUID>` (chỉ tính đơn `PENDING_PAYMENT` có `expires_at > now`)
  - `BookingRepository.addHistory(UUID bookingId, String from, String to, String reason, String actor, Instant now)`
  - `Codes.booking(): String`, `Codes.ticket(): String`
  - Test: `BookingTestSupport.{create(customer, holdId, key, codes…): ResultActions, booked(customer, tripId, codes…): UUID, bookingStatus(id): String}`

- [ ] **Step 1: Viết test cho fail**

```java
// CreateBookingTest
@Test void createsAPendingBookingFromTheHold()   // A01+B01 → 201; status PENDING_PAYMENT; subtotal == totalAmount == 550_000; expiresAt == expiresAt của lượt giữ; remainingSeconds 600; paySecondsLeft 540; bookingCode khớp ^TP[2-9A-HJKMNP-Z]{8}$; ticketCode null; một dòng lịch sử null→PENDING_PAYMENT, actor CUSTOMER
@Test void copiesTheChosenStopsWithTheirTimes()  // dropoff "Bến xe Niệm Nghĩa", time == departureTime + 120 phút
@Test void repeatingTheKeyReturnsTheSameBooking() // lần hai 200, cùng bookingId; bảng booking có 1 dòng
@Test void repeatingTheKeyWorksAfterTheHoldEnded() // cho lượt giữ và đơn quá hạn rồi gửi lại key cũ → 200, status EXPIRED
@Test void anotherKeyForTheSameHoldPointsToTheBooking() // 409 BOOKING_PENDING, $.bookingId == đơn đã tạo
@Test void refusesAHoldThatEnded()               // lượt giữ quá hạn → 409 HOLD_EXPIRED; đã nhả → 409 HOLD_EXPIRED
@Test void refusesWhenThereIsNoTimeLeftToPay()   // lượt giữ còn 60 giây → 409 HOLD_EXPIRED, không có đơn; còn 61 giây → 201
@Test void aMarginAsLongAsTheHoldStopsStartup()  // hold 1m, margin 1m → không khởi động, thông báo có cả hai tên thuộc tính (D6)
@Test void hidesOtherPeoplesHolds()              // 404 HOLD_NOT_FOUND
@Test void passengersMustMatchTheHeldSeats()     // thiếu ghế, thừa ghế, trùng ghế, ghế lạ → 422 VALIDATION_ERROR
@Test void checksPassengerDetails()              // tên toàn khoảng trắng, tên 101 ký tự, phone "123" → 422; không khách nào có phone → 422; "  Nguyễn Thị Ánh  " lưu thành "Nguyễn Thị Ánh"
@Test void checksTheStops()                      // đón ở điểm chỉ trả khách, trả ở điểm chỉ đón khách, điểm lạ, điểm trả đứng trước điểm đón → 422
@Test void aClosedSaleStillLetsTheHolderBook()   // SALE_CLOSED → 201
@Test void aCancelledTripCannotBeBooked()        // inventory CANCELLED → 409 TRIP_NOT_ON_SALE
@Test void theKeyIsRequired()                    // không có header → 400; "abc" → 400
@Test void onlyTheOwnerSeesTheBooking()          // chủ đơn 200; người khác 404 BOOKING_NOT_FOUND; không token 401
// BookingConcurrencyTest, @RepeatedTest(20)
void doubleClickMakesOneBooking()                // hai luồng cùng key → cùng bookingId, 1 dòng
void twoTabsMakeOneBooking()                     // hai luồng khác key, cùng lượt giữ → một 201, một BOOKING_PENDING
```

- [ ] **Step 2: Chạy cho fail**

Run (từ `base-backend`): `./mvnw -pl services/booking-service test -Dtest='CreateBookingTest,BookingConcurrencyTest'`
Expected: FAIL, không biên dịch được hoặc `404` ở `/api/bookings`.

- [ ] **Step 3: Viết code.** Thứ tự trong `BookingService.create(UUID userId, UUID key, CreateBookingRequest request): Created` với `record Created(BookingResponse booking, boolean isNew)`: tìm đơn theo `(userId, key)`, có thì trả luôn → tìm lượt giữ của khách → khoá kho `FOR SHARE` → `serializeCustomer` → **tìm lại theo key** → `findPending` → khoá lượt giữ, đòi còn hiệu lực và `now < expiresAt − margin` → kiểm tra hành khách và điểm dừng → ghi đơn, từng ghế, lịch sử.

- [ ] **Step 4: Chạy lại toàn bộ booking-service**

Run: `./mvnw -pl services/booking-service test`
Expected: PASS, gồm mọi test cũ.

- [ ] **Step 5: Commit** `feat(booking): create a booking from a seat hold`

---

### Task 2: Đơn khoá ghế của nó, và tự hết hạn

**Files:**
- Modify: `hold/domain/HoldService.java`, `hold/api/HoldResponse.java`, `hold/infra/HoldRepository.java` (`findDue`)
- Create: `order/domain/{BookingExpiryService,BookingExpiryJob}.java`
- Test: `hold/HoldWithBookingTest.java`, `order/BookingExpiryTest.java`

**Interfaces:**
- Consumes: `BookingRepository.findPending`, `addHistory`; `HoldRepository.{expire, lockSeats, freeSeats}`
- Produces:
  - `HoldResponse` thêm hai trường cuối `long paySecondsLeft, UUID bookingId` (null khi chưa có đơn)
  - `BookingExpiryService.expireDue(int limit): int`
  - `BookingExpiryJob`: cùng `booking.expiry-job.enabled` và `.interval` với `HoldExpiryJob`, mỗi lượt 100 đơn

- [ ] **Step 1: Viết test cho fail**

```java
// HoldWithBookingTest
@Test void aPendingBookingBlocksANewHold()       // giữ A02 → 409 BOOKING_PENDING kèm bookingId; A01 vẫn thuộc lượt giữ cũ
@Test void aPendingBookingBlocksGivingSeatsBack() // DELETE cả lượt và DELETE một ghế → 409 BOOKING_PENDING; ghế vẫn HELD
@Test void theHoldTellsHowLongPayingIsPossible() // giữ mới: remainingSeconds 600, paySecondsLeft 540
@Test void theCurrentHoldNamesItsBooking()       // GET /current: bookingId null trước khi tạo đơn, đúng id sau khi tạo
@Test void anOverdueBookingDoesNotBlock()        // đơn và lượt giữ quá hạn, job chưa chạy → giữ ghế mới 201; job chạy sau → đơn EXPIRED, ghế mới vẫn HELD
// BookingExpiryTest
@Test void expiresTheBookingItsHoldAndItsSeats() // → 1; đơn EXPIRED, lượt giữ EXPIRED, ghế AVAILABLE; lịch sử reason HOLD_EXPIRED, actor SYSTEM; chạy lần hai → 0
@Test void leavesSeatsTakenBySomeoneElse()       // A01 đã được người khác giữ lại → vẫn HELD bởi lượt mới
@Test void leavesConfirmedBookings()             // CONFIRMED, expires_at đã qua → 0
@Test void theHoldJobLeavesBookedHoldsAlone()    // HoldExpiryService.expireDue → 0 khi lượt giữ có đơn PENDING_PAYMENT
@Test void anOverdueBookingReadsAsExpired()      // GET trước khi job chạy → status EXPIRED, remainingSeconds 0
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest='HoldWithBookingTest,BookingExpiryTest'`. Expected: FAIL.
- [ ] **Step 3: Viết code.** `hold`, `release`, `releaseSeats` gọi `findPending` ngay sau `serializeCustomer`. `BookingExpiryService` theo mẫu `HoldExpiryService`: mỗi đơn một transaction, khoá kho rồi khoá đơn bằng `FOR UPDATE SKIP LOCKED`, sau đó cập nhật có điều kiện.
- [ ] **Step 4: Chạy** `./mvnw -pl services/booking-service test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(booking): keep booked seats until the booking ends`

---

### Task 3: Ứng dụng `payment-gateway-simulator`

**Files:**
- Modify: `base-backend/pom.xml` (module `payment-gateway-simulator`)
- Create: `base-backend/payment-gateway-simulator/pom.xml` (webmvc, validation, actuator; test: webmvc-test; không database, không security)
- Create trong `…/src/main/java/com/transportation/simulator/`: `PaymentSimulatorApplication.java`; `common/` (chép `ApiException`, `GlobalExceptionHandler`, `RequestIdFilter`, `ClockConfig` theo quy ước của repo); `payment/{MerchantPaymentController,BankController,SimulatedPayments,CallbackSender,CallbackSignature,SimulatorProperties}.java`
- Create: `src/main/resources/application.yml` (cổng 8090)
- Test: `SimulatedPaymentsTest.java`, `CallbackSenderTest.java`, `CallbackSignatureTest.java`; server giả nhận callback viết theo mẫu `StubBooking` của transport

**Interfaces:**
- Produces:
  - `POST /simulator/payments` body `{paymentId, amount, description, deadline, callbackUrl}` → `201` (gửi lặp cùng `paymentId`: `200`, cùng nội dung) `{gatewayTransactionRef, qrPayload, deadline}`. `qrPayload = ${simulator.bank-page-url}/{gatewayTransactionRef}`
  - `GET /api/simulator/payments/{ref}` → `{gatewayTransactionRef, amount, description, status, remainingSeconds}`
  - `POST /api/simulator/payments/{ref}/result` body `{result: SUCCEEDED|FAILED|EXPIRED, delaySeconds: 0–900 = 0, duplicateCallbacks: 0–3 = 0}` → `202`
  - Lỗi: `PAYMENT_NOT_FOUND` 404, `PAYMENT_ALREADY_DECIDED` 409, `PAYMENT_DEADLINE_PASSED` 409, `CALLBACK_URL_NOT_ALLOWED` 422
  - Callback: `POST callbackUrl`, body `{eventId, paymentId, gatewayTransactionRef, result, amount, occurredAt}`, header `X-Simulator-Timestamp` (giây Unix), `X-Simulator-Signature` = HMAC-SHA256(secret, timestamp + "." + body) dạng hex thường. Các bản gửi lặp dùng chung `eventId`; mỗi lần gửi ký lại theo giờ gửi
  - Cấu hình: `simulator.secret: ${PAYMENT_SIMULATOR_SECRET:}`, `simulator.bank-page-url: ${SIMULATOR_BANK_PAGE_URL:http://localhost:5173/bank-simulator}`, `simulator.allowed-callback-prefix: ${SIMULATOR_CALLBACK_PREFIX:http://localhost:8080/api/}`, `simulator.callback.retry-delays: 1s,3s,10s,30s,60s`

- [ ] **Step 1: Viết test cho fail**

```java
// CallbackSignatureTest — mẫu này lặp lại ở Task 5, để hai bên không lệch nhau
@Test void matchesTheSharedVector()   // secret "test-simulator-secret", ts "1797390000", body {"eventId":"evt-1","result":"SUCCEEDED"}
                                      // → 1e3f2fde0960512e27ebc0a259e460e7e2e8ae4e08441a4f8c689df960c9e883
// SimulatedPaymentsTest
@Test void aRepeatedPaymentIdReturnsTheSameTransaction() // 201 rồi 200, cùng gatewayTransactionRef
@Test void refusesAPaymentAfterItsDeadline()     // tạo với deadline đã qua, và chọn kết quả sau deadline → 409 PAYMENT_DEADLINE_PASSED
@Test void aResultIsFinal()                      // chọn lần hai → 409 PAYMENT_ALREADY_DECIDED
@Test void refusesForeignCallbackUrls()          // "http://evil.test/x" → 422
@Test void nothingStartsWithoutTheSecret()       // secret trống → context không khởi động, thông báo có "PAYMENT_SIMULATOR_SECRET"
// CallbackSenderTest — retry-delays 10ms
@Test void sendsASignedCallback()                // server giả nhận đúng body, chữ ký kiểm tra lại khớp
@Test void duplicatesShareOneEventId()           // duplicateCallbacks 2 → 3 request, 1 eventId
@Test void retriesOnServerErrorsOnly()           // 503, 503, 200 → 3 lần; 401 → 1 lần
@Test void anUnansweredPaymentExpires()          // gọi expireDue() sau deadline → callback EXPIRED, đúng một lần
@Test void aDelayedResultIsSentLater()           // delaySeconds 1 → chưa có callback ngay; await tới khi nhận được
```

- [ ] **Step 2: Chạy** `./mvnw -pl payment-gateway-simulator test`. Expected: FAIL, không biên dịch được.
- [ ] **Step 3: Viết code.** Trạng thái ở `ConcurrentHashMap`, đổi trạng thái trong `compute`. Gửi callback bằng `TaskScheduler`, không giữ request của người bấm. Quét hết hạn mỗi giây.
- [ ] **Step 4: Chạy lại.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(simulator): add a payment gateway that calls back over HTTP`

---

### Task 4: Tạo lượt thanh toán (booking-service)

**Files:**
- Create: `src/main/resources/db/migration/V6__payment.sql`
- Create: `payment/api/{PaymentController,PaymentResponse,StartPaymentRequest}.java`, `payment/domain/PaymentService.java`, `payment/infra/{PaymentRepository,PaymentGatewayClient}.java`
- Modify: `order/api/BookingResponse.java` (thêm `payment`: lượt mới nhất hoặc null; `refund: {status, reason, amount}` hoặc null), `order/BookingErrorCodes.java`, `application.yml`
- Test: `payment/StartPaymentTest.java`, `support/StubGateway.java` (theo mẫu `StubBooking` của transport)

**Interfaces:**
- Consumes: hợp đồng `POST /simulator/payments` của Task 3
- Produces:
  - `payment(id, booking_id FK, method CHECK 'QR', amount, status CHECK, gateway_transaction_ref UNIQUE NULL, qr_payload NULL, gateway_deadline, paid_at NULL, callback_received_at NULL, failure_reason NULL, created_at)`, unique `(booking_id) WHERE status = 'PENDING'`
  - `payment_transaction(id, payment_id FK, type CHECK CREATE_REQUEST|CALLBACK, gateway_event_id UNIQUE NULL, payload jsonb, http_status NULL, occurred_at)`
  - `refund(id, payment_id UNIQUE FK, booking_id FK, amount, reason CHECK 4 giá trị §6.7, status CHECK PENDING|SUCCEEDED|MANUAL_REVIEW, attempt_count DEFAULT 0, next_attempt_at, lease_until NULL, last_error NULL, created_at, completed_at NULL)`
  - `POST /api/bookings/{bookingId}/payments` body `{"method":"QR"}` → `201` lượt mới, `200` lượt đang chờ (D1)
  - `PaymentResponse {paymentId, method, amount, status, gatewayTransactionRef, qrPayload, paySecondsLeft, failureReason}`
  - Lỗi: `BOOKING_EXPIRED` 409 (từ `gatewayDeadline` trở đi), `BOOKING_NOT_PAYABLE` 409, `PAYMENT_GATEWAY_UNAVAILABLE` 503
  - Cấu hình: `booking.payment.gateway-url: ${PAYMENT_SIMULATOR_URL:http://localhost:8090}`, `.callback-url: ${PAYMENT_CALLBACK_URL:http://localhost:8080/api/payment-callbacks/simulator}`, `.timeout: 3s`, `.secret: ${PAYMENT_SIMULATOR_SECRET:}` (test: `test-simulator-secret`)

- [ ] **Step 1: Viết test cho fail**

```java
@Test void asksTheGatewayAndReturnsTheQr()       // 201; status PENDING; amount == totalAmount; cổng nhận deadline == expiresAt − 1 phút, description == bookingCode
@Test void aPendingPaymentIsReturnedAgain()      // lần hai 200, cùng paymentId; cổng nhận 1 request
@Test void theGatewayBeingDownCanBeRetried()     // cổng tắt → 503 PAYMENT_GATEWAY_UNAVAILABLE, payment PENDING chưa có ref; bật lại → 200, cùng paymentId, có qrPayload
@Test void aLostAnswerIsAskedAgainWithTheSameId() // lần đầu quá timeout, lần sau trả lời → 201; hai request cùng paymentId
@Test void theGatewayRefusingFailsTheAttempt()   // cổng trả 409 → payment FAILED, failureReason là code của cổng; bấm lại → 201, paymentId mới
@Test void noPaymentInTheLastMinute()            // còn 60 giây → 409 BOOKING_EXPIRED; còn 61 giây → 201
@Test void onlyPendingBookingsCanBePaid()        // CONFIRMED → 409 BOOKING_NOT_PAYABLE; EXPIRED → 409 BOOKING_EXPIRED; đơn người khác → 404
@Test void theBookingShowsItsLatestPayment()     // FAILED rồi PENDING → $.payment.status == "PENDING"
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest=StartPaymentTest`. Expected: FAIL.
- [ ] **Step 3: Viết code** theo §8.6: transaction 1 ghi `PENDING` → gọi cổng ngoài transaction, mất phản hồi thì gọi lại một lần cùng `paymentId` → transaction 2 lưu ref và QR (chỉ khi ref còn trống). Client theo mẫu `BookingInventoryClient` của transport.
- [ ] **Step 4: Chạy** `./mvnw -pl services/booking-service test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(booking): start a QR payment for a booking`

---

### Task 5: Nhận kết quả thanh toán và xác nhận đơn

**Files:**
- Create: `payment/api/PaymentCallbackController.java`, `payment/domain/{CallbackSignature,PaymentCallback,PaymentCallbackService}.java`, `refund/infra/RefundRepository.java`
- Modify: `common/web/SecurityConfig.java` (`POST /api/payment-callbacks/**` vào `TOKEN_FREE`)
- Test: `payment/CallbackSignatureTest.java`, `payment/PaymentCallbackTest.java`, `payment/PaymentCallbackConcurrencyTest.java`

**Interfaces:**
- Consumes: định dạng callback của Task 3; bảng của Task 4; `Codes.ticket()`
- Produces: `POST /api/payment-callbacks/simulator` → `200` (kể cả khi lặp); `401 INVALID_CALLBACK_SIGNATURE`; `400 CALLBACK_MISMATCH`; `PaymentCallbackService.handle(PaymentCallback callback, String rawBody)`

- [ ] **Step 1: Viết test cho fail**

```java
// CallbackSignatureTest: cùng mẫu với Task 3; lệch 300 giây được nhận, 301 giây bị từ chối (cả hai chiều); body đổi một ký tự → sai
// PaymentCallbackTest
@Test void successConfirmsTheBooking()           // đơn CONFIRMED, confirmedAt; ghế SOLD; lượt giữ CONVERTED; mỗi ghế một ticketCode ^VE.{10}$ khác nhau; payment SUCCEEDED, có paidAt và callbackReceivedAt; lịch sử reason PAYMENT_SUCCEEDED, actor PAYMENT_GATEWAY
@Test void failureKeepsTheBookingPayable()       // payment FAILED; đơn PENDING_PAYMENT; tạo lượt mới → 201
@Test void expiryKeepsTheBookingPayable()        // payment EXPIRED; đơn vẫn PENDING_PAYMENT
@Test void aRepeatedEventChangesNothing()        // gửi hai lần → 200, 200; 1 dòng CALLBACK; ticketCode không đổi
@Test void latePaymentIsRefunded()               // đơn quá expiresAt, job chưa chạy → payment SUCCEEDED, đơn không CONFIRMED, refund PENDING, LATE_PAYMENT, amount == totalAmount
@Test void lateMoneyNeverTakesSeatsBack()        // đơn EXPIRED, A01 đã bán cho người khác → A01 vẫn của người đó; refund LATE_PAYMENT
@Test void aCancelledTripIsRefunded()            // đơn CANCELLED và inventory CANCELLED → refund TRIP_CANCELLED
@Test void aSecondSuccessfulPaymentIsRefunded()  // lượt 1 EXPIRED, lượt 2 SUCCEEDED, rồi lượt 1 báo SUCCEEDED → 1 refund DUPLICATE_PAYMENT cho lượt 1; đơn vẫn CONFIRMED
@Test void aFailureAfterSuccessIsIgnored()       // SUCCEEDED rồi FAILED (eventId khác) → 200; vẫn SUCCEEDED, CONFIRMED
@Test void refusesForgedAndMismatchedCallbacks() // chữ ký sai hoặc thiếu → 401; amount lệch, paymentId lạ → 400; database không đổi
@Test void anExpiredAccessTokenDoesNotMatter()   // kèm Bearer hết hạn, chữ ký đúng → 200
// PaymentCallbackConcurrencyTest, @RepeatedTest(20)
void theSameEventTwiceAtOnce()                   // 1 dòng CALLBACK, đơn CONFIRMED, 0 refund
void paymentAgainstTheExpiryJob()                // đơn đã quá hạn; hai việc chạy cùng lúc → đơn không CONFIRMED, GET trả EXPIRED, đúng 1 refund, không deadlock (job có thể bỏ qua đơn đang bị khoá, lượt sau dọn)
void twoPaymentsSucceedingAtOnce()               // 1 lượt xác nhận, 1 refund DUPLICATE_PAYMENT
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest='CallbackSignatureTest,PaymentCallback*'`. Expected: FAIL.
- [ ] **Step 3: Viết code.** Kiểm chữ ký trên **đúng chuỗi body nhận được** (controller nhận `String`, rồi mới đọc JSON), so sánh bằng `MessageDigest.isEqual`. Transaction:
  1. Ghi `payment_transaction` bằng `INSERT … ON CONFLICT (gateway_event_id) DO NOTHING`; 0 dòng thì trả `200`.
  2. Khoá theo thứ tự ở Global Constraints, rồi mới đọc `Clock`.
  3. Đổi `payment` có điều kiện: `SUCCEEDED` từ `PENDING` hoặc `EXPIRED`; `FAILED`, `EXPIRED` chỉ từ `PENDING`. Không đổi được thì ghi log cảnh báo và trả `200`.
  4. `SUCCEEDED` và đạt đủ điều kiện §7.4 thì xác nhận đơn. Số ghế chuyển `HELD → SOLD` phải bằng số `booking_item`; kiểm tra số ghế **trước** khi cập nhật.
  5. Không đạt thì ghi `refund` với lý do theo bảng §7.5, `next_attempt_at = now`.
- [ ] **Step 4: Chạy** `./mvnw -pl services/booking-service test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(booking): confirm the booking when the payment succeeds`

---

### Task 6: Gateway, cấu hình và tài liệu

**Files:**
- Modify: `api-gateway/src/main/resources/application.yml`: route `booking` thêm `/api/bookings/**,/api/payment-callbacks/**`; route mới `payment-simulator` (`/api/simulator/**`) và `simulator-health` (`/api/health/simulator`), trỏ `${PAYMENT_SIMULATOR_URL:http://localhost:8090}`
- Create (test): `api-gateway/src/test/java/com/transportation/gateway/BookingPaymentRoutingTest.java`
- Modify: `base-backend/.env.example` (`PAYMENT_SIMULATOR_SECRET=change-me` kèm chú thích)
- Modify: `base-backend/README.md`: bảng ứng dụng, thứ tự chạy (thêm terminal cho simulator), biến môi trường, route, mã lỗi; đổi cách demo hết hạn theo D6
- Modify: `docs/coach-booking-design-plan/coach-booking-design.md`: §11.3 (kết quả `EXPIRED`), §11.4 (bỏ `PAYMENT_IN_PROGRESS`; thêm `BOOKING_NOT_FOUND`, `PAYMENT_GATEWAY_UNAVAILABLE`, `CALLBACK_MISMATCH`), §13 (biến mới, D6)

- [ ] **Step 1: Viết test cho fail**

```java
@Test void bookingsAndCallbacksGoToBooking()     // POST /api/bookings, GET /api/bookings/1, POST /api/bookings/1/payments, POST /api/payment-callbacks/simulator
@Test void theBankPageApiGoesToTheSimulator()    // GET /api/simulator/payments/abc
@Test void theMerchantApiIsNotRouted()           // POST /simulator/payments → 404 ROUTE_NOT_FOUND
@Test void keepsTheHeadersPaymentsRelyOn()       // Idempotency-Key, X-Simulator-Signature, X-Simulator-Timestamp tới nơi nguyên vẹn
```

- [ ] **Step 2: Chạy** `./mvnw -pl api-gateway test -Dtest=BookingPaymentRoutingTest`. Expected: FAIL (404).
- [ ] **Step 3: Thêm route, sửa cấu hình và tài liệu.**
- [ ] **Step 4: Chạy** `./mvnw verify`. Expected: `BUILD SUCCESS` cho mọi module.
- [ ] **Step 5: Commit** hai lần: `feat(gateway): route bookings and payment callbacks`, `docs(booking): describe the payment simulator setup`

---

### Task 7: Bản vẽ Figma, dừng chờ duyệt

**Files:** Figma "FE Transportation Platform", trang "Khách hàng & Đăng nhập · Phase 1 · v1", section mới **"v2 · Thông tin và thanh toán"**, đặt cạnh các khối v2.

- [ ] **Step 1: Vẽ các khung**, mỗi khung bản máy tính 1440 và điện thoại 390, dùng lại kiểu của "v2 · Chọn ghế":
  1. Bước 2, nhập thông tin: điểm đón, điểm trả, hành khách theo ghế; vé bên phải; thanh đáy có đồng hồ
  2. Bước 2, lỗi tại ô
  3. Xem lại đơn, có "Sửa" và "Xác nhận và thanh toán"
  4. Bước 3, mã QR, số tiền, đồng hồ, nút "Mở ngân hàng mô phỏng"
  5. Bước 3, thanh toán thất bại, và chưa kết nối được cổng
  6. Đặt vé thành công, có mã đơn và mã vé
  7. Đơn hết hạn, và bản "tiền đang được hoàn"
  8. Chọn ghế khi đã có đơn chờ thanh toán
  9. Ngân hàng mô phỏng: nhãn "Mô phỏng" rõ ràng, không giống ngân hàng nào có thật
- [ ] **Step 2: Chụp từng khung, tự đối chiếu** với spec giao diện §3.
- [ ] **Step 3: Gửi người dùng duyệt và DỪNG.** Task 8 không phụ thuộc bản vẽ nên làm trước được.

---

### Task 8: Frontend: dữ liệu đơn và thanh toán

**Files** (gốc `base-frontend/src/areas/customer/booking/`):
- Create: `order/{types,api,draft,passengerRules,bookingErrors,testData}.ts`, `deadline.ts`
- Modify: `holds.ts` (dùng `deadline.ts`), `types.ts` (`SeatHoldResponse` thêm `bookingId: string | null`, `paySecondsLeft: number`; `SeatHold` thêm `payDeadline: number`), `testData.ts`
- Test: `order/{draft,passengerRules,api}.test.ts`, `deadline.test.ts`

**Interfaces:**
- Produces:
  - `steadyDeadline(previous: number | null, secondsLeft: number, now: number): number`: giữ mốc cũ khi lệch dưới 2 giây (tách từ `receiveHold`)
  - `Booking = BookingResponse & { payDeadline: number }`; kiểu khớp `BookingResponse`, `PaymentResponse` của Task 1 và 4
  - `useBooking(bookingId: string)`: key `['bookings', bookingId]`; `refetchInterval` = `bookingRefreshMs(booking)`: `PENDING_PAYMENT` → 2000, `EXPIRED` mà payment còn `PENDING` → 5000, còn lại `false`; tải lại khi quay về tab
  - `useCreateBooking()`: gửi `{key, input}`, header `Idempotency-Key`; xong thì ghi cache đơn, làm mới lượt giữ và sơ đồ ghế
  - `useStartPayment(bookingId: string)`: `POST /bookings/{id}/payments`, xong thì làm mới đơn
  - `newIdempotencyKey(): string`: UUID v4 tạo từ `crypto.getRandomValues`, vì `crypto.randomUUID` không có khi mở web qua `http://` ngoài localhost
  - `Draft = { key: string; pickupStopId: string; dropoffStopId: string; passengers: Record<string, { fullName: string; phone: string }> }`; `readDraft(holdId)`, `saveDraft(holdId, draft)`, `clearDraft(holdId)` trong `sessionStorage`
  - `passengerErrors(passenger, { phoneRequired }): { fullName?: string; phone?: string }`; `cleanPhone(value): string` bỏ dấu cách, chấm, gạch; `+84` đầu số đổi thành `0`
  - `stopChoices(trip, pickupStopId, dropoffStopId)`: chỉ giữ điểm trả có giờ sau điểm đón đang chọn
  - `bookingErrorMessage(error: unknown): string`, `pendingBookingFrom(error: unknown): string | null`

- [ ] **Step 1: Viết test cho fail**

```ts
// passengerRules.test.ts
it('đòi họ tên cho mọi khách')          // '  ' → 'Vui lòng nhập họ và tên.'
it('khách đầu tiên phải có số điện thoại') // phoneRequired, '' → 'Vui lòng nhập số điện thoại.'; không bắt buộc, '' → {}
it('nhận số viết có dấu cách')          // cleanPhone('090 123 4567') → '0901234567'; '+84 90.123.4567' → '0901234567'
it('điểm trả luôn sau điểm đón')        // đổi điểm đón ra sau điểm trả đang chọn → chọn điểm trả đầu tiên còn hợp lệ
// draft.test.ts
it('giữ những gì đã nhập theo lượt giữ') // save rồi read('hold-1') → bằng nhau; read('hold-2') → null
it('dữ liệu hỏng hoặc trình duyệt chặn lưu trữ thì coi như chưa nhập') // null, không ném lỗi
// deadline.test.ts
it('không nhảy vì làm tròn giây')       // lệch 900 ms → giữ mốc cũ; lệch 5 s → mốc mới
// api.test.ts
it('gửi khoá chống tạo trùng')          // header Idempotency-Key === key
it('hỏi lại đúng nhịp')                 // PENDING_PAYMENT 2000; EXPIRED + payment PENDING 5000; CONFIRMED false
it('đọc đơn đang chờ từ lỗi 409')       // code BOOKING_PENDING, body.bookingId 'b1' → 'b1'; lỗi khác → null
it('khoá là UUID kể cả khi thiếu randomUUID') // khớp /^[0-9a-f]{8}-[0-9a-f]{4}-4/
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer/booking/order src/areas/customer/booking/deadline.test.ts`. Expected: FAIL, không tìm thấy module.
- [ ] **Step 3: Viết code.** Kiểm tra họ tên và số điện thoại dùng cùng giới hạn với `src/app/pages/authFormRules.ts` (100 ký tự, `^0\d{9,10}$`); area không import được `app`, nên chuyển `fullNameError`, `phoneError` sang `src/shared/lib/personRules.ts` và để `authFormRules.ts` export lại.
- [ ] **Step 4: Chạy** `npx vitest run src/areas/customer src/app`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): add booking and payment data`

---

### Task 9: Frontend: bước 2, thông tin và xem lại

**Files:**
- Create: `pages/BookingDetailsPage.tsx`; `booking/order/{DetailsForm,StopPicker,PassengerFields,BookingReview,RequireCustomer}.tsx` (+ `.module.css`)
- Modify: `routes.tsx` (`trips/:tripId/details`), `CustomerLayout.tsx` (trang mới cũng ẩn đầu trang và thanh dưới trên điện thoại), `booking/BookingHeader.tsx` (`step: 1 | 2 | 3`, `back?: { to: string; label: string }`), `booking/BookingSteps.tsx` (tên bước, T5), `booking/TripSeatSection.tsx`, `booking/useSeatBooking.ts`
- Test: `pages/BookingDetailsPage.test.tsx`; sửa ba chỗ "Tiếp tục (sắp có)" trong `booking/SeatHoldFlow.test.tsx`

**Interfaces:**
- Consumes: Task 8; `useCurrentHold`, `useCountdown`, `TicketCard`, `Message`
- Produces: `/trips/:tripId/details?origin=&destination=&passengers=`; `RequireCustomer({ children })`: chưa đăng nhập thì sang `/login?redirectTo=…`; tài khoản không có vai trò khách thì hiện "Hãy đăng nhập bằng tài khoản khách hàng để đặt vé."

- [ ] **Step 1: Viết test cho fail**

```tsx
it('đang giữ đúng ghế thì Tiếp tục mở bước 2')      // URL /trips/{id}/details, giữ nguyên origin, destination, passengers
it('chọn sẵn điểm đã tìm và điền sẵn khách đầu tiên') // radio điểm đón và trả đúng; họ tên, điện thoại lấy từ tài khoản
it('báo lỗi tại ô và đưa con trỏ tới ô lỗi đầu tiên') // bỏ trống khách 2 → lỗi ở đúng ô, không gửi request
it('xem lại rồi mới tạo đơn')                       // "Xem lại đơn" → tóm tắt, chưa có POST; "Sửa" → dữ liệu còn nguyên; "Xác nhận và thanh toán" → POST một lần → /bookings/{id}
it('mất phản hồi rồi bấm lại vẫn dùng một khoá')     // POST đầu lỗi mạng, POST sau 200 → hai request cùng Idempotency-Key
it('đã có đơn thì chuyển tới đơn đó')               // 409 BOOKING_PENDING → /bookings/{bookingId}
it('hết giờ thì về bước 1 để giữ lại')              // paySecondsLeft hết, hoặc 409 HOLD_EXPIRED → DELETE lượt giữ → /trips/{id}, ghế cũ vẫn đang chọn, thông báo "Hết thời gian giữ chỗ. Bấm Tiếp tục để giữ lại các ghế này."
it('vào thẳng link khi không giữ ghế thì về bước 1')
it('hết phiên rồi đăng nhập lại vẫn còn thông tin đã nhập')
it('trang chọn ghế có đơn chờ thì chỉ cho thanh toán tiếp') // hold.bookingId → "Bạn có đơn đang chờ thanh toán." + "Thanh toán tiếp"; ghế khoá, không có "Bỏ ghế"
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer/pages/BookingDetailsPage.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết code** theo bản vẽ đã duyệt. Mỗi ô có nhãn thật và `autoComplete`; ô điện thoại `inputMode="tel"`. Khoá idempotency nằm trong bản nháp nên tải lại trang không đổi khoá; xoá bản nháp khi tạo đơn xong.
- [ ] **Step 4: Chạy** `npx vitest run src/areas/customer`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): enter passengers and review the booking`

---

### Task 10: Frontend: bước 3, thanh toán và kết quả

**Files:**
- Create: `pages/BookingPage.tsx`; `booking/order/{PaymentPanel,BookingConfirmed,BookingEnded,BookingTicket}.tsx` (+ `.module.css`)
- Modify: `routes.tsx` (`bookings/:bookingId`), `CustomerLayout.tsx`
- Test: `pages/BookingPage.test.tsx`

**Interfaces:**
- Consumes: `useBooking`, `useStartPayment`, `RequireCustomer`. Nhà xe và loại xe lấy từ `useTripDetail(tripId, pickup.stopId, dropoff.stopId)`; không tải được thì ẩn hai dòng đó, trang vẫn chạy.
- Câu chữ: "Quét mã để thanh toán", "Mở ngân hàng mô phỏng", "Thanh toán chưa thành công. Ghế của bạn vẫn được giữ.", "Chưa kết nối được cổng thanh toán.", "Đặt vé thành công", "Đơn đã hết hạn", "Đơn không còn hiệu lực. {số tiền} đang được hoàn 100%.", "Đã hết giờ thanh toán."

- [ ] **Step 1: Viết test cho fail**

```tsx
it('tự lấy mã QR khi vào trang lần đầu')        // payment null → một POST /payments → QRCode, số tiền, đồng hồ theo paySecondsLeft
it('tải lại trang thì dùng lượt đang chờ')      // payment PENDING có qrPayload → không POST
it('nút mở ngân hàng trỏ tới trang mô phỏng')   // href /bank-simulator/{ref}, target _blank
it('tự chuyển sang thành công')                 // lần hỏi sau trả CONFIRMED → "Đặt vé thành công", mã đơn, mã vé từng ghế; ngừng hỏi
it('thất bại thì cho thử lại')                  // FAILED → thông báo + "Thử lại" → POST → QR mới; không tự POST
it('lượt thanh toán hết hạn khi đơn còn giờ thì cho thử lại')
it('cổng chưa chạy thì báo và cho thử lại')     // 503 → "Chưa kết nối được cổng thanh toán." + "Thử lại"; vẫn thấy vé
it('hết giờ trả tiền thì ẩn mã QR')             // paySecondsLeft 0, đơn còn PENDING_PAYMENT → "Đã hết giờ thanh toán."
it('đơn hết hạn thì cho chọn lại ghế')          // EXPIRED → link /trips/{tripId}?origin=&destination=
it('tiền về muộn thì báo đang hoàn')            // EXPIRED + refund PENDING 550.000 → đúng câu hoàn tiền
it('đơn của người khác hoặc không có thì báo không tìm thấy') // 404
it('mất mạng giữa chừng thì giữ nguyên trang')  // lần hỏi sau lỗi → vẫn còn mã QR và đồng hồ
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer/pages/BookingPage.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết code** theo bản vẽ. Tự gọi thanh toán chỉ khi `payment === null` và mỗi lần vào trang một lần. Báo đổi trạng thái bằng vùng `aria-live="polite"`; đồng hồ không nằm trong vùng đó.
- [ ] **Step 4: Chạy** `npx vitest run src/areas/customer`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): pay for a booking and show the result`

---

### Task 11: Frontend: trang "Ngân hàng mô phỏng"

**Files:**
- Create: `src/app/pages/BankSimulatorPage.tsx` (+ `.module.css`)
- Modify: `src/app/routes.tsx` (`bank-simulator/:ref`, tải lười, không cần đăng nhập, ngoài `CustomerLayout`)
- Test: `src/app/pages/BankSimulatorPage.test.tsx`

- [ ] **Step 1: Viết test cho fail**

```tsx
it('hiện số tiền và nội dung, ghi rõ là mô phỏng')  // "Mô phỏng, không trừ tiền thật"
it('gửi kết quả đã chọn')                          // ba nút → POST result SUCCEEDED | FAILED | EXPIRED, delaySeconds 0, duplicateCallbacks 0
it('gửi được kết quả trễ và lặp')                  // "Tình huống khác": trễ 120, lặp 2 → body đúng
it('gửi xong thì khoá nút và chỉ đường quay lại')   // "Đã gửi kết quả. Bạn có thể quay lại trang thanh toán."
it('giao dịch đã xong hoặc quá hạn')               // 409 → nói rõ, không còn nút
it('mã giao dịch lạ')                              // 404 → "Không tìm thấy giao dịch"
it('không đòi đăng nhập')
```

- [ ] **Step 2: Chạy** `npx vitest run src/app/pages/BankSimulatorPage.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết code** theo bản vẽ.
- [ ] **Step 4: Chạy** `npm run verify`. Expected: qua hết.
- [ ] **Step 5: Commit** `feat(frontend): add the simulated bank page`

---

### Task 12: Chạy thật và sửa lỗi

**Chuẩn bị:** người dùng tự thêm `PAYMENT_SIMULATOR_SECRET` vào `base-backend/.env` và vào Run Configuration của booking-service, simulator trong IntelliJ. Người thực hiện không in nội dung `.env`, không tắt service đang chạy của người dùng.

- [ ] **Step 1:** `./mvnw verify` từ `base-backend`. Expected: `BUILD SUCCESS`.
- [ ] **Step 2:** `npm run verify` từ `base-frontend`. Expected: qua hết.
- [ ] **Step 3: Chạy với backend thật** và `customer@demo.local`, ở khổ máy tính và 390px:
  - **Thành công:** tìm → chọn 2 ghế → giữ → nhập → xem lại → tạo đơn → ngân hàng → "Thành công". Trang thanh toán tự đổi trong khoảng 2 giây; sơ đồ ghế ở trình duyệt khác thấy 2 ghế đã bán.
  - **Thất bại rồi trả lại:** "Thất bại" → "Thử lại" → "Thành công". Database có 2 `payment`, 1 đơn `CONFIRMED`.
  - **Bấm đúp** "Xác nhận và thanh toán": 1 đơn.
  - **Quay lại chọn ghế** khi đơn còn chờ: chỉ có "Thanh toán tiếp".
  - **Tắt simulator** trước bước 3 → báo lỗi → bật lại → "Thử lại" → trả được.
  - **Callback lặp** 2 lần: 1 dòng `CALLBACK`.
- [ ] **Step 4: Chạy lại booking-service với `BOOKING_HOLD_DURATION=2m`, `BOOKING_PAYMENT_DEADLINE_MARGIN=30s`:**
  - **Không trả tiền:** sau 90 giây ẩn mã QR; sau 2 phút đơn hết hạn; người khác giữ lại được ghế.
  - **Tiền về trễ:** "Thành công" với trễ 120 giây → đơn `EXPIRED`, trang báo đang hoàn, `refund` có 1 dòng `LATE_PAYMENT`.
- [ ] **Step 5: Commit** từng lỗi phát sinh, mỗi lỗi một test cho fail trước và một commit `fix(...)`.
