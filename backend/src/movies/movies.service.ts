import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MoviesService {
  constructor(private prisma: PrismaService) {}

  async findAll(status: string, search: string, page: number, limit: number) {
    const today = new Date();
    
    // Default condition
    let whereCondition: any = {};
    
    if (status === 'NOW_SHOWING') {
      whereCondition = {
        releaseDate: { lte: today },
        endDate: { gte: today },
      };
    } else if (status === 'COMING_SOON') {
      whereCondition = {
        releaseDate: { gt: today },
      };
    }

    if (search) {
      whereCondition = {
        ...whereCondition,
        title: { contains: search }
      };
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.movie.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: { releaseDate: 'desc' },
        select: {
          id: true,
          title: true,
          titleEn: true,
          description: true,
          descriptionEn: true,
          imagePosterUrl: true,
          imageBannerUrl: true,
          isBanner: true,
          ageRestriction: true,
          releaseDate: true,
          duration: true,
          trailerUrl: true,
          country: true,
          language: true,
          format: true,
          genres: { select: { genreName: true } },
        }
      }),
      this.prisma.movie.count({ where: whereCondition })
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages
      }
    };
  }

  async findOne(id: string) {
    return this.prisma.movie.findUnique({
      where: { id },
      include: { genres: true }
    });
  }
}
