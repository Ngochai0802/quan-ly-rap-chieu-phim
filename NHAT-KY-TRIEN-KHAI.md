# NHẬT KÝ TRIỂN KHAI VÀ KIẾN TRÚC FULL-STACK

*File này ghi chú lại các module đã triển khai trong đồ án cá nhân. Nội dung tập trung giải thích cơ chế hoạt động, mục đích kiến trúc và phạm vi hoàn thiện để thuận tiện cho việc học tập, ôn tập và bảo vệ đồ án.*

> **Lưu ý phạm vi triển khai:** Tài liệu này mô tả cả phần đã triển khai trong phiên bản V1 và định hướng kiến trúc để mở rộng ở V2. Khi bảo vệ, nên trình bày rõ rằng V1 tập trung vào luồng khách hàng, xác thực, lịch chiếu, giữ ghế, thanh toán demo và AI tra cứu lịch chiếu. Các phần như WebSocket realtime đầy đủ, POS nhân viên, kiểm kho nâng cao, AI tự động đặt vé qua chat và AI scheduler là hướng mở rộng dựa trên nền schema/kiến trúc đã chuẩn bị.

## 0. TÓM TẮT TRẠNG THÁI V1 / V2

### Đã triển khai trong V1
- Schema Prisma cho các domain chính của chuỗi rạp: rạp, phòng, ghế, phim, lịch chiếu, user/role, đơn hàng, vé, khuyến mãi, bắp nước và AI chat.
- Auth bằng email/mật khẩu, Google OAuth, JWT access/refresh token, Redis session, quên/đặt lại mật khẩu.
- RBAC guard với phân cấp quyền và kiểm tra phạm vi rạp qua `cinemaId`.
- API đọc dữ liệu phim/rạp/lịch chiếu, grouping dữ liệu để frontend render nhanh.
- Tạo suất chiếu có kiểm tra đụng lịch và lazy loading ghế theo suất chiếu.
- Tính giá vé theo giá nền, ngày, khung giờ và loại ghế.
- Booking V1: chọn ghế, giữ ghế bằng Redis lock, tạo order pending, checkout VietQR/SePay và vé QR.
- Chatbot AI tra cứu lịch chiếu bằng function calling có guardrail phân trang/ngày.
- Frontend khách hàng: trang chủ, phim, rạp, lịch chiếu, booking, checkout, ticket, auth, profile và chat widget.

### Định hướng mở rộng V2
- WebSocket realtime cho trạng thái ghế giữa nhiều client.
- Chọn loại vé chi tiết theo Người lớn/Trẻ em/HSSV và rule quota ghế.
- POS nhân viên, check-in QR, in lại vé, hủy/đổi vé có manager override.
- Quản lý kho, ca làm việc, incident log, dashboard doanh thu.
- AI gợi ý phim cá nhân hóa và AI scheduler cho quản lý rạp.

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

### 2.6. Đăng nhập bằng Google (Google OAuth2)
- **Mục đích**: Cho phép khách hàng đăng nhập nhanh qua tài khoản Google mà không lo lộ mật khẩu.
- **Cơ chế hoạt động**:
  - Dùng thư viện `passport-google-oauth20` để chuyển hướng người dùng sang Google xác thực.
  - Sau khi Google trả về thông tin (Email, Tên, Avatar), Backend kiểm tra:
    1. **Chống chiếm đoạt (Anti Account Takeover)**: Nếu Email đã được đăng ký bằng mật khẩu trước đó (`passwordHash` != null), hệ thống đá văng và yêu cầu đăng nhập bằng mật khẩu gốc.
    2. **Khởi tạo An toàn**: Nếu là tài khoản mới, tạo User dưới DB nhưng không chèn bản ghi vào bảng `UserRole` (giữ nguyên kiến trúc gán ngầm Role Customer).
  - **Cấp phát Token an toàn**: Không ném Access Token trần trụi lên URL. Backend giấu `Refresh Token` vào **Secure HttpOnly Cookie** và bọc `Access Token` vào một mã tạm `auth_code` (lưu 30 giây trên Redis). Frontend nhận được URL có chứa `?code=...` sẽ phải gọi API `POST /auth/exchange-code` để đổi lấy Token thật. Tránh tuyệt đối rò rỉ Token qua lịch sử duyệt web.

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

---

