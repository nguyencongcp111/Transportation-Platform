# Taxi – Thiết kế sơ đồ hoạt động (UCTaxi01–04)

**Trạng thái:** Accepted – chủ dự án duyệt ngày 2026-12-17 (gồm các đề xuất)
**Ngày:** 2026-12-17 · **Cập nhật:** 2026-12-17 – review Taxi Domain, quyết định D1–D15 (§7), chủ dự án duyệt
**Liên quan:** [Phase 0 – §2.5 Taxi](../product/transportation-platform-phase-0-product-definition.md),
[Ý tưởng sơ bộ – Phân hệ tài xế](../product/TransportationPlatform%20-%20Ý%20tưởng%20sơ%20bộ.txt),
[`DemoOverallDiagram.drawio.xml`](../diagrams/DemoOverallDiagram.drawio.xml),
[`DemoUseCaseHoatDong_DatXeKhach.drawio.xml`](../diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml) (bộ sơ đồ mẫu về cách vẽ),
[`task-de-tai-transportation-platform.xlsx`](../product/task-de-tai-transportation-platform.xlsx) (task 45–51, 56),
[`TransportationPlatform-DemoERD.drawio.xml`](../diagrams/TransportationPlatform-DemoERD.drawio.xml)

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
giá"), báo sự cố ngoài trường hợp "Khách không xuất hiện" (D7), lập kỳ đối soát và chi trả (D11), đo quãng đường
thực tế bằng GPS, lưu đường đi của cuốc (D8), hãng đối tác tích hợp qua API (D14, hoãn tới Phase 7), ML trong điều
phối. Tài xế của hãng đối tác và tài xế của nền tảng đi chung một luồng (Phase 0 §2.5).

## 3. Trạng thái

Cập nhật theo D2, D5, D10 (thay sơ đồ cũ có trạng thái Ride "Chờ thanh toán").

**Ride**

```
Đang tìm tài xế ──(tài xế nhận lời mời)──► Đã có tài xế ──(Đã đến điểm đón, ≤ 300 m)──► Đã đến điểm đón
   ▲   │   │                                   │   │                                     │   │
   │   │   └(5 phút / quá 3 lần tài xế huỷ)    │   └(khách huỷ)──► Đã huỷ                 │   └(chờ 5 phút, Khách không
   │   │       ──► Không tìm được tài xế       │                                         │      xuất hiện)──► Đã huỷ
   │   └(khách huỷ)──► Đã huỷ                  │                                         ▼ (Đã đón khách)
   └──────────────(tài xế huỷ)─────────────────┘                                      Đang chở
                                                                                        │ (Đã đến điểm trả)
Hỗ trợ viên huỷ cuốc đang chạy (D15) ──► Đã huỷ                                         ▼
                                                                                    Hoàn thành
```

Kết thúc: **Hoàn thành**, **Đã huỷ** (ghi ai huỷ: khách / hệ thống / nhân viên hỗ trợ, kèm mã lý do),
**Không tìm được tài xế**. Mọi lần chuyển trạng thái được lưu lịch sử.

**Thanh toán của cuốc** (tạo khi Ride Hoàn thành)

```
Chờ thanh toán ──(QR thành công / tài xế xác nhận tiền mặt)──► Đã thanh toán ──► tạo dòng ghi nhận đối soát (D11)
      │ (24 giờ chưa thu)
      ▼
Chưa thu được ──(hỗ trợ viên: xác nhận đã thu tiền mặt)──► Đã thanh toán
      └──────(hỗ trợ viên: ghi nhận không thu được)────────► kết thúc
QR thành công sau khi đã xác nhận tiền mặt → khoản QR được hoàn lại
```

**Tài xế:** Ngoại tuyến ⇄ Sẵn sàng (tài xế tự bật/tắt); Sẵn sàng → Đang có cuốc khi nhận lời mời; Đang có cuốc →
Sẵn sàng khi cuốc Hoàn thành / Đã huỷ / tài xế huỷ (về Ngoại tuyến nếu đã tắt sẵn sàng giữa chuyến).

**Lời mời** (một bản ghi cho mỗi tài xế được mời): Đang chờ → Đã nhận | Đã từ chối | Hết giờ | Thu hồi.

## 4. Quyết định

Cột **Nguồn**: *Chủ dự án* = đã chọn trong hội thoại; *Đề xuất* = đề xuất của người thiết kế, được duyệt cùng
tài liệu này.

### 4.1 UCTaxi01 – Đặt xe

