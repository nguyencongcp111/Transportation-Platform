# Sprint 2 Day 9 Implementation Plan (task 27, 28, 29)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách xem lại các đơn của mình, mở vé điện tử có mã QR để lên xe hoặc in; tiền về muộn, về trùng được hoàn thật qua cổng giả lập; toàn bộ luồng đặt vé được chạy lại và sửa lỗi trước buổi demo.

**Architecture:**
- **booking-service:** thêm API danh sách đơn theo nhóm và job gửi lệnh hoàn sang cổng (thiết kế §8.10, còn thiếu từ ngày 8).
- **payment-gateway-simulator:** thêm API hoàn tiền, chỉ booking gọi trực tiếp.
- **Frontend:** trang "Vé của tôi" và trang vé điện tử. Dùng lại API chi tiết đơn đã có.

**Tech Stack:** Java 21, Spring Boot 4.2, `JdbcClient`, Flyway, PostgreSQL, Testcontainers, `RestClient`, `@Scheduled`. Frontend: React 19, TypeScript, Mantine 9.9.1 (có sẵn `QRCode`), TanStack Query, React Router, Vitest. Không thêm thư viện.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`: STT 27 (4 điểm), 28 (3 điểm), 29 (2 điểm, tuỳ chọn). Kịch bản demo: STT 30.
- `docs/coach-booking-design-plan/coach-booking-design.md`: §1.4, §5.2, §6.7, §7.5, §8.10, §9, §11, §13, §14.1.
- Sơ đồ hoạt động UCBus04 trong `docs/diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml` (bước "Mở Lịch sử đặt vé").
- Giao diện: `docs/superpowers/specs/2026-12-28-redesign-khach-hang-design.md` §3.

---

## Đã có gì, còn thiếu gì

| Yêu cầu | Đã có từ ngày 8 | Ngày 9 làm |
|---|---|---|
| 27: cấp mã vé sau khi xác nhận | Có, mỗi hành khách một mã `VE…` | – |
| 27: danh sách đơn | Chưa | Task 3, 6 |
| 27: chi tiết vé, trạng thái, chỉ của mình | `GET /api/bookings/{id}` và trang kết quả thanh toán | Trang vé riêng: Task 7 |
| 28: đặt trùng ghế, hết hạn giữ chỗ, thanh toán lặp | Có test cho từng phần | Các trường hợp còn hở và luồng liền mạch: Task 4, 8 |
| 28: thanh toán lặp thì tiền đi đâu | Chỉ ghi lệnh hoàn `PENDING`, không ai gửi đi | Task 1, 2 |
| 29: mã QR, tải/in vé | Chưa | Task 7 |

**Hai lỗi tìm thấy khi đọc lại code**
1. `PaymentCallbackService` không lưu mã giao dịch có trong callback. Nếu phản hồi lúc tạo thanh toán bị mất, `payment.gateway_transaction_ref` vẫn trống dù đã `SUCCEEDED`, nên không gửi hoàn tiền được. Sửa ở Task 2.
2. Simulator chỉ gửi lại kết quả trong khoảng 104 giây. Booking tắt lâu hơn thì khách mất tiền mà không có vé, cũng không có lệnh hoàn (vi phạm §1.4). Task 1 kéo dài lên khoảng 19 phút: booking bật lại trong thời gian đó thì tiền được ghi nhận và hoàn.

## Câu hỏi cần duyệt

Không có ý kiến thì làm theo cột "Mặc định".

| # | Câu hỏi | Mặc định | Phương án khác | Task |
|---|---|---|---|---|
| V1 | Chia danh sách đơn | Ba tab như sơ đồ UCBus04: **Sắp đi**, **Đã đi**, **Đã huỷ**. Đơn chờ thanh toán đứng đầu "Sắp đi"; đơn hết hạn nằm trong "Đã huỷ" | Một danh sách chung, có bộ lọc trạng thái | 3, 5, 6 |
| V2 | Tên mục trên thanh điều hướng | **"Vé của tôi"** | "Đơn của tôi", "Lịch sử đặt vé" | 5, 6 |
| V3 | Vé điện tử nằm ở đâu | Trang riêng `/bookings/{id}/ticket`, mỗi khách một vé, mở từ trang "Đặt vé thành công" và từ danh sách | Đặt mã QR ngay trong trang "Đặt vé thành công" | 5, 7 |
| V4 | Mã QR chứa gì | Chỉ mã vé (`VE…`), để nhà xe quét rồi tra cứu ở task 32. Không có họ tên, số điện thoại | Đường dẫn tới trang kiểm vé (chưa có trang này) | 7 |
| V5 | Tải và in | Một nút **"In hoặc lưu PDF"**, dùng hộp thoại in của trình duyệt | Thêm nút tải từng vé thành ảnh PNG: phải tự vẽ lại vé bằng canvas | 7 |

---

## Global Constraints

- **Nhánh:** `feature/sprint-2-day-9`, tạo từ `origin/develop` sau khi nhánh `feature/home-picture` (có kế hoạch này) được merge.
- **Quyền:** chỉ vai trò `customer`; `userId` lấy từ `sub` của token. Đơn của người khác trả `404 BOOKING_NOT_FOUND`.
- **Trạng thái đọc ra:** đơn `PENDING_PAYMENT` quá hạn luôn được tính là `EXPIRED`, dù job đã chạy hay chưa.
- **Thứ tự khoá:** `TripInventory` → khoá khách → `Booking` → `InventoryHold` → `TripSeat` (id tăng dần) → `Payment` → `Refund`.
- **Không gọi HTTP bên trong transaction.** Đổi trạng thái luôn bằng câu lệnh có điều kiện.
- **Thời gian:** lấy từ `Clock`, cắt tới mili giây, truyền vào SQL; không dùng `now()` của database.
- **Hoàn tiền:** mỗi `Payment` tối đa một `Refund`; gửi cổng với `Idempotency-Key: refundId`, mọi lần thử dùng cùng một key.
- **Riêng tư:** không ghi họ tên, số điện thoại vào log, mã QR, URL. `refund_transaction.payload` chỉ chứa dữ liệu của cổng.
- **Test:** Testcontainers PostgreSQL, không mock database; `FixedClockConfig.NOW = 2026-12-16T03:00:00Z`; không `sleep`.
- **Giao diện:** chữ tiếng Việt, cỡ chữ ≥ 14px, vùng bấm ≥ 44px, không cuộn ngang ở 360px, màu lấy từ theme; `npm run verify` phải qua.
- **Figma trước:** chưa viết Task 6 và 7 khi người dùng chưa duyệt bản vẽ ở Task 5.
- **Commit:** chỉ lấy file của task, `git add <paths> && git commit -m … -- <paths>`. Index đang có file người dùng đã stage sẵn. Không đụng `.idea/`, `docs/assets/`, `docs/private/`.
- **Không chạy test frontend và backend cùng lúc.**

**Không làm hôm nay**
- Khách huỷ vé (task 31); nhà xe tra mã vé (task 32); email (task 33).
- Màn hình xử lý lệnh hoàn `MANUAL_REVIEW` cho admin: Sprint 3 theo §8.10.
- `GET /simulator/refunds/{refundId}`: worker gửi lại cùng key là đủ biết kết quả.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| D1 | **Mốc "Đã đi" là giờ trả khách của đơn** (`dropoff_time`), không phải giờ xe xuất bến. Khách đón ở điểm giữa đường vẫn cần vé sau khi xe đã xuất bến |
| D2 | **Số lần thử hoàn: 5 lần**, cách nhau `1m, 2m, 4m, 8m`. Lần thứ năm lỗi thì `MANUAL_REVIEW`, nên mốc `16m` trong §13 không bao giờ dùng tới và được bỏ |
| D3 | **Cổng từ chối (4xx) thì chuyển `MANUAL_REVIEW` ngay**, ghi log lỗi: gửi lại cũng không khác. Chỉ thử lại khi timeout, mất kết nối, 5xx |
| D4 | **Worker nhận từng lệnh một**, tối đa 20 lệnh mỗi lượt. Nhận cả loạt thì lệnh cuối có thể hết hạn nhận việc (60 giây) trước khi được gửi |
| D5 | **Khách thấy `MANUAL_REVIEW` là "đang được hoàn"**, như giao diện hiện tại. Đây là việc của người vận hành |

## Review Focus

1. Xe đã xuất bến nhưng chưa tới điểm đón của khách: vé vẫn ở "Sắp đi" và còn mã QR (Task 3, Task 7).
2. Đơn vừa quá hạn mà job chưa chạy: nằm ở đúng một nhóm "Đã huỷ", không hiện nút thanh toán (Task 3).
3. Cổng đã hoàn tiền nhưng phản hồi bị mất: lần sau nhận lại kết quả cũ, khách không được hoàn hai lần (Task 1, Task 2).
4. Hai người dùng chung máy, hoặc gửi link vé cho người khác: không thấy đơn, tên hành khách của người trước (Task 6, Task 7).
5. transport-service không chạy: danh sách và vé vẫn mở được, chỉ thiếu tên nhà xe và loại xe (Task 6, Task 7).

---

### Task 1: Simulator hoàn tiền và gửi lại kết quả lâu hơn

**Files** (gốc `base-backend/payment-gateway-simulator/src/`, package `com.transportation.simulator.payment`):
- Create: `SimulatedRefund.java`, `SimulatedRefunds.java`, `MerchantRefundController.java`
- Modify: `main/resources/application.yml` (`simulator.callback.retry-delays: 1s,3s,10s,30s,60s,2m,5m,10m`)
- Test: `SimulatedRefundsTest.java` (kế thừa `SimulatorTestSupport`)

**Interfaces:**
- Consumes: `SimulatedPayments.find(String ref): SimulatedPayment`
- Produces: `POST /simulator/refunds`, header `Idempotency-Key: <uuid>`, body `{gatewayTransactionRef, amount}`
  - `201` lần đầu, `200` khi gửi lặp cùng key; body `{gatewayRefundRef: "RF…", amount, refundedAt}`
  - `404 PAYMENT_NOT_FOUND`; `409 PAYMENT_NOT_PAID` (chưa `SUCCEEDED`); `409 PAYMENT_ALREADY_REFUNDED` (key khác); `422 REFUND_TOO_LARGE`

- [ ] **Step 1: Viết test cho fail**

```java
@Test void refundsAPaidPayment()              // 201, amount 550_000, gatewayRefundRef bắt đầu bằng "RF"
@Test void repeatingTheKeyGivesTheSameRefund() // lần hai 200, cùng gatewayRefundRef
@Test void anotherKeyCannotRefundAgain()       // 409 PAYMENT_ALREADY_REFUNDED
@Test void onlyPaidPaymentsAreRefunded()       // PENDING, FAILED → 409 PAYMENT_NOT_PAID; ref lạ → 404 PAYMENT_NOT_FOUND
@Test void neverMoreThanWasPaid()              // 550_001 → 422 REFUND_TOO_LARGE; 0 → 422 VALIDATION_ERROR
@Test void theKeyIsRequired()                  // thiếu header, hoặc "abc" → 400
@Test void twoRequestsAtOnceMakeOneRefund()    // hai luồng cùng key → cùng gatewayRefundRef
```

- [ ] **Step 2: Chạy** (từ `base-backend`) `./mvnw -pl payment-gateway-simulator test -Dtest=SimulatedRefundsTest`. Expected: FAIL, 404 ở `/simulator/refunds`.
- [ ] **Step 3: Viết code.** Lưu trong bộ nhớ, khoá theo `gatewayTransactionRef` bằng `ConcurrentHashMap.compute` để kiểm tra và ghi là một bước.
- [ ] **Step 4: Chạy** `./mvnw -pl payment-gateway-simulator test`. Expected: PASS, gồm các test cũ.
- [ ] **Step 5: Commit** `feat(simulator): refund payments and report results for longer`

---

### Task 2: booking-service gửi lệnh hoàn sang cổng

**Files** (gốc `base-backend/services/booking-service/src/`, package `com.transportation.booking`):
- Create: `main/resources/db/migration/V7__refund_transaction.sql`
- Create: `refund/domain/{RefundService,RefundJob}.java`, `refund/infra/RefundProperties.java`
- Modify: `refund/infra/RefundRepository.java`; `payment/infra/PaymentGatewayClient.java`; `payment/infra/PaymentRepository.java` và `payment/domain/PaymentCallbackService.java` (lưu mã giao dịch từ callback)
- Modify: `main/resources/application.yml`: `booking.refund.{enabled: true, interval: 30s, lease: 60s, backoff: 1m,2m,4m,8m}`, `spring.task.scheduling.pool.size: 2` (cổng chậm không được chặn job hết hạn); `test/resources/application-test.yml`: `booking.refund.enabled: false`
- Test: `support/StubGateway.java` (thêm `/simulator/refunds`), `refund/RefundWorkerTest.java`, `refund/RefundConcurrencyTest.java`, `payment/PaymentCallbackTest.java`; đổi `CallbackTestSupport` và các hàm của nó thành `public`/`protected`

**Interfaces:**
- Consumes: API hoàn tiền của Task 1; `refund.{attempt_count, next_attempt_at, lease_until, last_error, completed_at}` có từ V6
- Produces:
  - `refund_transaction(id bigint identity, refund_id FK, attempt_no int, outcome CHECK IN ('SUCCEEDED','REFUSED','UNAVAILABLE'), gateway_refund_ref varchar(100) NULL, payload jsonb, occurred_at)`, `UNIQUE (refund_id, attempt_no)`
  - `record RefundTask(UUID id, String gatewayTransactionRef, long amount, int attemptCount)`
  - `RefundRepository.claimNext(Instant now, Duration lease): Optional<RefundTask>`
  - `PaymentGatewayClient.refund(UUID refundId, String gatewayTransactionRef, long amount): RefundAnswer`, sealed: `Refunded(Integer httpStatus, String gatewayRefundRef)`, `Refused(Integer httpStatus, String code)`, `Unavailable(Integer httpStatus)`
  - `RefundProperties(Duration lease, List<Duration> backoff)`, prefix `booking.refund`; số lần thử = `backoff.size() + 1`
  - `RefundService.sendDue(int limit): int` trả số lệnh đã hoàn xong
  - `PaymentRepository.succeed(UUID paymentId, String gatewayTransactionRef, Instant paidAt, Instant now): boolean`
  - Test: `StubGateway.{refundKeys(): List<String>, refuseNextRefund(int status, String code), answerRefundLate(Duration delay)}`; `refundKeys` là các `Idempotency-Key` đã nhận; `down(true)` áp dụng cho cả hai API

- [ ] **Step 1: Viết test cho fail**

```java
// RefundWorkerTest và RefundConcurrencyTest kế thừa CallbackTestSupport. Database dùng chung giữa các lớp test, nên @BeforeEach
// đổi mọi lệnh hoàn PENDING còn sót thành SUCCEEDED. Lệnh hoàn của test: báo tiền về sau khi đơn hết hạn
@Test void sendsTheRefundAndMarksItDone()     // sendDue(20) == 1; refund SUCCEEDED, completed_at; 1 refund_transaction SUCCEEDED có gateway_refund_ref; GET đơn → $.refund.status == "SUCCEEDED"
@Test void aDownGatewayIsTriedAgainLater()    // down → PENDING, attempt_count 1, next_attempt_at == now + 1 phút, lease_until null; sendDue ngay lần nữa → cổng không nhận thêm request
@Test void aLostAnswerIsSentAgainWithTheSameKey() // answerRefundLate(1.5 s) → UNAVAILABLE; lùi next_attempt_at, chạy lại → SUCCEEDED; hai request cùng Idempotency-Key == refundId
@Test void givesUpAfterFiveAttempts()         // khoảng chờ 1, 2, 4, 8 phút; lần 5 → MANUAL_REVIEW, 5 refund_transaction
@Test void aRefusalNeedsAPerson()             // 404 PAYMENT_NOT_FOUND → MANUAL_REVIEW ngay, last_error == "PAYMENT_NOT_FOUND"
@Test void aCrashedWorkerDoesNotBlockTheRefund() // lease_until ở tương lai → bỏ qua; ở quá khứ → gửi
@Test void oneBadRefundDoesNotStopTheOthers() // hai lệnh, lệnh đầu bị từ chối → lệnh sau vẫn SUCCEEDED
@Test void theJobIsOffInTests()
// RefundConcurrencyTest, @RepeatedTest(20)
void twoWorkersSendOneRefund()                // hai luồng sendDue → cổng nhận 1 request, 1 refund_transaction
// PaymentCallbackTest
@Test void aCallbackBringsTheReferenceWeNeverGot() // payment chưa có gateway_transaction_ref, callback SUCCEEDED → ref được lưu
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest='Refund*Test,PaymentCallbackTest'`. Expected: FAIL, không biên dịch được.
- [ ] **Step 3: Viết code.** Mỗi lệnh trong `sendDue`: transaction 1 `claimNext` → gọi cổng → transaction 2 ghi kết quả.
  - `claimNext` là một câu `UPDATE … WHERE id = (SELECT … WHERE status = 'PENDING' AND next_attempt_at <= :now AND (lease_until IS NULL OR lease_until < :now) ORDER BY next_attempt_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING …`.
  - Ghi kết quả có điều kiện `status = 'PENDING' AND attempt_count = :attemptCount`. Đổi 0 dòng nghĩa là worker khác đã ghi: không thêm `refund_transaction`, chỉ ghi log.
  - `succeed` dùng `coalesce(gateway_transaction_ref, :ref)`.
- [ ] **Step 4: Chạy** `./mvnw -pl services/booking-service test`. Expected: PASS, gồm mọi test cũ.
- [ ] **Step 5: Commit** hai lần: `fix(booking): keep the transaction reference a callback brings`, `feat(booking): send refunds to the payment gateway`

---

### Task 3: API danh sách đơn của tôi

**Files** (cùng gốc với Task 2):
- Create: `common/api/PageResponse.java`, `order/api/BookingSummary.java`, `order/domain/BookingGroup.java`
- Modify: `order/api/BookingController.java`, `order/domain/BookingService.java`, `order/infra/BookingRepository.java`
- Test: `order/MyBookingsTest.java` (kế thừa `BookingTestSupport`)

**Interfaces:**
- Produces:
  - `GET /api/bookings?group=UPCOMING|PAST|ENDED&page=0&size=10`; `size` 1–50, mặc định 10; `Cache-Control: no-store`
  - `PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages, boolean first, boolean last)`, cùng dạng với các service khác, dựng bằng `PageResponse.of(List<T> content, int page, int size, long totalElements)`
  - `BookingSummary(UUID bookingId, String bookingCode, String status, Stop pickup, Stop dropoff, List<String> seatCodes, long totalAmount, Instant createdAt, Refund refund)`; `Stop`, `Refund` của `BookingResponse`; `seatCodes` theo thứ tự sơ đồ ghế

| Nhóm | Điều kiện | Thứ tự |
|---|---|---|
| `UPCOMING` | `PENDING_PAYMENT` còn hạn, hoặc `CONFIRMED` có `dropoff_time > now` | Chờ thanh toán trước, rồi `pickup_time` tăng dần |
| `PAST` | `CONFIRMED` có `dropoff_time <= now` | `pickup_time` giảm dần |
| `ENDED` | `CANCELLED`, `EXPIRED`, hoặc `PENDING_PAYMENT` có `expires_at <= now` | `created_at` giảm dần |

Mọi nhóm xếp thêm theo `id` để các trang không trùng hoặc sót đơn.

- [ ] **Step 1: Viết test cho fail**

```java
@Test void unpaidComesFirstThenTheNextTrip()  // CONFIRMED đi ngày kia, CONFIRMED đi ngày mai, PENDING → PENDING, ngày mai, ngày kia
@Test void aTripUnderWayIsStillUpcoming()     // departure_time đã qua, dropoff_time == now + 1 phút → UPCOMING; dropoff_time == now → PAST
@Test void anOverdueBookingIsOnlyAmongTheEnded() // quá expires_at, job chưa chạy → ENDED với status "EXPIRED"; không có ở UPCOMING
@Test void showsSeatsInLayoutOrderAndTheRefund() // đặt "B01","A01" → ["A01","B01"]; có lệnh hoàn → $.content[0].refund.status == "PENDING"
@Test void onlyMyOwnBookings()                // khách khác → content rỗng, totalElements 0; provider → 403; không token → 401
@Test void pagesDoNotOverlap()                // 3 đơn cùng pickup_time, size 2 → trang 0 có 2, trang 1 có 1, không trùng; last đúng
@Test void refusesBadParameters()             // thiếu group, group=ABC → 400; page=-1, size=0, size=51 → 422
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest=MyBookingsTest`. Expected: FAIL (405).
- [ ] **Step 3: Viết code.** Lấy mã ghế và lệnh hoàn của cả trang trong cùng câu truy vấn, không truy vấn theo từng đơn. Tính `offset` bằng `long` (`(long) page * size`) để số trang rất lớn không tràn.
- [ ] **Step 4: Chạy** `./mvnw -pl services/booking-service test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(booking): list a customer's bookings`