## 5. LUỒNG ĐẶT VÉ CỐT LÕI (BOOKING CORE) - CHỐNG OVERBOOKING
Đây là phân hệ gai góc nhất, quyết định sự sống còn của toàn bộ hệ thống bán vé: Bài toán "Giữ Ghế" (Seat Locking) khi hàng ngàn người lao vào mua vé cùng lúc.

### 5.1. Khóa Phân Tán (Redis Distributed Lock)
- **Vấn đề**: Khách A và Khách B cùng click chọn ghế VIP B1 cách nhau 1 mili-giây. Cả hai đều mang ghế sang trang thanh toán $\rightarrow$ 2 người đến rạp tranh nhau 1 cái ghế (Lỗi Overbooking kinh điển).
- **Cách làm (Tiền trạm Redis - Hậu phương SQL)**:
  1. **Khóa Siêu Tốc (Redis Pipeline + NX)**: Khi khách bấm Giữ ghế, Backend gộp tất cả các ghế khách chọn vào 1 lệnh **Pipeline** và bắn sang Redis với cú pháp `SET NX EX 300` (Khóa trong 5 phút, chỉ thành công nếu Khóa chưa tồn tại). Tốc độ xử lý tính bằng $1\text{ms}$.
  2. **Rollback Có Chủ Quyền (Lua Script)**: Nếu có 1 ghế bị khách khác nhanh tay cướp mất, Backend lập tức nhả các ghế đã khóa thành công trước đó. Quá trình nhả này dùng **Lua Script** (`if get == userid then del`) để kiểm tra quyền sở hữu, tuyệt đối không có chuyện Khách A lỡ tay xóa nhầm cái Khóa của Khách B.
  3. **Bọc Thép (Prisma Transaction)**: Nếu vượt qua cửa ải Redis, Backend ghi đè xuống SQL Server (`status = 1`, cài giờ `lockedUntil`). Toàn bộ lệnh này được bọc trong một khối `$transaction`. Có lỗi (đứt mạng, sập nguồn) là Rollback sạch sẽ 100%.

### 5.2. Giải Phóng Ghế Tự Động (Lazy Expiration)
- **Vấn đề**: Sau 5 phút, nếu khách không thanh toán thì phải nhả ghế cho người khác mua. Nếu viết Cronjob cho Server cứ 1 giây quét DB 1 lần thì Server sẽ chết chìm vì cạn kiệt CPU.
- **Cách làm (Lười biếng thông minh)**:
  - Trên Redis: Cái Khóa tự động bốc hơi do hết hạn TTL (Quá khỏe).
  - Trên SQL Server: Tuyệt đối không chạy Cronjob update DB.
  - **Chốt chặn trang Thanh toán (Strict Validation)**: Khi Khách hàng bấm [Xác nhận Thanh toán], Backend không tin tưởng giao diện, mà check cứng bằng SQL: `WHERE status = 1 AND lockedUntil > NOW()`. Lỡ khách ngủ quên 10 phút sau tỉnh dậy bấm Thanh toán thì bị đá văng ngay lập tức. Cắt đứt hoàn toàn Overbooking!

---

## 6. AI CHATBOT (CINEMA ASSISTANT)
**Mục tiêu**: Tạo Trợ lý ảo tư vấn phim, trả lời FAQ, kết nối trực tiếp với Database để đọc lịch chiếu thực tế.
**Cách làm & Thư viện**: Dùng `@google/generative-ai` (Gemini 3.5 Flash). Tích hợp Function Calling, Sliding Window Redis, và RAG.

**Cơ chế vận hành (Luồng Code)**:
1. **Chống Tràn Token (Sliding Window)**: Khách gửi câu chat, Backend không ném mù quáng toàn bộ lịch sử cho AI. Backend móc Redis ra, chỉ lấy tối đa **8 tin nhắn gần nhất** nạp vào mô hình.
2. **Xử lý FAQ (RAG)**: Các quy định về độ tuổi, giá vé được nạp thẳng vào System Prompt (Thực tế sẽ móc từ DB lên). Giúp AI nói đúng chính sách rạp.
3. **Đọc Database Sống (Function Calling)**: Khách hỏi "Tìm phim", AI tự bóc tách tham số và gửi lệnh `searchShowtimes`.
4. **Chốt chặn Database (Query Guardrails)**: Backend nhận lệnh từ AI, nhưng TỰ ĐỘNG ép khung thời gian tìm kiếm trong vòng 1 ngày và PHÂN TRANG tối đa 5 suất chiếu (chống nổ I/O DB). Sau đó trả JSON về cho AI dịch thành văn xuôi.
5. **Ghi đè lịch sử**: Lưu lại câu hỏi của khách và câu trả lời của AI vào Redis (Thời hạn 2 tiếng) để duy trì bộ nhớ ngữ cảnh.

