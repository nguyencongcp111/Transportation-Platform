# Thiết kế lại màn đăng nhập và khách hàng đặt vé

Ngày 28/12/2026 · Trạng thái: hướng đã chốt, đã có mockup, chờ duyệt. Chưa viết code.

Mockup: file Figma "FE Transportation Platform", trang "Khách hàng & Đăng nhập · Phase 1 · v1", các khối tên "v2 · …" bên phải bản v1.

## 1. Mục đích

Khách tìm chuyến, so sánh và giữ ghế nhanh hơn, ít nhầm hơn, trên cả máy tính lẫn điện thoại. Bản hiện tại được 23/40 điểm UX và 12/20 điểm kỹ thuật; tám lỗi nặng nhất là V1–V8 ở mục 8.

**Cần đạt**
- Nhìn lướt là so được giờ và giá giữa các chuyến.
- Phân biệt trạng thái ghế mà không cần dựa vào màu.
- Trên điện thoại 390×844 thấy đủ 6 hàng ghế khi đang giữ chỗ.

**Không làm**
- Không đổi nghiệp vụ, API, đường dẫn trang.
- Không thêm chức năng chưa có API, ví dụ "Quên mật khẩu".
- Không vẽ bước Đón/trả và Thanh toán.
- Không động vào khu Nhà xe, Tài xế, Quản trị.

**Coi là hỏng nếu**
- Mất một chức năng đang có.
- Mảng đỏ hoặc hoạ tiết lấn át thông tin ở màn danh sách.

## 2. Các hướng đã xét

| Hướng | Được | Mất |
|---|---|---|
| A · Tuyến đường | Thoáng, dễ so giờ và giá | Ít cá tính |
| B · Tấm vé | Dễ nhớ, có cảm giác đặt vé | Nhiều đỏ, danh sách tốn chỗ |
| C · Hai nửa màn hình | Nhất quán, luôn thấy chuyến của mình | Danh sách hẹp |

**Đã chốt:** A làm nền chung. Lấy thẻ "Vé của bạn" từ B cho màn Chọn ghế. Lấy bố cục chia đôi 50/50 từ C cho Đăng nhập và Đăng ký.

## 3. Nền tảng chung

- **Nền:** trắng, không còn khối kính mờ lồng nhau. Nội dung rộng tối đa 1200px, lề điện thoại 16px.
- **Đỏ `#B3141F`** chỉ dùng cho nút chính, ghế đang chọn, đường nối tuyến và giá tổng.
- **Đường nối tuyến:** chấm rỗng (điểm đi) – vạch – chấm đặc (điểm đến). Dùng ở form tìm, thanh tuyến, thẻ chuyến và vé. Đây là nét nhận diện chính, thay cho dấu "→".
- **Chữ:** giữ system-ui. Các cỡ 30 / 22 / 18 / 16 / 14; không dùng chữ dưới 14px, trừ nhãn 13px trên thanh điều hướng điện thoại. Giờ, giá và đồng hồ dùng chữ số đều bề rộng.
- **Khoảng cách:** bội số của 4. Trong nhóm 8–12, giữa nhóm 24–32.
- **Bo góc:** ô nhập và nút 10, thẻ 14, viên lọc bo tròn hẳn.
- **Vùng bấm:** cao tối thiểu 44px.
- **Tương phản:** chữ thường và chữ gợi ý ≥ 4,5:1; viền ô nhập, viền ghế ≥ 3:1.
- **Tiêu đề tab trình duyệt** riêng cho từng trang.
- **Màu** lấy từ theme, không ghi cứng trong từng file.
- **Tiêu đề trang:** mỗi trang đúng một h1, các cấp dưới không nhảy bậc.

**Hai hình của bạn**
- `login_screen (2).png`: nửa trái Đăng nhập/Đăng ký; dải ngang đầu trang Tìm chuyến; dải ngắn ở đầu màn Đăng nhập điện thoại. Cắt bỏ phần góc dưới phải có ngôi sao mờ. Xuất nhiều cỡ, máy chỉ tải cỡ cần dùng.
- `triangle-pattern.svg`: dải nhạt cuối trang Tìm chuyến và trang trống/lỗi; nền đầu thẻ "Vé của bạn". Không đặt dưới danh sách chuyến. Dùng thẳng SVG 10,6 KB thay PNG 250 KB.

## 4. Từng màn

