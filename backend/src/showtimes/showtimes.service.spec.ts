import { ConflictException } from '@nestjs/common';
import { ShowtimesService } from './showtimes.service';

describe('ShowtimesService', () => {
  it('rejects a new showtime when it overlaps another showtime in the same room', async () => {
    const prisma = {
      movie: {
        findUnique: jest.fn().mockResolvedValue({ id: 'movie-1', duration: 120 }),
      },
      showtime: {
        findFirst: jest.fn().mockResolvedValue({
          startTime: new Date('2026-08-28T19:00:00+07:00'),
          endTime: new Date('2026-08-28T21:20:00+07:00'),
        }),
      },
    };

    const service = new ShowtimesService(prisma as any);

    await expect(
      service.createShowtime({
        movieId: 'movie-1',
        roomId: 'room-1',
        startTime: '2026-08-28T20:00:00+07:00',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

