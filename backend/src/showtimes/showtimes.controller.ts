import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ShowtimesService } from './showtimes.service';
import { PricingService } from './pricing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('showtimes')
export class ShowtimesController {
  constructor(
    private readonly showtimesService: ShowtimesService,
    private readonly pricingService: PricingService
  ) {}

  // 1. API: Xếp lịch chiếu (Manager / SuperAdmin)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Manager')
  @Post()
  createShowtime(@Body() data: { movieId: string; roomId: string; startTime: string }) {
    return this.showtimesService.createShowtime(data);
  }

  // 2. API: Lấy sơ đồ ghế (Public hoặc Customer)
  // Tính năng Lazy Loading được kích hoạt ngầm tại đây
  @Get(':id/seats')
  getShowtimeSeats(@Param('id') id: string) {
    return this.showtimesService.getShowtimeSeats(id);
  }

  // 3. API: Tính giá vé động (Customer / Staff)
  @Post(':id/pricing')
  calculatePrice(
    @Param('id') id: string,
    @Body('seatIds') seatIds: string[]
  ) {
    return this.pricingService.calculatePrice(id, seatIds);
  }
}
