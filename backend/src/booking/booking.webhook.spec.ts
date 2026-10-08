import { BookingService } from './booking.service';
import { ORDER_STATUS } from '../common/constants/status.constants';

describe('BookingService webhook handling', () => {
  it('recalculates order total with combo items and persists order items when holding seats', async () => {
    const pipeline = {
      set: jest.fn(),
      exec: jest.fn().mockResolvedValue([[null, 'OK']]),
      eval: jest.fn(),
    };
    const redis = {
      getClient: jest.fn().mockReturnValue({
        pipeline: jest.fn().mockReturnValue(pipeline),
      }),
    };
    const pricingService = {
      calculatePrice: jest.fn().mockResolvedValue({
        totalPrice: 100000,
        ticketDetails: [{ finalPrice: 100000 }],
      }),
    };
    const tx = {
      showtimeSeat: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([{ id: 'showtime-seat-1' }]),
      },
      showtime: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'showtime-1',
          room: { cinemaId: 'cinema-1' },
        }),
      },
      order: {
        create: jest.fn().mockResolvedValue({ id: 'order-1' }),
      },
      orderItem: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      ticket: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      concession: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'combo-1', price: 30000, status: 'Available' },
        ]),
      },
      $transaction: jest.fn((callback) => callback(tx)),
    };
    const service = new BookingService(prisma as any, redis as any, pricingService as any);

    const result = await service.holdSeats(
      'user-1',
      'showtime-1',
      ['seat-1'],
      999999,
      undefined,
      undefined,
      undefined,
      undefined,
      [{ concessionId: 'combo-1', quantity: 2 }],
    );

    expect(tx.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        totalPrice: 160000,
      }),
    });
    expect(tx.orderItem.createMany).toHaveBeenCalledWith({
      data: [
        {
          orderId: 'order-1',
          concessionId: 'combo-1',
          quantity: 2,
          priceAtPurchase: 30000,
        },
      ],
    });
    expect(result.orderId).toBe('order-1');
  });

  it('marks an order as partially paid when SePay amount is lower than expected', async () => {
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          orderCode: 'ORD123',
          totalPrice: 120000,
          status: ORDER_STATUS.PENDING,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'order-1',
          status: ORDER_STATUS.PARTIALLY_PAID,
        }),
      },
    };

    const service = new BookingService(prisma as any, {} as any, {} as any);
    const result = await service.processSePayWebhook('ORD123', 100000, 'tx-1');

    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-1' },
      data: { status: ORDER_STATUS.PARTIALLY_PAID },
    });
    expect(result.success).toBe(false);
  });

  it('marks only seats attached to the paid order tickets as sold', async () => {
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          userId: 'user-1',
          guestEmail: null,
          cinemaId: 'cinema-1',
          status: ORDER_STATUS.PENDING,
          totalPrice: 120000,
          orderItems: [],
          tickets: [
            { showtimeSeatId: 'showtime-seat-1' },
            { showtimeSeatId: 'showtime-seat-2' },
          ],
        }),
        update: jest.fn().mockResolvedValue({
          id: 'order-1',
          status: ORDER_STATUS.COMPLETED,
        }),
      },
      orderPayment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      inventoryStock: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      showtimeSeat: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      pointLog: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'point-log-1' }),
      },
      customerProfile: {
        upsert: jest.fn().mockResolvedValue({ id: 'customer-profile-1' }),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback) => callback(tx)),
    };
    const service = new BookingService(prisma as any, {} as any, {} as any);

    const result = await service.confirmPayment('order-1');

    expect(tx.order.findUnique).toHaveBeenCalledWith({
      where: { id: 'order-1' },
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
    expect(tx.showtimeSeat.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['showtime-seat-1', 'showtime-seat-2'] },
        status: 1,
      },
      data: { status: 2 },
    });
    expect(tx.orderPayment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 'order-1' },
      data: { status: 'Success' },
    });
    expect(tx.showtimeSeat.updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.any(Array),
        }),
      }),
    );
    expect(tx.customerProfile.upsert).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      update: {
        totalSpending: { increment: 120000 },
        currentPoints: { increment: 120 },
      },
      create: {
        userId: 'user-1',
        totalSpending: 120000,
        currentPoints: 120,
        membershipRank: 'Classic',
      },
    });
    expect(tx.pointLog.create).toHaveBeenCalledWith({
      data: {
        customerProfileId: 'customer-profile-1',
        orderId: 'order-1',
        pointsChanged: 120,
        type: 'EARN',
      },
    });
    expect(result.order.status).toBe(ORDER_STATUS.COMPLETED);
  });
});
