import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CinemasService {
  constructor(private prisma: PrismaService) {}

  async findAll(city?: string) {
    const whereCondition: any = { status: 'Active' };
    if (city) {
      whereCondition.city = city;
    }

    const cinemas = await this.prisma.cinema.findMany({
      where: whereCondition,
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        imageUrl: true,
        mapUrl: true,
        amenities: true,
        basePrice: true,
      }
    });

    // Grouping logic
    const grouped = cinemas.reduce((acc, cinema) => {
      const { city } = cinema;
      if (!acc[city]) {
        acc[city] = {
          city,
          cinemas: []
        };
      }
      acc[city].cinemas.push(cinema);
      return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped);
  }

  async findOne(id: string) {
    const cinema = await this.prisma.cinema.findUnique({
      where: { id, status: 'Active' },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        imageUrl: true,
        mapUrl: true,
        amenities: true,
        basePrice: true,
      }
    });
    if (!cinema) {
      throw new Error("Cinema not found");
    }
    return cinema;
  }
}
