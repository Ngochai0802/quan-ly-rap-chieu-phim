import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RedisService } from '../../redis/redis.service';
import { RoleHierarchy } from '../decorators/roles.hierarchy';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector, private redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Lấy danh sách Role yêu cầu từ Decorator @Roles()
    const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
    
    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // Nếu API không gắn cờ @Roles, cho qua tự do
    }

    // 2. Lấy User từ Request (được gài vào bởi JwtAuthGuard trước đó)
    const request = context.switchToHttp().getRequest();
    const user = request.user; // Chứa userId do JwtAuthGuard bóc từ Token

    if (!user || !user.userId) {
      throw new ForbiddenException('Vui lòng đăng nhập để thực hiện chức năng này.');
    }

    // 3. Quét Cache Redis lấy Profile (Roles + CinemaId)
    const profile = await this.redisService.getUserProfile(user.userId);
    
    if (!profile || !profile.roles || profile.roles.length === 0) {
      throw new ForbiddenException('Tài khoản của bạn đã bị vô hiệu hóa quyền hoặc phiên đăng nhập không hợp lệ.');
    }

    const userRoles = profile.roles;

    // 4. Áp dụng Thuật toán Cây Phân Cấp Quyền (Hierarchy)
    let hasRole = false;
    let isSuperAdmin = false;

    for (const requiredRole of requiredRoles) {
      for (const userRole of userRoles) {
        if (userRole === 'SuperAdmin') {
           isSuperAdmin = true;
        }

        const hierarchy = RoleHierarchy[userRole] || [];
        if (hierarchy.includes(requiredRole)) {
          hasRole = true;
          break;
        }
      }
      if (hasRole) break;
    }

    if (!hasRole) {
      throw new ForbiddenException('Bạn không có quyền (Role) để truy cập tài nguyên này.');
    }

    // 5. Phân vùng tài nguyên (Multitenancy Check)
    if (!isSuperAdmin) {
      // Bóc cinemaId từ đường dẫn (Params) hoặc từ Dữ liệu gửi lên (Body/Query)
      const requestedCinemaId = request.params?.cinemaId || request.body?.cinemaId || request.query?.cinemaId;

      if (requestedCinemaId) {
        const userCinemaId = profile.cinemaId;
        if (!userCinemaId || userCinemaId !== requestedCinemaId) {
          throw new ForbiddenException('Lỗi phân vùng: Bạn không có quyền thao tác trên rạp chiếu phim này.');
        }
      }
    }

    return true; // Qua mọi vòng kiểm duyệt thành công
  }
}
