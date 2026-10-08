# HAIBAO Cinema Frontend

Frontend Next.js cho đồ án HAIBAO Cinema.

## Thành phần chính

- Trang chủ với hero phim, phim đang chiếu/sắp chiếu, rạp và khuyến mãi.
- Quick booking theo khu vực, rạp, phim, ngày và suất.
- Trang danh sách phim, chi tiết phim, lịch chiếu theo rạp.
- Trang chọn ghế, combo bắp nước, áp dụng khuyến mãi.
- Checkout VietQR, polling trạng thái thanh toán và vé điện tử QR.
- Auth UI: login, register, forgot/reset password, Google login success.
- Profile, đổi mật khẩu, lịch sử đặt vé.
- Chat widget AI.
- i18n nền tảng cho tiếng Việt/tiếng Anh.

## Cài đặt

```bash
npm install
copy .env.local.example .env.local
npm run dev
```

Mặc định frontend gọi backend qua `NEXT_PUBLIC_API_URL`.

## Lệnh thường dùng

```bash
npm run dev
npm run build
npm run lint
```

## Ghi chú demo

Các link trong header/footer đều có route để tránh rơi vào 404 khi trình bày. Những trang như Membership, Giải trí và Suất chiếu đặc biệt đang là trang giới thiệu/mở rộng, không phải module nghiệp vụ hoàn chỉnh.

