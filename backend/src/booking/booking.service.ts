import { Injectable, ConflictException, InternalServerErrorException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { PricingService } from '../showtimes/pricing.service';
import { ORDER_STATUS, SEAT_STATUS } from '../common/constants/status.constants';

type ComboItemInput = {
  concessionId: string;
  quantity: number;
};

@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly pricingService: PricingService,
  ) {}

  private readonly unlockLuaScript = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
    else
        return 0
    end
  `;

  async holdSeats(userId: string | null, showtimeId: string, seatIds: string[], _originalPrice: number, guestEmail?: string, guestPhone?: string, promotionId?: string, voucherCode?: string, comboItems: ComboItemInput[] = []) {
    if (!seatIds || seatIds.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 ghế');
    }

    // 0. Tính lại giá vé thực tế qua hệ thống Khuyến mãi
    const pricingResult = await this.pricingService.calculatePrice(showtimeId, seatIds);
    const { discountValue } = await this.calculateDiscount(showtimeId, seatIds, promotionId, voucherCode);
    const seatsFinalPrice = Math.max(0, pricingResult.totalPrice - discountValue);

    const normalizedComboItems = (comboItems || [])
      .map((item) => ({
        concessionId: item.concessionId,
        quantity: Number(item.quantity),
      }))
      .filter((item) => item.concessionId && Number.isInteger(item.quantity) && item.quantity > 0);

    const concessions = normalizedComboItems.length > 0
      ? await this.prisma.concession.findMany({
          where: {
            id: { in: normalizedComboItems.map((item) => item.concessionId) },
            status: 'Available',
          },
        })
      : [];

    if (concessions.length !== normalizedComboItems.length) {
      throw new BadRequestException('Combo không tồn tại hoặc không còn bán');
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
    const finalPrice = seatsFinalPrice + combosTotal;

    // 1. Thuật toán Smart Matching cho Khách Vãng lai
    let finalUserId = userId;
    if (!finalUserId && guestEmail && guestPhone) {
      const existingUser = await this.prisma.user.findFirst({
        where: { OR: [{ email: guestEmail }, { phoneNumber: guestPhone }] }
      });
      if (existingUser) {
        finalUserId = existingUser.id;
      }
    }

    const lockValue = finalUserId ? finalUserId : `guest:${guestEmail}`;
    const redisClient = this.redis.getClient();
    const ttlSeconds = 300; 
    const lockedKeys: string[] = [];
    
    // 1. Khóa trên Redis
    const pipeline = redisClient.pipeline();
    seatIds.forEach(seatId => {
      const lockKey = `seat_lock:${showtimeId}:${seatId}`;
      pipeline.set(lockKey, lockValue, 'EX', ttlSeconds, 'NX');
    });

    const results = await pipeline.exec();
    if (!results) {
      throw new InternalServerErrorException('Không thể thực thi lệnh khóa ghế trên Redis');
    }

    let isAllSuccess = true;
    for (let i = 0; i < seatIds.length; i++) {
      const [err, result] = results[i];
      if (err || result !== 'OK') {
        isAllSuccess = false;
        break;
      }
      lockedKeys.push(`seat_lock:${showtimeId}:${seatIds[i]}`);
    }

    if (!isAllSuccess) {
      if (lockedKeys.length > 0) {
        const unlockPipeline = redisClient.pipeline();
        lockedKeys.forEach(key => {
          unlockPipeline.eval(this.unlockLuaScript, 1, key, lockValue);
        });
        await unlockPipeline.exec();
      }
      throw new ConflictException('Ghế bạn chọn vừa có người nhanh tay hơn xí rồi!');
    }

    // 2. Ghi nhận xuống Database bằng Transaction
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const lockExpiration = new Date(Date.now() + ttlSeconds * 1000);
        
        // Update ShowtimeSeat
        const updateResult = await tx.showtimeSeat.updateMany({
          where: {
            showtimeId: showtimeId,
            seatId: { in: seatIds },
            OR: [
              { status: SEAT_STATUS.AVAILABLE },
              { status: SEAT_STATUS.LOCKED, lockedUntil: { lt: new Date() } }
            ]
          },
          data: {
            status: SEAT_STATUS.LOCKED,
            lockedByUserId: finalUserId,
            lockedByGuestEmail: !finalUserId ? guestEmail : null,
            lockedByGuestPhone: !finalUserId ? guestPhone : null,
            lockedUntil: lockExpiration
          }
        });

        if (updateResult.count !== seatIds.length) {
          throw new ConflictException('Lỗi đồng bộ: Ghế đã bị bán hoặc khóa dưới DB');
        }

        // Tạo Hóa đơn (Order) PENDING
        const showtime = await tx.showtime.findUnique({
          where: { id: showtimeId },
          include: { room: true }
        });

        if (!showtime) throw new Error("Showtime not found");

        const orderCode = 'ORD' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 1000);
        
        const order = await tx.order.create({
          data: {
            userId: finalUserId,
            guestEmail: !finalUserId ? guestEmail : null,
            guestPhone: !finalUserId ? guestPhone : null,
            cinemaId: showtime.room.cinemaId,
            totalPrice: finalPrice,
            promotionId: promotionId || null,
            status: ORDER_STATUS.PENDING,
            orderCode: orderCode
          }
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

        // Lấy danh sách ShowtimeSeat tương ứng để tạo Ticket gắn chặt vào order.id
        const targetShowtimeSeats = await tx.showtimeSeat.findMany({
          where: {
            showtimeId: showtimeId,
            seatId: { in: seatIds }
          }
        });

        if (targetShowtimeSeats.length > 0) {
          const pricePerSeat = finalPrice / targetShowtimeSeats.length;
          await tx.ticket.createMany({
            data: targetShowtimeSeats.map(st => ({
              orderId: order.id,
              showtimeSeatId: st.id,
              finalPrice: pricePerSeat
            }))
          });
        }

        return order;
      });
      
      return {
        message: 'Giữ ghế thành công',
        orderId: result.id,
        lockedUntil: new Date(Date.now() + ttlSeconds * 1000)
      };
      
    } catch (error) {
      const unlockPipeline = redisClient.pipeline();
      lockedKeys.forEach(key => {
        unlockPipeline.eval(this.unlockLuaScript, 1, key, lockValue);
      });
      await unlockPipeline.exec();
      
      if (error instanceof ConflictException) throw error;
      console.error(error);
      throw new InternalServerErrorException('Lỗi máy chủ khi lưu giữ ghế');
    }
  }

  async calculateDiscount(showtimeId: string, seatIds: string[], promotionId?: string, voucherCode?: string) {
    const pricingResult = await this.pricingService.calculatePrice(showtimeId, seatIds || []);
    const originalPrice = pricingResult.totalPrice;

    if (!promotionId && !voucherCode) {
      return { finalPrice: originalPrice, discountValue: 0 };
    }

    const showtime = await this.prisma.showtime.findUnique({ where: { id: showtimeId } });
    if (!showtime) throw new BadRequestException('Suất chiếu không tồn tại');

    let promotion = null;
    if (promotionId) {
      promotion = await this.prisma.promotion.findUnique({ where: { id: promotionId } });
    } else if (voucherCode) {
      const voucher = await this.prisma.voucher.findUnique({
        where: { code: voucherCode },
        include: { promotion: true }
      });
      if (voucher) promotion = voucher.promotion;
    }

    if (!promotion) throw new BadRequestException('Mã khuyến mãi không tồn tại');

    // Kiểm tra JSON conditions ở đây
    if (promotion.conditions) {
      try {
        const cond = JSON.parse(promotion.conditions as string);
        const stDate = new Date(showtime.startTime);
        
        if (cond.dayOfWeek && stDate.getDay() !== cond.dayOfWeek) {
           throw new BadRequestException('Khuyến mãi không áp dụng cho ngày này');
        }
        
        if (cond.timeBefore) {
           const hours = stDate.getHours();
           const beforeHour = parseInt(cond.timeBefore.split(':')[0]);
           const afterHour = cond.timeAfter ? parseInt(cond.timeAfter.split(':')[0]) : 0;
           if (hours >= beforeHour && hours < afterHour) {
               throw new BadRequestException('Khuyến mãi không áp dụng cho khung giờ này');
           }
        }
      } catch(e) {
         if (e instanceof BadRequestException) throw e;
      }
    }

    // Tính toán discount theo quy tắc Bọc Thép
    let discountValue = 0;
    if (promotion.discountConfig) {
      try {
        const config = JSON.parse(promotion.discountConfig as string);
        
        if (config.type === 'percentage') {
          discountValue = (originalPrice * config.value) / 100;
        } else if (config.type === 'fixed_price') {
          // Lấy danh sách giá từng vé, sắp xếp từ Cao xuống Thấp
          const seatPrices = pricingResult.ticketDetails
            .map(t => t.finalPrice)
            .sort((a, b) => b - a);

          const maxTickets = config.maxTickets || 1;
          const ticketsToDiscount = Math.min(seatPrices.length, maxTickets);

          for (let i = 0; i < ticketsToDiscount; i++) {
             const originalSeatPrice = seatPrices[i];
             if (originalSeatPrice > config.value) {
                 discountValue += (originalSeatPrice - config.value);
             }
          }
        }
      } catch(e) {}
    }

    return { 
      finalPrice: Math.max(0, originalPrice - discountValue), 
      discountValue,
      promotionName: promotion.name 
    };
  }

  async getOrderDetails(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        cinema: true,
        promotion: true,
        orderItems: {
          include: {
            concession: true,
          },
        },
        tickets: {
          include: {
            showtimeSeat: {
              include: {
                seat: true,
                showtime: {
                  include: {
                    movie: true,
                    room: {
                      include: { cinema: true }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    let seatItems: any[] = [];
    if (order.tickets && order.tickets.length > 0) {
      seatItems = order.tickets.map(t => t.showtimeSeat).filter(Boolean);
    } else {
      // Fallback cho đơn hàng cũ chưa có Ticket records
      const seatConditions: any[] = [];
      if (order.userId) seatConditions.push({ lockedByUserId: order.userId });
      if (order.guestEmail) seatConditions.push({ lockedByGuestEmail: order.guestEmail });

      seatItems = await this.prisma.showtimeSeat.findMany({
        where: {
          OR: seatConditions.length > 0 ? seatConditions : undefined,
          status: { in: [SEAT_STATUS.LOCKED, SEAT_STATUS.SOLD] }
        },
        include: {
          seat: true,
          showtime: {
            include: {
              movie: true,
              room: {
                include: { cinema: true }
              }
            }
          }
        },
        orderBy: { lockedUntil: 'desc' }
      });
    }

    const firstItem = seatItems[0];

    return {
      order: {
        id: order.id,
        orderCode: order.orderCode,
        totalPrice: Number(order.totalPrice),
        status: order.status,
        createdAt: order.createdAt,
        guestEmail: order.guestEmail,
        guestPhone: order.guestPhone,
      },
      bankConfig: {
        bankId: process.env.BANK_ID || 'MB',
        bankAccountNo: process.env.BANK_ACCOUNT_NO || '',
        bankAccountName: process.env.BANK_ACCOUNT_NAME || 'HAIBAO CINEMA'
      },
      movie: firstItem?.showtime?.movie ? {
        id: firstItem.showtime.movie.id,
        title: firstItem.showtime.movie.title,
        titleEn: firstItem.showtime.movie.titleEn,
        imagePosterUrl: firstItem.showtime.movie.imagePosterUrl,
        duration: firstItem.showtime.movie.duration,
        ageRestriction: firstItem.showtime.movie.ageRestriction,
      } : null,
      showtime: firstItem?.showtime ? {
        id: firstItem.showtime.id,
        startTime: firstItem.showtime.startTime,
        roomName: firstItem.showtime.room.name,
        cinemaName: firstItem.showtime.room.cinema.name,
      } : null,
      seats: seatItems.map(s => ({
        id: s.seat.id,
        seatNumber: `${s.seat.row}${s.seat.number}`,
        seatType: s.seat.type,
      })),
      orderItems: order.orderItems.map((item) => ({
        id: item.id,
        concessionId: item.concessionId,
        name: item.concession.name,
        imageUrl: item.concession.imageUrl,
        quantity: item.quantity,
        priceAtPurchase: Number(item.priceAtPurchase),
        lineTotal: Number(item.priceAtPurchase) * item.quantity,
      })),
    };
  }

  async checkPaymentStatus(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        orderCode: true,
        totalPrice: true,
      }
    });

    if (!order) {
      throw new NotFoundException('Đơn hàng không tồn tại');
    }

    // Nếu đơn hàng đang PENDING, chủ động đối soát trực tiếp qua SePay User API (0 cần đường hầm)
    if (order.status === ORDER_STATUS.PENDING) {
      const sepayKey = process.env.SEPAY_API_KEY;
      if (!sepayKey) {
        return order;
      }
      try {
        const res = await fetch(`https://my.sepay.vn/userapi/transactions/list?limit=15`, {
          headers: {
            'Authorization': `Bearer ${sepayKey}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'application/json',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'sec-ch-ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-platform': '"Windows"',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site'
          }
        });
        if (res.ok) {
          const data: any = await res.json();
          const txs = Array.isArray(data.transactions) ? data.transactions : [];
          const matched = txs.find((t: any) => {
            const content = String(t.transaction_content || t.content || t.reference_number || '');
            return content.includes(order.orderCode);
          });
          if (matched) {
            await this.confirmPayment(order.id);
            return { id: order.id, status: ORDER_STATUS.COMPLETED, orderCode: order.orderCode };
          }
        }
      } catch (e) {
        // Bỏ qua lỗi mạng
      }
    }

    return order;
  }

  async confirmPayment(orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          tickets: {
            select: { showtimeSeatId: true },
          },
          orderItems: {
            select: {
              concessionId: true,
              quantity: true,
            },
          },
        },
      });

      if (!order) throw new NotFoundException('Đơn hàng không tồn tại');
      if (order.status === ORDER_STATUS.COMPLETED) {
        return { message: 'Đơn hàng đã được thanh toán trước đó', order };
      }

      // Cập nhật trạng thái Order sang COMPLETED
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: ORDER_STATUS.COMPLETED }
      });

      await tx.orderPayment.updateMany({
        where: { orderId },
        data: { status: 'Success' },
      });

      for (const item of order.orderItems) {
        const existingStock = await tx.inventoryStock.findUnique({
          where: {
            cinemaId_concessionId: {
              cinemaId: order.cinemaId,
              concessionId: item.concessionId,
            },
          },
        });

        if (existingStock) {
          const stockUpdate = await tx.inventoryStock.updateMany({
            where: {
              id: existingStock.id,
              stockQuantity: { gte: item.quantity },
            },
            data: {
              stockQuantity: { decrement: item.quantity },
            },
          });

          if (stockUpdate.count !== 1) {
            throw new ConflictException('Combo không đủ tồn kho tại rạp.');
          }
        }
      }

      // Ưu tiên bán đúng các ghế thuộc ticket của order hiện tại.
      const showtimeSeatIds = order.tickets.map((ticket) => ticket.showtimeSeatId);
      if (showtimeSeatIds.length > 0) {
        await tx.showtimeSeat.updateMany({
          where: {
            id: { in: showtimeSeatIds },
            status: SEAT_STATUS.LOCKED,
          },
          data: { status: SEAT_STATUS.SOLD }
        });
      } else {
        // Fallback cho đơn cũ hoặc trường hợp ticket chưa được tạo, tránh kẹt thanh toán.
        const seatWhere: any[] = [];
        if (order.userId) seatWhere.push({ lockedByUserId: order.userId });
        if (order.guestEmail) seatWhere.push({ lockedByGuestEmail: order.guestEmail });

        if (seatWhere.length > 0) {
          await tx.showtimeSeat.updateMany({
            where: { OR: seatWhere, status: SEAT_STATUS.LOCKED },
            data: { status: SEAT_STATUS.SOLD }
          });
        }
      }

      if (order.userId) {
        const pointsEarned = Math.floor(Number(order.totalPrice) / 1000);
        if (pointsEarned > 0) {
          const existingPointLog = await tx.pointLog.findFirst({
            where: {
              orderId: order.id,
              type: 'EARN',
            },
          });

          if (!existingPointLog) {
            const customerProfile = await tx.customerProfile.upsert({
              where: { userId: order.userId },
              update: {
                totalSpending: { increment: order.totalPrice },
                currentPoints: { increment: pointsEarned },
              },
              create: {
                userId: order.userId,
                totalSpending: order.totalPrice,
                currentPoints: pointsEarned,
                membershipRank: 'Classic',
              },
            });

            await tx.pointLog.create({
              data: {
                customerProfileId: customerProfile.id,
                orderId: order.id,
                pointsChanged: pointsEarned,
                type: 'EARN',
              },
            });
          }
        }
      }

      return {
        message: 'Thanh toán thành công!',
        order: updatedOrder
      };
    });
  }

  async processSePayWebhook(orderCode: string, transferAmount: number, referenceCode?: string) {
    const cleanCode = orderCode.trim();
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [
          { orderCode: cleanCode },
          { orderCode: { contains: cleanCode } }
        ]
      }
    });

    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng chứa mã: ${orderCode}`);
    }

    // 1. Idempotency Check (Chống ném lặp lại)
    if (order.status === ORDER_STATUS.COMPLETED) {
      return {
        success: true,
        message: 'Giao dịch đã được ghi nhận trước đó (Idempotency OK)',
        orderCode: order.orderCode
      };
    }

    // 2. Lỗ hổng chuyển thiếu tiền
    const expectedPrice = Number(order.totalPrice);
    if (transferAmount < expectedPrice) {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: ORDER_STATUS.PARTIALLY_PAID }
      });
      return {
        success: false,
        message: `Khách chuyển thiếu tiền. Cần: ${expectedPrice}đ, Nhận: ${transferAmount}đ.`,
        orderCode: order.orderCode
      };
    }

    // 3. Hoàn tất giao dịch thành công 100%
    return this.confirmPayment(order.id);
  }
}