---

### Task 4: Lấp các chỗ test còn hở của Sprint 2, cập nhật tài liệu

**Files:**
- Test: `hold/HoldConcurrencyTest.java`, `payment/PaymentCallbackConcurrencyTest.java`; tạo `payment/BookingJourneyTest.java`
- Modify: `base-backend/README.md` (danh sách đơn, `POST /simulator/refunds`, mô tả hoàn tiền), `README.md` dòng 153 (bỏ "chưa có hoàn tiền")
- Modify: `docs/coach-booking-design-plan/coach-booking-design.md`: §8.10 và §13 theo D2–D4; §11.1 (tham số của `GET /api/bookings`); §11.3 (mã lỗi hoàn tiền, bỏ `GET /simulator/refunds/{refundId}`)

- [ ] **Step 1: Viết test**

```java
// HoldConcurrencyTest, @RepeatedTest(20)
void aSeatWhoseHoldEndedGoesToOnePerson()     // lượt giữ A01 vừa quá hạn; hai khách giữ A01 và HoldExpiryService.expireDue chạy cùng lúc → đúng một khách có A01, khách kia SEAT_UNAVAILABLE
// PaymentCallbackConcurrencyTest, @RepeatedTest(20)
void lateMoneyAgainstTheNewBuyer()            // đơn 1 hết hạn, khách 2 giữ và đặt cùng ghế; hai callback SUCCEEDED cùng lúc → ghế SOLD theo lượt giữ của khách 2, đơn 2 CONFIRMED, đơn 1 có đúng một refund LATE_PAYMENT
void threeCopiesOfOneResult()                 // ba callback cùng eventId cùng lúc → mỗi ghế một ticketCode không đổi, 0 refund
// BookingJourneyTest: chỉ gọi HTTP, một lần từ đầu tới cuối
@Test void fromTheSeatMapToTheTicket()        // sơ đồ ghế → giữ A01, B01 → tạo đơn → trả tiền FAILED → trả lại SUCCEEDED → đơn có 2 mã vé → có trong UPCOMING → sơ đồ ghế: A01, B01 SOLD → khách khác giữ A01: 409 SEAT_UNAVAILABLE
@Test void anUnpaidBookingGivesItsSeatsBack() // giữ → tạo đơn → quá hạn → đơn trong ENDED → khách khác đặt và trả tiền được cho cùng ghế
```