| # | Quyết định | Nguồn |
|---|---|---|
| T1 | Đã thay bởi **D1**. Gửi cuốc cho **mọi tài xế phù hợp cùng lúc; ai bấm nhận trước thì được**. Hệ thống khoá để chỉ một người thắng; người đến sau thấy "Cuốc đã có người nhận". Không có bước từ chối riêng (tài xế chỉ bỏ qua) | Chủ dự án |
| T2 | Tài xế phù hợp: đang bật "sẵn sàng", có xe đúng loại khách chọn, trong **bán kính 3 km** quanh điểm đón | Đề xuất |
| T3 | Công thức thay bởi **D9**. Khách nhập điểm đón, điểm đến; hệ thống tính quãng đường qua dịch vụ bản đồ và hiện giá theo từng loại xe = đơn giá/km (admin cấu hình) × số km | Đề xuất |
| T4 | **Giá chốt khi đặt**, không đổi theo đường đi thực tế | Đề xuất |
| T5 | **5 phút** không có tài xế nhận → hệ thống tự huỷ, báo khách "không tìm được tài xế" | Đề xuất |
| T6 | Khi có tài xế: khách thấy tên tài xế, xe, biển số và vị trí tài xế đang tới | Đề xuất |
| T7 | Bổ sung **D7** (quy tắc 300 m). Tài xế lần lượt bấm **Đã đến điểm đón** (bước mới, là mốc của điều kiện huỷ) → **Đã đón khách** → **Đã đến điểm trả** (sang UCTaxi04) | Đề xuất |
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
| T13 | Bổ sung **D6** (tối đa 3 lần tài xế huỷ). Cuốc **quay lại Đang tìm tài xế**, không gửi lại cho tài xế vừa huỷ; hạn 5 phút tính lại từ đầu; khách được báo "đang tìm tài xế mới" | Chủ dự án |
| T14 | Hệ thống đếm số lần huỷ của tài xế để admin theo dõi; bản đầu chưa phạt | Đề xuất |

### 4.4 UCTaxi04 – Thanh toán

| # | Quyết định | Nguồn |
|---|---|---|
| T15 | Hai phương thức: **QR** (qua cổng thanh toán giả lập) hoặc **tiền mặt**, khách chọn ở bước thanh toán; số tiền là giá đã chốt (T4) | Chủ dự án |
| T16 | Thay bởi **D10**: QR thành công → thanh toán Đã thanh toán (Ride đã Hoàn thành từ trước). QR thành công → **Hoàn thành**; thất bại → khách thử lại hoặc đổi sang tiền mặt | Đề xuất |
| T17 | Thay bởi **D10, D11**: tiền mặt → thanh toán Đã thanh toán; hoa hồng thành dòng ghi nhận, bù trừ khi đối soát theo kỳ. Tiền mặt: tài xế thấy "Thu X đ", bấm **Đã nhận tiền mặt** → **Hoàn thành**. Hoa hồng của nền tảng ghi thành khoản tài xế nợ, trừ dần vào ví | Chủ dự án |
| T18 | Theo **D10**: nút hiện khi thanh toán ở Chờ thanh toán. Nút "Đã nhận tiền mặt" luôn hiện cho tài xế khi cuốc **Chờ thanh toán**, để kết thúc được chuyến khi khách không mở ứng dụng | Đề xuất |
| T19 | Chỉ một kết quả thanh toán được ghi; nếu QR báo thành công sau khi tài xế đã xác nhận tiền mặt thì khoản QR được hoàn lại. Mỗi kết quả từ cổng chỉ xử lý một lần | Đề xuất |
| T20 | Thay bởi **D10, D11**: Ride Hoàn thành khi đến điểm trả → mời đánh giá; dòng ghi nhận thu nhập tạo khi Đã thanh toán. Hoàn thành → ghi thu nhập tài xế (sau hoa hồng), báo cho khách và tài xế, mời khách đánh giá | Đề xuất |

## 5. Cách vẽ (Approaches)

| Cách | Mô tả | Đánh đổi |
|---|---|---|
| **A. draw.io, cùng kiểu bộ xe khách** (đã chọn) | File `docs/diagrams/DemoUseCaseHoatDong_DatTaxi.drawio.xml`, 4 trang UCTaxi01–04; làn Khách hàng, Hệ thống, Tài xế, và Cổng thanh toán (giả lập) ở UCTaxi04; hộp hoạt động bo tròn, hình thoi có nhánh `[có]/[không]`, ghi chú cho quy tắc | Khớp ba sơ đồ draw.io đang có, sửa được bằng draw.io; khó xem thay đổi trên GitHub |
| B. Mermaid / PlantUML trong markdown | Sơ đồ dạng văn bản | Dễ xem diff nhưng lệch kiểu, Mermaid vẽ làn kém |
| C. Cả hai | Hai bản song song | Phải giữ hai bản khớp nhau, không thêm thông tin |

