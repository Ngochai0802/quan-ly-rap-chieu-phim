import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SEAT_STATUS } from '../common/constants/status.constants';
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

const normalizeCityName = (value?: string | null) => {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  if (
    normalized.includes('hochiminh') ||
    normalized.includes('tphcm') ||
    normalized.includes('hcm') ||
    normalized.includes('saigon')
  ) {
    return 'hochiminh';
  }

  return normalized;
};

@Injectable()
export class ShowtimesService {
  constructor(private prisma: PrismaService) {}

  // 0. Thuật toán Lấy danh sách suất chiếu (Grouping Logic)
  async findAll(movieId: string, city?: string, dateStr?: string) {
    if (!movieId) throw new BadRequestException('movieId is required');

    let targetDate = dayjs().tz('Asia/Ho_Chi_Minh');

    if (dateStr) {
      targetDate = dayjs.tz(dateStr, 'Asia/Ho_Chi_Minh');
    }

    const startDate = targetDate.startOf('day').toDate();
    const endDate = targetDate.endOf('day').toDate();
    const normalizedCity = city?.trim();

    const whereCondition: any = {
      movieId,
      startTime: {
        gte: startDate,
        lte: endDate,
      }
    };

    whereCondition.room = {
      cinema: {
        status: 'Active'
      }
    };

    const allShowtimes = await this.prisma.showtime.findMany({
      where: whereCondition,
      include: {
        room: {
          include: {
            cinema: true
          }
        }
      },
      orderBy: { startTime: 'asc' }
    });

    const rawShowtimes = normalizedCity && normalizedCity !== '__ALL__'
      ? allShowtimes.filter((showtime) =>
          normalizeCityName(showtime.room.cinema.city) === normalizeCityName(normalizedCity)
        )
      : allShowtimes;

    // Gom nhóm bằng Javascript (RAM) theo Cinema -> Room -> Showtimes
    const groupedData = rawShowtimes.reduce((acc, curr) => {
      const cinemaId = curr.room.cinema.id;
      const cinemaName = curr.room.cinema.name;
      const roomId = curr.room.id;
      const roomName = curr.room.name;

      if (!acc[cinemaId]) {
        acc[cinemaId] = {
          cinemaId,
          cinemaName,
          rooms: {}
        };
      }

      if (!acc[cinemaId].rooms[roomId]) {
        acc[cinemaId].rooms[roomId] = {
          roomId,
          roomName,
          showtimes: []
        };
      }

      acc[cinemaId].rooms[roomId].showtimes.push({
        showtimeId: curr.id,
        startTime: curr.startTime,
        endTime: curr.endTime,
        basePrice: curr.basePrice
      });

      return acc;
    }, {} as Record<string, any>);

    // Chuyển Object thành Array để Frontend dễ map()
    const groupedByCinema = Object.values(groupedData).map((cinema: any) => ({
      cinemaId: cinema.cinemaId,
      cinemaName: cinema.cinemaName,
      rooms: Object.values(cinema.rooms)
    }));
    return groupedByCinema;
  }