- [ ] **Step 2: Chạy** `./mvnw -pl services/booking-service test -Dtest='HoldConcurrencyTest,PaymentCallbackConcurrencyTest,BookingJourneyTest'`. Expected: PASS nếu code ngày 6–8 đúng. Test nào FAIL là lỗi thật: tìm nguyên nhân theo superpowers:systematic-debugging, sửa trong commit `fix(booking): …` riêng.
- [ ] **Step 3: Chứng minh test bắt được lỗi.** Với mỗi test đồng thời qua ngay từ đầu, tạm bỏ lớp bảo vệ nó kiểm tra (điều kiện trạng thái trong câu `UPDATE trip_seat … HELD`; `ownsItsSeats`; `ON CONFLICT (gateway_event_id)`), chạy để thấy FAIL, rồi trả lại như cũ. `git diff` của `src/main` phải rỗng.
- [ ] **Step 4: Sửa tài liệu, rồi chạy** `./mvnw verify`. Expected: `BUILD SUCCESS` cho mọi module.
- [ ] **Step 5: Commit** hai lần: `test(booking): cover the whole journey and the remaining races`, `docs(booking): describe refunds and the booking list`

---

### Task 5: Bản vẽ Figma, dừng chờ duyệt

**Files:** Figma "FE Transportation Platform", trang "Khách hàng & Đăng nhập · Phase 1 · v1", section mới **"v2 · Vé của tôi"**, đặt cạnh "v2 · Thông tin và thanh toán".

