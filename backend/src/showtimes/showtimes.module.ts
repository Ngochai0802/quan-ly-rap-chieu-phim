import { Module } from '@nestjs/common';
import { ShowtimesService } from './showtimes.service';
import { ShowtimesController } from './showtimes.controller';
import { PricingService } from './pricing.service';

@Module({
  controllers: [ShowtimesController],
  providers: [ShowtimesService, PricingService],
})
export class ShowtimesModule {}
