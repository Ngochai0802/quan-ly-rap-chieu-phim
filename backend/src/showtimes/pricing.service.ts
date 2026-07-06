import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class PricingService {
  constructor(private prisma: PrismaService) {}

  // Cỗ máy tính Giá vé động (Dynamic Pricing Engine)
  async calculatePrice(showtimeId: string, seatIds: string[]) {
    // 1. Lấy thông tin Suất chiếu và Rạp
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: {
        room: {
          include: { cinema: true }
        }
      }
    });

    if (!showtime) throw new NotFoundException('Không tìm thấy suất chiếu');

    const cinemaId = showtime.room.cinemaId;
    const basePrice = Number(showtime.basePrice);

    // 2. Xác định các Biến số thời gian (DayType & TimeType)
    // Lưu ý kỹ thuật: Ép chuẩn về múi giờ Việt Nam (Asia/Ho_Chi_Minh) để tránh Timezone Trap
    const showtimeStart = dayjs(showtime.startTime).tz('Asia/Ho_Chi_Minh');
    const dayOfWeek = showtimeStart.day(); // 0: Sun, 1: Mon, ..., 6: Sat
    const hour = showtimeStart.hour();

    // Xác định Day Type (Cuối tuần: T7, CN)
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayType = isWeekend ? 'Weekend' : 'Weekday';

    // Xác định Time Type (Giờ vàng: 18h - 22h)
    const isPeakTime = hour >= 18 && hour <= 22;
    const timeType = isPeakTime ? 'Peak' : 'Standard';

    // 3. Lấy Bảng giá phụ thu (PriceSettings) của Rạp này
    const priceSettings = await this.prisma.priceSetting.findMany({
      where: {
        OR: [
          { cinemaId: cinemaId },
          { cinemaId: null } // Bảng giá áp dụng chung toàn quốc nếu Rạp không có giá riêng
        ]
      }
    });

    // Helper: Tìm phụ thu trong PriceSettings
    const getSurcharge = (type: keyof typeof priceSettings[0], value: string) => {
      let setting = priceSettings.find(p => p.cinemaId === cinemaId && p[type] === value);
      if (!setting) {
         setting = priceSettings.find(p => p.cinemaId === null && p[type] === value);
      }
      return setting ? Number(setting.additionalPrice) : 0;
    };

    const daySurcharge = getSurcharge('dayType', dayType);
    const timeSurcharge = getSurcharge('timeType', timeType);

    // 4. Lấy danh sách Ghế khách hàng chọn
    const seats = await this.prisma.seat.findMany({
      where: { id: { in: seatIds } }
    });

    // 5. Cộng dồn giá cho từng vé
    let totalPrice = 0;
    const ticketDetails = seats.map(seat => {
      const seatSurcharge = getSurcharge('seatType', seat.type);
      
      const finalTicketPrice = basePrice + daySurcharge + timeSurcharge + seatSurcharge;
      totalPrice += finalTicketPrice;

      return {
        seatId: seat.id,
        seatName: `${seat.row}${seat.number}`,
        seatType: seat.type,
        basePrice,
        daySurcharge,
        timeSurcharge,
        seatSurcharge,
        finalPrice: finalTicketPrice
      };
    });

    return {
      showtimeId,
      cinemaName: showtime.room.cinema.name,
      timeInfo: {
        startTime: showtimeStart.format('YYYY-MM-DD HH:mm:ss'),
        dayType,
        timeType,
      },
      totalTickets: seats.length,
      totalPrice,
      ticketDetails
    };
  }
}
