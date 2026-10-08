import { Controller, Post, Body, Headers, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { BookingService } from './booking.service';

@Controller('booking/webhook')
export class WebhookController {
  constructor(private readonly bookingService: BookingService) {}

  @Post('sepay')
  async handleSePayWebhook(
    @Headers('authorization') authHeader: string,
    @Body() body: any
  ) {
    console.log('🔔 [SePay Webhook Nhận Tín Hiệu]:', JSON.stringify(body));
    // 1. Chốt chặn bảo mật 1: Xác thực Secret Token từ Header SePay (Chống Hacker giả mạo)
    const expectedSecret = process.env.SEPAY_WEBHOOK_SECRET;
    
    // SePay gửi Header dạng `Apikey <API_KEY>` hoặc `Bearer <API_KEY>`
    let token = authHeader || '';
    if (token.startsWith('Apikey ')) {
      token = token.substring(7).trim();
    } else if (token.startsWith('Bearer ')) {
      token = token.substring(7).trim();
    }
    
    if (process.env.NODE_ENV === 'production' && token !== expectedSecret) {
      throw new UnauthorizedException('Chốt chặn bảo mật: Secret Token Webhook không hợp lệ');
    }

    // 2. Parse dữ liệu từ SePay Payload (hỗ trợ cả transferAmount và amount_in)
    const content = body.content || body.transaction_content || body.description || body.code || '';
    const transferAmount = Number(body.transferAmount || body.amount_in || body.amountIn || body.amount || 0);
    const referenceCode = body.referenceCode || body.reference_number || body.transactionId || '';

    if (!content) {
      throw new BadRequestException('Nội dung chuyển khoản rỗng');
    }

    // Lọc lấy mã đơn dạng ORD... từ nội dung chuyển khoản
    const match = content.match(/ORD[A-Za-z0-9]+/i);
    const orderCode = match ? match[0] : content;

    return this.bookingService.processSePayWebhook(orderCode, transferAmount, referenceCode);
  }
}
