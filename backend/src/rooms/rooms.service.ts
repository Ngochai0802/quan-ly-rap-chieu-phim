import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RoomsService {
  constructor(private prisma: PrismaService) {}

  async getSeatLayout(roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        seats: {
          orderBy: [
            { row: 'asc' },
            { number: 'asc' }
          ]
        }
      }
    });

    if (!room) return null;

    return {
      roomId: room.id,
      roomName: room.name,
      totalSeats: room.totalSeats,
      seats: room.seats.map(seat => ({
        seatId: seat.id,
        row: seat.row,
        number: seat.number,
        type: seat.type, // Standard, VIP, Sweetbox
      }))
    };
  }
}
