import { Controller, Get, Put, Body, UseGuards, Request, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import * as bcrypt from 'bcrypt';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getProfile(@Request() req: any) {
    const userId = req.user.userId;
    const user = await this.usersService.getProfile(userId);
    
    // Xóa passwordHash khỏi response để bảo mật
    if (user) {
      delete (user as any).passwordHash;
    }
    
    return user;
  }

  @UseGuards(JwtAuthGuard)
  @Put('me')
  async updateProfile(@Request() req: any, @Body() updateDto: any) {
    const userId = req.user.userId;
    const user = await this.usersService.updateProfile(userId, updateDto);
    if (user) {
      delete (user as any).passwordHash;
    }
    return user;
  }

  @UseGuards(JwtAuthGuard)
  @Put('me/password')
  async updatePassword(@Request() req: any, @Body() passwordDto: any) {
    const userId = req.user.userId;
    const { oldPassword, newPassword } = passwordDto;

    const user = await this.usersService.getProfile(userId);
    
    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng!');
    }

    // Kiểm tra tài khoản Google
    if (!user.passwordHash) {
      throw new ForbiddenException('Tài khoản của bạn được bảo mật thông qua Google. Không thể đổi mật khẩu tại đây.');
    }

    // Kiểm tra mật khẩu cũ
    const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu cũ không chính xác!');
    }

    // Băm mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const newPasswordHash = await bcrypt.hash(newPassword, salt);

    await this.usersService.updatePassword(userId, newPasswordHash);
    
    return { message: 'Đổi mật khẩu thành công!' };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/bookings')
  async getBookings(@Request() req: any) {
    const userId = req.user.userId;
    return this.usersService.getUserBookings(userId);
  }
}
