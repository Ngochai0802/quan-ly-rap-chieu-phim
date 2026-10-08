# HAIBAO Cinema

Đồ án **Nền tảng Quản lý và Vận hành Chuỗi rạp chiếu phim thông minh** mô phỏng hệ thống đặt vé và vận hành rạp chiếu phim theo mô hình full-stack.

## Tổng quan

Hệ thống hiện tập trung vào phiên bản V1 cho khách hàng:

- Xem phim đang chiếu, phim sắp chiếu, rạp, khuyến mãi và lịch chiếu.
- Đặt vé nhanh theo khu vực, rạp, phim, ngày và suất chiếu.
- Chọn ghế, chọn combo bắp nước, áp dụng khuyến mãi.
- Giữ ghế tạm thời bằng Redis lock và tạo đơn hàng chờ thanh toán.
- Thanh toán VietQR/SePay, polling trạng thái và hiển thị vé điện tử QR.
- Đăng ký, đăng nhập, Google OAuth, quên mật khẩu, hồ sơ cá nhân và lịch sử đặt vé.
- Chatbot AI tra cứu lịch chiếu dựa trên dữ liệu thật từ backend.

Một số phân hệ như POS nhân viên, quản lý ca, dashboard quản trị, kiểm kho nâng cao và AI xếp lịch tự động đã có định hướng/schema để mở rộng ở V2.

## Công nghệ

- Backend: NestJS, TypeScript, Prisma ORM, SQL Server, Redis, Jest.
- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS, Zustand, React Hook Form, Zod.
- Tích hợp: Google OAuth 2.0, Gemini AI, SePay/VietQR, Ethereal Mail cho môi trường test.

## Cấu trúc

- `backend/`: API NestJS, Prisma schema, auth, showtimes, booking, payment webhook, AI chatbot.
- `frontend/`: giao diện Next.js cho khách hàng.
- `BẢN ĐẶC TẢ TOÀN DIỆN HỆ THỐNG CH.txt`: đặc tả nghiệp vụ tổng thể.
- `CHI TIẾT CÁC BẢNG VÀ THUỘC TÍNH (CI.txt`: đặc tả database.
- `NHAT-KY-TRIEN-KHAI.md`: ghi chú các module đã triển khai, phạm vi V1/V2 và hướng giải thích khi bảo vệ.
- `KE-HOACH-PHAT-TRIEN.md`: kế hoạch phát triển theo module cho đồ án cá nhân.

## Cài đặt nhanh

1. Tạo file môi trường từ mẫu:

```bash
copy backend\.env.example backend\.env
copy frontend\.env.local.example frontend\.env.local
```

2. Cài dependencies:

```bash
cd backend
npm install
cd ..\frontend
npm install
```

3. Chạy backend và frontend ở hai terminal:

```bash
cd backend
npm run start:dev
```

```bash
cd frontend
npm run dev
```

Mặc định backend chạy ở `http://localhost:3000`, frontend dùng `NEXT_PUBLIC_API_URL` để gọi API.

## Luồng demo đề xuất

1. Mở trang chủ, xem phim/rạp/khuyến mãi.
2. Dùng thanh đặt vé nhanh hoặc vào chi tiết phim để chọn suất.
3. Chọn ghế, chọn combo, áp dụng khuyến mãi nếu có.
4. Nhập thông tin khách vãng lai hoặc đăng nhập.
5. Sang checkout VietQR, xác nhận thanh toán demo bằng API hoặc webhook.
6. Xem vé điện tử QR và lịch sử đặt vé.

## Trạng thái triển khai

Đã triển khai V1:

- Auth cơ bản và Google OAuth.
- RBAC guard và cache profile trên Redis.
- Showtime grouping, collision check và lazy loading ghế.
- Dynamic pricing theo ngày/giờ/loại ghế.
- Booking hold seat bằng Redis + transaction.
- Checkout VietQR/SePay và ticket QR.
- Chatbot AI tra cứu lịch chiếu.
- Các trang khách hàng chính trên frontend.

Định hướng V2:

- WebSocket realtime cho sơ đồ ghế.
- Ticket type/quota theo người lớn, trẻ em, HSSV.
- Staff/POS/check-in QR thật.
- Admin dashboard, inventory, staff shift, incident log.
- AI đề xuất phim và AI scheduler nâng cao.
