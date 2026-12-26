import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SpendService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  async getSummary(user: AuthenticatedUser) {
    const groupWhere = this.groupAccess.getGroupFilter(user);

    const [groupCount, memberCount, claimCount, openAlertCount] =
      await Promise.all([
        this.prisma.employerGroup.count({ where: groupWhere }),
        this.prisma.member.count({
          where: this.groupAccess.getGroupScopedRelationFilter(user),
        }),
        this.prisma.claim.count({
          where: this.groupAccess.getGroupScopedRelationFilter(user),
        }),
        this.prisma.alert.count({
          where: {
            ...this.groupAccess.getGroupScopedRelationFilter(user),
            status: 'OPEN',
          },
        }),
      ]);

    return {
      groupCount,
      memberCount,
      claimCount,
      openAlertCount,
      calculationStatus: 'SCAFFOLDED_PENDING_INGESTION',
    };
  }

  async getMemberSpend(user: AuthenticatedUser, memberId: string) {
    const member = await this.prisma.member.findUnique({
      where: { id: memberId },
      include: {
        group: {
          include: { policies: { orderBy: { policyStart: 'asc' } } },
        },
        lasers: true,
      },
    });

    if (!member) {
      throw new NotFoundException(`Member ${memberId} not found`);
    }

    await this.groupAccess.assertCanAccessGroup(user, member.groupId);

    return {
      memberId: member.id,
      memberCode: member.memberCode,
      groupId: member.groupId,
      policies: member.group.policies.map((policy) => {
        const laser = member.lasers.find((l) => l.policyId === policy.id);
        const deductible = laser
          ? laser.specificDeductible.toString()
          : policy.specificDeductible.toString();
        return {
          policyId: policy.id,
          policyStart: policy.policyStart,
          policyEnd: policy.policyEnd,
          deductible,
          isLasered: Boolean(laser),
          spend: '0.00',
          percentUsed: 0,
          excess: '0.00',
        };
      }),
    };
  }
}
