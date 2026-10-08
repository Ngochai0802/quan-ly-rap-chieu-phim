import { Module } from '@nestjs/common';
import { ConcessionsController } from './concessions.controller';
import { ConcessionsService } from './concessions.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ConcessionsController],
  providers: [ConcessionsService],
})
export class ConcessionsModule {}
