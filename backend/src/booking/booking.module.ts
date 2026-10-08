import { Module } from '@nestjs/common';
import { BookingService } from './booking.service';
import { BookingController } from './booking.controller';
import { WebhookController } from './webhook.controller';
import { JwtModule } from '@nestjs/jwt';
import { PricingService } from '../showtimes/pricing.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [BookingService, PricingService],
  controllers: [BookingController, WebhookController]
})
export class BookingModule {}
