import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

function createContext(role: UserRole): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: {
          id: 'u1',
          email: 'test@example.test',
          fullName: 'Test User',
          role,
          brokerageId: role === UserRole.BROKER ? 'brok-a' : null,
        },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows access when no roles metadata is defined', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(createContext(UserRole.BROKER))).toBe(true);
  });

  it('allows ANALYST on analyst-only endpoints', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.ANALYST]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(createContext(UserRole.ANALYST))).toBe(true);
  });

  it('throws ForbiddenException when BROKER accesses analyst-only endpoint', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.ANALYST]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(createContext(UserRole.BROKER))).toThrow(
      ForbiddenException,
    );
  });
});
