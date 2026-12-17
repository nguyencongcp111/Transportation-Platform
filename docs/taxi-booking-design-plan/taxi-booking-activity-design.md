# Taxi – Thiết kế sơ đồ hoạt động (UCTaxi01–04)

**Trạng thái:** Accepted – chủ dự án duyệt ngày 2026-12-17 (gồm các đề xuất)
**Ngày:** 2026-12-17
**Liên quan:** [Phase 0 – §2.5 Taxi](../product/transportation-platform-phase-0-product-definition.md),
[Ý tưởng sơ bộ – Phân hệ tài xế](../product/TransportationPlatform%20-%20Ý%20tưởng%20sơ%20bộ.txt),
[`DemoOverallDiagram.drawio.xml`](../diagrams/DemoOverallDiagram.drawio.xml),
[`DemoUseCaseHoatDong_DatXeKhach.drawio.xml`](../diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml) (bộ sơ đồ mẫu về cách vẽ)

## 1. Mục đích

Chốt luồng nghiệp vụ của 4 use case taxi bằng sơ đồ hoạt động, trước khi viết thiết kế chi tiết và kế hoạch
sprint cho taxi (giống cách đã làm với xe khách). Tài liệu này ghi lại các quyết định để bước thiết kế sau
không phải dựa vào hội thoại.

## 2. Phạm vi

| Mã | Use case | Điều kiện |
|---|---|---|
| UCTaxi01 | Khách hàng đặt xe taxi | Đã đăng nhập |
| UCTaxi02 | Khách hàng huỷ chuyến | Chưa có tài xế nhận, hoặc tài xế chưa đến điểm đón |
| UCTaxi03 | Tài xế huỷ chuyến | Tài xế chưa đến điểm đón |
| UCTaxi04 | Thanh toán | Tài xế đã xác nhận đến điểm trả |

