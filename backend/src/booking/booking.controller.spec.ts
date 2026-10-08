import { BookingController } from './booking.controller';

describe('BookingController', () => {
  it('should be defined', () => {
    const controller = new BookingController({} as any, {} as any);
    expect(controller).toBeDefined();
  });
});
