import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any, info: any) {
    // Nếu có lỗi hoặc không tìm thấy user (không có thẻ hoặc thẻ giả)
    if (err || !user) {
      throw err || new UnauthorizedException('Bạn chưa đăng nhập hoặc phiên làm việc đã hết hạn.');
    }
    return user;
  }
}
