import { PricingService } from './pricing.service';

describe('PricingService', () => {
  it('calculates base price plus day, time and seat surcharges', async () => {
    const prisma = {
      showtime: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'showtime-1',
          startTime: new Date('2026-08-29T20:00:00+07:00'),
          basePrice: 90000,
          room: {
            cinemaId: 'cinema-1',
            cinema: { name: 'HAIBAO GigaMall' },
          },
        }),
      },
      priceSetting: {
        findMany: jest.fn().mockResolvedValue([
          { cinemaId: null, dayType: 'Weekend', timeType: 'Any', seatType: 'Any', additionalPrice: 10000 },
          { cinemaId: null, dayType: 'Any', timeType: 'Peak', seatType: 'Any', additionalPrice: 15000 },
          { cinemaId: null, dayType: 'Any', timeType: 'Any', seatType: 'VIP', additionalPrice: 20000 },
        ]),
      },
      seat: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'seat-1', row: 'A', number: 1, type: 'Standard' },
          { id: 'seat-2', row: 'A', number: 2, type: 'VIP' },
        ]),
      },
    };

    const service = new PricingService(prisma as any);
    const result = await service.calculatePrice('showtime-1', ['seat-1', 'seat-2']);

    expect(result.totalTickets).toBe(2);
    expect(result.totalPrice).toBe(250000);
    expect(result.ticketDetails).toEqual([
      expect.objectContaining({ seatName: 'A1', finalPrice: 115000 }),
      expect.objectContaining({ seatName: 'A2', finalPrice: 135000 }),
    ]);
  });
});
