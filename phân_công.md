# Kế Hoạch Phân Công Công Việc Backend (2 Developers)

Dựa trên bản Đặc tả toàn diện của hệ thống Chuỗi rạp chiếu phim (11 Bảng chức năng, 30 Bảng Database), công việc Backend được chia thành 2 luồng (Stream) riêng biệt dành cho bạn (Dev A) và bạn của bạn (Dev B). 

Cách chia này dựa trên nguyên tắc **Chuyên môn hóa theo Domain**, đảm bảo 2 người code song song mà ít bị "đụng" (conflict) code của nhau nhất.

## User Review Required
> [!IMPORTANT]
> Bạn hãy xem kỹ cách phân chia này. Nếu bạn thấy bạn của bạn mạnh về thuật toán hơn, hoặc mạnh về tích hợp API bên ngoài hơn, hãy báo lại để mình đảo lại công việc cho phù hợp nhé!

## Đề xuất phân chia

### 👤 Người số 1: BẠN (Dev A) - Chuyên Core, Logic Phức Tạp & AI
Bạn đã cùng mình đi những bước đầu tiên về Kiến trúc và Database, nên bạn sẽ tiếp tục giữ vai trò "Cứng" trong các luồng cốt lõi.

**1. Phân hệ Tài khoản & Phân quyền (Auth & RBAC)**
- Hoàn thiện Đăng nhập (Login), cấp phát JWT Token.
- Tạo các Guard/Decorator bảo vệ API theo quyền (Admin, Manager, Staff, Customer).
*(Tiếp tục công việc của Ngày 1 & 2).*

**2. Phân hệ Lịch chiếu & Cỗ máy Giá vé động (Dynamic Pricing Engine)**
- Xếp lịch chiếu (tránh trùng giờ trong cùng 1 phòng).
- Viết thuật toán tính giá vé linh hoạt (Phụ thu theo giờ, ngày Lễ, loại ghế).
- Thuật toán Tỷ lệ lấp đầy (Tự tăng giá vé khi phòng chiếu đạt 70% công suất).

**3. Luồng Đặt vé cốt lõi (Phần 1: Giữ chỗ & Khóa ghế)**
- Viết API chọn ghế.
- Áp dụng kỹ thuật **Redis Distributed Lock** để giữ ghế trong 10 phút, đảm bảo 2 người click cùng lúc không bị bán trùng 1 ghế.

**4. Tích hợp AI (AI-Powered Portal)**
- Viết luồng Chatbot dùng LangChain.
- Xây dựng các Tools (Function Calling) cho AI tự động quét SQL Server để tìm lịch chiếu và giữ ghế qua khung chat.

---

### 👤 Người số 2: BẠN CỦA BẠN (Dev B) - Chuyên Nghiệp vụ Rạp, F&B & External APIs
Người này sẽ tập trung xây dựng các vệ tinh xung quanh Core, tích hợp cổng thanh toán bên thứ 3 và làm các luồng nghiệp vụ quản lý rạp.

**1. Quản lý Master Data (Phim & Rạp)**
- API CRUD cho Phim (Phim đang chiếu, sắp chiếu, nhãn độ tuổi).
- API CRUD cho Cụm rạp, Phòng chiếu.
- API xây dựng Sơ đồ ghế (Seat Map Builder - Thường, VIP, Sweetbox).

**2. Luồng Đặt vé cốt lõi (Phần 2: Thanh toán & Vé điện tử)**
- Tích hợp API Cổng thanh toán (VNPAY hoặc MoMo). Xử lý Webhook khi khách thanh toán xong.
- Viết logic sinh Hóa đơn & Mã QR Code vé điện tử.
- Tích hợp dịch vụ gửi Email vé PDF cho khách hàng.

**3. Phân hệ F&B, Khuyến mãi & Khách hàng thân thiết**
- Quản lý kho bắp nước (Nhập/Xuất/Tồn).
- Logic sinh Mã giảm giá (Voucher) và xác thực điều kiện dùng mã.
- Hệ thống thẻ thành viên, cộng trừ điểm tích lũy.

**4. Phân hệ Nhân sự & POS Quầy vé**
- Xử lý luồng Mở ca/Đóng ca (Clock-in/out), đối soát tiền mặt tại két.
- Log sự cố (Hỏng ghế, Lệch tiền âm).

**5. Báo cáo & Thống kê (Reporting Dashboard)**
- Viết các câu truy vấn phức tạp (Aggregation) tính tổng doanh thu theo Ngày/Tháng/Rạp/Phim.
- API chia sẻ doanh thu với nhà phát hành phim.

## Môi trường làm việc nhóm (Khuyến nghị)
- Nên sử dụng chung 1 Repository trên Github. Tạo 2 nhánh (Branch) riêng là `feature/core-ai` (Bạn) và `feature/cinema-operations` (Bạn của bạn).
- Khi ai đó thay đổi file `schema.prisma`, phải thông báo cho người kia biết để chạy lại lệnh `npx prisma db pull` hoặc `db push`.
