import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ShowtimesModule } from '../showtimes/showtimes.module';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

@Module({
  imports: [PrismaModule, ShowtimesModule],
  controllers: [StaffController],
  providers: [StaffService],
})
export class StaffModule {}
