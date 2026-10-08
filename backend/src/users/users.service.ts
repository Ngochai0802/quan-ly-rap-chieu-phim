import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PAID_ORDER_STATUSES } from '../common/constants/status.constants';

@Injectable()
export class UsersService {
  // Tiêm (Inject) PrismaService vào để dùng
  constructor(private prisma: PrismaService) {}

  // Hàm tìm người dùng theo Email
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findByEmailWithRoles(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: { role: true },
        },
        cinemaManagers: true, // Lấy rạp mà user này quản lý
      },
    });
  }

  // Hàm tạo người dùng mới
  async createUser(data: any) {
    return this.prisma.user.create({
      data,
    });
  }

  // Hàm cập nhật mật khẩu
  async updatePassword(userId: string, passwordHash: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  // Helper tính hạng thành viên động
  private calculateMembership(currentPoints: number) {
    if (currentPoints < 2000) {
      return { rank: 'Khách mới', nextTierName: 'VIP', nextTierPoints: 2000 };
    } else if (currentPoints < 10000) {
      return { rank: 'VIP', nextTierName: 'VVIP', nextTierPoints: 10000 };
    } else {
      return { rank: 'VVIP', nextTierName: 'VVIP', nextTierPoints: currentPoints }; // Hạng tối đa
    }
  }

  // Lấy Profile và CustomerProfile
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        customerProfile: true, // Join CustomerProfile
      },
    });

    if (user && user.customerProfile) {
      const tierInfo = this.calculateMembership(user.customerProfile.currentPoints);
      // Ghi đè thông số động
      user.customerProfile.membershipRank = tierInfo.rank;
      (user.customerProfile as any).nextTierName = tierInfo.nextTierName;
      (user.customerProfile as any).nextTierPoints = tierInfo.nextTierPoints;
    }

    return user;
  }

  // Cập nhật Profile cá nhân
  async updateProfile(userId: string, data: any) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: data.fullName,
        phoneNumber: data.phoneNumber,
        dateOfBirth: data.dateOfBirth,
        avatarUrl: data.avatarUrl,
      },
      include: {
        customerProfile: true,
      },
    });
  }

  // Lấy lịch sử giao dịch theo vé thuộc từng đơn, tránh lẫn ghế giữa nhiều đơn của cùng user.
  async getUserBookings(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { 
        userId,
        status: { in: [...PAID_ORDER_STATUSES] }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        cinema: true,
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
                      include: { cinema: true },
                    },
                  },
                },
              },
            },
          },
        },
      }
    });

    const result = orders.map((order) => {
      const firstTicket = order.tickets[0];
      const firstShowtimeSeat = firstTicket?.showtimeSeat;
      const movie = firstShowtimeSeat?.showtime?.movie || null;
      const showtime = firstShowtimeSeat?.showtime || null;
      const cinema = firstShowtimeSeat?.showtime?.room?.cinema || order.cinema || null;
      const seatsList = order.tickets
        .map((ticket) => {
          const seat = ticket.showtimeSeat?.seat;
          return seat ? `${seat.row}${seat.number}` : null;
        })
        .filter(Boolean);
      const orderItems = (order.orderItems || []).map((item) => ({
        id: item.id,
        concessionId: item.concessionId,
        name: item.concession.name,
        imageUrl: item.concession.imageUrl,
        quantity: item.quantity,
        priceAtPurchase: Number(item.priceAtPurchase),
        lineTotal: Number(item.priceAtPurchase) * item.quantity,
      }));

      return {
        ...order,
        cinema,
        showtime,
        movie,
        seatsList,
        seatsStr: seatsList.join(', '),
        orderItems,
      };
    });

    return result;
  }
}