  // 0.2. Lấy thông tin 1 suất chiếu cụ thể
  async findOne(id: string) {
    const showtime = await this.prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: true,
        room: {
          include: {
            cinema: true
          }
        }
      }
    });
    if (!showtime) throw new NotFoundException('Không tìm thấy suất chiếu');
    
    // Đính kèm luôn Bảng giá phụ thu để Frontend tự tính giá (Network Flooding Fix)
    const priceSettings = await this.prisma.priceSetting.findMany({
      where: {
        OR: [
          { cinemaId: showtime.room.cinemaId },
          { cinemaId: null }
        ]
      }
    });

    return {
      showtime,
      priceSettings
    };
  }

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
          status: SEAT_STATUS.AVAILABLE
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

    // [LAZY EXPIRATION] Nếu ghế đang giữ chỗ (status = 1) nhưng khóa đã hết hạn, trả về giao diện là ghế TRỐNG
    const now = new Date();
    return seats.map(seat => {
      if (seat.status === SEAT_STATUS.LOCKED && seat.lockedUntil && seat.lockedUntil < now) {
        return {
          ...seat,
          status: SEAT_STATUS.AVAILABLE,
          lockedUntil: null,
          lockedByUserId: null
        };
      }
      return seat;
    });
  }

  // 3. API mới: Lấy cấu trúc Cây (Tree) cho Đặt Vé Nhanh (Super Cascading)
  async getShowtimesTreeByCinema(cinemaId: string) {
    if (!cinemaId) throw new BadRequestException('cinemaId is required');

    const today = dayjs().startOf('day').toDate();

    // 1. Lấy toàn bộ suất chiếu của Rạp này từ hôm nay trở đi
    const showtimes = await this.prisma.showtime.findMany({
      where: {
        room: { cinemaId },
        startTime: { gte: today }
      },
      include: {
        movie: true,
        room: true
      },
      orderBy: { startTime: 'asc' }
    });

    // 2. Thuật toán "Gom Cây" (Reduce into Tree)
    // Cấu trúc mong muốn: Movie -> Date -> Showtimes
    const tree = showtimes.reduce((acc, st) => {
      const movieId = st.movie.id;
      
      // Khởi tạo cành Phim nếu chưa có
      if (!acc[movieId]) {
        acc[movieId] = {
          id: st.movie.id,
          title: st.movie.title,
          dates: {} // Chứa các cành Ngày
        };
      }

      // Format ngày (Ví dụ: 2026-07-07)
      const dateStr = dayjs(st.startTime).tz('Asia/Ho_Chi_Minh').format('YYYY-MM-DD');
      
      // Khởi tạo cành Ngày nếu chưa có
      if (!acc[movieId].dates[dateStr]) {
        acc[movieId].dates[dateStr] = {
          date: dateStr,
          showtimes: [] // Chứa các lá Suất chiếu
        };
      }

      // Thêm lá Suất chiếu vào cành Ngày
      acc[movieId].dates[dateStr].showtimes.push({
        id: st.id,
        startTime: st.startTime,
        endTime: st.endTime,
        roomName: st.room.name
      });

      return acc;
    }, {} as Record<string, any>);

    // 3. Chuyển đổi Object map thành Array cho Frontend dễ render (Dùng Object.values)
    return Object.values(tree).map((movie: any) => ({
      id: movie.id,
      title: movie.title,
      dates: Object.values(movie.dates)
    }));
  }

  // 1. API: Lấy suất chiếu theo rạp (Tối ưu query từ bảng Movie, xử lý múi giờ)
  async findByCinema(cinemaId: string, dateStr?: string) {
    if (!cinemaId) throw new BadRequestException('cinemaId is required');

    // Chống lỗi múi giờ: Parse chuỗi ngày về múi giờ VN
    let targetDate = dayjs().tz('Asia/Ho_Chi_Minh');
    if (dateStr) {
      targetDate = dayjs.tz(dateStr, 'Asia/Ho_Chi_Minh');
    }

    const startDate = targetDate.startOf('day').toDate();
    const endDate = targetDate.endOf('day').toDate();

    // Lấy Phim -> gom mảng Suất chiếu (Đã lọc theo ngày + Rạp) -> gom Phòng
    const movies = await this.prisma.movie.findMany({
      where: {
        showtimes: {
          some: {
            room: { cinemaId },
            startTime: { gte: startDate, lte: endDate }
          }
        }
      },
      include: {
        showtimes: {
          where: {
            room: { cinemaId },
            startTime: { gte: startDate, lte: endDate }
          },
          orderBy: { startTime: 'asc' },
          include: {
            room: true
          }
        }
      }
    });

    // Gom nhóm tầng 2: Phim -> Room Format (theo tên phòng) -> Giờ chiếu
    return movies.map((movie: any) => {
      // Nhóm suất chiếu theo định dạng phòng (VD: 2D, 3D, IMAX)
      const roomGroups = movie.showtimes.reduce((acc: any, st: any) => {
        // Dựa vào tên phòng (e.g. "P.1 (IMAX)", "P.2 (2D)") để extract định dạng. 
        // Giả sử tên phòng chứa định dạng hoặc gom tạm theo tên.
        const format = st.room.name.includes('IMAX') ? 'IMAX 3D' 
                     : st.room.name.includes('3D') ? '3D' 
                     : '2D - Phụ đề';
                     
        if (!acc[format]) acc[format] = [];
        acc[format].push(st);
        return acc;
      }, {});

      return {
        id: movie.id,
        title: movie.title,
        posterUrl: movie.imagePosterUrl,
        ageRating: movie.ageRestriction,
        duration: movie.duration,
        formats: Object.entries(roomGroups).map(([format, showtimes]) => ({
          format,
          showtimes
        }))
      };
    });
  }
}
