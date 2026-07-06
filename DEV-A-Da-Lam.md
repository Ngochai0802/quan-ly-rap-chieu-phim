# 🚀 TÀI LIỆU HỌC TẬP VÀ KIẾN TRÚC - DEV A (CORE & AI)

*File này ghi chú lại toàn bộ các module cốt lõi mà Dev A đã hoàn thiện. Tập trung giải thích rõ cơ chế hoạt động, mục đích của từng kiến trúc để thuận tiện cho việc học tập, ôn tập và bảo vệ đồ án sau này.*

---

## 1. KIẾN TRÚC TỔNG THỂ & DATABASE
- **Bộ Công Nghệ**: NestJS (Backend), Prisma ORM, SQL Server.
- **Database Schema**: Hoàn thiện toàn bộ 30 bảng CSDL.
  - **Mục đích**: Tổ chức luồng dữ liệu chuẩn hóa, chặt chẽ theo đúng đặc tả của hệ thống rạp chiếu phim ngoài đời thực.
  - **Cách làm**: Sử dụng file `schema.prisma` định nghĩa cấu trúc dữ liệu, kiểu dữ liệu, và các mối quan hệ (1-1, 1-nhiều, nhiều-nhiều). Bảng `User` được tinh chỉnh kỹ lưỡng với các trường thực tế như `username`, `dateOfBirth`, `identityCard`. Sau đó dùng lệnh push để đồng bộ thẳng cấu trúc này lên SQL Server.

---

## 2. PHÂN HỆ XÁC THỰC (AUTH) - BẢO MẬT KÉP (DUAL-TOKEN + REDIS)
Hệ thống KHÔNG sử dụng JWT 1 Token cơ bản (bảo mật kém, UX tệ), mà áp dụng chuẩn **Enterprise Security (CGV Standard)** sử dụng Dual-Token kết hợp Redis Cache.

### 2.1. Đăng ký (Register)
- **Mục đích**: Khởi tạo và lưu trữ thông tin khách hàng một cách an toàn nhất.
- **Cách làm**: 
  - Đón nhận dữ liệu người dùng gửi lên, chặn lỗi trùng lặp Email/Username.
  - Sử dụng thư viện `bcrypt` (cơ chế Hash + Salt 10 vòng) băm nát mật khẩu gốc thành một chuỗi mã hóa không thể dịch ngược. Đảm bảo rằng dù Hacker có đánh cắp được toàn bộ Database cũng không thể biết được mật khẩu thật của khách hàng.

### 2.2. Đăng nhập (Login) & Cấp phát Dual-Token
- **Mục đích**: Kiểm tra danh tính và cấp phát "Thẻ bài" truy cập hệ thống.
- **Cơ chế hoạt động**:
  - Dùng `bcrypt.compare` đối chiếu mật khẩu người dùng nhập vào với chuỗi mã hóa trong DB.
  - Nếu hợp lệ, hệ thống dùng `JwtService` sinh ra **2 loại Token** cùng lúc:
    1. **Access Token (Hạn 15 phút)**: Dùng để đính kèm vào Header khi gọi các API (mua vé, xem lịch sử). Thời gian sống cực ngắn giúp giảm thiểu tối đa rủi ro nếu Token này bị hacker đánh cắp trên đường truyền.
    2. **Refresh Token (Hạn 7 ngày)**: Dùng làm "giấy ủy quyền" để xin cấp lại Access Token mới. Đặc biệt, hệ thống sử dụng **Redis** (Database chạy trên RAM siêu tốc) để lưu lại một bản sao của Refresh Token này (Key là `refresh_token:userId`).

### 2.3. Tự động gia hạn Token (Silent Refresh) - API `/auth/refresh`
- **Mục đích**: Mang lại trải nghiệm mượt mà. Khách hàng không bao giờ bị văng ra bắt đăng nhập lại giữa chừng khi đang xài App (giải quyết triệt để nhược điểm của JWT cơ bản).
- **Cách làm**:
  - Khi Access Token 15 phút hết hạn, Frontend bắt được lỗi 401 sẽ âm thầm gọi API `/auth/refresh` kèm theo Refresh Token cũ.
  - Backend so khớp Refresh Token này với bản sao lưu trong **Redis**.
  - Nếu khớp hợp lệ, Backend lập tức sinh ra một cặp Dual-Token mới tinh trả về. Đè bản sao lưu mới xuống Redis. Toàn bộ diễn ra ngầm, người dùng không hề hay biết.