Kèm theo cách A: sửa nhẹ [`DemoOverallDiagram.drawio.xml`](../diagrams/DemoOverallDiagram.drawio.xml) cho khớp:
- trang **Khách hàng**: thêm use case "Huỷ cuốc taxi" ngay dưới "Theo dõi chuyến taxi" (các mục bên dưới dời
  xuống một hàng). "Gọi taxi" đã có sẵn «include» tới "Thanh toán", không cần thêm;
- trang **Tài xế**: tiến trình chuyến là "(đã đến điểm đón, đã đón khách, đã đến điểm trả)" (D3);
  "Nhận cuốc xe (tự động / thủ công)" đổi thành "Nhận cuốc xe" và đưa lại "Từ chối cuốc xe" (D1; lần sửa trước
  theo T1 đã bỏ use case này); ghi chú "Khách không xuất hiện" ở "Báo sự cố / huỷ chuyến" (D7);
- trang **Nhân viên hỗ trợ**: ghi chú hai thao tác can thiệp (D15), không thêm use case.

## 6. Để người vẽ quyết định

Bố cục, vị trí và kích thước các hộp; cách tách nhánh lỗi; câu chữ trong hộp (giữ ngắn, cùng giọng với bộ xe
khách); ghi chú nào đặt cạnh bước nào.

## 7. Review Taxi Domain (2026-12-17)

Review toàn bộ tài liệu taxi (Phase 0, ý tưởng sơ bộ, bảng task, sơ đồ tổng quan, UCTaxi01–04, ERD, ADR-002,
Backend Base). Các quyết định dưới đây do chủ dự án chọn trong hội thoại; con số cụ thể là đề xuất của người
thiết kế, được duyệt cùng bảng.

