import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

type CounterOrderBody = {
  showtimeId: string;
  showtimeSeatIds: string[];
  comboItems?: { concessionId: string; quantity: number }[];
  paymentMethod?: string;
};

type ScanTicketBody = {
  code: string;
};

@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Staff')
  @Get('me')
  getMe(@Req() req: any) {
    return this.staffService.getStaffContext(req.user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Staff')
  @Get('showtimes')
  getTodayShowtimes(@Req() req: any, @Query('date') date?: string) {
    return this.staffService.getTodayShowtimes(req.user.userId, date);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Staff')
  @Post('orders')
  createCounterOrder(@Req() req: any, @Body() body: CounterOrderBody) {
    return this.staffService.createCounterOrder(req.user.userId, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Staff')
  @Post('tickets/scan')
  scanTicket(@Req() req: any, @Body() body: ScanTicketBody) {
    return this.staffService.scanTicket(req.user.userId, body.code);
  }
}