**Ưu điểm của cơ chế này**:
- Chatbot "sống" cùng dữ liệu thật của rạp (Real-time). Không bị ảo giác bịa ra lịch chiếu.
- Tối ưu 100% chi phí API nhờ Sliding Window và Query Guardrails bảo vệ an toàn tuyệt đối cho Server.
- **Chống Ảo giác Thời gian (Temporal Hallucination)**: Bơm trực tiếp ngày giờ hiện tại (`dayjs().format()`) vào System Prompt, kết hợp ép múi giờ, giúp AI tự tính toán ngày tháng tương đối (vd: "ngày mai", "hôm nay") chuẩn xác 100% không bị lạc sang năm cũ.
- **Auto-Heal Lịch sử (Tự chữa lành)**: Khi Sliding Window vô tình cắt đứt chuỗi hội thoại, thuật toán sẽ tự động vòng lặp `while` để cắt lùi cho đến khi câu đầu tiên luôn là của `user` (Luật bất thành văn của Gemini), ngăn chặn triệt để lỗi Crash Sequence 500.

---

## 7. MASTER DATA API (KIẾN TRÚC GET CHO FRONTEND KHÁCH HÀNG)
**Mục tiêu**: Xây dựng bộ API ĐỌC (GET) siêu tốc, chuẩn RESTful, dọn sẵn cấu trúc JSON để Frontend Client (Next.js/React) chỉ việc gọi vòng lặp render UI mà không cần suy nghĩ logic.

**Các kỹ thuật tối ưu cốt lõi**:
1. **Bảo vệ băng thông (Pagination)**: API `GET /movies` được tích hợp sẵn tham số `?page=1&limit=10` kết hợp `skip/take` của Prisma, giải quyết triệt để bài toán Crash Server khi kho phim phình to lên hàng ngàn bộ. Gộp chung logic `status=NOW_SHOWING/COMING_SOON` vào 1 Endpoint linh hoạt.
2. **Kỹ thuật Gom nhóm RAM (Tree Grouping)**: API `GET /showtimes` trả về lịch chiếu nhưng không ném ra một mảng phẳng phiu thô kệch. Thay vào đó, Backend sử dụng `.reduce()` trên bộ nhớ RAM để nhào nặn JSON thành cấu trúc Cây 3 cấp bậc: **Cụm Rạp $\rightarrow$ Phòng chiếu $\rightarrow$ Mảng giờ chiếu**. Điều này giúp Frontend loại bỏ hoàn toàn các hàm `filter` nặng nề, giảm độ trễ Time-to-Interactive (TTI) của ứng dụng xuống mức tối thiểu.
3. **Bóc tách Sơ đồ Ghế (Matrix Separation)**: Tách bạch hoàn toàn giữa **Sơ đồ ma trận ghế vật lý gốc** (`GET /rooms/:roomId/seat-layout`) và **Mảng trạng thái ghế động** (`GET /showtimes/:showtimeId/seats`). Frontend lấy ma trận gốc để vẽ Grid (bao gồm tọa độ Hàng/Cột, Lối đi, Ghế đôi), sau đó dùng `seatId` để map (look-up) đè màu sắc (Đỏ/Trống) từ mảng trạng thái động. Giúp vẽ chính xác 100% sơ đồ thực tế của từng rạp.

---

## 8. KIẾN TRÚC FRONTEND (NEXT.JS) & UI/UX CHUẨN ENTERPRISE
**Mục tiêu**: Xây dựng Giao diện Trang chủ hiện đại (Glassmorphism, Darkmode) và giải quyết triệt để bài toán Trải nghiệm người dùng (UX) khi tương tác với dữ liệu khổng lồ.

### 8.1. Hệ thống Design System & Biến CSS (CSS Variables)
- **Vấn đề**: Code màu sắc hardcode rải rác khắp các file rất khó bảo trì và không thống nhất. Giao diện mờ nhạt, thiếu điểm nhấn không ra dáng một Rạp phim chuẩn Enterprise (như CGV, Lotte).
- **Cách làm**: 
  - Quy hoạch toàn bộ Bảng màu (Color Palette) vào file `globals.css` thông qua biến `:root` (Ví dụ: `--color-primary`, `--color-secondary` màu Vàng rực rỡ chuẩn Điện ảnh).
  - Áp dụng triệt để phong cách **Dark Mode & Glassmorphism** (Giao diện kính mờ), kết hợp hiệu ứng viền chìm, Gradient đa chiều.
  - Xây dựng hệ thống Component tái sử dụng cao như `MovieCard.tsx` tích hợp sẵn hiệu ứng Hover Scale mượt mà.

