import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), // Lấy Token từ Header (Bearer Token)
      ignoreExpiration: false, // Bắt buộc kiểm tra hạn
      secretOrKey: process.env.JWT_ACCESS_SECRET || 'secret', // Chìa khóa để giải mã
    });
  }

  // Hàm này tự động chạy sau khi Token được giải mã hợp lệ
  async validate(payload: any) {
    const user = await this.usersService.findByEmail(payload.email);
    if (!user) {
      throw new UnauthorizedException();
    }
    
    // Thông tin này sẽ được nhét vào object `req.user`
    return { userId: payload.sub, email: payload.email };
  }
}
