import { UsersService } from './users.service';
import { ORDER_STATUS } from '../common/constants/status.constants';

describe('UsersService', () => {
  it('should be defined', () => {
    const service = new UsersService({} as any);
    expect(service).toBeDefined();
  });

  it('should build booking history from tickets that belong to each order', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'order-1',
        userId: 'user-1',
        status: ORDER_STATUS.COMPLETED,
        orderCode: 'ORD-1',
        totalPrice: 120000,
        cinema: { id: 'cinema-fallback', name: 'Fallback Cinema' },
        tickets: [
          {
            id: 'ticket-1',
            showtimeSeat: {
              seat: { row: 'F', number: 8 },
              showtime: {
                id: 'showtime-1',
                movie: { id: 'movie-1', title: 'Deadpool' },
                room: {
                  id: 'room-1',
                  name: 'Room 1',
                  cinema: { id: 'cinema-1', name: 'Cinema 1' },
                },
              },
            },
          },
          {
            id: 'ticket-2',
            showtimeSeat: {
              seat: { row: 'F', number: 9 },
              showtime: {
                id: 'showtime-1',
                movie: { id: 'movie-1', title: 'Deadpool' },
                room: {
                  id: 'room-1',
                  name: 'Room 1',
                  cinema: { id: 'cinema-1', name: 'Cinema 1' },
                },
              },
            },
          },
        ],
      },
    ]);
    const showtimeSeatFindMany = jest.fn();
    const service = new UsersService({
      order: { findMany },
      showtimeSeat: { findMany: showtimeSeatFindMany },
    } as any);

    const result = await service.getUserBookings('user-1');

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        userId: 'user-1',
        status: { in: [ORDER_STATUS.COMPLETED] },
      },
      include: expect.objectContaining({
        tickets: expect.any(Object),
      }),
    }));
    expect(showtimeSeatFindMany).not.toHaveBeenCalled();
    expect(result[0].movie.title).toBe('Deadpool');
    expect(result[0].cinema.name).toBe('Cinema 1');
    expect(result[0].seatsList).toEqual(['F8', 'F9']);
    expect(result[0].seatsStr).toBe('F8, F9');
  });
});
