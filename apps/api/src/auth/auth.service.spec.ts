import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let authService: AuthService;
  let prisma: { user: { findUnique: jest.Mock } };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    authService = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
    );
  });

  it('authenticates a valid analyst and returns a signed JWT', async () => {
    const passwordHash = await bcrypt.hash('DevPassword123!', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'analyst@example.test',
      fullName: 'Stop-Loss Analyst',
      passwordHash,
      role: UserRole.ANALYST,
      brokerageId: null,
    });

    const result = await authService.login({
      email: 'ANALYST@example.test',
      password: 'DevPassword123!',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.email).toBe('analyst@example.test');
    expect(result.user.role).toBe(UserRole.ANALYST);
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'analyst@example.test',
      role: UserRole.ANALYST,
    });
  });

  it('rejects unknown email addresses', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      authService.login({
        email: 'missing@example.test',
        password: 'DevPassword123!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects incorrect passwords', async () => {
    const passwordHash = await bcrypt.hash('DevPassword123!', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      email: 'broker.a@example.test',
      fullName: 'Broker A',
      passwordHash,
      role: UserRole.BROKER,
      brokerageId: 'brok-a',
    });

    await expect(
      authService.login({
        email: 'broker.a@example.test',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});

