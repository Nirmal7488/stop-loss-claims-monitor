import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from './authenticated-user.interface';

@Injectable()
export class GroupAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns a Prisma `where` filter scoping `groupId` (or `id` on EmployerGroup)
   * to what the authenticated user is permitted to see.
   * Analysts see all groups; Brokers see only groups belonging to their brokerage.
   */
  getGroupFilter(user: AuthenticatedUser): Prisma.EmployerGroupWhereInput {
    if (user.role === UserRole.ANALYST) {
      return {};
    }
    if (!user.brokerageId) {
      // Broker without a brokerage cannot see any group
      return { id: '__NO_ACCESS__' };
    }
    return { brokerageId: user.brokerageId };
  }

  getGroupScopedRelationFilter(user: AuthenticatedUser): {
    group?: Prisma.EmployerGroupWhereInput;
  } {
    if (user.role === UserRole.ANALYST) {
      return {};
    }
    return { group: this.getGroupFilter(user) };
  }

  async assertCanAccessGroup(
    user: AuthenticatedUser,
    groupId: string,
  ): Promise<void> {
    if (user.role === UserRole.ANALYST) {
      return;
    }
    if (!user.brokerageId) {
      throw new ForbiddenException('Broker is not assigned to a brokerage');
    }
    const group = await this.prisma.employerGroup.findUnique({
      where: { id: groupId },
      select: { brokerageId: true },
    });
    if (!group || group.brokerageId !== user.brokerageId) {
      throw new ForbiddenException('You do not have access to this group');
    }
  }
}