### 8.2. Tích hợp Trang Chủ (Homepage) với Real Data
- **Vấn đề**: Giao diện cần sống động, tự động cập nhật phim mới, khuyến mãi mới mà không cần F5 liên tục hay Dev phải sửa code.
- **Cách làm**:
  - Dùng kiến trúc **Next.js Server Components** ở `page.tsx` để `fetch` đồng loạt 4 luồng dữ liệu song song (`Promise.all`): Phim Đang Chiếu, Phim Sắp Chiếu, Rạp Chiếu, và Khuyến Mãi.
  - Viết script `seed-promotions.js` để tự động bơm dữ liệu Khuyến Mãi thật vào DB qua Prisma, cấp cứu kịp thời cho giao diện.
  - **Logic Hero Banner**: Tự động lấy bộ phim đầu tiên (hoặc phim có cờ `isBanner`) để phóng to lên đầu trang với hình nền tối giản.

### 8.3. Thanh Đặt Vé Nhanh (Super Cascading Dropdowns)
- **Vấn đề**: Đổ hàng ngàn rạp và phim vào một thanh Dropdown sẽ làm giao diện bị lag và gây quá tải cho người dùng. Nếu người dùng chọn Phim trước, sau đó chọn Rạp không có phim đó thì xảy ra Xung đột dữ liệu.
- **Cách làm (Cấu trúc Cây - Tree Data Structure)**:
  1. **Backend API "Gom Cây"**: Viết riêng API `GET /showtimes/by-cinema?cinemaId=...`. API này dùng `reduce` để nhào nặn hàng ngàn dòng suất chiếu thành 1 Cấu trúc Cây lồng nhau (Movie $\rightarrow$ Date $\rightarrow$ Showtime).
  2. **Frontend Rẽ nhánh (Cascading)**: Chẻ quy trình thành 5 bước khóa chốt lẫn nhau: `Khu Vực ➡️ Rạp ➡️ Phim ➡️ Ngày ➡️ Suất`. Frontend chỉ gọi API ĐÚNG 1 LẦN duy nhất khi User chốt xong ô Rạp. 3 ô còn lại hoàn toàn chạy trên RAM của trình duyệt (bóc tách từ Cây dữ liệu).
- **Kết quả**: Triệt tiêu hoàn toàn xung đột dữ liệu. Tốc độ chuyển đổi giữa các ô gần như bằng 0 (Zero-latency). Giao diện chịu tải được quy mô hàng vạn rạp mà không suy xuyển.

### 8.4. Giải quyết Hố đen CORS (Cross-Origin Resource Sharing)
- **Vấn đề**: Các API ở Cấp độ 2 (Lấy danh sách Rạp) chạy trên Server Component (`page.tsx`) nên không bị lỗi CORS. Tuy nhiên, API thanh Đặt vé nhanh bắt buộc chạy trên Client Component (`QuickBooking.tsx` dùng `useEffect`). Trình duyệt lập tức chặn kết nối từ Port 3001 sang 3000 bằng lỗi `Failed to fetch`.
- **Cách làm (Strict Whitelist)**: Tuyệt đối không xài lệnh `app.enableCors()` bừa bãi mở toang cửa cho Hacker (`*`). Ta tiến hành thiết lập Origin Whitelist tại file `main.ts` của Backend: Chỉ cho phép đúng tên miền `http://localhost:3001` được phép đâm xuyên qua tường lửa để gọi API.

### 8.5. Khắc phục Bẫy Caching (Bộ đệm cứng) của Next.js
- **Vấn đề**: Next.js (App Router) có thói quen cache chết mọi lệnh `fetch` ở lần gọi đầu tiên để tối ưu tốc độ (Static Rendering). Khi ta sửa tên Rạp dưới DB, Frontend F5 ngàn lần vẫn ra tên cũ.
- **Cách làm**:
  - Xóa thủ công thư mục `.next/cache` để ép Next.js quên dữ liệu cũ.
  - Phân loại dữ liệu: Với API tĩnh ít thay đổi (Ví dụ: `GET /promotions`), cài đặt `revalidate: 3600` (Cache 1 tiếng). Với API dữ liệu sống (Ví dụ: `GET /movies?status=NOW_SHOWING`), ép buộc bẻ gãy Cache bằng lệnh `cache: 'no-store'` để luôn lấy dữ liệu tươi (Fresh data) từ Backend ở mỗi lượt Load.