### Đăng nhập, Đăng ký
- Máy tính: ảnh trái 50%, form phải 50%, form rộng 400px. Điện thoại: ảnh cao 200px ở trên, form ở dưới. Đăng ký trên điện thoại bỏ ảnh để thấy đủ 4 ô.
- Có link "Về tìm chuyến".
- Nếu được đưa tới từ màn Chọn ghế: hiện "Đăng nhập để giữ ghế A05, A06." Mã ghế lấy từ lựa chọn đã lưu trong trình duyệt; không có thì ghi "Đăng nhập để tiếp tục."
- Bấm khi ô trống: báo lỗi tiếng Việt ngay tại ô, không gửi lên máy chủ.

### Tìm chuyến
- Dải ảnh 3D, thẻ form nằm ngang đè lên mép dưới: Điểm đi – đường nối – Điểm đến, Ngày đi, Số khách, nút Tìm chuyến.
- Ô điểm chưa gõ đủ 2 ký tự: hiện "Gõ ít nhất 2 ký tự", không hiện "Không có điểm phù hợp".
- Ngày đi dùng cùng một kiểu lịch với màn Kết quả.
- Quay về từ Kết quả thì form điền sẵn lần tìm vừa rồi.
- Dưới 1024px form xếp dọc.

### Kết quả
- **Thanh tuyến:** điểm đi – đường nối – điểm đến, ngày, số khách, nút Sửa. Bấm ngày mở lịch chọn ngày như hiện nay. Bấm Sửa mở lại form tìm ngay tại chỗ, đã điền sẵn.
- **Viên lọc nằm ngang:** Sắp xếp, Loại xe, Giờ đi, Giá, Nhà xe. Viên đang lọc có nền hồng nhạt, viền đỏ và ghi giá trị. Có lọc thì hiện "Xoá bộ lọc". Điện thoại: hai viên "Sắp xếp" và "Bộ lọc (2)", mở ngăn kéo từ dưới lên.
- **Thẻ chuyến** đủ chiều ngang: giờ đi – đường nối kèm thời lượng – giờ đến; nhà xe, loại xe, nhãn Limousine, tiện ích; hạng ghế kèm giá; giá từ; số ghế trống; So sánh; nút Đặt vé màu đỏ đặc.
- **So sánh:** thanh đáy khi đã chọn; bảng so sánh trong hộp thoại. Điện thoại: hai chuyến cạnh nhau, chuyến thứ ba vuốt ngang, nhãn nằm trên từng hàng.

### Chọn ghế
- Dòng đầu: quay lại kết quả, tên tuyến, 3 bước.
- **Sơ đồ (trái):** tab tầng kèm số ghế đã chọn, chú thích, 6 hàng ghế.

| Trạng thái | Nền | Viền | Dấu hiệu ngoài màu |
|---|---|---|---|
| Trống | trắng | đỏ liền | mã ghế đậm |
| Đang chọn | đỏ đặc | đỏ | dấu tích |
| Đang có người giữ | xám nhạt | xám nét đứt | biểu tượng đồng hồ |
| Đã bán | xám đậm | không | dấu × |
| Ngừng bán | trắng | xám nhạt | mã ghế gạch ngang |

- Màu không còn dùng cho hạng ghế. Tầng chỉ có một hạng: tên hạng và giá nằm trên tab. Tầng có nhiều hạng: giá ghi dưới mã ghế.
- **Thẻ "Vé của bạn" (phải):** đầu thẻ đỏ có hoạ tiết và trạng thái "Chưa giữ chỗ", "Đang giữ", "Có thay đổi" (đổi ghế khi đang giữ, chưa bấm Giữ lại) hoặc "Hết giờ giữ". Thân thẻ: giờ, điểm đi, điểm đến, ngày, nhà xe, loại xe, tiện ích. Dưới đường xé: từng ghế kèm giá. Luôn có dòng "Chưa thanh toán" để khách không tưởng đã mua xong.
- **Thanh đáy:** "Đã chọn 2/2 ghế", đồng hồ, tổng tiền, Bỏ ghế, Tiếp tục. Tổng tiền chỉ nằm ở đây, không lặp trong vé.
- "2/2": số sau là số khách đã tìm, truyền qua đường dẫn. Chỉ để nhắc, không chặn; giới hạn thật vẫn là 5. Vào thẳng bằng link cũ không có số khách thì chỉ ghi "2 ghế". Chọn nhiều hơn số khách đã tìm cũng chỉ ghi số ghế, ví dụ "5 ghế".
- **Điện thoại:** đầu trang thu còn hai dòng, ẩn thanh điều hướng dưới, thẻ vé nằm sau sơ đồ khi cuộn. Thanh đáy hiện đủ mã của 5 ghế.

