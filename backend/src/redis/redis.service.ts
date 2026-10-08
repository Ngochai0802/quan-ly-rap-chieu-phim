import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private redisClient: Redis;

  constructor() {
    this.redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  }

  onModuleInit() {
    this.redisClient.on('connect', () => {
      console.log('✅ Redis connected successfully!');
    });

    this.redisClient.on('error', (err) => {
      console.error('❌ Redis connection error:', err);
    });
  }

  onModuleDestroy() {
    this.redisClient.quit();
  }

  // Lấy Redis instance để chạy pipeline hoặc Lua script
  getClient(): Redis {
    return this.redisClient;
  }

  // Lưu refresh token, ttl là thời gian sống (giây)
  async setRefreshToken(userId: string, token: string, ttlSeconds: number) {
    await this.redisClient.set(`refresh_token:${userId}`, token, 'EX', ttlSeconds);
  }

  async getRefreshToken(userId: string) {
    return this.redisClient.get(`refresh_token:${userId}`);
  }

  async deleteRefreshToken(userId: string) {
    await this.redisClient.del(`refresh_token:${userId}`);
  }

  // Lưu User Profile (Roles + CinemaId)
  async setUserProfile(userId: string, profile: { roles: string[]; cinemaId?: string }, ttlSeconds: number) {
    const key = `user:${userId}:profile`;
    await this.redisClient.set(key, JSON.stringify(profile), 'EX', ttlSeconds);
  }

  // Lấy User Profile
  async getUserProfile(userId: string): Promise<{ roles: string[]; cinemaId?: string } | null> {
    const key = `user:${userId}:profile`;
    const data = await this.redisClient.get(key);
    if (!data) return null;
    return JSON.parse(data);
  }

  // Xóa toàn bộ dữ liệu của User khi Logout
  async deleteUserSession(userId: string) {
    await this.redisClient.del(`refresh_token:${userId}`);
    await this.redisClient.del(`user:${userId}:profile`);
  }
}