- [ ] **Step 1: Vẽ các khung**, mỗi khung bản máy tính 1440 và điện thoại 390:
  1. Vé của tôi, tab "Sắp đi": một đơn chờ thanh toán, hai đơn đã thanh toán; thanh điều hướng có mục mới
  2. Tab "Đã huỷ": đơn hết hạn, đơn đã hoàn tiền, đơn đang hoàn tiền
  3. Chưa có đơn nào, có nút "Tìm chuyến"
  4. Vé điện tử của hai hành khách, có mã QR
  5. Trang in trên khổ A4 (chỉ bản máy tính)
  6. Trang "Đặt vé thành công" có thêm nút "Xem vé điện tử"
- [ ] **Step 2: Chụp từng khung, tự đối chiếu** với spec giao diện §3.
- [ ] **Step 3: Gửi người dùng duyệt và DỪNG.**

---

### Task 6: Frontend: "Vé của tôi"

**Files** (gốc `base-frontend/src/areas/customer/`):
- Create: `pages/MyBookingsPage.tsx`, `booking/order/BookingRow.tsx` (+ `.module.css` cho mỗi file)
- Modify: `booking/order/{types,api,testData}.ts`, `booking/bookingLinks.ts`, `routes.tsx` (`bookings`), `CustomerLayout.tsx`, `pages/BookingPage.tsx`
- Modify: `src/test/bookingServer.ts` (`GET /bookings?group=` trả `server.list[group]`, tách khỏi `GET /bookings/{id}`)
- Test: `pages/MyBookingsPage.test.tsx`, `CustomerLayout.test.tsx`, `pages/BookingPage.test.tsx`, `booking/order/api.test.tsx`

