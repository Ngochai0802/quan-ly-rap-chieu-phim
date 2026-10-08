# HAIBAO Cinema Backend

Backend NestJS cho đồ án HAIBAO Cinema.

## Thành phần chính

- Prisma schema cho SQL Server.
- Auth: register, login, refresh token, logout, Google OAuth, forgot/reset password.
- RBAC: JWT guard, roles guard, phân cấp quyền và kiểm tra phạm vi rạp.
- Master data API: movies, cinemas, rooms, promotions, concessions.
- Showtimes: lọc lịch chiếu, grouping dữ liệu, chống trùng lịch, lazy loading ghế.
- Booking: giữ ghế bằng Redis, tạo order pending, tính khuyến mãi, checkout, SePay webhook.
- AI: chatbot Gemini có function calling để tra cứu lịch chiếu thật.

## Cài đặt

```bash
npm install
copy .env.example .env
npx prisma generate
npm run start:dev
```

## Lệnh thường dùng

```bash
npm run start:dev
npm run build
npm run test
npm run lint
```

## Biến môi trường

Xem `.env.example`. Không đưa secret thật, API key, số tài khoản cá nhân hoặc connection string production vào repository.

## Ghi chú bảo vệ

Phiên bản hiện tại là V1 tập trung vào luồng khách hàng và booking core. Các bảng vận hành như staff shift, inventory và incident log đã có nền schema để mở rộng thêm API/quản trị ở V2.

