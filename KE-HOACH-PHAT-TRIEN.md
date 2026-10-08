# KẾ HOẠCH PHÁT TRIỂN MODULE ĐỒ ÁN CÁ NHÂN

Dựa trên bản đặc tả toàn diện của hệ thống chuỗi rạp chiếu phim, toàn bộ công việc được chia theo **domain nghiệp vụ** để một người làm vẫn dễ quản lý tiến độ, tránh ôm quá rộng cùng lúc và ưu tiên đúng phần quan trọng khi bảo vệ.

## Nguyên tắc triển khai

- Làm chắc luồng khách hàng trước: xem phim, chọn suất, chọn ghế, giữ ghế, thanh toán, nhận vé.
- Backend phải có logic nghiệp vụ đủ rõ để giải thích khi bảo vệ, không chỉ CRUD.
- Frontend ưu tiên demo mượt, hạn chế route chết và lỗi cấu hình môi trường.
- Các module lớn nhưng chưa kịp hoàn thiện được ghi rõ là định hướng V2, không trình bày như đã hoàn thành.

## Nhóm 1: Core Backend & Bảo mật

**Phân hệ Tài khoản & Phân quyền**
- Đăng ký, đăng nhập, Google OAuth, quên/đặt lại mật khẩu.
- JWT access/refresh token, Redis session.
- Guard/Decorator bảo vệ API theo quyền.
- Phân cấp quyền và kiểm tra phạm vi rạp bằng `cinemaId`.

**Lịch chiếu & Giá vé động**
- Tạo suất chiếu và kiểm tra trùng lịch trong cùng phòng.
- Tính giá theo rạp, ngày, khung giờ và loại ghế.
- Chuẩn hóa trạng thái đơn hàng/ghế để tránh lệch dữ liệu.

**Booking Core**
- API lấy sơ đồ ghế theo suất chiếu.
- Lazy loading ghế để giảm ghi dữ liệu thừa.
- Redis lock khi giữ ghế để hạn chế overbooking.
- Tạo order pending, checkout và chuyển trạng thái sau thanh toán.

## Nhóm 2: Dữ liệu nghiệp vụ & API đọc

**Master Data**
- Danh sách phim, chi tiết phim, thể loại, poster/banner/trailer.
- Danh sách cụm rạp, phòng chiếu, sơ đồ ghế.
- Danh sách khuyến mãi và combo bắp nước.

**API phục vụ Frontend**
- `GET /movies` có phân trang/lọc trạng thái.
- `GET /cinemas` gom theo thành phố.
- `GET /showtimes` gom theo rạp/phòng/suất.
- `GET /showtimes/by-cinema` phục vụ thanh đặt vé nhanh dạng cascading.

## Nhóm 3: Frontend Khách hàng

**Luồng đã ưu tiên**
- Trang chủ, phim đang chiếu/sắp chiếu, rạp, khuyến mãi.
- Đặt vé nhanh.
- Chi tiết phim và chọn lịch chiếu.
- Chọn ghế, combo, khuyến mãi.
- Checkout VietQR/SePay và vé điện tử QR.
- Login/register/reset password, profile và lịch sử đặt vé.
- Chat widget AI.

**Mục tiêu demo**
- Bấm được các link chính, không rơi vào 404.
- Có `.env.local` để đổi API URL.
- Build/lint không có lỗi chặn.

## Nhóm 4: AI

**V1**
- Chatbot AI có system prompt giới hạn phạm vi.
- Function calling để tra cứu lịch chiếu từ database.
- Guardrail giới hạn ngày và số lượng kết quả.

**V2**
- Tìm ghế liền kề.
- Giữ ghế qua chat sau bước xác nhận.
- Gợi ý phim cá nhân hóa.
- AI hỗ trợ xếp lịch chiếu cho quản lý rạp.

## Nhóm 5: Vận hành rạp và mở rộng V2

Các module sau đã có trong đặc tả/schema hoặc định hướng, nhưng không nên nói là đã hoàn thiện nếu chưa có API/UI đầy đủ:

- POS bán vé tại quầy.
- Check-in QR bằng nhân viên.
- Quản lý ca làm việc và đối soát tiền mặt.
- Incident log cho lỗi kỹ thuật/lệch tiền.
- Quản lý tồn kho bắp nước.
- Dashboard doanh thu và chia sẻ doanh thu với nhà phát hành.
- WebSocket realtime trạng thái ghế.

## Thứ tự ưu tiên tiếp theo

1. Dọn warning frontend và typing các model chính.
2. Bổ sung test cho booking lock, pricing, auth và showtime collision.
3. Hoàn thiện ticket type/quota nếu muốn nâng booking lên sát đặc tả hơn.
4. Làm WebSocket realtime ghế nếu còn thời gian.
5. Chỉ sau đó mới mở rộng POS/admin/dashboard.