**Interfaces:**
- Consumes: API của Task 3; `RequireCustomer`, `RouteName`, `EmptyState`, `ErrorFallback`
- Produces:
  - `BookingGroup = 'UPCOMING' | 'PAST' | 'ENDED'`; `BookingSummary` khớp Task 3
  - `useMyBookings(group: BookingGroup)`: `useInfiniteQuery`, key `['my-bookings', group]`, 10 đơn mỗi trang, `staleTime: 0`, tải lại khi quay về tab
  - `ticketUrl(bookingId: string): string` → `/bookings/{id}/ticket`; `MY_BOOKINGS = { to: '/bookings', label: 'Vé của tôi' }`
  - `/bookings?tab=past|ended`; không có `tab` hoặc giá trị lạ là "Sắp đi"
- Bấm vào đơn: `CONFIRMED` → `ticketUrl`; còn lại → `bookingUrl`. Đơn chờ thanh toán có chữ "Thanh toán tiếp".
- Nhãn: "Chờ thanh toán", "Đã thanh toán", "Đã đi", "Hết hạn", "Đã huỷ"; có lệnh hoàn thì thêm "Đang hoàn 550.000 ₫" hoặc "Đã hoàn 550.000 ₫".

- [ ] **Step 1: Viết test cho fail**

```tsx
// MyBookingsPage.test.tsx
it('hiện đơn sắp đi với tuyến, giờ đón, ghế, trạng thái và tổng tiền')
it('đơn chờ thanh toán dẫn tới trang thanh toán, đơn đã trả dẫn tới vé')
it('đổi tab thì đổi địa chỉ và tải nhóm đó')      // "Đã huỷ" → ?tab=ended, GET group=ENDED; Back quay lại "Sắp đi"
it('nói rõ tiền đang hoàn hay đã hoàn')
it('Xem thêm nối trang sau, lỗi trang sau vẫn giữ danh sách')
it('chưa có đơn thì mời tìm chuyến')              // link "/" ; tab Đã đi: "Bạn chưa có chuyến nào đã đi."
it('tải lỗi thì cho thử lại')
it('chưa đăng nhập thì sang đăng nhập rồi quay lại đúng tab') // redirectTo=%2Fbookings%3Ftab%3Dended
it('đổi tài khoản thì không còn đơn của người trước')
// CustomerLayout.test.tsx
it('Vé của tôi nằm trên cả hai thanh điều hướng') // sáng ở /bookings và /bookings/{id}/ticket; /bookings/{id} vẫn sáng "Trang chủ"
// BookingPage.test.tsx
it('đơn đã xong thì nút quay lại về Vé của tôi')  // CONFIRMED, EXPIRED → /bookings; đang chờ thanh toán → /
// api.test.tsx
it('còn hỏi lại khi tiền đang được hoàn')          // refund PENDING → 5_000; SUCCEEDED, MANUAL_REVIEW → false
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer`. Expected: các test mới FAIL.
- [ ] **Step 3: Viết code** theo bản vẽ đã duyệt. Cả dòng là một link, trạng thái viết bằng chữ chứ không chỉ bằng màu. `GUEST_HINT` đổi thành "Đăng nhập để giữ ghế và xem vé của bạn."
- [ ] **Step 4: Chạy** `npx vitest run src/areas/customer src/app`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): show the customer's bookings`