| # | Vấn đề | Quyết định |
|---|---|---|
| D1 | Chiến lược điều phối: T1 mâu thuẫn task 47, 49, 51 và RideOffer ở Phase 0 | **Gửi theo đợt nhỏ**: mỗi đợt 3 tài xế đủ điều kiện gần nhất chưa từng được mời cho cuốc này; mỗi lời mời 20 giây; tài xế Nhận / Từ chối / để hết giờ; ai nhận trước trong đợt thì được (khoá), lời mời còn lại bị thu hồi; cả đợt từ chối hoặc hết giờ → đợt sau ngay; bán kính 3 km, mỗi đợt quét lại; hạn tổng 5 phút (T5). Mỗi tài xế giữ tối đa một lời mời. Từ chối không phạt, chỉ ghi lại |
| D2 | RideRequest và Ride | **Một Ride duy nhất** từ lúc đặt (§3); lời mời là bản ghi con; tài xế huỷ thì cùng Ride quay lại Đang tìm tài xế. Ba trạng thái kết thúc; Đã huỷ ghi ai huỷ và mã lý do; tài xế huỷ được ghi trên lời mời / lần gán; lưu lịch sử trạng thái |
| D3 | Tên các mốc tiến trình | Tài xế bấm: **Đã đến điểm đón**, **Đã đón khách**, **Đã đến điểm trả**. "Đang đến" (task 48) = trạng thái Đã có tài xế |
| D4 | Loại xe | **Nền tảng định nghĩa** loại xe taxi chuẩn (ví dụ 4 chỗ, 7 chỗ) và bảng giá theo loại; xe của nền tảng và của hãng đều gắn một loại chuẩn; mỗi đợt mời tài xế mọi hãng |
| D5 | Trạng thái tài xế | Ngoại tuyến / Sẵn sàng / Đang có cuốc (§3). Tắt sẵn sàng giữa chuyến = nghỉ sau cuốc này; tắt khi đang giữ lời mời = thu hồi lời mời. Điều kiện nhận lời mời: tài xế đã duyệt, không bị khoá; Sẵn sàng, không có cuốc, không giữ lời mời; xe đã duyệt gắn loại chuẩn; hãng (nếu có) đã duyệt và đang tiếp nhận; vị trí cập nhật trong 2 phút. Admin khoá tài xế đang có cuốc: cuốc chạy xong, không nhận lời mời mới |
| D6 | Đồng thời | **Mỗi khách một cuốc đang hoạt động**. Bấm lặp cùng nút → trả kết quả như lần đầu; bấm sai thứ tự → báo trạng thái hiện tại. Tối đa **3 lần tài xế huỷ** trên một cuốc, lần thứ 4 → Không tìm được tài xế |
| D7 | Huỷ sau khi đến điểm đón | "Đã đến điểm đón" chỉ chấp nhận khi vị trí mới nhất cách điểm đón **≤ 300 m**. Tài xế **chờ 5 phút** thì hiện nút **"Khách không xuất hiện"** (use case "Báo sự cố / huỷ chuyến") → Đã huỷ, lý do khách không xuất hiện; không thu phí; đếm số lần không xuất hiện của khách |
| D8 | Vị trí | Gửi khoảng 5 giây một lần, chỉ khi Sẵn sàng hoặc Đang có cuốc (giả lập ở giai đoạn đầu). Giữ điểm mới nhất theo thời điểm đo; bỏ điểm cũ hơn, điểm ở tương lai, điểm nhảy vô lý (> 150 km/h). Khách thấy vị trí từ Đã có tài xế đến hết Đang chở. **Chỉ giữ vị trí hiện tại**, không lưu đường đi |
| D9 | Giá | **Giữ giá chốt khi đặt**; giá cuối = giá chốt. Công thức theo ERD: max(giá tối thiểu, giá mở cửa + giá/km × km + giá/phút × phút dự kiến), km và phút từ dịch vụ bản đồ lúc đặt |
| D10 | Cuốc treo ở Chờ thanh toán | **Tách thanh toán khỏi vòng đời Ride** (§3): Ride Hoàn thành khi đến điểm trả, tài xế rảnh ngay; thanh toán Chờ thanh toán → Đã thanh toán, hoặc Chưa thu được sau 24 giờ (chuyển hỗ trợ viên). QR thành công sau khi đã xác nhận tiền mặt → hoàn khoản QR |
| D11 | Hoa hồng cuốc tiền mặt | **Dòng ghi nhận theo cuốc, đối soát theo kỳ** (Phase 0 §2.12): khi thanh toán Đã thanh toán, ghi tổng tiền, hoa hồng, thực nhận, phương thức, bên đối soát (tài xế nền tảng hoặc hãng đối tác). QR: nền tảng nợ phần thực nhận; tiền mặt: tài xế / hãng nợ hoa hồng; bù trừ cuối kỳ. "Ví tài xế" là màn hình xem các dòng này. Lập kỳ và chi trả để sau (ADR-002 §10) |
| D12 | Thanh toán đặt ở đâu | **Service của taxi tự giữ** bản ghi thanh toán cuốc, dùng chung bộ giả lập cổng thanh toán; booking-service giữ thanh toán xe khách; ADR-002 không đổi (tách payment-service nếu cần theo §11) |
| D13 | Vai trò hãng đối tác | **Không duyệt từng cuốc**. Hãng bật/tắt "đang tiếp nhận" cho cả hãng; quản lý tài xế và xe của mình; xem cuốc của tài xế mình, doanh thu và đối soát |
| D14 | Hãng tích hợp qua API (task 56) | **Hoãn tới trước Phase 7** (quyết định mở). Phase 6 chỉ có hãng dùng app của nền tảng; Ride có trường **nguồn điều phối** (nền tảng / hãng tích hợp) |
| D15 | Can thiệp vận hành | Hỗ trợ viên có **hai thao tác**: huỷ cuốc đang chạy (ghi lý do, người huỷ = nhân viên hỗ trợ, giải phóng tài xế và khách) và xử lý thanh toán Chưa thu được (xác nhận đã thu tiền mặt / ghi nhận không thu được). Cuốc đang chạy không cập nhật 2 giờ → gắn cờ cần xử lý. Ghi audit log cho các thao tác này và cho admin sửa bảng giá, tỷ lệ hoa hồng, khoá tài xế. Nhà cung cấp chỉ xem cuốc của tài xế hãng mình |

**Bảng task:** D1 đáp ứng task 47, 49, 51; D9 đáp ứng task 48 ("tính giá cuối"); task 56 theo D14.

### 7.1 Việc còn lại ở tài liệu khác (chưa làm ở bước này)

- **ERD (đã làm cho taxi base, 2026-12-18):** Driver theo ride-service, thêm DriverVehicle và TaxiVehicleType, FareRule
  có phiên bản (ADR-003). **Còn lại:** bảng lời mời (RideOffer / DispatchAssignment) và lịch sử trạng thái Ride; cột ai huỷ, mã lý do, nguồn
  điều phối trên Ride; thanh toán cuốc tách khỏi bảng Payment chung (D12); dòng ghi nhận đối soát (D11); loại xe
  taxi chuẩn của nền tảng (D4, `VehicleType.provider_id` trống); AuditLog; trạng thái hoạt động của tài xế (D5).
- **Ý tưởng sơ bộ:** câu Provider "Với taxi, chuyển đơn sang trạng thái sẵn sàng điều phối cho tài xế" chưa khớp
  D13; chờ chủ dự án sửa.
- **Quyết định mở:** D14 (trước Phase 7); service sở hữu Driver, vị trí và bảng giá (khi thiết kế kiến trúc taxi);
  chính sách lưu dữ liệu cá nhân của vị trí ngoài vị trí hiện tại (Phase 0 §9).

