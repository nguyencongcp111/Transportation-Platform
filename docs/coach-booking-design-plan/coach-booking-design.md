# Transportation Platform – Coach Booking Design

**Version:** 1.0
**Status:** Draft – đã qua review, chờ duyệt
**Phạm vi:** Đặt vé xe khách / limousine theo chuyến cố định (UCBus01–UCBus05)
**Nền tảng:** Backend Base Design v1.1 (Java 21, Spring Boot 4.2, Spring Cloud Gateway, PostgreSQL, Flyway)
**Tài liệu liên quan:**

- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`
- `docs/diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml` (UCBus01–UCBus05)
- `docs/diagrams/DemoOverallDiagram.drawio.xml`
- `docs/diagrams/TransportationPlatform-DemoERD.drawio.xml` (Phase 0, cần cập nhật theo §16)
- `docs/product/transportation-platform-phase-0-product-definition.md`
- `docs/product/task-de-tai-transportation-platform.xlsx` (Base và Sprint 1–3)
- `docs/backend-base-design-plan/backend-base-design.md`

Quy ước trong tài liệu:

- **Accepted**: đã được thống nhất trong buổi thiết kế.
- **Designer call**: lựa chọn chi tiết của người viết thiết kế, không làm thay đổi hành vi đã thống nhất; có thể sửa khi review.
- **Proposed**: cần chủ dự án xác nhận trước khi lập kế hoạch cho Sprint liên quan.
- **Open**: chưa có quyết định; ghi giá trị mặc định đề xuất.
- **Deferred**: để phiên bản sau.

---

## 1. Mục tiêu

### 1.1. Bối cảnh

Đặt vé xe khách và limousine là lát cắt MVP đầu tiên của Transportation Platform (Product Definition §7.1). Luồng này phải xử lý an toàn các vấn đề mà Product Definition gọi là *Reliable booking*: tranh chấp ghế, giữ chỗ có thời hạn, kết quả thanh toán đến muộn hoặc lặp, và hoàn tiền.

Nhà cung cấp vận tải (nhà xe) là đối tác: họ nhập tuyến, xe, sơ đồ ghế, chuyến và giá trên cổng quản lý của nền tảng. Nền tảng giữ kho ghế và tự xác nhận vé khi khách thanh toán thành công.

### 1.2. Mục tiêu

- Khách tìm chuyến không cần đăng nhập, xem số ghế trống chính xác tại thời điểm tìm.
- Khách giữ ghế, nhập hành khách, thanh toán (giả lập) và nhận mã vé.
- Không bao giờ bán một ghế cho hai đơn.
- Không bao giờ hoàn tiền hai lần cho cùng một khoản thanh toán; không bao giờ giữ tiền của khách mà không có vé.
- Khách huỷ vé theo chính sách của nhà xe; nhà xe huỷ cả chuyến thì khách được hoàn 100%.
- Mọi thao tác có thể gửi lặp đều idempotent; mọi thao tác với hệ thống bên ngoài đều thử lại được.
- Vừa sức Solo Developer, bám đúng nội dung Base và Sprint 1–3 trong file task.

### 1.3. Non-goals

- Thanh toán thật, ví trong ứng dụng, đối soát và chi trả cho nhà xe.
- Đặt nhiều chặng trong một lần thanh toán.
- Tàu hoả, metro, taxi.
- Đổi lịch chuyến, đổi xe, huỷ một phần chuyến.

### 1.4. Anti-goals (coi là thất bại dù chạy được)

- Hai khách cùng có vé cho một ghế.
- Khách đã trả tiền nhưng không có vé và không được hoàn tiền tự động.
- Chuyến đã bị huỷ quay lại trạng thái mở bán.
- Frontend hoặc API Gateway là nơi duy nhất kiểm tra quyền.
- Tính đúng sai phụ thuộc vào thời điểm một job nền chạy.

---

## 2. Phạm vi

### 2.1. In scope (MVP, Base và Sprint 1–3)

| Use Case | Nội dung |
|---|---|
| UCBus01 | Tìm chuyến (không cần đăng nhập), gợi ý khi nhập, lọc, sắp xếp, số ghế trống |
| UCBus02 | Xem sơ đồ ghế, giữ ghế 10 phút, nhập hành khách, chọn điểm đón/trả, tạo đơn |
| UCBus03 | Thanh toán QR qua cổng giả lập, xác nhận đơn, cấp mã vé, xử lý tiền về muộn/lặp |
| UCBus04 | Khách huỷ đơn đã thanh toán theo chính sách huỷ của nhà xe, hoàn tiền |
| UCBus05 | Nhà xe huỷ cả chuyến, hoàn 100% cho mọi đơn đã thanh toán |
| Nền tảng | Mở/đóng bán chuyến, khởi tạo kho ghế, cổng thanh toán giả lập, job hết hạn, job hoàn tiền, job thử lại huỷ chuyến |

### 2.2. Deferred

| Hạng mục | Ghi chú |
|---|---|
| Mã giảm giá (Voucher) | Quy tắc đã chốt (§7.7); mô hình để sẵn chỗ (`discountAmount = 0`) |
| Chuyển khoản ngân hàng | MVP chỉ `QR`; `Payment.method` là enum để mở rộng |
| Tuỳ chọn dịch vụ / giá cộng thêm | `ServiceOption`, `BookingOption` |
| Gợi ý ngày lân cận khi không có chuyến | UCBus01 |
| Khôi phục đơn hết hạn khi tiền về muộn (phương án B) | |
| Giữ ghế thêm khi có thanh toán đang chờ (phương án D) | |
| Chia lô khi huỷ chuyến rất lớn | Chỉ cần khi có chuyến hàng nghìn chỗ (tàu) |
| Huỷ lệnh thanh toán đang treo ở cổng khi chuyến bị huỷ | Tiền về sau đó vẫn được hoàn theo §7.5 |
| Đổi xe, sơ đồ ghế, giá, chính sách sau khi mở bán | §7.1 |
| Đối soát, hoa hồng | Lý do hoàn tiền đã được ghi để dùng sau |
| Gửi thông báo / email | Sprint 3 thiết kế riêng; trước đó trạng thái đơn là nguồn thông tin |
| RabbitMQ, Outbox, tracing | Backend Base Future Integration |
| Trang vận hành và báo cáo (task 34) | Thiết kế riêng khi lập kế hoạch Sprint 3: quyền xem của admin/nhân viên hỗ trợ, nhân viên hỗ trợ huỷ hộ khách, báo cáo vé, doanh thu, tỷ lệ lấp đầy |

---

## 3. Các phương án đã cân nhắc

| # | Vấn đề | Các phương án | Đã chọn | Lý do |
|---|---|---|---|---|
| 1 | Ai giữ kho ghế, ai xác nhận đơn | A. Nền tảng giữ kho, tự xác nhận khi thanh toán · B. Nhà xe duyệt đơn sau thanh toán · C. Hệ thống nhà xe là nguồn chuẩn (API/simulator) | **A** | Đúng UCBus03, ít trạng thái nhất, khách nhận vé ngay. "Từ chối" của nhà xe thể hiện bằng huỷ chuyến |
| 2 | Chia service | A. `transport-service` + `booking-service` (thanh toán trong booking) · B. Tách thêm `payment-service` · C. Kho ghế ở transport | **A** | Giữ ghế, tạo đơn, xác nhận thanh toán, nhả ghế nằm trong một database → transaction PostgreSQL; không cần broker |
| 3 | Số ghế trống khi tìm chuyến | A. Transport gọi Booking theo lô (đồng bộ) · B. Booking đẩy số liệu sang Transport · C. Frontend ghép | **A** | Chính xác, đơn giản, dữ liệu nhỏ |
| 4 | Thời hạn giữ ghế | A. Một mốc cố định toàn hệ thống · B. Nhà xe cấu hình · C. Hai mốc có gia hạn | **A – 10 phút** | Đơn giản, khớp UCBus02/03 |
| 5 | Tiền về sau khi đơn hết hạn | A. Luôn hoàn 100% · B. Thử khôi phục đơn · C. Giảm khả năng xảy ra (hạn cổng ngắn hơn) · D. Giữ thêm khi có thanh toán chờ | **A + C** | Một nhánh, không bán trùng ghế; B, D để sau |
| 6 | Mã giảm giá | A. Giữ lượt khi tạo đơn · B. Cho vượt giới hạn · C. Hết lượt thì hoàn tiền | **A** (cả tính năng Deferred) | Không vượt `usage_limit`, bước xác nhận không có nhánh thất bại mới |
| 7 | Huỷ chuyến liên service | A. Transport gọi đồng bộ API nội bộ + retry · B. Booking polling · C. RabbitMQ + Outbox | **A** | Nhất quán ngay, không cần hạ tầng mới |
| 8 | Khoảng hở trước khi Booking đóng kho | A. Chấp nhận, ẩn khỏi tìm kiếm, mọi đơn phát sinh bị huỷ + hoàn · B. Booking hỏi Transport mỗi lần giữ ghế | **A** | Không đưa phụ thuộc đồng bộ vào luồng giữ ghế |
| 9 | Trạng thái chuyến | A. Một enum `TripStatus` · B. Hai trục vận hành/bán · C. Giữ `status` + `is_open_for_sale` | **A** | Một máy trạng thái, không có tổ hợp vô lý |
| 10 | Phạm vi MVP | A. Làm đủ Voucher, chuyển khoản, tuỳ chọn · B. Hoãn cả ba · C. Giữ Voucher | **B** | Bám file task, Sprint 2 đã đủ nặng |
| 11 | Xác thực người dùng giữa các service | A. JWT HS256 khoá chung · B. RS256 + JWKS, mỗi service tự xác minh · C. Gateway gửi header danh tính | **B** | Đúng Backend Base §15; chỉ identity tạo được token |

---

## 4. Kiến trúc tổng thể

```mermaid
flowchart LR
    FE[base-frontend] -->|/api/**| GW[api-gateway :8080]
    GW -->|/api/auth/**, /api/users/**| ID[identity-service :8081]
    GW -->|/api/trips/**, /api/providers/**, /api/routes/**, /api/vehicles/**, /api/stops/**| TS[transport-service :8082]
    GW -->|/api/trips/*/seats, /api/holds/**, /api/bookings/**, /api/payments/**, /api/payment-callbacks/**| BS[booking-service :8083]
    TS -->|/internal/** + X-Internal-Token| BS
    BS -->|tạo thanh toán, hoàn tiền| SIM[payment-gateway-simulator :8090]
    SIM -->|callback có chữ ký qua gateway| GW
    FE -->|/api/simulator/** (chỉ local)| GW
    GW --> SIM
    ID --- IDB[(identity_db)]
    TS --- TDB[(transport_db)]
    BS --- BDB[(booking_db)]
    ID -. JWKS .-> TS
    ID -. JWKS .-> BS
```

| Thành phần | Trạng thái | Ghi chú |
|---|---|---|
| `services/transport-service`, cổng 8082, `transport_db` / `transport_user` | Accepted (PC14) | Danh mục, chuyến, tìm chuyến, huỷ chuyến |
| `services/booking-service`, cổng 8083, `booking_db` / `booking_user` | Accepted (PC14) | Kho ghế, giữ ghế, đơn, thanh toán, hoàn tiền |
| `payment-gateway-simulator`, cổng 8090 | Accepted (P8) | Ứng dụng Spring Boot riêng trong `base-backend`, lưu trạng thái trong bộ nhớ, chỉ chạy local/test |
| Script init PostgreSQL cho `transport_db`, `booking_db` | Accepted (PC14) | Cùng mẫu `01-identity.sh` |
| Gọi giữa service bằng `RestClient`, có timeout, chuyển tiếp `X-Request-Id` | Accepted (PC14) | Gọi thẳng, không qua gateway |
| Job nền bằng `@Scheduled` | Accepted (PC14) | Lease trong DB nên an toàn khi chạy nhiều instance |
| Không có module dùng chung giữa các service | Accepted (Backend Base) | Mỗi service tự có Problem Details, `RequestIdFilter`, client nội bộ |

**Thứ tự route ở gateway (Designer call):** route `/api/trips/*/seats` (booking) phải khai báo **trước** `/api/trips/**` (transport). Route vẫn theo resource: sơ đồ ghế theo chuyến là dữ liệu của kho ghế.

---

## 5. Mô hình miền

Kiểu dữ liệu theo Backend Base §7: ID là UUID, thời điểm là `Instant` UTC, tiền là số nguyên VND (`BIGINT`). Không có foreign key xuyên database; tham chiếu sang service khác là ID thuần, kèm bản chụp khi cần.

### 5.1. transport-service

| Entity | Trường chính | Ghi chú |
|---|---|---|
| `Provider` | `id`, `name`, `status` (chờ duyệt / đã duyệt / tạm ngừng), `contact...` | Chỉ nhà xe đã duyệt mới mở bán được |
| `ProviderStaff` | `providerId`, `userId`, `position` (`MANAGER`, `STAFF`) | `userId` tham chiếu identity. Chỉ `MANAGER` được huỷ chuyến (Open, mặc định) |
| `VehicleType`, `Vehicle` | `plate` (unique), `vehicleTypeId`, `providerId`, `status` | |
| `VehicleLayout`, `Seat` | `seatCode`, `deck`, `rowNo`, `colNo`, `seatClassId` | Định nghĩa ghế; không chứa trạng thái theo chuyến |
| `SeatClass` | `providerId`, `name`, `amenities` | |
| `Stop`, `Route`, `RouteStop` | `Stop`: `name`, `ward` (bắt buộc với điểm dừng mới), `province`, `address`. `RouteStop`: `stopSeq`, `stopId`, `offsetMin`, `isPickup`, `isDropoff` | Điểm đón/trả cấu hình qua `RouteStop` |
| `Schedule` | lịch lặp sinh ra các `Trip` | Task 18 |
| `Trip` | `routeId`, `vehicleId`, `departureTime`, `arrivalTime`, `status: TripStatus` | Bỏ cột `is_open_for_sale` của ERD |
| `TripFare` | `tripId`, `seatClassId`, `price` | |
| `CancellationPolicy` | `providerId`, danh sách mốc `{hoursBeforeDeparture, refundPercent}` | UCBus04 "mốc giờ và tỷ lệ hoàn do nhà xe cấu hình". Entity mới, Accepted (§7.1) |
| `TripCancellationRequest` | `id` (= `cancellationId`), `tripId` (unique), `status`, `reason`, `requestedBy`, `requestedAt`, `attemptCount`, `nextRetryAt`, `leaseUntil`, `lastError`, `createdAt`, `updatedAt` | Accepted (PC2) |

### 5.2. booking-service

| Entity | Trường chính | Ghi chú |
|---|---|---|
| `TripInventory` | `tripId` (PK), `providerId`, `departureTime`, `status`, `routeStops` (bản chụp điểm đón/trả), `cancellationPolicy` (bản chụp), `cancellationId`, `cancellationReason`, `cancelledAt`, `cancellationSummary`, `createdAt`, `updatedAt` | Accepted (PC1). Một dòng mỗi chuyến: khoá cấp chuyến, khoá idempotency, tombstone |
| `TripSeat` | `id`, `tripId`, `seatId`, `seatCode`, `deck`, `rowNo`, `colNo`, `seatClassId`, `seatClassName`, `price`, `status`, `inventoryHoldId` (null), `version` | Unique `(tripId, seatId)`. Bỏ `hold_expires_at` của ERD (PC4) |
| `InventoryHold` | `id`, `tripId`, `userId`, `status`, `expiresAt`, `seatCount`, `createdAt` | Hạn giữ nằm ở đây (PC4) |
| `Booking` | `id`, `bookingCode` (unique), `userId`, `tripId`, `providerId`, `inventoryHoldId`, `departureTime`, `pickupStopId`, `pickupStopName`, `dropoffStopId`, `dropoffStopName`, `subtotal`, `discountAmount` (= 0), `totalAmount`, `status`, `expiresAt`, `idempotencyKey` (unique theo `userId`), `createdAt`, `confirmedAt` | Bản chụp chuyến và giá tại lúc đặt |
| `BookingItem` | `id`, `bookingId`, `tripSeatId`, `seatCode`, `seatClassName`, `passengerName`, `passengerPhone`, `price`, `ticketCode` (unique, cấp khi xác nhận) | Không có entity `Ticket` riêng (ADR-002) |
| `BookingStatusHistory` | `bookingId`, `fromStatus`, `toStatus`, `reason`, `actor`, `occurredAt` | Ghi trong cùng transaction với mọi chuyển trạng thái |
| `Cancellation` | `bookingId` (unique), `reason: CancellationReason`, `requestedBy`, `refundPercent`, `refundAmount`, `createdAt` | Accepted (PC3) |
| `Payment` | `id`, `bookingId`, `method` (`QR`), `amount`, `status`, `gatewayTransactionRef` (unique, null trước khi cổng trả về), `gatewayDeadline`, `paidAt`, `callbackReceivedAt`, `failureReason`, `createdAt` | Một lượt thanh toán |
| `PaymentTransaction` | `id`, `paymentId`, `type` (`CREATE_REQUEST`, `CALLBACK`), `gatewayEventId` (unique khi có), `payload`, `httpStatus`, `occurredAt` | Nhật ký trao đổi với cổng, chỉ thêm, dùng chống lặp và đối chứng |
| `Refund` | `id`, `paymentId` (unique), `bookingId`, `amount`, `reason: RefundReason`, `status`, `attemptCount`, `nextAttemptAt`, `leaseUntil`, `lastError`, `createdAt`, `completedAt` | Mỗi `Payment` tối đa một `Refund` (P5) |
| `RefundTransaction` | `id`, `refundId`, `attemptNo`, `outcome`, `gatewayRefundRef`, `payload`, `occurredAt` | Mỗi lần gửi yêu cầu hoàn; dùng chung khoá idempotency `refundId` |
| `Voucher`, `VoucherUsage` | §7.7 | Deferred |

**Designer call:** thông tin hành khách nằm trong `BookingItem` như ERD; ADR-002 liệt kê `Passenger` nhưng MVP không cần entity riêng vì không có hồ sơ hành khách dùng lại.

**Designer call:** `PaymentTransaction.payload` và `RefundTransaction.payload` chỉ lưu dữ liệu từ cổng giả lập; không lưu dữ liệu thẻ hay tài khoản ngân hàng.

---

## 6. Trạng thái và chuyển trạng thái

### 6.1. `TripStatus` (transport) – Accepted

```
DRAFT ──open──▶ ON_SALE ⇄ SALE_CLOSED ──▶ DEPARTED ──▶ COMPLETED
  │               │            │
  └───────────────┴────────────┴──cancel──▶ CANCELLING ──▶ CANCELLED
```

| Chuyển | Ai | Điều kiện |
|---|---|---|
| `DRAFT → ON_SALE` | Nhà xe | Nhà xe đã duyệt; có xe, giá đủ mọi hạng ghế, chính sách huỷ; Booking khởi tạo kho thành công (§8.1) |
| `ON_SALE ⇄ SALE_CLOSED` | Nhà xe | Booking cập nhật `TripInventory` thành công (PC12) |
| `ON_SALE / SALE_CLOSED → DEPARTED` | Nhà xe | Từ giờ khởi hành (task 32 "đang chạy") |
| `DEPARTED → COMPLETED` | Nhà xe | Task 32 "hoàn thành" |
| `DRAFT / ON_SALE / SALE_CLOSED → CANCELLING` | Nhà xe (`MANAGER`) | Trước giờ khởi hành (PC11) |
| `CANCELLING → CANCELLED` | Hệ thống | Booking trả thành công cho yêu cầu huỷ |
| `CANCELLING → ON_SALE` | **Không bao giờ** | A3 |

### 6.2. `TripInventoryStatus` (booking) – Accepted (PC1, PC12)

`OPEN ⇄ SALE_CLOSED → CANCELLED`. `CANCELLED` là trạng thái cuối. Yêu cầu huỷ đến khi chưa có dòng → tạo dòng `CANCELLED` (tombstone); yêu cầu khởi tạo đến sau đó bị từ chối.

### 6.3. `TripSeatStatus` – Accepted (PC4)

`AVAILABLE → HELD → SOLD`; `HELD → AVAILABLE` (lượt giữ hết hạn, bị thay, bị nhả); `SOLD → AVAILABLE` (đơn bị huỷ). Ghế `HELD` có `InventoryHold.expiresAt ≤ now` được coi là trống khi đếm và khi giữ ghế, dù job chưa dọn.

### 6.4. `InventoryHoldStatus` – Accepted (PC4)

`ACTIVE → CONVERTED` (đơn được xác nhận) · `ACTIVE → EXPIRED` · `ACTIVE → RELEASED` (khách giữ lượt mới, đơn bị huỷ, chuyến bị huỷ). Lượt giữ có `expiresAt ≤ now` không còn hiệu lực dù trạng thái chưa đổi.

### 6.5. `BookingStatus` – Accepted (P4, PC3)

```
PENDING_PAYMENT ──▶ CONFIRMED ──▶ CANCELLED
       │
       ├──▶ EXPIRED      (hết hạn, trạng thái cuối, không bao giờ về CONFIRMED)
       └──▶ CANCELLED    (chuyến bị huỷ khi đơn chưa thanh toán)
```

Lý do huỷ nằm ở `Cancellation.reason` (`CUSTOMER_REQUEST`, `TRIP_CANCELLED`).

### 6.6. `PaymentStatus` – Accepted (P4)

`PENDING → SUCCEEDED | FAILED | EXPIRED`; `EXPIRED → SUCCEEDED` (cổng báo hết hạn rồi lại báo thành công). Chỉ kết quả từ cổng mới đổi trạng thái `Payment`; đơn hết hạn hay bị huỷ không đổi trạng thái `Payment`. `SUCCEEDED` là sự thật về tiền; việc đơn có được xác nhận hay không là việc của `Booking`.

### 6.7. `RefundStatus`, `RefundReason` – Accepted (P4, PC7)

- `PENDING → SUCCEEDED | MANUAL_REVIEW`. Các lần thử nằm ở `RefundTransaction`.
- `RefundReason`: `LATE_PAYMENT`, `DUPLICATE_PAYMENT`, `CUSTOMER_CANCELLATION`, `TRIP_CANCELLED`.
- Hoàn 100% với `LATE_PAYMENT`, `DUPLICATE_PAYMENT`, `TRIP_CANCELLED`; không trừ vào đối soát nhà xe (P9). `CUSTOMER_CANCELLATION` theo chính sách huỷ.

### 6.8. `TripCancellationRequestStatus` (transport) – Accepted (PC2, PC8)

`PENDING → SUCCEEDED | MANUAL_REVIEW`; Admin "thử lại" đưa `MANUAL_REVIEW → PENDING` với cùng `cancellationId`. Trip vẫn ở `CANCELLING` cho tới khi `SUCCEEDED`.

---

## 7. Quy tắc nghiệp vụ

### 7.1. Mở bán và chốt cấu hình bán – Accepted

Khi nhà xe mở bán, Transport gửi cho Booking toàn bộ cấu hình bán của chuyến: sơ đồ ghế, giá theo hạng ghế, điểm đón/trả, chính sách huỷ, giờ khởi hành, `providerId`. Sau khi mở bán, MVP **không cho sửa** xe, sơ đồ ghế, giá, điểm đón/trả, chính sách huỷ của chuyến đó (mở rộng ADR-002 §4.3). Nhờ vậy Booking không phải gọi Transport trong luồng giữ ghế, đặt vé và huỷ vé.

### 7.2. Giữ ghế – Accepted (AC8, P10, PC13)

| Quy tắc | Giá trị |
|---|---|
| Thời hạn giữ | **10 phút** từ lúc giữ, một mốc cho toàn hệ thống (`booking.hold-duration`) |
| Lượt giữ | Một `InventoryHold` `ACTIVE` cho mỗi `(userId, tripId)`. Giữ lượt mới thì lượt cũ chuyển `RELEASED`, ghế cũ trống ngay |
| Số ghế | Bằng số khách; tối đa **5** khách mỗi đơn |
| Điều kiện | Đã đăng nhập (vai trò `customer`); `TripInventory.status = OPEN`; `now < departureTime − 30 phút` (PC13) |
| Hết hạn | Đúng `expiresAt` là ghế trống, không phụ thuộc job |
| Đồng hồ | Frontend đếm ngược theo `expiresAt` server trả về |
| Đơn đang chờ | **Designer call:** nếu khách đã có đơn `PENDING_PAYMENT` cho chuyến đó, yêu cầu giữ ghế mới bị từ chối `409 BOOKING_PENDING`; khách thanh toán tiếp hoặc chờ đơn hết hạn |

### 7.3. Tạo đơn – Accepted

- Cần `Idempotency-Key` (UUID) do frontend sinh cho mỗi lần bấm xác nhận; unique `(userId, idempotencyKey)`. Gửi lặp trả lại đơn đã tạo.
- Lượt giữ phải `ACTIVE`, thuộc khách, chưa quá hạn, chưa gắn đơn khác.
- Số hành khách bằng số ghế; điểm đón và trả thuộc `TripInventory.routeStops`, điểm đón đứng trước điểm trả.
- `Booking.expiresAt = InventoryHold.expiresAt`; giá lấy từ `TripSeat.price` (bản chụp lúc mở bán); `totalAmount = subtotal − discountAmount`.

### 7.4. Thanh toán – Accepted (P1–P3, P6, P8)

- MVP chỉ phương thức `QR`.
- Mỗi đơn tối đa **một** `Payment` `PENDING` tại một thời điểm; lượt trước `FAILED` hoặc `EXPIRED` thì được tạo lượt mới nếu đơn còn hạn.
- Hạn thanh toán ở cổng: `gatewayDeadline = Booking.expiresAt − 1 phút` (`booking.payment-deadline-margin`). Cổng giả lập từ chối thanh toán sau hạn này.
- Điều kiện xác nhận khi xử lý callback thành công: `Booking.status = PENDING_PAYMENT` **và** `now < Booking.expiresAt` **và** `TripInventory.status ≠ CANCELLED` **và** lượt giữ vẫn sở hữu đủ các ghế. Thời điểm căn cứ là lúc transaction chạy, không phải `paidAt`: ứng dụng lấy `Instant` từ một `Clock` được inject, một lần trong transaction, rồi truyền vào câu lệnh SQL (không dùng `now()` của database), để test điều khiển được thời gian (Designer call, §14.1).
- Xác nhận: `Booking → CONFIRMED`, ghế `HELD → SOLD`, `InventoryHold → CONVERTED`, cấp `ticketCode` cho từng `BookingItem`, ghi lịch sử.
- Lưu cả `paidAt` (theo cổng) và `callbackReceivedAt` để tra cứu.

### 7.5. Tiền về muộn và tiền về trùng – Accepted (P1, P6, PC7)

Callback thành công mà điều kiện xác nhận không đạt → ghi `Payment = SUCCEEDED`, không đụng đơn, ghế, mã giảm giá; tạo `Refund(PENDING, amount = Payment.amount)` với lý do suy ra từ trạng thái đơn:

| Trạng thái đơn khi xử lý | `RefundReason` |
|---|---|
| `EXPIRED`, hoặc `PENDING_PAYMENT` nhưng đã quá `expiresAt` | `LATE_PAYMENT` |
| `CANCELLED` do `TRIP_CANCELLED` | `TRIP_CANCELLED` |
| `CANCELLED` do khách huỷ | `LATE_PAYMENT` |
| `CONFIRMED` bởi lượt thanh toán khác | `DUPLICATE_PAYMENT` |

Khách nhận thông báo "đơn không còn hiệu lực, tiền đang được hoàn 100%".

### 7.6. Huỷ vé bởi khách (UCBus04) – Accepted

- Chỉ đơn `CONFIRMED` và `now < departureTime`.
- Số tiền hoàn = `Payment.amount × refundPercent / 100`, làm tròn **xuống** đến đồng (Designer call), trong đó `refundPercent` lấy từ mốc đầu tiên trong `TripInventory.cancellationPolicy` có `hoursBeforeDeparture ≤` số giờ còn lại; không mốc nào khớp thì không được huỷ ("đã quá hạn huỷ").
- Có API xem trước số tiền hoàn trước khi xác nhận.
- Huỷ: `Booking → CANCELLED`, `Cancellation(CUSTOMER_REQUEST)`, ghế `SOLD → AVAILABLE` (mở bán lại nếu kho còn `OPEN`), `Refund(PENDING, CUSTOMER_CANCELLATION)` nếu số tiền > 0.
- Gửi lặp: khoá `Booking` và kiểm tra trạng thái; đơn đã `CANCELLED` trả lại kết quả cũ.

### 7.7. Mã giảm giá – Accepted, triển khai Deferred (PC15)

Mỗi đơn một mã; giữ lượt khi tạo đơn (`VoucherUsage = RESERVED`, `Voucher.reserved_count + 1`, điều kiện `reserved_count + used_count < usage_limit` trong một câu lệnh có điều kiện); `REDEEMED` khi đơn `CONFIRMED`; `RELEASED` khi đơn `EXPIRED` hoặc `CANCELLED`. Hạn dùng chỉ kiểm tra lúc tạo đơn. Tiền về muộn không ghi nhận lượt. Định nghĩa và lượt dùng đều thuộc `booking-service`.

### 7.8. Huỷ chuyến bởi nhà xe (UCBus05) – Accepted (A1–A5, PC10, PC11)

- Chỉ `ProviderStaff` của nhà xe sở hữu chuyến, vị trí `MANAGER` (Open, mặc định), trước giờ khởi hành.
- Đơn `CONFIRMED` → `CANCELLED`, hoàn 100% `TRIP_CANCELLED`, không áp chính sách huỷ; đơn `PENDING_PAYMENT` → `CANCELLED`, nhả ghế, không tạo `Refund`; lượt giữ chưa thành đơn → `RELEASED`.
- Chuyến ẩn khỏi tìm kiếm ngay khi `CANCELLING`. Việc chặn giữ ghế tuyệt đối có hiệu lực **từ khi Booking đóng kho**; mọi lượt giữ hoặc đơn phát sinh trong khoảng hở bị huỷ cùng lúc (Accepted).
- Thời điểm căn cứ để kiểm tra giờ khởi hành là `requestedAt`; Booking không từ chối yêu cầu đến muộn do thử lại.

---

## 8. Luồng xử lý chi tiết

Ký hiệu transaction: `[T: ...]` là một transaction PostgreSQL trong service tương ứng. Mọi lời gọi HTTP sang service khác hoặc sang cổng đều nằm **ngoài** transaction.

### 8.1. Mở bán (Sprint 1)

1. Nhà xe `POST /api/trips/{tripId}/opening`.
2. Transport kiểm tra quyền và điều kiện mở bán (§6.1), rồi `[T: khoá chuyến, tuyến, xe, sơ đồ; đặt opening_started_at; đọc bản chụp]`. Từ lúc này cấu hình của chuyến bị đóng băng: không sửa được chuyến, điểm dừng, sơ đồ xe, hạng ghế.
3. Transport gọi `PUT /internal/trips/{tripId}/inventory` kèm cấu hình bán (§11.2).
4. Booking `[T: insert TripInventory(OPEN) + TripSeat (AVAILABLE)]`. Đã có `TripInventory` → nếu `OPEN`/`SALE_CLOSED` và cùng `tripId` trả lại kết quả cũ (idempotent); nếu `CANCELLED` trả `409 TRIP_INVENTORY_CANCELLED`.
5. Thành công → Transport `[T: Trip DRAFT → ON_SALE]` (cập nhật có điều kiện). Lỗi tạm thời → giữ `DRAFT` và giữ đóng băng, nhà xe bấm lại (gọi lại an toàn vì idempotent, và gửi đúng cấu hình mà Booking có thể đã lưu).

Đóng/mở bán lại: `PATCH /internal/trips/{tripId}/inventory/sale-state` với `OPEN` hoặc `SALE_CLOSED`; Transport chỉ đổi `TripStatus` sau khi Booking trả thành công.

### 8.2. Tìm chuyến (Base) – UCBus01

1. `GET /api/trips/search?originStopId&destinationStopId&date&passengers&...` (không cần đăng nhập).
2. Transport lấy các chuyến `ON_SALE` của tuyến/ngày (tuyến có điểm đi đứng trước điểm đến).
3. Transport gọi `POST /internal/inventory/availability/batch` với tối đa 200 `tripIds` mỗi lần (Designer call).
4. Booking trả `availableSeats` cho từng chuyến: đếm ghế `AVAILABLE` cộng ghế `HELD` có lượt giữ đã quá hạn; chuyến `SALE_CLOSED`, `CANCELLED` hoặc đã quá mốc 30 phút trả `0`.
5. Transport lọc `availableSeats ≥ passengers`, tính `facets`, áp bộ lọc của khách, sắp xếp, rồi phân trang theo contract Backend Base §7.6.
   - `facets` = `{totalTrips, providers: [{providerId, name, tripCount}], priceMin, priceMax}`, tính **trước** bộ lọc của khách, nên chọn một nhà xe không làm các nhà xe khác biến mất.
   - Loại xe lọc theo `vehicle_type.category`. Khoảng giá khớp khi có ít nhất một hạng ghế có giá trong khoảng.
   - Sắp xếp theo giá dùng `priceFrom`; bằng nhau thì theo giờ đi rồi `tripId`.
6. Booking lỗi hoặc timeout (mặc định 2 giây): trả danh sách với `availability: UNKNOWN`, không lọc theo số khách, frontend không cho đặt (ADR-002 §5.2).
7. Gợi ý khi nhập: `GET /api/stops/suggestions?query=&originStopId=` (Transport).

Tham số tuỳ chọn của `/api/trips/search` (task 19):

| Tham số | Ý nghĩa |
|---|---|
| `providerId` | Lặp lại được, tối đa 50 |
| `category` | `COACH`, `LIMOUSINE` |
| `departureFrom`, `departureTo` | `HH:mm`, giờ Việt Nam tại điểm đi, nửa khoảng `[from, to)`; thiếu `departureTo` = tới hết ngày |
| `priceMin`, `priceMax` | VND, tính cả hai đầu |
| `sort` | `DEPARTURE_ASC` (mặc định), `DEPARTURE_DESC`, `PRICE_ASC`, `PRICE_DESC`, `DURATION_ASC` |

`priceMin > priceMax`, giá âm hoặc `departureFrom >= departureTo` → `422 VALIDATION_ERROR`.

Tuần Base chưa có cổng nhà xe: dữ liệu mẫu được seed bằng migration ở Transport, và kho ghế được khởi tạo bằng cách gọi đúng API nội bộ §8.1 (Designer call) để không tạo đường tắt.

### 8.3. Sơ đồ ghế (Sprint 2)

`GET /api/trips/{tripId}/seats` (Booking, công khai): trả ghế với `status` hiển thị (`AVAILABLE`, `HELD`, `SOLD`; ghế giữ đã quá hạn hiển thị `AVAILABLE`), `seatClassName`, `price`, vị trí.

### 8.4. Giữ ghế (Sprint 2) – UCBus02

`POST /api/holds` body `{tripId, tripSeatIds[]}`:

`[T: lock TripInventory FOR SHARE → kiểm tra OPEN và mốc 30 phút → kiểm tra không có Booking PENDING_PAYMENT của khách cho chuyến → lượt giữ ACTIVE cũ của khách cho chuyến: RELEASED, ghế về AVAILABLE → insert InventoryHold(ACTIVE, expiresAt = now + 10 phút) → với từng ghế theo id tăng dần: UPDATE TripSeat SET status=HELD, inventory_hold_id=? WHERE id=? AND (status=AVAILABLE OR (status=HELD AND lượt giữ của nó đã quá hạn)) → thiếu một ghế thì rollback và trả 409 SEAT_UNAVAILABLE kèm danh sách ghế]`

Trả `{holdId, expiresAt, seats[], subtotal}`.

### 8.5. Tạo đơn (Sprint 2) – UCBus02

`POST /api/bookings` với header `Idempotency-Key`:

`[T: lock TripInventory FOR SHARE → idempotencyKey đã tồn tại → trả đơn cũ → lock InventoryHold, kiểm tra ACTIVE, chưa quá hạn, thuộc khách, chưa có đơn → kiểm tra hành khách, điểm đón/trả → insert Booking(PENDING_PAYMENT, expiresAt = hold.expiresAt) + BookingItem + BookingStatusHistory]`

### 8.6. Tạo lượt thanh toán (Sprint 2) – UCBus03

`POST /api/bookings/{bookingId}/payments` body `{method: "QR"}`:

1. `[T: lock TripInventory FOR SHARE → lock Booking FOR UPDATE → kiểm tra PENDING_PAYMENT, chưa quá hạn, không có Payment PENDING → insert Payment(PENDING, amount = totalAmount, gatewayDeadline = expiresAt − 1 phút)]`
2. Gọi simulator `POST /simulator/payments` (key = `paymentId`, amount, deadline, callbackUrl). Timeout → gọi lại cùng key.
3. `[T: insert PaymentTransaction(CREATE_REQUEST) + lưu gatewayTransactionRef, QR payload]`. Simulator trả lỗi nghiệp vụ → `Payment → FAILED` với `failureReason`.
4. Trả QR payload và `gatewayDeadline` cho frontend.

### 8.7. Callback thanh toán (Sprint 2) – T1

`POST /api/payment-callbacks/simulator` (công khai qua gateway, xác thực bằng chữ ký §12.4):

1. Kiểm tra chữ ký, timestamp (lệch tối đa 5 phút), `paymentId`, `amount` khớp. Sai → `400`/`401`, ghi log.
2. `[T1: insert PaymentTransaction(CALLBACK, gatewayEventId) — trùng unique → trả 200 ngay (callback lặp) → lock TripInventory FOR SHARE → lock Booking FOR UPDATE → lock Payment → cập nhật Payment theo kết quả (SUCCEEDED/FAILED/EXPIRED, paidAt, callbackReceivedAt) → nếu SUCCEEDED: điều kiện §7.4 đạt → xác nhận đơn; không đạt → Refund(PENDING) theo §7.5]`
3. Commit rồi trả `200`. Lỗi → `5xx` để simulator gửi lại.

### 8.8. Job hết hạn (Sprint 2) – T2

Chạy mỗi 30 giây (Designer call; tính đúng sai không phụ thuộc chu kỳ):

`[T2 cho từng đơn, tối đa 100 đơn mỗi lượt: lock TripInventory FOR SHARE → lock Booking FOR UPDATE SKIP LOCKED WHERE status=PENDING_PAYMENT AND expires_at ≤ now → Booking → EXPIRED → InventoryHold → EXPIRED → các ghế còn trỏ tới lượt giữ này: HELD → AVAILABLE → lịch sử]`

Lượt giữ chưa thành đơn đã quá hạn được dọn theo cùng cách (`ACTIVE → EXPIRED`, ghế về `AVAILABLE`).

### 8.9. Khách huỷ vé (Sprint 3) – UCBus04

- `GET /api/bookings/{bookingId}/cancellation-quote` → `{cancellable, refundPercent, refundAmount, reasonIfNot}`.
- `POST /api/bookings/{bookingId}/cancellation`:
  `[T: lock TripInventory FOR SHARE → lock Booking FOR UPDATE → đã CANCELLED → trả kết quả cũ → kiểm tra CONFIRMED, trước giờ khởi hành, tính lại số tiền → Booking → CANCELLED, Cancellation(CUSTOMER_REQUEST), ghế SOLD → AVAILABLE, Refund(PENDING, CUSTOMER_CANCELLATION) nếu > 0, lịch sử]`

### 8.10. Refund worker (Sprint 2–3) – T3

Chạy mỗi 30 giây:

1. Nhận việc: `UPDATE Refund SET lease_until = now + 60s WHERE status = PENDING AND next_attempt_at ≤ now AND (lease_until IS NULL OR lease_until < now)`, lần lượt từng dòng một, tối đa 20 dòng mỗi lượt chạy.
2. Gọi simulator `POST /simulator/refunds` với `Idempotency-Key: refundId`, `gatewayTransactionRef`, `amount`.
3. `[T3: insert RefundTransaction → thành công hoặc "đã hoàn trước đó" → Refund SUCCEEDED, completedAt → timeout, lỗi kết nối hoặc 5xx → attemptCount + 1, nextAttemptAt theo backoff, lastError → hết số lần → MANUAL_REVIEW]`. Simulator từ chối (4xx) → `MANUAL_REVIEW` ngay, vì gửi lại không đổi kết quả.
4. Timeout không rõ kết quả: lần thử sau gửi lại cùng key; simulator trả kết quả đã có.

Backoff (Open, mặc định): 5 lần, cách nhau 1, 2, 4, 8 phút.

`Refund` ở `MANUAL_REVIEW` không được bỏ quên (anti-goal §1.4): admin và nhân viên hỗ trợ xem danh sách qua `GET /api/admin/refunds?status=MANUAL_REVIEW` và thử lại bằng `POST /api/admin/refunds/{refundId}/retry`, đưa lệnh về `PENDING` với cùng `refundId` (cùng khoá idempotency). Làm ở Sprint 3 (Designer call).

### 8.11. Huỷ chuyến (Sprint 3) – UCBus05

```mermaid
sequenceDiagram
    autonumber
    actor P as ProviderStaff (MANAGER)
    participant GW as api-gateway
    participant T as transport-service
    participant TDB as transport_db
    participant B as booking-service
    participant BDB as booking_db
    participant RW as Refund worker
    participant PG as payment-gateway-simulator

    P->>GW: POST /api/trips/{tripId}/cancellation {reason}
    GW->>T: forward (JWT, X-Request-Id)
    T->>T: kiểm tra ProviderStaff MANAGER của nhà xe sở hữu chuyến, trước giờ khởi hành
    rect rgb(235,245,255)
    note over T,TDB: T-1
    T->>TDB: UPDATE Trip SET status=CANCELLING WHERE id=? AND status IN (DRAFT, ON_SALE, SALE_CLOSED)
    T->>TDB: insert TripCancellationRequest(PENDING, unique tripId, nextRetryAt=now+30s)
    end
    T-->>P: 202 {tripId, status: CANCELLING, cancellationId}
    T->>B: POST /internal/trips/{tripId}/cancellation (X-Internal-Token)
    rect rgb(235,255,235)
    note over B,BDB: B-1 (một chuyến, một transaction)
    B->>BDB: lock/insert TripInventory FOR UPDATE; CANCELLED → trả tóm tắt cũ
    B->>BDB: kiểm tra providerId; TripInventory → CANCELLED
    B->>BDB: đơn PENDING_PAYMENT → CANCELLED, lượt giữ RELEASED, ghế AVAILABLE
    B->>BDB: đơn CONFIRMED → CANCELLED, ghế AVAILABLE, Refund(PENDING, TRIP_CANCELLED)
    B->>BDB: lượt giữ ACTIVE chưa thành đơn → RELEASED; lưu cancellationSummary
    end
    B-->>T: 200 {summary, replayed}
    rect rgb(235,245,255)
    note over T,TDB: T-2
    T->>TDB: request → SUCCEEDED; Trip CANCELLING → CANCELLED
    end
    alt timeout / 5xx / lỗi kết nối
        T->>TDB: attemptCount+1, nextRetryAt, lastError
        loop Retry job (lease)
            T->>B: gửi lại cùng cancellationId
            B-->>T: 200 {replayed: true}
        end
    else 4xx (lỗi nghiệp vụ / cấu hình)
        T->>TDB: request → MANUAL_REVIEW (Trip vẫn CANCELLING)
    end
    loop Refund worker
        RW->>PG: refund (Idempotency-Key = refundId)
        RW->>BDB: RefundTransaction, Refund SUCCEEDED / backoff / MANUAL_REVIEW
    end
```

Request thread thực hiện lần gọi đầu ngay sau T-1; `nextRetryAt = now + 30s` nên retry job không gọi trùng trong lúc đó. Retry job chạy mỗi 30 giây, nhận việc bằng lease giống Refund worker, backoff 30s, 1, 2, 5, 10 phút rồi mỗi 15 phút, tối đa 12 lần (PC8); hết lần → `MANUAL_REVIEW`, Admin thử lại qua `POST /api/admin/trip-cancellations/{cancellationId}/retry` (Transport).

Một chuyến xe khách có tối đa khoảng 45 ghế, nên B-1 ghi vài trăm dòng và chạy trong một transaction (giữ tính nguyên tử). Chia lô chỉ cần cho chuyến rất lớn (Deferred).

---

## 9. Transaction và khoá

### 9.1. Thứ tự khoá trong booking-service – Accepted (PC5)

> `TripInventory` → `Booking` (id tăng dần) → `InventoryHold` → `TripSeat` (id tăng dần) → `Voucher` → `Payment` → `Refund`

Mọi luồng khoá theo đúng thứ tự này để tránh deadlock. Mọi thay đổi `Payment` của một đơn phải giữ khoá `Booking` trước.

| Luồng | `TripInventory` | Ghi chú |
|---|---|---|
| Giữ ghế, tạo đơn, tạo lượt thanh toán, callback (T1), job hết hạn (T2), khách huỷ | `FOR SHARE` | Không chặn lẫn nhau |
| Huỷ chuyến (B-1), đóng/mở bán | `FOR UPDATE` | Chờ các thao tác đang chạy xong, chặn thao tác mới tới khi commit |
| Khởi tạo kho | insert | Unique `tripId` |

Isolation mặc định `READ COMMITTED` của PostgreSQL, kết hợp khoá tường minh và câu lệnh cập nhật có điều kiện (`WHERE status = ...`). Không dùng mẫu "đọc trạng thái trong Java rồi ghi".

### 9.2. Các tình huống đồng thời đã được phân tích

| Tình huống | Kết quả |
|---|---|
| Hai khách giữ cùng ghế | Câu lệnh có điều kiện trên `TripSeat`: một bên thành công, bên kia `409 SEAT_UNAVAILABLE` |
| Giữ ghế và huỷ chuyến cùng lúc | Giữ ghế commit trước → B-1 nhả lượt giữ đó; B-1 commit trước → giữ ghế `409 TRIP_NOT_ON_SALE` |
| Lượt giữ hết hạn đúng lúc huỷ chuyến | Tuần tự qua khoá `Booking`; bên đến sau thấy trạng thái cuối và bỏ qua |
| Callback thành công trong lúc huỷ chuyến | T1 chờ B-1 → đơn `CANCELLED` → hoàn 100% `TRIP_CANCELLED`; hoặc T1 xác nhận trước → B-1 hoàn 100%. Unique `Refund.paymentId` → đúng một lệnh hoàn |
| Khách bắt đầu thanh toán đúng lúc huỷ chuyến | Lượt thanh toán có thể được tạo trước khi B-1 chạy; tiền về sau đó → hoàn 100% |
| Callback trong lúc job hết hạn chạy | Tuần tự qua khoá `Booking`; quá hạn thì T1 vào nhánh hoàn tiền dù job chưa chạy |
| Callback thành công lặp | Unique `PaymentTransaction.gatewayEventId` + cập nhật có điều kiện |
| Hai lượt thanh toán của một đơn cùng thành công | Lượt đầu xác nhận, lượt sau `DUPLICATE_PAYMENT` |

### 9.3. transport-service

- T-1, T-2 (§8.11), mở/đóng bán: chỉ đổi `TripStatus` bằng câu lệnh có điều kiện **sau** khi Booking trả thành công (trừ `CANCELLING`, đổi trước khi gọi).
- Không giữ transaction trong lúc gọi HTTP.

---

## 10. Idempotency

| Thao tác | Khoá | Cơ chế | Lần lặp nhận được |
|---|---|---|---|
| Khởi tạo kho | `tripId` | Unique `TripInventory.tripId` | Kết quả cũ; `409` nếu đã huỷ |
| Đóng/mở bán | `tripId` + trạng thái đích | Cập nhật có điều kiện | Trạng thái hiện tại |
| Giữ ghế | — | Một lượt `ACTIVE` mỗi `(userId, tripId)` | Lượt mới thay lượt cũ |
| Tạo đơn | `(userId, Idempotency-Key)` | Unique | Đơn đã tạo |
| Tạo lượt thanh toán | `paymentId` gửi sang cổng | Một `PENDING` mỗi đơn; key ở simulator | Lượt đang chờ |
| Callback | `gatewayEventId` | Unique `PaymentTransaction` | `200`, không thay đổi |
| Hoàn tiền | `paymentId` / `refundId` | Unique `Refund.paymentId`; `Idempotency-Key: refundId` ở simulator; cập nhật có điều kiện | Không hoàn lần hai |
| Khách huỷ | `bookingId` | Khoá `Booking` + trạng thái | Kết quả cũ |
| Huỷ chuyến (Transport) | `tripId` | Unique `TripCancellationRequest.tripId` + cập nhật có điều kiện | `202` cùng `cancellationId` |
| Huỷ chuyến (Booking) | `tripId` | `TripInventory FOR UPDATE`, lưu `cancellationSummary` | `200 replayed=true` |

`X-Request-Id` chỉ dùng để truy vết log theo từng lần gọi, không bao giờ là khoá idempotency.

---

## 11. API

Đường dẫn theo resource, chưa versioning, lỗi theo Problem Details của Backend Base §8. Danh sách là contract định hướng; tên trường cụ thể chốt khi lập plan cho từng Sprint.

### 11.1. Public (qua api-gateway)

| Method | Path | Service | Vai trò | Sprint |
|---|---|---|---|---|
| GET | `/api/trips/search` (tham số: §8.2) | transport | công khai | 1 |
| GET | `/api/trips/{tripId}` | transport | công khai | 1 |
| GET | `/api/stops/suggestions` | transport | công khai | 1 |
| CRUD | `/api/providers/**`, `/api/vehicles/**`, `/api/routes/**`, `/api/trips/**` (quản lý) | transport | provider, admin | 2 |
| POST | `/api/providers/me/seat-layouts/custom` (sơ đồ tự tạo, tối đa 16 hàng × 6 cột) | transport | provider | 2 |
| PUT | `/api/providers/me/seat-layouts/{layoutId}/seat-name` (khoá khi có chuyến đang bán) | transport | provider | 2 |
| GET | `/api/providers/me/overview` (số chuyến chưa khởi hành, tuyến, xe) | transport | provider | 2 |
| POST | `/api/trips/{tripId}/opening`, `/api/trips/{tripId}/sale-state` | transport | provider | 2 |
| GET | `/api/users?query&role&status`, `/api/users/{userId}`, `/api/users/{userId}/audit-log` | identity | admin | 2 |
| POST | `/api/users/{userId}/lock`, `/api/users/{userId}/unlock` | identity | admin | 2 |
| PUT, DELETE | `/api/users/{userId}/roles/{role}` | identity | admin | 2 |
| GET | `/api/trips/{tripId}/seats` | booking | công khai | 3 |
| POST | `/api/holds` | booking | customer | 3 |
| DELETE | `/api/holds/{holdId}` | booking | customer (chủ lượt giữ) | 3 |
| POST | `/api/bookings` (`Idempotency-Key`) | booking | customer | 3 |
| GET | `/api/bookings?group=UPCOMING\|PAST\|ENDED&page&size` (sắp đi, đã đi theo giờ trả khách, đã huỷ hoặc hết hạn), `/api/bookings/{bookingId}` | booking | customer (chủ đơn) | 3 |
| POST | `/api/bookings/{bookingId}/payments` | booking | customer (chủ đơn) | 3 |
| POST | `/api/payment-callbacks/simulator` | booking | chữ ký simulator | 3 |
| GET | `/api/bookings/{bookingId}/cancellation-quote` | booking | customer | 4 |
| POST | `/api/bookings/{bookingId}/cancellation` | booking | customer | 4 |
| POST | `/api/trips/{tripId}/cancellation` | transport | provider (`MANAGER`) | 4 |
| POST | `/api/admin/trip-cancellations/{cancellationId}/retry` | transport | admin | 4 |
| GET | `/api/admin/refunds?status=MANUAL_REVIEW` | booking | admin, supporter | 4 |
| POST | `/api/admin/refunds/{refundId}/retry` | booking | admin, supporter | 4 |
| — | `/api/simulator/**` | simulator | chỉ local | 3 |

### 11.2. Internal (không có route ở gateway) – Accepted (PC9)

| Method | Path | Gọi từ | Ghi chú |
|---|---|---|---|
| PUT | `/internal/trips/{tripId}/inventory` | transport | Body: `providerId`, `departureTime`, `seats[] {seatId, seatCode, deck, rowNo, colNo, seatClassId, seatClassName, price}`, `routeStops[] {stopId, name, stopSeq, isPickup, isDropoff}`, `cancellationPolicy[] {hoursBeforeDeparture, refundPercent}` |
| PATCH | `/internal/trips/{tripId}/inventory/sale-state` | transport | Body: `{providerId, status: OPEN \| SALE_CLOSED}`; Booking đối chiếu `providerId` với `TripInventory` (ADR-002 §18) |
| POST | `/internal/inventory/availability/batch` | transport | Body: `{tripIds[]}` (≤ 200). Response: `[{tripId, availableSeats \| null, status}]` |
| GET | `/internal/providers/{providerId}/trips/{tripId}/bookings` | transport | Đơn và hành khách của một chuyến cho nhà xe (task 32); Booking đối chiếu `providerId` với `TripInventory` |
| POST | `/internal/trips/{tripId}/cancellation` | transport | Body: `cancellationId`, `providerId`, `reason` (≤ 500 ký tự), `requestedBy`, `requestedAt`. Response 200: `tripId`, `cancellationId`, `inventoryStatus`, `cancelledConfirmedCount`, `cancelledPendingCount`, `refundsCreatedCount`, `processedAt`, `replayed` |

Phân loại lỗi khi Transport gọi Booking: `400`, `401`, `403`, `404`, `409` → không thử lại (lỗi nghiệp vụ hoặc cấu hình); timeout, lỗi kết nối, `5xx` → thử lại.

### 11.3. Simulator

| Method | Path | Ghi chú |
|---|---|---|
| POST | `/simulator/payments` | Key = `paymentId`; trả `gatewayTransactionRef`, QR payload; từ chối sau `deadline` |
| POST | `/api/simulator/payments/{gatewayTransactionRef}/result` | Trang ngân hàng mô phỏng chọn kết quả (`SUCCEEDED`, `FAILED`, `EXPIRED`); tuỳ chọn `delaySeconds`, `duplicateCallbacks` để demo |
| GET | `/api/simulator/payments/{gatewayTransactionRef}` | Số tiền, nội dung, trạng thái cho trang ngân hàng mô phỏng |
| POST | `/simulator/refunds` | `Idempotency-Key` bắt buộc; cùng key trả kết quả cũ. Lỗi: `PAYMENT_NOT_FOUND` (404), `PAYMENT_NOT_PAID`, `PAYMENT_ALREADY_REFUNDED` (409), `REFUND_TOO_LARGE` (422) |

Simulator tự gửi callback `EXPIRED` khi quá `deadline` mà chưa có kết quả, ký mọi callback, lưu trạng thái trong bộ nhớ (mất khi khởi động lại – chấp nhận ở local).

### 11.4. Mã lỗi nghiệp vụ mới (Designer call, chốt khi lập plan)

| Code | HTTP | Khi |
|---|---|---|
| `TRIP_NOT_ON_SALE` | 409 | Kho không `OPEN`, quá mốc 30 phút |
| `SEAT_UNAVAILABLE` | 409 | Ghế đã bị giữ/bán (kèm danh sách ghế) |
| `TOO_MANY_PASSENGERS` | 422 | > 5 khách |
| `BOOKING_PENDING` | 409 | Khách đã có đơn chờ thanh toán cho chuyến (kèm `bookingId`); cũng trả khi đổi hoặc nhả ghế của đơn |
| `HOLD_EXPIRED` | 409 | Lượt giữ quá hạn, không còn `ACTIVE`, hoặc đã qua hạn trả tiền (`expiresAt − payment-deadline-margin`) |
| `BOOKING_EXPIRED` | 409 | Đơn đã hết hạn |
| `BOOKING_NOT_PAYABLE` | 409 | Đơn không ở `PENDING_PAYMENT` |
| `BOOKING_NOT_FOUND` | 404 | Không có đơn, hoặc đơn của người khác |
| `PAYMENT_GATEWAY_UNAVAILABLE` | 503 | Cổng thanh toán không phản hồi; lượt vẫn `PENDING`, gọi lại dùng đúng lượt đó |
| `CANCELLATION_NOT_ALLOWED` | 409 | Quá hạn huỷ, đơn không `CONFIRMED` |
| `TRIP_NOT_CANCELLABLE` | 409 | Chuyến đã khởi hành, đã huỷ |
| `TRIP_INVENTORY_CANCELLED` | 409 | Khởi tạo/mở bán chuyến đã huỷ |
| `PROVIDER_MISMATCH` | 409 | `providerId` không khớp `TripInventory` |
| `INVALID_CALLBACK_SIGNATURE` | 401 | Chữ ký callback sai hoặc hết hạn |
| `CALLBACK_MISMATCH` | 400 | Callback đúng chữ ký nhưng không khớp lượt thanh toán (id, số tiền, mã giao dịch) |

Đã có lượt thanh toán `PENDING` thì `POST /api/bookings/{id}/payments` trả lại đúng lượt đó (`200`, §10), không báo lỗi.

---

## 12. Bảo mật

### 12.1. Xác thực người dùng – Accepted

- identity-service ký access token bằng **RS256**, công bố khoá công khai tại `GET /api/auth/jwks` (hoặc `/.well-known/jwks.json`); transport-service và booking-service cấu hình Spring Security resource server, tự xác minh token. Base triển khai cùng đăng nhập.
- Claim tối thiểu: `sub` (`userId`), `roles`. Không tin `userId` hay vai trò do client gửi trong body/header.

### 12.2. Phân quyền

| Kiểm tra | Nơi | Trạng thái |
|---|---|---|
| Khách chỉ xem, thanh toán, huỷ đơn của mình (`Booking.userId = sub`) | booking | Accepted |
| Nhà xe chỉ thao tác dữ liệu của nhà xe mình (`ProviderStaff`) | transport | Accepted (PC10) |
| Chỉ `MANAGER` huỷ chuyến | transport | Open (mặc định) |
| Nhà xe xem đơn và hành khách theo chuyến (task 32) | transport kiểm tra `ProviderStaff`, rồi gọi `GET /internal/providers/{providerId}/trips/{tripId}/bookings` của booking | Accepted |

### 12.3. Gọi nội bộ – Accepted (PC9)

- `/internal/**` không có route ở gateway.
- Mỗi service gọi có một secret riêng (`TRANSPORT_INTERNAL_TOKEN`), gửi trong header `X-Internal-Token`; Booking so sánh bằng phép so sánh thời gian hằng. Secret chỉ lấy từ biến môi trường, không có giá trị mặc định trong repo.
- Booking đối chiếu `providerId` trong yêu cầu với `TripInventory.providerId`.

### 12.4. Vai trò nhà xe – Accepted

Vai trò nằm ở identity-service; nhà xe và `ProviderStaff` nằm ở transport-service. Hai bên nối với nhau theo hai bước:

1. Người dùng đăng ký tài khoản thường ở identity, rồi nộp hồ sơ nhà xe ở transport (task 15). Người nộp được ghi nhận là `ProviderStaff` vị trí `MANAGER` khi hồ sơ được duyệt.
2. Khi Admin duyệt, transport gọi identity `POST /internal/users/{userId}/roles` để cấp vai trò `provider`. Thêm nhân viên theo email: transport gọi identity `GET /internal/users/lookup?email=` để lấy `userId`, rồi cấp vai trò. Xoá nhân viên hoặc tạm ngừng nhà xe thì gỡ vai trò qua `DELETE /internal/users/{userId}/roles/provider`.
3. Vai trò mới có hiệu lực từ lần đăng nhập hoặc làm mới token kế tiếp. Quyền trên dữ liệu của một nhà xe cụ thể luôn được transport kiểm tra qua `ProviderStaff`, không chỉ dựa vào vai trò trong token.
4. Các API nội bộ của identity dùng cùng cơ chế secret của §12.3 (secret riêng cho transport khi gọi identity), không có route ở gateway. Thao tác cấp/gỡ vai trò idempotent.

Thực hiện ở Sprint 1 (task 15), sau khi Base có vai trò trong identity.

### 12.5. Callback simulator

`X-Simulator-Signature = HMAC-SHA256(secret, timestamp + "." + body)`, `X-Simulator-Timestamp`; lệch > 5 phút bị từ chối. Secret `PAYMENT_SIMULATOR_SECRET` từ biến môi trường.

### 12.6. Quản lý tài khoản – Accepted

Quản trị viên tìm, khoá/mở khoá tài khoản và gán vai trò ở identity-service (task 21).

- Chỉ gán/gỡ được `admin` và `supporter`; `provider` và `driver` chỉ đến từ luồng duyệt hồ sơ (§12.4). Vai trò khác → `422 ROLE_NOT_GRANTABLE`. Gỡ vai trò cuối cùng thì tài khoản được giữ vai trò `customer`.
- Không tự thao tác lên chính mình → `409 CANNOT_CHANGE_OWN_ACCOUNT`.
- Mỗi thao tác khoá `FOR UPDATE` cả người thao tác và người bị thao tác theo thứ tự id. Người thao tác phải còn `ACTIVE` và còn vai trò `admin` trong database, nếu không → `403 FORBIDDEN`. Nhờ vậy luôn còn ít nhất một quản trị viên, kể cả khi hai người khoá nhau cùng lúc.
- Khoá cần lý do (1–500 ký tự) và thu hồi mọi refresh token. Access token đã phát còn dùng được tối đa 15 phút, vì các service tự xác minh token; vai trò vừa gỡ cũng còn hiệu lực ở các service khác trong thời gian đó. Chuyến đang bán của nhà xe bị khoá vẫn bán bình thường.
- `user_audit_log` ghi trong cùng transaction với thay đổi, chỉ thêm. Gọi lặp (khoá người đã khoá, gán vai trò đã có) trả `200`, không ghi nhật ký.

---

## 13. Cấu hình

| Thuộc tính | Mặc định | Ghi chú |
|---|---|---|
| `booking.hold-duration` | `10m` | Accepted |
| `booking.payment-deadline-margin` | `1m` | Accepted. Phải nhỏ hơn `hold-duration`, nếu không service dừng khi khởi động. Biến `BOOKING_PAYMENT_DEADLINE_MARGIN` |
| `booking.sale-cutoff-before-departure` | `30m` | Accepted (PC13) |
| `booking.max-passengers-per-booking` | `5` | Accepted |
| `booking.expiry-job.interval` | `30s` | Designer call |
| `booking.refund.backoff` (số lần thử = số khoảng chờ + 1) | `1m,2m,4m,8m` | Open |
| `transport.trip-cancellation.max-attempts`, `.backoff` | `12`, `30s,1m,2m,5m,10m,15m…` | Accepted (PC8) |
| `transport.booking-client.timeout` | `2s` (tìm chuyến), `8s` (huỷ chuyến, khởi tạo kho, đóng/mở bán) | Designer call |
| `TRANSPORT_INTERNAL_TOKEN`, `PAYMENT_SIMULATOR_SECRET`, `TRANSPORT_DB_PASSWORD`, `BOOKING_DB_PASSWORD` | không có | Biến môi trường, ghi trong `.env.example` |
| `BOOKING_SERVICE_URL`, `PAYMENT_SIMULATOR_URL`, `IDENTITY_JWKS_URL` | `http://localhost:8083`, `:8090`, `:8081/api/auth/jwks` | |

---

## 14. Phân bổ theo Sprint

| Sprint | Task | Phần thiết kế |
|---|---|---|
| Base | 9–12 | identity: đăng ký, đăng nhập, RS256/JWKS, vai trò. transport-service khung + danh mục tối thiểu + seed; booking-service khung + `TripInventory`, `TripSeat`, API khởi tạo kho và số ghế trống theo lô; tìm chuyến; gợi ý khi nhập |
| 1 | 15–21 | Nhà xe đăng ký/duyệt; xe, sơ đồ ghế, tuyến, chuyến, giá; mở/đóng bán; lọc, sắp xếp, so sánh chuyến; kiểm thử quyền và trùng lịch; quản lý tài khoản (§12.6). Mỗi nhà xe được tạo kèm một chính sách huỷ mặc định để mở bán được (Designer call); màn hình cấu hình chính sách làm ở Sprint 3 (task 31), chỉ áp dụng cho chuyến mở bán sau đó |
| 2 | 23–29 | Sơ đồ ghế, giữ ghế, tạo đơn, simulator, thanh toán, callback, job hết hạn, Refund worker (cho tiền về muộn/trùng), mã vé, lịch sử |
| 3 | 31–35 | Khách huỷ vé + chính sách; nhà xe xem đơn và cập nhật trạng thái chuyến; huỷ chuyến (UCBus05); thông báo; xử lý lệnh hoàn `MANUAL_REVIEW`. Trang vận hành (task 34) theo thiết kế riêng |

Implementation Plan được lập riêng cho từng Sprint, sau khi tài liệu này được duyệt. Task 15 (đăng ký và duyệt nhà xe, §12.4) triển khai theo `provider-onboarding-implementation-plan.md`; task 16–17 (tuyến, điểm đón/trả, hạng ghế, loại xe, sơ đồ ghế, xe) theo `provider-catalog-implementation-plan.md`; task 18 (chuyến, lịch chạy, giá vé, mở/đóng bán) theo `trip-management-implementation-plan.md`; task 19–21 (lọc và so sánh chuyến, kiểm thử, quản lý tài khoản) theo `sprint-1-day-4-implementation-plan.md`.

### 14.1. Kiểm thử trọng tâm

- Testcontainers PostgreSQL cho mọi luồng ở booking-service; không mock database.
- Test đồng thời: hai khách cùng ghế; giữ ghế và huỷ chuyến; callback và job hết hạn; callback và huỷ chuyến; callback lặp; hai lượt thanh toán cùng thành công.
- Test idempotency: tạo đơn lặp, khởi tạo kho lặp, huỷ chuyến lặp, khởi tạo sau khi đã huỷ (tombstone).
- Test hoàn tiền: simulator timeout, mất phản hồi, khởi động lại worker; không có lệnh hoàn thứ hai.
- Test thời gian dùng `Clock` có thể điều khiển, không `sleep` (Designer call).
- Simulator có chế độ trễ và gửi lặp callback để demo task 28.

---

## 15. Quyết định đã xác nhận sau review

| # | Nội dung | Trạng thái |
|---|---|---|
| T1 | Chốt cấu hình bán khi mở bán (§7.1), kèm entity `CancellationPolicy` ở Transport | Accepted |
| T2 | Nhà xe xem đơn theo chuyến qua Transport và API nội bộ của Booking (§12.2) | Accepted |
| T3 | Vai trò `provider` cấp qua API nội bộ của identity khi nhà xe được duyệt (§12.4) | Accepted |
| T4 | Trang vận hành và báo cáo (task 34) thiết kế riêng khi lập kế hoạch Sprint 3 | Accepted |

### 15.1. Open (dùng mặc định cho tới khi có quyết định)

- Số lần thử hoàn tiền và backoff (§13).
- Vị trí `ProviderStaff` nào được huỷ chuyến (mặc định `MANAGER`).

---

## 16. Cập nhật tài liệu liên quan

| Tài liệu | Cập nhật |
|---|---|
| ADR-002 | Cập nhật kèm tài liệu này (§3.3, §4.2, §7, §8, §9, thêm Late Payment, Lifecycle, Locking, Internal Auth, Trip Status, MVP Scope, User Authentication) |
| Coach Booking Use Cases | UCBus02 (10 phút, MVP chỉ QR, mã giảm giá để sau), UCBus03 (hạn cổng −1 phút, nhánh tiền về muộn/trùng, "Hết hạn" thay "Huỷ đơn"), UCBus04 (chính sách chỉ khi khách huỷ), thêm UCBus05 |
| ERD (cần làm khi lập plan Base) | `Trip`: bỏ `is_open_for_sale`, `status: TripStatus`; bỏ `TripSeat.hold_expires_at`, thêm `inventory_hold_id`; thêm `TripInventory`, `InventoryHold`, `Cancellation`, `PaymentTransaction`, `Refund`, `RefundTransaction`, `TripCancellationRequest`, `CancellationPolicy`; bỏ cách gộp `Payment.payment_type = PAYMENT \| REFUND`; `Voucher.reserved_count`; `Booking` thêm `provider_id`, `expires_at`, bản chụp; ghi rõ bảng nào thuộc service nào |
| Product Definition §2.10 | Voucher: "giữ lượt từ lúc tạo đơn, chỉ ghi nhận khi đã thanh toán" (khi làm tính năng Voucher) |

---

**End of Coach Booking Design v1.0**
