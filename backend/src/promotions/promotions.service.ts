import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.promotion.findMany({
      where: {
        endDate: {
          gte: new Date(),
        }
      },
      orderBy: { startDate: 'desc' },
    });
  }
}