---

## 9. HOÀN THIỆN LUỒNG UI XÁC THỰC (AUTH UI) & TÍCH HỢP GOOGLE LOGIN
**Mục tiêu**: Đập đi xây lại trang Đăng nhập / Đăng ký cứng ngắc, thay bằng Giao diện Split-Screen cực xịn (giống Cinestar). Xử lý triệt để các lỗi State của React và bắt tay thông suốt với hệ thống Google OAuth2 ở Backend.

### 9.1. Giao diện Split-Screen & React Hook Form
- **Vấn đề**: Việc code form bằng tay (`useState`) vừa khiến code dài dòng, vừa làm giao diện bị lag (re-render liên tục khi gõ từng ký tự). Không thể validate thời gian thực (Real-time).
- **Cách làm**:
  - Áp dụng cấu trúc **Split-Screen** (Chia đôi màn hình). Một bên là hình nền sống động, một bên là Form tĩnh lặng. Tabs chuyển đổi siêu tốc nhờ cơ chế Routing của Next.js.
  - Tích hợp bộ ba sát thủ: `react-hook-form` + `zod` + `@hookform/resolvers`. Việc nhập liệu hoàn toàn mượt mà nhờ cơ chế Uncontrolled Inputs.
  - Form Đăng Ký Siêu Cứng: Ép chuẩn Regex cho Số điện thoại (10 số), CCCD (9-12 số). Chữ đỏ cảnh báo nhảy ra ngay lập tức khi người dùng nhập sai, không cần chờ bấm nút Submit.

### 9.2. Triệt tiêu Lỗi Caching Header của Next.js (Khớp nối State)
- **Vấn đề**: Khi người dùng đăng nhập thành công và bị đẩy về Trang chủ (`router.push("/")`), chữ "Đăng nhập" trên Header không chịu đổi thành Avatar. Lý do là Next.js áp dụng Soft Navigation, không thèm Mount (tải) lại component `HeaderAuth` để đọc Token mới.
- **Cách làm (Hard Reload)**: Đổi toàn bộ các lệnh `router.push("/")` sau khi đăng nhập thành `window.location.href = "/"`. Thao tác này ép trình duyệt tải lại trang toàn diện, buộc `HeaderAuth` phải chạy lại hàm `useEffect`, bốc Token từ `localStorage` lên gọi API Profile và bung Avatar ra tức thì.

### 9.3. Bẻ khóa Lỗi Ràng Buộc Độc Nhất (Unique Constraint) trên SQL Server
- **Vấn đề**: Khi đăng nhập Google lần 2 bằng một tài khoản khác, Prisma ném vỡ mặt mã lỗi `P2002` (Unique constraint failed on the constraint: `dbo.User`). Nguyên nhân do DB SQL Server cực kỳ khắc nghiệt: Nó coi `NULL` cũng là một giá trị, và chỉ cho phép duy nhất 1 dòng được chứa chữ `NULL` ở các cột `@unique` (`username`, `identityCard`).
- **Cách làm**: Sửa lại API `validateGoogleUser` ở Backend. Khi tạo User Google mới, tự động sinh ra một mã giả (Pseudo-random) gắn liền với Timestamp (Ví dụ: `gg_1783415123456`, `GOO_1783415123456`) để bơm vào 2 cột `username` và `identityCard`. Quét sạch vĩnh viễn lỗi dính NULL.

### 9.4. Giao tiếp Lỗi Google Auth về Frontend (Graceful Error Handling)
- **Vấn đề**: Nếu người dùng lấy một Gmail đã đăng ký bằng mật khẩu để bấm vào nút Đăng nhập Google, Backend đúng chuẩn sẽ chặn lại (Anti Account Takeover) và ném lỗi `ForbiddenException`. Nhưng vì đây là luồng Callback, NestJS lại ném thẳng cấu trúc JSON mã lỗi ra trình duyệt, gây sốc UX.
- **Cách làm**: Bọc lại API Callback bằng khối `try...catch`. Bắt lấy lỗi đó và gọi `res.redirect` để đẩy người dùng quay về `http://localhost:3001/login?error=...`. Frontend sẽ dùng `useSearchParams` để bắt cái lỗi này trên thanh URL và in ra cái khung đỏ chót cảnh báo rất lịch sự.