### 2.4. Đăng xuất tuyệt đối (Force Logout) - API `/auth/logout`
- **Mục đích**: Vô hiệu hóa tài khoản ngay lập tức trên mọi thiết bị để bảo mật.
- **Cách làm**:
  - Bất chấp JWT là stateless (không thể thu hồi), nhờ có kiến trúc Redis, khi khách gọi API Logout, hệ thống gọi `RedisService` xóa sạch `key` chứa Refresh Token của User đó.
  - Hậu quả: Khi Access Token (15p) hết hạn, luồng xin cấp mới "Silent Refresh" bị chặn đứng do không tìm thấy dữ liệu đối chiếu trong Redis. User bị văng ra an toàn tuyệt đối.

### 2.5. Trạm kiểm soát an ninh (JwtAuthGuard)
- **Mục đích**: Bảo vệ nghiêm ngặt các API nhạy cảm (Ví dụ: Chỉnh sửa Profile, Lịch sử đặt vé).
- **Cách làm**:
  - Dùng `passport-jwt` định nghĩa một `JwtStrategy` đóng vai trò máy quét thẻ.
  - Bọc `@UseGuards(JwtAuthGuard)` lên trên đầu các API cần khóa cửa.
  - Request nào bay vào không có thẻ Access Token hợp lệ, Guard tự động chặn lại và trả về lỗi `401 Unauthorized`. Nếu hợp lệ, thông tin User được giải mã và gắn vào biến `req.user` cho các bước xử lý tiếp theo.

---

## 3. HỆ THỐNG PHÂN QUYỀN ĐA LỚP (ENTERPRISE RBAC)
Để bảo vệ các API nội bộ, hệ thống được thiết kế theo mô hình RBAC chuẩn doanh nghiệp, khắc phục hoàn toàn 3 lỗ hổng chí mạng của kiến trúc phân quyền cơ bản: Token hóa thạch, Thiếu phân vùng, và Thiếu sơ đồ phân cấp.

### 3.1. Quyền mặc định ngầm (Implicit Default Role)
- **Vấn đề**: Hàng triệu Khách hàng đăng ký tài khoản nếu lưu từng người dưới Database (bảng UserRole) sẽ gây phình to vô ích.
- **Cách làm**: Dưới DB, mảng Role của Khách hàng là trống rỗng. Khi Login, Backend quét thấy rỗng sẽ tự động gán ngầm Role `Customer` vào Profile của họ rồi mới nạp lên RAM (Redis). Tối ưu hóa dung lượng lưu trữ cực kỳ hiệu quả.

### 3.2. Chống "Token hóa thạch" (Redis Role Caching)
- **Vấn đề**: Nếu in cứng chức vụ (Role) vào Payload của JWT, khi Admin thu hồi quyền dưới DB, kẻ gian vẫn có thể dùng Token cũ (còn hạn 15 phút) để phá hoại vì JWT không thể thu hồi.
- **Cách làm**: Tuyệt đối không in Role vào Token. Token chỉ chứa `userId`. Khi Login, Backend truy vấn mảng Role dưới DB và lưu thẳng vào **Redis Cache**.
- **Kết quả**: Khi Admin thu hồi quyền, chỉ cần xóa Key Cache trên Redis, hệ thống lập tức chặn kẻ gian ở tích tắc tiếp theo (Zero-Stale Data).

### 3.3. Cây Phân Cấp Quyền (Role Hierarchy)
- **Vấn đề**: Viết thủ công `@Roles('SuperAdmin', 'Manager', 'Staff')` rất rườm rà và dễ thiếu sót quyền.
- **Cách làm**: Định nghĩa sơ đồ cấp bậc: `SuperAdmin > Manager > Staff > Customer`. 
- **Kết quả**: Tại Trạm kiểm duyệt `RolesGuard`, một thuật toán đệ quy sẽ tự động đối chiếu. Chỉ cần gắn `@Roles('Staff')`, các cấp quản lý cao hơn tự động được mời vào.

### 3.4. Phân vùng tài nguyên (Multitenancy & Resource Scope Check)
- **Vấn đề**: Quản lý Rạp A không được phép can thiệp vào sửa dữ liệu của Rạp B. Nếu chỉ check quyền `Manager` chung chung thì sẽ xảy ra lỗi lạm quyền chéo.
- **Cách làm**: `RolesGuard` được nâng cấp thuật toán. Khi một User là Quản lý, Guard sẽ lấy `cinemaId` lưu trong Cache của họ (địa bàn quản lý) so sánh với `cinemaId` mà họ đang cố tình đụng vào (lấy từ URL Params hoặc Body).
- **Kết quả**: Nếu lệch `cinemaId`, lập tức đá văng với mã lỗi `403 Forbidden` do vi phạm phạm vi quản lý. Chỉ duy nhất `SuperAdmin` mới được bỏ qua vòng kiểm tra này.

