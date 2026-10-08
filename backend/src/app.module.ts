import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { RedisModule } from './redis/redis.module';
import { ShowtimesModule } from './showtimes/showtimes.module';
import { BookingModule } from './booking/booking.module';
import { AiModule } from './ai/ai.module';
import { MoviesModule } from './movies/movies.module';
import { CinemasModule } from './cinemas/cinemas.module';
import { RoomsModule } from './rooms/rooms.module';
import { PromotionsModule } from './promotions/promotions.module';
import { ConcessionsModule } from './concessions/concessions.module';
import { StaffModule } from './staff/staff.module';
import { MailerModule } from '@nestjs-modules/mailer';
import * as nodemailer from 'nodemailer';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 5,
    }]),
    MailerModule.forRootAsync({
      useFactory: async () => {
        // Tự động sinh tài khoản Ethereal Test mỗi lần Start Server
        const account = await nodemailer.createTestAccount();
        console.log('✅ [Mailer] Sinh thành công tài khoản Ethereal Test:');
        console.log(`✉️ User: ${account.user}`);
        console.log(`🔑 Pass: ${account.pass}`);
        
        return {
          transport: {
            host: 'smtp.ethereal.email',
            port: 587,
            secure: false,
            auth: {
              user: account.user,
              pass: account.pass,
            },
          },
          defaults: {
            from: '"Hệ thống Rạp phim" <noreply@cinestar.com>',
          },
        };
      },
    }),
    PrismaModule, 
    UsersModule, 
    AuthModule,
    RedisModule,
    ShowtimesModule,
    BookingModule,
    AiModule,
    MoviesModule,
    CinemasModule,
    RoomsModule,
    PromotionsModule,
    ConcessionsModule,
    StaffModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
