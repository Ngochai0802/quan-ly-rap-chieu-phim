import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class ShowtimesService {
  constructor(private prisma: PrismaService) {}

  // 1. Thuật toán tạo Lịch chiếu (Smart Scheduler)
  async createShowtime(data: { movieId: string; roomId: string; startTime: string }) {
    // Ép chuẩn múi giờ khi nhận vào
    const startTimeDate = dayjs(data.startTime).tz('Asia/Ho_Chi_Minh').toDate();

    // Lấy thông tin phim để biết thời lượng
    const movie = await this.prisma.movie.findUnique({ where: { id: data.movieId } });
    if (!movie) throw new NotFoundException('Phim không tồn tại');

    // Tính End Time = Start Time + Duration + 20p dọn vệ sinh
    const endTimeDate = dayjs(startTimeDate)
      .add(movie.duration, 'minute')
      .add(20, 'minute')
      .toDate();

    // KIỂM TRA ĐỤNG ĐỘ LỊCH (COLLISION DETECTION)
    // Công thức: max(StartA, StartB) < min(EndA, EndB)
    const isCollision = await this.prisma.showtime.findFirst({
      where: {
        roomId: data.roomId,
        startTime: { lt: endTimeDate },
        endTime: { gt: startTimeDate },
      },
    });

    if (isCollision) {
      throw new ConflictException(
        `Đụng độ lịch chiếu! Phòng này đã có suất chiếu từ ${dayjs(isCollision.startTime).tz('Asia/Ho_Chi_Minh').format('HH:mm')} đến ${dayjs(isCollision.endTime).tz('Asia/Ho_Chi_Minh').format('HH:mm')}`
      );
    }

    // Lấy giá gốc của rạp làm basePrice cho suất chiếu
    const room = await this.prisma.room.findUnique({
      where: { id: data.roomId },
      include: { cinema: true }
    });

    if (!room) throw new NotFoundException('Phòng chiếu không tồn tại');

    // Lưu suất chiếu (TUYỆT ĐỐI KHÔNG TẠO GHẾ Ở ĐÂY - LAZY LOADING)
    const newShowtime = await this.prisma.showtime.create({
      data: {
        movieId: data.movieId,
        roomId: data.roomId,
        startTime: startTimeDate,
        endTime: endTimeDate,
        basePrice: room.cinema.basePrice,
      },
    });

    return {
      message: 'Tạo lịch chiếu thành công!',
      showtime: newShowtime,
    };
  }

  // 2. Thuật toán lấy Sơ đồ ghế (Kèm Lazy Loading)
  async getShowtimeSeats(showtimeId: string) {
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: { room: true }
    });

    if (!showtime) throw new NotFoundException('Không tìm thấy suất chiếu');

    // Kiểm tra xem sơ đồ ghế của suất này đã được sinh ra chưa?
    const existingSeatsCount = await this.prisma.showtimeSeat.count({
      where: { showtimeId: showtimeId }
    });

    if (existingSeatsCount === 0) {
      // BẮT ĐẦU LAZY LOADING
      // Try-catch để giải quyết bài toán Concurrency (2 khách cùng bấm vào)
      try {
        const roomSeats = await this.prisma.seat.findMany({
          where: { roomId: showtime.roomId }
        });

        const showtimeSeatsData = roomSeats.map(seat => ({
          showtimeId: showtimeId,
          seatId: seat.id,
          status: 0 // 0: Trống
        }));

        // Bắn 1 lệnh CreateMany duy nhất xuống DB
        await this.prisma.showtimeSeat.createMany({
          data: showtimeSeatsData
        });
        
        console.log(`[Lazy Loading] Đã sinh thành công ${showtimeSeatsData.length} ghế cho suất chiếu ${showtimeId}`);
      } catch (error) {
        // Nếu dính Unique Constraint (Do 1 Request khác đã nhanh tay tạo trước vài mili-giây)
        // Ta chỉ việc nuốt lỗi (swallow) và đi tiếp, vì mục đích tạo ghế đã được luồng kia hoàn thành.
        console.log(`[Concurrency] Bỏ qua lệnh tạo vì luồng khác đã tạo ghế cho suất chiếu ${showtimeId}`);
      }
    }

    // Lúc này chắc chắn đã có ghế, query lên trả cho Client
    const seats = await this.prisma.showtimeSeat.findMany({
      where: { showtimeId: showtimeId },
      include: { seat: true },
      orderBy: [
        { seat: { row: 'asc' } },
        { seat: { number: 'asc' } }
      ]
    });

    return seats;
  }
}