---

### Task 7: Frontend: vé điện tử, mã QR và in vé

**Files** (cùng gốc với Task 6):
- Create: `pages/TicketPage.tsx`, `booking/ticket/ETicket.tsx` (+ `.module.css` cho mỗi file)
- Modify: `routes.tsx` (`bookings/:bookingId/ticket`), `CustomerLayout.module.css` (ẩn đầu trang và hai thanh điều hướng khi in), `booking/order/BookingConfirmed.tsx` (nút chính "Xem vé điện tử")
- Test: `pages/TicketPage.test.tsx`, `pages/BookingPage.test.tsx`

**Interfaces:**
- Consumes: `useBooking`, `useTripDetail`, `ticketUrl`, `MY_BOOKINGS`, `RequireCustomer`
- Produces: `ETicket({ booking: Booking; item: BookingItem; trip?: TripDetail })`: một hành khách một vé, gồm mã QR, mã vé, họ tên, ghế và hạng ghế, điểm và giờ đón, điểm và giờ trả, mã đơn; nhà xe và loại xe khi có
- Mã QR: Mantine `QRCode`, `value={item.ticketCode}`, `size={176}`, `margin={4}`, `errorCorrectionLevel="M"`, nền trắng, `aria-label="Mã QR của vé {ticketCode}"`

