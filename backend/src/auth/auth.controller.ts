import { Body, Controller, Post, Get, Request, UseGuards, Param, Res, Query } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { GoogleOAuthGuard } from './guards/google-oauth.guard';
import { RedisService } from '../redis/redis.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly redisService: RedisService,
  ) {}

  // API Đăng ký: POST /auth/register
  @Post('register')
  register(@Body() registerDto: any) {
    return this.authService.register(registerDto);
  }

  // API Đăng nhập: POST /auth/login
  @Post('login')
  login(@Body() loginDto: any) {
    return this.authService.login(loginDto);
  }

  // API Cấp lại Token: POST /auth/refresh
  @Post('refresh')
  refreshToken(@Body('refreshToken') refreshToken: string) {
    return this.authService.refreshToken(refreshToken);
  }

  // API Quên mật khẩu: POST /auth/forgot-password
  @Post('forgot-password')
  async forgotPassword(@Body('email') email: string) {
    // Chống User Enumeration: Luôn trả về 200 OK
    await this.authService.forgotPassword(email);
    return { message: 'Nếu email tồn tại trên hệ thống, một đường link khôi phục đã được gửi đi.' };
  }

  // API Đặt lại mật khẩu: POST /auth/reset-password
  @Post('reset-password')
  async resetPassword(@Body() resetDto: any) {
    return this.authService.resetPassword(resetDto.token, resetDto.newPassword);
  }

  // API Đăng xuất: POST /auth/logout
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@Request() req: any) {
    // Nhờ có JwtAuthGuard, thông tin user (gồm userId) đã được nạp vào req.user
    return this.authService.logout(req.user.userId);
  }

  // API TEST BẢO MẬT: GET /auth/profile
  // Nếu không đưa thẻ bài (Access Token) vào Header, sẽ bị đuổi ngay lập tức
  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Request() req: any) {
    const profile = await this.redisService.getUserProfile(req.user.userId);
    return {
      message: 'Chào mừng bạn đến với khu vực tuyệt mật!',
      user: {
        ...req.user,
        roles: profile?.roles || ['Customer'],
        cinemaId: profile?.cinemaId,
      },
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

  // ==========================================
  // API ĐĂNG NHẬP GOOGLE OAUTH2 (BẢO MẬT CAO)
  // ==========================================

  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  async googleAuth(@Request() req: any) {
    // Chuyển hướng sang Google (Passport tự xử lý)
  }

  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  async googleAuthRedirect(@Request() req: any, @Res() res: any, @Query('state') state: string) {
    try {
      // Gọi authService để xử lý User và cấp JWT Token của hệ thống
      const authResult = await this.authService.validateGoogleUser(req.user);
      const { accessToken, refreshToken, user } = authResult;

      // Đẩy Refresh Token vào HttpOnly Cookie
      res.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      // Tạo mã tạm thời giấu Access Token
      const code = await this.authService.createAuthCode({ accessToken, user });

      // Lấy returnUrl từ state (nếu có)
      const returnUrl = state ? `&returnUrl=${encodeURIComponent(state)}` : '';

      // Redirect sạch sẽ
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      res.redirect(`${frontendUrl}/login-success?code=${code}${returnUrl}`);
    } catch (error) {
      // Bắt lỗi (VD: Email đã tồn tại) và báo về Frontend thay vì in ra JSON
      const errorMessage = error.message || 'Lỗi đăng nhập Google';
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(errorMessage)}`);
    }
  }

  @Post('exchange-code')
  async exchangeCode(@Body('code') code: string) {
    return this.authService.exchangeAuthCode(code);
  }
}