---

## 4. HỆ THỐNG XẾP LỊCH CHIẾU VÀ TÍNH GIÁ VÉ ĐỘNG (CORE ENGINE)
Đây là "trái tim" logic của hệ thống vận hành rạp chiếu phim. Được thiết kế theo chuẩn High-Performance để giải quyết 3 bài toán lớn: Chống trùng lịch, Chống nổ I/O Database, và Tính giá tự động theo thời gian thực.

### 4.1. Bộ Động Cơ Xếp Lịch (Smart Scheduler)
- **Vấn đề**: Xếp 2 suất chiếu đè lên nhau trong cùng một phòng. Múi giờ server (UTC) lệch múi giờ Việt Nam (ICT) làm sai lệch giờ chiếu (Timezone Trap).
- **Cách làm**:
  1. **Né Bẫy Múi Giờ**: Sử dụng thư viện `dayjs` ép toàn bộ Input từ FE về đúng múi giờ `Asia/Ho_Chi_Minh` trước khi đưa xuống Database.
  2. **Thuật toán quét đụng độ tuyệt đối**: Tính toán khoảng `[startTime, endTime] = startTime + thời lượng + 20p dọn rạp`. Sau đó dùng công thức giao khoảng toán học $\max(A, C) < \min(B, D)$ map thẳng vào Query Prisma: `{ startTime: { lt: newEndTime }, endTime: { gt: newStartTime } }`.
- **Kết quả**: Bắt chết 100% các ca đụng lịch: đè đầu, đè đuôi, hay lọt thỏm vào giữa.

### 4.2. Chiến Thuật Sinh Sơ Đồ Ghế (Lazy Loading Pattern)
- **Vấn đề (Bom I/O Database)**: Nếu cứ tạo 1 suất chiếu mà Backend hì hục sinh ngay 200 cái ghế vào bảng `ShowtimeSeat`, thì khi quản lý xếp lịch cho 1 tháng ở 20 rạp, DB sẽ phình to cả chục triệu bản ghi rác (trong khi chưa chắc có ai mua).
- **Cách làm (Cực kỳ quan trọng)**:
  - Khi xếp lịch: Tuyệt đối KHÔNG sinh ra bản ghi ghế nào. Chỉ tạo đúng 1 Row suất chiếu.
  - Khi khách hàng ĐẦU TIÊN gọi API xem sơ đồ ghế: Backend phát hiện số lượng ghế đang bằng 0, lập tức kích hoạt cơ chế sinh ghế (chỉ mất vài chục ms). Từ vị khách thứ 2 trở đi, dữ liệu đã có sẵn nên phản hồi tức thì.
  - **Xử lý Race Condition (Tranh chấp luồng)**: Bọc logic sinh ghế vào khối `try...catch`. Nếu 2 khách bấm vào cùng phần triệu giây dẫn đến 2 luồng cùng đòi Insert và bị vướng Unique Key, khối Catch sẽ âm thầm "nuốt lỗi" để luồng chậm hơn sử dụng lại kết quả của luồng nhanh hơn, khách hàng hoàn toàn không biết gì.

### 4.3. Cỗ Máy Giá Vé Động (Dynamic Pricing Engine)
- **Vấn đề**: Giá vé thay đổi chênh lệch phụ thuộc vào Tỉnh thành, Thứ ngày (Lễ/Cuối tuần), Giờ Vàng, và Loại ghế. 
- **Cách làm**:
  - Backend sử dụng `dayjs` bóc tách `startTime` (đã ép chuẩn múi giờ Việt Nam) để phân loại xem là `Weekday/Weekend` (Ví dụ: Chủ nhật = Weekend), và phân loại `Standard/Peak` (Ví dụ: 20h00 = Peak Time).
  - Tự động cộng dồn theo công thức: `Giá cuối = Giá gốc của Cụm rạp + Phụ thu Ngày + Phụ thu Giờ vàng + Phụ thu Loại ghế`.
- **Độ linh hoạt**: Hệ thống quét trong bảng `PriceSetting`. Nếu rạp đó có cấu hình giá riêng thì lấy riêng, không có thì lấy cấu hình giá áp dụng chung toàn hệ thống (cinemaId = null). Logic cực kỳ giống thuật toán nhảy giá của Grab hay CGV hiện hành.