- [ ] **Step 1: Viết test cho fail**

```tsx
// TicketPage.test.tsx
it('mỗi hành khách một vé, có mã QR và mã vé riêng')
it('mã QR chỉ chứa mã vé')                        // QRCode nhận value 'VE…', không có họ tên hay số điện thoại
it('nút in mở hộp thoại in')                       // "In hoặc lưu PDF" → window.print gọi một lần
it('đang trên đường vẫn dùng được vé')              // giờ đón đã qua, giờ trả chưa tới → có mã QR, không có nhãn "Đã đi"
it('đi xong thì vé ghi Đã đi')                     // giờ trả đã qua
it('đơn chưa có vé thì về trang của đơn')           // PENDING_PAYMENT, EXPIRED, CANCELLED → /bookings/{id}
it('không có thông tin nhà xe thì vé vẫn đủ dùng')  // GET /trips lỗi → vẫn có mã QR, giờ đón, ghế
it('đơn của người khác thì báo không tìm thấy')     // 404 → "Không tìm thấy vé", không có mã QR
it('chưa đăng nhập thì đăng nhập rồi quay lại vé')
// BookingPage.test.tsx
it('đặt vé xong thì mở được vé điện tử')            // link /bookings/{id}/ticket
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer/pages`. Expected: các test mới FAIL.
- [ ] **Step 3: Viết code** theo bản vẽ. CSS in: khổ A4, mỗi vé `break-inside: avoid`, ẩn nút và điều hướng, `print-color-adjust: exact` cho đầu vé.
- [ ] **Step 4: Kiểm tra bằng trình duyệt**, vì jsdom không áp dụng CSS in: đơn 5 khách, một khách có họ tên 100 ký tự. Xem trước khi in: không vé nào bị cắt đôi, không có thanh điều hướng, chữ không tràn. Ở 360px không cuộn ngang.
- [ ] **Step 5: Chạy** `npm run verify`. Expected: qua hết.
- [ ] **Step 6: Commit** `feat(frontend): show e-tickets with a QR code and print them`