### Tài khoản, Đăng ký nhà xe, trang lỗi
- Tài khoản: Hồ sơ, Đổi mật khẩu, rồi "Hợp tác với chúng tôi" gồm Tài xế và Nhà xe. Mỗi khối một nút; chỉ "Lưu thay đổi" là đỏ đặc, còn lại là nút viền.
- Đăng ký nhà xe: một cột 5 ô, trạng thái hồ sơ ở trên cùng.
- 404 và lỗi: câu giải thích, một nút, dải hoạ tiết nhạt ở đáy.

## 5. Trạng thái

| Màn | Đang tải | Trống | Lỗi |
|---|---|---|---|
| Kết quả | 3 thẻ khung xám đúng kích thước thật | "Không có chuyến phù hợp" + Đổi điều kiện tìm; hoặc "Không có chuyến khớp bộ lọc" + số chuyến khác + Xoá bộ lọc | Lý do + Thử lại, thanh tuyến vẫn dùng được |
| Chọn ghế | Khung xám của sơ đồ và vé | "Chuyến này chưa mở chọn ghế" | Không tìm thấy chuyến; mất cập nhật thì giữ sơ đồ cũ và báo đang thử lại |
| Giữ chỗ | Nút Tiếp tục quay, ghế khoá | – | Ghế vừa có người giữ, hết giờ, hết phiên |
| Form | Nút quay | – | Tại ô; lỗi chung ở đầu form |

## 6. Chuyển động (làm ở pass cuối)

Theo tinh thần emilkowalski/skills: ngắn, có lý do, ngắt được giữa chừng. Trị số cuối cùng chốt khi làm pass này.

- Chọn ghế: đổi màu và dấu tích hiện nhanh, nút lún nhẹ khi nhấn.
- Bộ lọc: mở từ đúng viên vừa bấm; ngăn kéo điện thoại trượt từ đáy; đóng nhanh hơn mở.
- Tab tầng, bước: vạch chân trượt sang mục mới.
- Đồng hồ không nhấp nháy; dưới 1 phút chỉ đổi màu và biểu tượng.
- Không chạy hiệu ứng khi mới vào trang hoặc khi dùng bàn phím.
- `prefers-reduced-motion`: bỏ trượt và phóng, chỉ giữ đổi màu và độ mờ.

## 7. Thứ tự thực hiện

1. Mockup Figma, đối chiếu, bạn duyệt.
2. Kế hoạch triển khai chi tiết.
3. Nền chung: màu, chữ, khung trang, đường nối tuyến.
4. Đăng nhập và Đăng ký → Tìm chuyến → Kết quả → Chọn ghế → Tài khoản và các trang còn lại.
5. Impeccable audit: độ thoáng, khoảng cách, chữ, trạng thái trống/đang tải/lỗi. Sửa.
6. Pass chuyển động. Kiểm tra lại với `prefers-reduced-motion`.

Mỗi bước giữ toàn bộ kiểm thử hiện có chạy qua.

## 8. Vấn đề phải hết

- **V1** ghế trống và ghế người khác giữ gần như giống nhau → bảng trạng thái ở mục 4.
- **V2** lỗi tiếng Anh khi bỏ trống đăng nhập → báo tại ô.
- **V3** báo "Không có điểm phù hợp" khi chưa gõ → câu hướng dẫn.
- **V4** điện thoại chỉ thấy 3/6 hàng ghế → đầu trang thu gọn, ẩn điều hướng dưới.
- **V5** nút Đặt vé yếu nhất thẻ → đỏ đặc, cao 44px.
- **V6** so sánh trên điện thoại chỉ thấy 1 chuyến → hai cột cạnh nhau.
- **V7** chữ lỗi, chữ gợi ý, bước sau quá nhạt → ngưỡng ở mục 3.
- **V8** mất số khách khi sang chọn ghế → "2/2 ghế".
- V9–V21 đối chiếu từng mục khi xong mockup.

## 9. Để người làm tự quyết

Cách chia component, cách viết CSS, cách sinh các cỡ ảnh, chi tiết khung xám khi tải.