**Ngoài phạm vi:** mã giảm giá cho taxi, phí huỷ, phạt tài xế, đánh giá sau chuyến (chỉ là bước "mời đánh
giá"), báo sự cố, đối soát với hãng taxi đối tác, đo quãng đường thực tế bằng GPS. Tài xế của hãng đối tác và tài
xế của nền tảng đi chung một luồng (Phase 0 §2.5).

## 3. Trạng thái cuốc xe

```
Đang tìm tài xế ──(tài xế nhận)──► Đã có tài xế ──(Đã đến điểm đón)──► Đã đến điểm đón
      ▲   │                            │                                    │ (Đã đón khách)
      │   │ (5 phút không ai nhận)     │ (tài xế huỷ)                       ▼
      │   ▼                            │                                 Đang chở
      │ Không tìm được tài xế          │                                    │ (Đã đến điểm trả)
      └────────────────────────────────┘                                    ▼
                                                                      Chờ thanh toán ──► Hoàn thành
Khách huỷ (từ Đang tìm tài xế hoặc Đã có tài xế) ──► Đã huỷ
```

## 4. Quyết định

Cột **Nguồn**: *Chủ dự án* = đã chọn trong hội thoại; *Đề xuất* = đề xuất của người thiết kế, được duyệt cùng
tài liệu này.

### 4.1 UCTaxi01 – Đặt xe

| # | Quyết định | Nguồn |
|---|---|---|
| T1 | Gửi cuốc cho **mọi tài xế phù hợp cùng lúc; ai bấm nhận trước thì được**. Hệ thống khoá để chỉ một người thắng; người đến sau thấy "Cuốc đã có người nhận". Không có bước từ chối riêng (tài xế chỉ bỏ qua) | Chủ dự án |
| T2 | Tài xế phù hợp: đang bật "sẵn sàng", có xe đúng loại khách chọn, trong **bán kính 3 km** quanh điểm đón | Đề xuất |
| T3 | Khách nhập điểm đón, điểm đến; hệ thống tính quãng đường qua dịch vụ bản đồ và hiện giá theo từng loại xe = đơn giá/km (admin cấu hình) × số km | Đề xuất |
| T4 | **Giá chốt khi đặt**, không đổi theo đường đi thực tế | Đề xuất |
| T5 | **5 phút** không có tài xế nhận → hệ thống tự huỷ, báo khách "không tìm được tài xế" | Đề xuất |
| T6 | Khi có tài xế: khách thấy tên tài xế, xe, biển số và vị trí tài xế đang tới | Đề xuất |
| T7 | Tài xế lần lượt bấm **Đã đến điểm đón** (bước mới, là mốc của điều kiện huỷ) → **Đã đón khách** → **Đã đến điểm trả** (sang UCTaxi04) | Đề xuất |
| T8 | Sơ đồ UCTaxi01 vẽ cả đoạn từ lúc đặt đến khi tới điểm trả, vì không có use case "theo dõi chuyến" riêng và các điều kiện huỷ, thanh toán đều dựa vào các mốc này | Đề xuất |

### 4.2 UCTaxi02 – Khách huỷ

| # | Quyết định | Nguồn |
|---|---|---|
| T9 | Huỷ được khi cuốc **Đang tìm tài xế** hoặc **Đã có tài xế** (tài xế chưa bấm "Đã đến điểm đón") | Chủ dự án |
| T10 | Khách xác nhận huỷ → hệ thống khoá cuốc và kiểm tra lại trạng thái (tài xế có thể vừa nhận hoặc vừa bấm đã đến) → huỷ, ngừng gửi cuốc hoặc báo tài xế | Đề xuất |
| T11 | **Không thu phí huỷ** ở bản đầu (khách chưa trả trước); chỉ ghi lý do | Đề xuất |

### 4.3 UCTaxi03 – Tài xế huỷ

| # | Quyết định | Nguồn |
|---|---|---|
| T12 | Huỷ được khi đã nhận cuốc và chưa bấm "Đã đến điểm đón"; tài xế phải chọn lý do | Chủ dự án (điều kiện) / Đề xuất (lý do) |
| T13 | Cuốc **quay lại Đang tìm tài xế**, không gửi lại cho tài xế vừa huỷ; hạn 5 phút tính lại từ đầu; khách được báo "đang tìm tài xế mới" | Chủ dự án |
| T14 | Hệ thống đếm số lần huỷ của tài xế để admin theo dõi; bản đầu chưa phạt | Đề xuất |

### 4.4 UCTaxi04 – Thanh toán

| # | Quyết định | Nguồn |
|---|---|---|
| T15 | Hai phương thức: **QR** (qua cổng thanh toán giả lập) hoặc **tiền mặt**, khách chọn ở bước thanh toán; số tiền là giá đã chốt (T4) | Chủ dự án |
| T16 | QR thành công → **Hoàn thành**; thất bại → khách thử lại hoặc đổi sang tiền mặt | Đề xuất |
| T17 | Tiền mặt: tài xế thấy "Thu X đ", bấm **Đã nhận tiền mặt** → **Hoàn thành**. Hoa hồng của nền tảng ghi thành khoản tài xế nợ, trừ dần vào ví | Chủ dự án |
| T18 | Nút "Đã nhận tiền mặt" luôn hiện cho tài xế khi cuốc **Chờ thanh toán**, để kết thúc được chuyến khi khách không mở ứng dụng | Đề xuất |
| T19 | Chỉ một kết quả thanh toán được ghi; nếu QR báo thành công sau khi tài xế đã xác nhận tiền mặt thì khoản QR được hoàn lại. Mỗi kết quả từ cổng chỉ xử lý một lần | Đề xuất |
| T20 | Hoàn thành → ghi thu nhập tài xế (sau hoa hồng), báo cho khách và tài xế, mời khách đánh giá | Đề xuất |

## 5. Cách vẽ (Approaches)

| Cách | Mô tả | Đánh đổi |
|---|---|---|
| **A. draw.io, cùng kiểu bộ xe khách** (đã chọn) | File `docs/diagrams/DemoUseCaseHoatDong_DatTaxi.drawio.xml`, 4 trang UCTaxi01–04; làn Khách hàng, Hệ thống, Tài xế, và Cổng thanh toán (giả lập) ở UCTaxi04; hộp hoạt động bo tròn, hình thoi có nhánh `[có]/[không]`, ghi chú cho quy tắc | Khớp ba sơ đồ draw.io đang có, sửa được bằng draw.io; khó xem thay đổi trên GitHub |
| B. Mermaid / PlantUML trong markdown | Sơ đồ dạng văn bản | Dễ xem diff nhưng lệch kiểu, Mermaid vẽ làn kém |
| C. Cả hai | Hai bản song song | Phải giữ hai bản khớp nhau, không thêm thông tin |

Kèm theo cách A: sửa nhẹ [`DemoOverallDiagram.drawio.xml`](../diagrams/DemoOverallDiagram.drawio.xml) cho khớp:
- trang **Khách hàng**: thêm use case "Huỷ cuốc taxi" ngay dưới "Theo dõi chuyến taxi" (các mục bên dưới dời
  xuống một hàng). "Gọi taxi" đã có sẵn «include» tới "Thanh toán", không cần thêm;
- trang **Tài xế**: đổi "Cập nhật tiến trình chuyến (đã đón, đang chở, hoàn thành)" thành
  "(đã đến điểm đón, đã đón, hoàn thành)".

- trang **Tài xế** (chủ dự án duyệt 2026-12-17, theo T1): "Nhận cuốc xe (tự động / thủ công)" đổi thành
  "Nhận cuốc xe"; bỏ "Từ chối cuốc xe". Chủ dự án có thể đưa lại nhận tự động hoặc từ chối cuốc ở giai đoạn sau.

## 6. Để người vẽ quyết định

Bố cục, vị trí và kích thước các hộp; cách tách nhánh lỗi; câu chữ trong hộp (giữ ngắn, cùng giọng với bộ xe
khách); ghi chú nào đặt cạnh bước nào.
