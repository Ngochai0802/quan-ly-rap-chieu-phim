import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
}
