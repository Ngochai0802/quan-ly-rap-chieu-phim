import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PricingService } from '../showtimes/pricing.service';
import { ORDER_STATUS, SEAT_STATUS } from '../common/constants/status.constants';
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
  ) {}

  async getStaffContext(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: { role: true },
        },
        cinemaManagers: {
          include: { cinema: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân viên.');
    }

    const roles = user.userRoles.map((userRole) => userRole.role.name);
    const assignedCinema = user.cinemaManagers[0]?.cinema;

    if (!assignedCinema) {
      throw new ForbiddenException('Tài khoản nhân viên chưa được gán rạp phụ trách.');
    }

    return {
      staff: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        roles,
      },
      cinema: {
        id: assignedCinema.id,
        name: assignedCinema.name,
        address: assignedCinema.address,
        city: assignedCinema.city,
      },
    };
  }

  async getTodayShowtimes(userId: string, dateStr?: string) {
    const context = await this.getStaffContext(userId);
    const targetDate = dateStr ? dayjs.tz(dateStr, 'Asia/Ho_Chi_Minh') : dayjs().tz('Asia/Ho_Chi_Minh');
    const startDate = targetDate.startOf('day').toDate();
    const endDate = targetDate.endOf('day').toDate();

    const showtimes = await this.prisma.showtime.findMany({
      where: {
        room: { cinemaId: context.cinema.id },
        startTime: { gte: startDate, lte: endDate },
      },
      include: {
        movie: true,
        room: true,
      },
      orderBy: { startTime: 'asc' },
    });

    const movies = showtimes.reduce((acc, showtime) => {
      const movieId = showtime.movie.id;
      if (!acc[movieId]) {
        acc[movieId] = {
          id: showtime.movie.id,
          title: showtime.movie.title,
          posterUrl: showtime.movie.imagePosterUrl,
          ageRating: showtime.movie.ageRestriction,
          duration: showtime.movie.duration,
          showtimes: [],
        };
      }

      acc[movieId].showtimes.push({
        id: showtime.id,
        startTime: showtime.startTime,
        endTime: showtime.endTime,
        basePrice: Number(showtime.basePrice),
        roomId: showtime.room.id,
        roomName: showtime.room.name,
      });

      return acc;
    }, {} as Record<string, any>);

    return {
      date: targetDate.format('YYYY-MM-DD'),
      cinema: context.cinema,
      movies: Object.values(movies),
    };
  }

  async createCounterOrder(userId: string, body: {
    showtimeId: string;
    showtimeSeatIds: string[];
    comboItems?: { concessionId: string; quantity: number }[];
    paymentMethod?: string;
  }) {
    const context = await this.getStaffContext(userId);
    const showtimeSeatIds = Array.from(new Set(body.showtimeSeatIds || []));

    if (!body.showtimeId) {
      throw new BadRequestException('Thiếu suất chiếu.');
    }

    if (showtimeSeatIds.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 ghế.');
    }

    const paymentMethod = body.paymentMethod === 'TRANSFER' ? 'TRANSFER' : 'CASH';
    const normalizedComboItems = (body.comboItems || [])
      .map((item) => ({
        concessionId: item.concessionId,
        quantity: Number(item.quantity),
      }))
      .filter((item) => item.concessionId && Number.isInteger(item.quantity) && item.quantity > 0);

    const showtimeSeats = await this.prisma.showtimeSeat.findMany({
      where: {
        id: { in: showtimeSeatIds },
        showtimeId: body.showtimeId,
      },
      include: {
        seat: true,
        showtime: {
          include: {
            room: true,
            movie: true,
          },
        },
      },
    });

    if (showtimeSeats.length !== showtimeSeatIds.length) {
      throw new BadRequestException('Danh sách ghế không hợp lệ.');
    }

    const showtime = showtimeSeats[0].showtime;
    if (showtime.room.cinemaId !== context.cinema.id) {
      throw new ForbiddenException('Suất chiếu không thuộc rạp nhân viên đang phụ trách.');
    }

    const unavailableSeat = showtimeSeats.find((showtimeSeat) => showtimeSeat.status !== SEAT_STATUS.AVAILABLE);
    if (unavailableSeat) {
      throw new ConflictException(`Ghế ${unavailableSeat.seat.row}${unavailableSeat.seat.number} đã bị bán hoặc đang được giữ.`);
    }

    const pricingResult = await this.pricingService.calculatePrice(
      body.showtimeId,
      showtimeSeats.map((showtimeSeat) => showtimeSeat.seatId),
    );
    const priceBySeatId = new Map(
      pricingResult.ticketDetails.map((ticket) => [ticket.seatId, Number(ticket.finalPrice)]),
    );

    const concessions = normalizedComboItems.length > 0
      ? await this.prisma.concession.findMany({
          where: {
            id: { in: normalizedComboItems.map((item) => item.concessionId) },
            status: 'Available',
          },
        })
      : [];

    if (concessions.length !== normalizedComboItems.length) {
      throw new BadRequestException('Combo không tồn tại hoặc không còn bán.');
    }

    const concessionById = new Map(concessions.map((concession) => [concession.id, concession]));
    const orderComboItems = normalizedComboItems.map((item) => {
      const concession = concessionById.get(item.concessionId)!;
      const priceAtPurchase = Number(concession.price);
      return {
        concessionId: item.concessionId,
        quantity: item.quantity,
        priceAtPurchase,
        lineTotal: priceAtPurchase * item.quantity,
      };
    });
    const combosTotal = orderComboItems.reduce((total, item) => total + item.lineTotal, 0);
    const totalPrice = Number(pricingResult.totalPrice) + combosTotal;
    const orderCode = 'POS' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 1000);
    const isCashPayment = paymentMethod === 'CASH';

    return this.prisma.$transaction(async (tx) => {
      const reserveSeats = await tx.showtimeSeat.updateMany({
        where: {
          id: { in: showtimeSeatIds },
          showtimeId: body.showtimeId,
          status: SEAT_STATUS.AVAILABLE,
        },
        data: {
          status: isCashPayment ? SEAT_STATUS.SOLD : SEAT_STATUS.LOCKED,
          lockedUntil: isCashPayment ? null : new Date(Date.now() + 5 * 60 * 1000),
          lockedByUserId: isCashPayment ? null : userId,
          lockedByGuestEmail: null,
          lockedByGuestPhone: null,
        },
      });

      if (reserveSeats.count !== showtimeSeatIds.length) {
        throw new ConflictException('Có ghế vừa bị bán hoặc giữ bởi người khác. Vui lòng tải lại sơ đồ ghế.');
      }

      for (const item of orderComboItems) {
        const existingStock = await tx.inventoryStock.findUnique({
          where: {
            cinemaId_concessionId: {
              cinemaId: context.cinema.id,
              concessionId: item.concessionId,
            },
          },
        });

        if (existingStock) {
          if (existingStock.stockQuantity < item.quantity) {
            const concession = concessionById.get(item.concessionId);
            throw new ConflictException(`${concession?.name || 'Combo'} không đủ tồn kho tại rạp.`);
          }

          if (isCashPayment) {
            await tx.inventoryStock.update({
              where: {
                cinemaId_concessionId: {
                  cinemaId: context.cinema.id,
                  concessionId: item.concessionId,
                },
              },
              data: {
                stockQuantity: { decrement: item.quantity },
              },
            });
          }
        }
      }

      const order = await tx.order.create({
        data: {
          userId: null,
          guestEmail: null,
          guestPhone: null,
          cinemaId: context.cinema.id,
          totalPrice,
          status: isCashPayment ? ORDER_STATUS.COMPLETED : ORDER_STATUS.PENDING,
          orderCode,
        },
      });

      await tx.ticket.createMany({
        data: showtimeSeats.map((showtimeSeat) => ({
          orderId: order.id,
          showtimeSeatId: showtimeSeat.id,
          finalPrice: priceBySeatId.get(showtimeSeat.seatId) || showtime.basePrice,
        })),
      });

      if (orderComboItems.length > 0) {
        await tx.orderItem.createMany({
          data: orderComboItems.map((item) => ({
            orderId: order.id,
            concessionId: item.concessionId,
            quantity: item.quantity,
            priceAtPurchase: item.priceAtPurchase,
          })),
        });
      }

      await tx.orderPayment.create({
        data: {
          orderId: order.id,
          method: paymentMethod,
          amount: totalPrice,
          status: isCashPayment ? 'Success' : 'Pending',
        },
      });

      return {
        message: isCashPayment ? 'Bán vé tại quầy thành công.' : 'Đã tạo mã chuyển khoản. Vui lòng chờ khách thanh toán.',
        order: {
          id: order.id,
          orderCode: order.orderCode,
          totalPrice,
          status: order.status,
          paymentMethod,
        },
        bankConfig: {
          bankId: process.env.BANK_ID || 'MB',
          bankAccountNo: process.env.BANK_ACCOUNT_NO || '',
          bankAccountName: process.env.BANK_ACCOUNT_NAME || 'HAIBAO CINEMA',
        },
        movie: {
          id: showtime.movie.id,
          title: showtime.movie.title,
        },
        showtime: {
          id: showtime.id,
          startTime: showtime.startTime,
          roomName: showtime.room.name,
        },
        seats: showtimeSeats.map((showtimeSeat) => ({
          id: showtimeSeat.id,
          seatNumber: `${showtimeSeat.seat.row}${showtimeSeat.seat.number}`,
          seatType: showtimeSeat.seat.type,
          price: priceBySeatId.get(showtimeSeat.seatId) || Number(showtime.basePrice),
        })),
        orderItems: orderComboItems.map((item) => ({
          concessionId: item.concessionId,
          name: concessionById.get(item.concessionId)?.name,
          quantity: item.quantity,
          priceAtPurchase: item.priceAtPurchase,
          lineTotal: item.lineTotal,
        })),
      };
    });
  }

  async scanTicket(userId: string, rawCode: string) {
    const context = await this.getStaffContext(userId);
    const code = String(rawCode || '').trim();

    if (!code) {
      throw new BadRequestException('Vui lòng nhập hoặc quét mã vé.');
    }

    const order = await this.prisma.order.findFirst({
      where: {
        orderCode: code,
      },
      include: {
        orderItems: {
          include: { concession: true },
        },
        tickets: {
          include: {
            qrCodes: true,
            showtimeSeat: {
              include: {
                seat: true,
                showtime: {
                  include: {
                    movie: true,
                    room: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!order || order.tickets.length === 0) {
      throw new NotFoundException('Không tìm thấy vé theo mã này.');
    }

    if (order.status !== ORDER_STATUS.COMPLETED) {
      throw new BadRequestException('Đơn này chưa thanh toán thành công nên chưa được vào phòng chiếu.');
    }

    const firstTicket = order.tickets[0];
    const showtime = firstTicket.showtimeSeat.showtime;

    if (showtime.room.cinemaId !== context.cinema.id) {
      throw new ForbiddenException('Vé này không thuộc rạp nhân viên đang phụ trách.');
    }

    const usedTicket = order.tickets.find((ticket) =>
      ticket.qrCodes.some((qrCode) => qrCode.status === 'Used'),
    );

    if (usedTicket) {
      throw new ConflictException('Vé này đã được soát trước đó.');
    }

    const scannedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      for (const ticket of order.tickets) {
        const existingQrCode = ticket.qrCodes[0];
        if (existingQrCode) {
          await tx.ticketQRCode.update({
            where: { id: existingQrCode.id },
            data: {
              status: 'Used',
              usedAt: scannedAt,
              scannedByUserId: userId,
            },
          });
        } else {
          await tx.ticketQRCode.create({
            data: {
              ticketId: ticket.id,
              qrCodeHash: `${order.orderCode}:${ticket.id}`,
              status: 'Used',
              usedAt: scannedAt,
              scannedByUserId: userId,
            },
          });
        }
      }
    });

    return {
      message: 'Vé hợp lệ. Đã soát vé thành công.',
      scannedAt,
      order: {
        id: order.id,
        orderCode: order.orderCode,
        totalPrice: Number(order.totalPrice),
        status: order.status,
      },
      movie: {
        id: showtime.movie.id,
        title: showtime.movie.title,
        posterUrl: showtime.movie.imagePosterUrl,
        ageRestriction: showtime.movie.ageRestriction,
        duration: showtime.movie.duration,
      },
      showtime: {
        id: showtime.id,
        startTime: showtime.startTime,
        roomName: showtime.room.name,
        cinemaName: context.cinema.name,
      },
      seats: order.tickets.map((ticket) => ({
        id: ticket.showtimeSeat.id,
        seatNumber: `${ticket.showtimeSeat.seat.row}${ticket.showtimeSeat.seat.number}`,
        seatType: ticket.showtimeSeat.seat.type,
        price: Number(ticket.finalPrice),
      })),
      orderItems: order.orderItems.map((item) => ({
        concessionId: item.concessionId,
        name: item.concession.name,
        quantity: item.quantity,
        priceAtPurchase: Number(item.priceAtPurchase),
        lineTotal: Number(item.priceAtPurchase) * item.quantity,
      })),
    };
  }
}
