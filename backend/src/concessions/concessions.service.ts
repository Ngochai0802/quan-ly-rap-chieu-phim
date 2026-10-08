import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ConcessionsService {
  constructor(private prisma: PrismaService) {}

  async getAllActiveConcessions() {
    return this.prisma.concession.findMany({
      where: {
        status: 'Available'
      },
      orderBy: {
        price: 'asc'
      }
    });
  }
}