---

### Task 8: Chạy lại toàn bộ luồng và sửa lỗi

**Chuẩn bị:** người dùng khởi động lại booking-service và simulator để có code mới (Flyway tự chạy V7). Lệnh hoàn `PENDING` còn từ ngày 8 sẽ chuyển `MANUAL_REVIEW`, vì simulator đã quên các giao dịch cũ sau khi khởi động lại; đây là kết quả đúng. Người thực hiện không in nội dung `.env`, không tắt service của người dùng.

- [ ] **Step 1:** `./mvnw verify` từ `base-backend`. Expected: `BUILD SUCCESS`.
- [ ] **Step 2:** `npm run verify` từ `base-frontend`. Expected: qua hết.
- [ ] **Step 3: Chạy với backend thật**, máy tính và 390px, theo kịch bản demo STT 30:

| Tình huống | Kết quả phải thấy |
|---|---|
| Tìm → chọn 2 ghế → giữ → nhập → trả tiền thành công → "Xem vé điện tử" → "Vé của tôi" | 2 vé, 2 mã QR khác nhau; đơn đứng ở "Sắp đi" |
| Quét mã QR trên màn hình bằng điện thoại | Ra đúng mã `VE…` |
| Hai trình duyệt, hai tài khoản, cùng bấm giữ một ghế | Một bên giữ được; bên kia được báo ghế đã có người giữ |
| Thất bại → "Thử lại" → thành công | 1 đơn, 2 lượt thanh toán |
| Gửi lặp kết quả 3 lần | Mã vé không đổi, không có lệnh hoàn |
| Đơn còn ít nhất 6 phút: tắt booking-service, chọn "Thành công", 3 phút sau bật lại | Kết quả tới trong khoảng 1 phút sau khi bật lại; đơn còn hạn nên được xác nhận |
| Mở link vé bằng tài khoản khác | "Không tìm thấy vé" |

- [ ] **Step 4: Chạy lại booking-service với `BOOKING_HOLD_DURATION=2m`, `BOOKING_PAYMENT_DEADLINE_MARGIN=30s`:**

| Tình huống | Kết quả phải thấy |
|---|---|
| Giữ ghế rồi để hết giờ | Ghế trống lại, người khác giữ được |
| Tạo đơn, không trả tiền | Đơn "Hết hạn" trong tab "Đã huỷ" |
| "Thành công" với trễ 120 giây | Đơn hết hạn, "đang được hoàn", rồi tự đổi thành "đã được hoàn" trong khoảng 35 giây |
| Như trên, tắt simulator ngay sau khi tiền về, trước lượt chạy kế tiếp của worker | Lệnh hoàn vẫn `PENDING`, `attempt_count` tăng, `next_attempt_at` lùi dần |

- [ ] **Step 5: Sửa từng lỗi phát sinh:** một test cho fail trước, một commit `fix(...)`. Sửa xong chạy lại Step 1 và 2.
- [ ] **Step 6: Xem lại cả nhánh** bằng một reviewer mới, đối chiếu mục Review Focus.
