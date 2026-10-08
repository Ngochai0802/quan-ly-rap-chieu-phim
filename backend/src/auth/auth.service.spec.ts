import { AuthService } from './auth.service';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  it('creates a customer profile when registering with email and password', async () => {
    const usersService = {
      findByEmail: jest.fn().mockResolvedValue(null),
      createUser: jest.fn().mockResolvedValue({ id: 'user-1' }),
    };
    const service = new AuthService(
      usersService as any,
      {} as any,
      {} as any,
      {} as any,
    );

    const result = await service.register({
      email: 'new@example.com',
      password: 'secret123',
      fullName: 'New User',
      phoneNumber: '0912345678',
      username: 'newuser',
      dateOfBirth: new Date('2000-01-01'),
      identityCard: '123456789',
    });

    expect(usersService.createUser).toHaveBeenCalledWith(expect.objectContaining({
      customerProfile: {
        create: {
          totalSpending: 0,
          currentPoints: 0,
          membershipRank: 'Classic',
        },
      },
    }));
    expect(result.userId).toBe('user-1');
  });

  it('rejects login when the account does not exist', async () => {
    const service = new AuthService(
      { findByEmailWithRoles: jest.fn().mockResolvedValue(null) } as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(
      service.login({ email: 'missing@example.com', password: 'secret' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
