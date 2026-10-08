import { Controller, Post, Get, Body, Param, Request, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { BookingService } from './booking.service';
import { JwtService } from '@nestjs/jwt';

@Controller('booking')
export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly jwtService: JwtService
  ) {}

  @Post('showtimes/:showtimeId/hold-seats')
  async holdSeats(
    @Request() req: any,
    @Param('showtimeId') showtimeId: string,
    @Body('seatIds') seatIds: string[],
    @Body('totalPrice') totalPrice: number, // Đây là originalPrice từ frontend
    @Body('comboItems') comboItems?: { concessionId: string; quantity: number }[],
    @Body('promotionId') promotionId?: string,
    @Body('voucherCode') voucherCode?: string,
    @Body('guestEmail') guestEmail?: string,
    @Body('guestPhone') guestPhone?: string,
  ) {
    let userId: string | null = null;
    
    // 1. Kiểm tra Token
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = this.jwtService.verify(token, { secret: process.env.JWT_ACCESS_SECRET });
        userId = decoded.userId || decoded.sub;
      } catch (err) {
        throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
      }
    }

    // 2. Validate Vãng lai
    if (!userId) {
      if (!guestEmail || !guestPhone) {
        throw new BadRequestException('Vui lòng cung cấp Email và Số điện thoại nếu bạn mua vé vãng lai.');
      }
      
      // Có thể gắn thêm regex validate email/phone ở đây
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(guestEmail)) {
        throw new BadRequestException('Email không hợp lệ');
      }
    }

    if (!totalPrice) {
      throw new BadRequestException('Thiếu tổng tiền (totalPrice)');
    }

    return this.bookingService.holdSeats(userId, showtimeId, seatIds, totalPrice, guestEmail, guestPhone, promotionId, voucherCode, comboItems);
  }

  @Post('calculate-discount')
  async calculateDiscount(
    @Body('showtimeId') showtimeId: string,
    @Body('seatIds') seatIds: string[],
    @Body('promotionId') promotionId?: string,
    @Body('voucherCode') voucherCode?: string
  ) {
    return this.bookingService.calculateDiscount(showtimeId, seatIds, promotionId, voucherCode);
  }

  @Get('order/:orderId')
  async getOrderDetails(@Param('orderId') orderId: string) {
    return this.bookingService.getOrderDetails(orderId);
  }

  @Get('check-payment-status/:orderId')
  async checkPaymentStatus(@Param('orderId') orderId: string) {
    return this.bookingService.checkPaymentStatus(orderId);
  }

  @Post('confirm-payment')
  async confirmPayment(@Body('orderId') orderId: string) {
    if (!orderId) {
      throw new BadRequestException('Thiếu orderId');
    }
    return this.bookingService.confirmPayment(orderId);
  }
}
