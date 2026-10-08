import { BookingService } from './booking.service';

describe('BookingService', () => {
  it('should be defined', () => {
    const service = new BookingService({} as any, {} as any, {} as any);
    expect(service).toBeDefined();
  });
});
