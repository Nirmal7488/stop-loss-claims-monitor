import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from './authenticated-user.interface';
import { GroupAccessService } from './group-access.service';

describe('GroupAccessService', () => {
  let service: GroupAccessService;
  let prisma: { employerGroup: { findUnique: jest.Mock } };

  const analyst: AuthenticatedUser = {
    id: 'u-analyst',
    email: 'analyst@example.test',
    fullName: 'Analyst',
    role: UserRole.ANALYST,
    brokerageId: null,
  };

  const brokerA: AuthenticatedUser = {
    id: 'u-broker-a',
    email: 'broker.a@example.test',
    fullName: 'Broker A',
    role: UserRole.BROKER,
    brokerageId: 'brok-a',
  };

  beforeEach(() => {
    prisma = {
      employerGroup: {
        findUnique: jest.fn(),
      },
    };
    service = new GroupAccessService(prisma as unknown as PrismaService);
  });

  it('returns empty filter for analysts', () => {
    expect(service.getGroupFilter(analyst)).toEqual({});
  });

  it('scopes group queries to brokerageId for brokers', () => {
    expect(service.getGroupFilter(brokerA)).toEqual({ brokerageId: 'brok-a' });
  });

  it('allows Broker A to access Group A', async () => {
    prisma.employerGroup.findUnique.mockResolvedValue({ brokerageId: 'brok-a' });
    await expect(
      service.assertCanAccessGroup(brokerA, 'GA'),
    ).resolves.toBeUndefined();
  });

  it('forbids Broker A from accessing Group B', async () => {
    prisma.employerGroup.findUnique.mockResolvedValue({ brokerageId: 'brok-b' });
    await expect(service.assertCanAccessGroup(brokerA, 'GB')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
