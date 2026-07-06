import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private redisService: RedisService
  ) {}

  // Luồng Đăng ký (Register)
  async register(registerDto: any) {
    const { email, password, fullName, phoneNumber, username, dateOfBirth, identityCard } = registerDto;

    // 1. Kiểm tra xem email đã có ai đăng ký chưa
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new BadRequestException('Email này đã được sử dụng!');
    }

    // 2. Băm nát mật khẩu (Hash password)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // 3. Gọi UsersService để lưu vào Database
    const newUser = await this.usersService.createUser({
      email,
      passwordHash,
      fullName,
      phoneNumber,
      username,
      dateOfBirth,
      identityCard,
    });

    return {
      message: 'Đăng ký thành công!',
      userId: newUser.id,
    };
  }

  // Luồng Đăng nhập (Login)
  async login(loginDto: any) {
    const { email, password } = loginDto;

    // 1. Tìm user theo email (bao gồm cả Role và CinemaManager)
    const user = await this.usersService.findByEmailWithRoles(email);
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng!');
    }

    // 2. So sánh mật khẩu người dùng nhập với mật khẩu đã băm trong DB
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng!');
    }

    // 3. Tạo Payload cho Token (Tuyệt đối KHÔNG lưu role vào đây)
    const payload = { sub: user.id, email: user.email };

    // 4. Sinh Access Token (15 phút)
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: (process.env.JWT_ACCESS_EXPIRATION || '15m') as any,
    });

    // 5. Sinh Refresh Token (7 ngày)
    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: (process.env.JWT_REFRESH_EXPIRATION || '7d') as any,
    });

    // 6. Lưu Refresh Token vào Redis (Thời gian sống = 7 ngày = 604800 giây)
    await this.redisService.setRefreshToken(user.id, refreshToken, 604800);

    // 7. Lấy danh sách Roles và CinemaId lưu vào Redis Cache
    const roles = user.userRoles.map(ur => ur.role.name);
    if (roles.length === 0) {
      roles.push('Customer'); // Mặc định ai không có quyền gì thì là Customer
    }
    
    // Lấy rạp đầu tiên mà user quản lý (nếu có)
    const cinemaId = user.cinemaManagers.length > 0 ? user.cinemaManagers[0].cinemaId : undefined;
    
    await this.redisService.setUserProfile(user.id, { roles, cinemaId }, 604800);

    return {
      message: 'Đăng nhập thành công!',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName
      }
    };
  }

  // Luồng Tự động gia hạn Token (Silent Refresh)
  async refreshToken(token: string) {
    try {
      // 1. Kiểm tra Token có hợp lệ và còn hạn không
      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      const userId = payload.sub;

      // 2. Lấy Refresh Token gốc đang nằm dưới Redis lên để đối chiếu
      const redisToken = await this.redisService.getRefreshToken(userId);

      if (!redisToken || redisToken !== token) {
        throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã bị vô hiệu hóa.');
      }

      // 3. Mọi thứ OK -> Cấp 1 cặp Token mới tinh
      const newPayload = { sub: userId, email: payload.email };
      
      const accessToken = this.jwtService.sign(newPayload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: (process.env.JWT_ACCESS_EXPIRATION || '15m') as any,
      });

      const refreshToken = this.jwtService.sign(newPayload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: (process.env.JWT_REFRESH_EXPIRATION || '7d') as any,
      });

      // 4. Đè bản mới này lên Redis
      await this.redisService.setRefreshToken(userId, refreshToken, 604800);

      return {
        accessToken,
        refreshToken,
      };
    } catch (error) {
      throw new UnauthorizedException('Refresh Token đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
    }
  }

  // Luồng Đăng xuất tuyệt đối (Force Logout)
  async logout(userId: string) {
    // Xóa sạch Token và Profile trong Redis
    await this.redisService.deleteUserSession(userId);
    return { message: 'Đã đăng xuất toàn bộ thiết bị an toàn!' };
  }
}
