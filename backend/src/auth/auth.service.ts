import { BadRequestException, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';
import { MailerService } from '@nestjs-modules/mailer';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private redisService: RedisService,
    private mailerService: MailerService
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
      customerProfile: {
        create: {
          totalSpending: 0,
          currentPoints: 0,
          membershipRank: 'Classic',
        },
      },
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
    if (!user.passwordHash) {
      throw new UnauthorizedException('Tài khoản này được đăng ký bằng Google. Vui lòng đăng nhập bằng Google!');
    }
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
        fullName: user.fullName,
        roles,
        cinemaId,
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

  // Luồng Đăng nhập bằng Google
  async validateGoogleUser(profile: any) {
    const { email, googleId, firstName, lastName, picture } = profile;

    let user = await this.usersService.findByEmailWithRoles(email);

    if (user) {
      // Bảo mật 1: Nếu tài khoản từng đăng ký bằng mật khẩu thì không cho auto-link
      if (user.passwordHash && !user.googleId) {
        throw new ForbiddenException('Email này đã được đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng mật khẩu!');
      }

      // Nếu hợp lệ, cấp phát Access Token + Refresh Token
      return this.generateTokens(user);
    }

    // Nếu user chưa tồn tại, tạo User mới. Do SQL Server không cho phép 2 giá trị NULL ở cột Unique
    // nên ta phải sinh ra username và identityCard ngẫu nhiên cho Google User
    const timestamp = Date.now();
    const newUser = await this.usersService.createUser({
      email,
      googleId,
      fullName: `${firstName} ${lastName}`,
      avatarUrl: picture,
      username: `gg_${timestamp}`,
      identityCard: `GOO_${timestamp}`,
      customerProfile: {
        create: {
          totalSpending: 0,
          currentPoints: 0,
          membershipRank: 'Classic'
        }
      }
    });

    // Lấy lại user vừa tạo để có đủ định dạng trả về (với roles = rỗng)
    const savedUser = await this.usersService.findByEmailWithRoles(newUser.email);
    return this.generateTokens(savedUser);
  }

  // Hàm phụ trợ sinh JWT Token chung cho cả Login thường và Google
  private async generateTokens(user: any) {
    const payload = { sub: user.id, email: user.email };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: (process.env.JWT_ACCESS_EXPIRATION || '15m') as any,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: (process.env.JWT_REFRESH_EXPIRATION || '7d') as any,
    });

    await this.redisService.setRefreshToken(user.id, refreshToken, 604800);

    const roles = user.userRoles ? user.userRoles.map((ur: any) => ur.role.name) : [];
    if (roles.length === 0) {
      roles.push('Customer');
    }
    
    const cinemaId = user.cinemaManagers && user.cinemaManagers.length > 0 ? user.cinemaManagers[0].cinemaId : undefined;
    
    await this.redisService.setUserProfile(user.id, { roles, cinemaId }, 604800);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roles,
        cinemaId,
      }
    };
  }

  // Hàm lưu Token tạm thời vào Redis cho luồng Google Callback
  async createAuthCode(data: any): Promise<string> {
    const crypto = require('crypto');
    const code = crypto.randomBytes(32).toString('hex');
    const redisClient = this.redisService.getClient();
    // Lưu mã trong 30 giây
    await redisClient.setex(`auth_code:${code}`, 30, JSON.stringify(data));
    return code;
  }

  // Luồng Đổi Auth Code lấy Token
  async exchangeAuthCode(code: string) {
    const redisClient = this.redisService.getClient();
    const tokenDataStr = await redisClient.get(`auth_code:${code}`);
    
    if (!tokenDataStr) {
      throw new UnauthorizedException('Mã xác thực không hợp lệ hoặc đã hết hạn.');
    }

    // Mã chỉ dùng 1 lần, lấy xong là xóa ngay
    await redisClient.del(`auth_code:${code}`);

    const tokenData = JSON.parse(tokenDataStr);
    return {
      accessToken: tokenData.accessToken,
      user: tokenData.user
    };
  }

  // Quên mật khẩu
  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email);
    // Chống User Enumeration: Nếu user không tồn tại, âm thầm return (không quăng lỗi)
    if (!user) return;

    // Sinh raw token
    const rawToken = crypto.randomBytes(32).toString('hex');
    
    // Băm SHA-256 để lưu Redis (Chống lộ Token)
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    // Lưu vào Redis, hạn 15 phút
    const redisClient = this.redisService.getClient();
    await redisClient.setex(`reset_pw_token:${hashedToken}`, 900, user.id);

    // Gửi mail chứa raw token
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const resetLink = `${frontendUrl}/reset-password?token=${rawToken}`;
    
    await this.mailerService.sendMail({
      to: user.email,
      subject: 'Khôi phục mật khẩu - Hệ thống Rạp chiếu phim',
      html: `
        <h3>Xin chào ${user.fullName},</h3>
        <p>Bạn đã yêu cầu khôi phục mật khẩu. Vui lòng nhấp vào liên kết bên dưới để đặt lại mật khẩu mới:</p>
        <p><a href="${resetLink}" target="_blank">${resetLink}</a></p>
        <p>Liên kết này sẽ hết hạn trong vòng 15 phút.</p>
        <p>Nếu bạn không yêu cầu việc này, vui lòng bỏ qua email này.</p>
      `,
    });
  }

  // Đặt lại mật khẩu
  async resetPassword(rawToken: string, newPassword: string) {
    if (!rawToken || !newPassword) {
      throw new BadRequestException('Token và mật khẩu mới là bắt buộc.');
    }

    // Băm lại rawToken client gửi lên để tìm trong Redis
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    
    const redisClient = this.redisService.getClient();
    const userId = await redisClient.get(`reset_pw_token:${hashedToken}`);

    if (!userId) {
      throw new BadRequestException('Liên kết khôi phục không hợp lệ hoặc đã hết hạn.');
    }

    // Hash mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Cập nhật DB (UsersService chưa có hàm update, ta có thể dùng prisma ở đây hoặc viết thêm vào UsersService)
    await this.usersService.updatePassword(userId, passwordHash);

    // Xóa token khỏi Redis để không dùng lại
    await redisClient.del(`reset_pw_token:${hashedToken}`);

    return { message: 'Đổi mật khẩu thành công! Bạn có thể đăng nhập.' };
  }
}
