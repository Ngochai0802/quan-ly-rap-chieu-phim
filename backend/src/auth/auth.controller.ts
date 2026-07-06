import { Body, Controller, Post, Get, Request, UseGuards, Param } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // API Đăng ký: POST http://localhost:3000/auth/register
  @Post('register')
  register(@Body() registerDto: any) {
    return this.authService.register(registerDto);
  }

  // API Đăng nhập: POST http://localhost:3000/auth/login
  @Post('login')
  login(@Body() loginDto: any) {
    return this.authService.login(loginDto);
  }

  // API Cấp lại Token: POST http://localhost:3000/auth/refresh
  @Post('refresh')
  refreshToken(@Body('refreshToken') refreshToken: string) {
    return this.authService.refreshToken(refreshToken);
  }

  // API Đăng xuất: POST http://localhost:3000/auth/logout
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@Request() req: any) {
    // Nhờ có JwtAuthGuard, thông tin user (gồm userId) đã được nạp vào req.user
    return this.authService.logout(req.user.userId);
  }

  // API TEST BẢO MẬT: GET http://localhost:3000/auth/profile
  // Nếu không đưa thẻ bài (Access Token) vào Header, sẽ bị đuổi ngay lập tức
  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Request() req: any) {
    return {
      message: 'Chào mừng bạn đến với khu vực tuyệt mật!',
      user: req.user,
    };
  }

  // ==========================================
  // API TEST PHÂN QUYỀN (RBAC & MULTITENANCY)
  // ==========================================
  
  // 1. Chỉ dành cho Nhân viên hoặc các chức vụ lớn hơn (Manager, SuperAdmin)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Staff')
  @Get('test-staff')
  testStaff() {
    return { message: 'Chào Nhân viên! Bạn đã lọt qua trạm kiểm soát Staff.' };
  }

  // 2. Chức năng mô phỏng: Quản lý tạo suất chiếu cho Rạp của mình
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Manager')
  @Post('cinemas/:cinemaId/showtimes')
  createShowtime(@Param('cinemaId') cinemaId: string) {
    return { 
      message: 'Tạo suất chiếu thành công!', 
      cinemaId,
      note: 'Bạn có đủ thẩm quyền Manager và đúng phạm vi quản lý rạp này.'
    };
  }
}
