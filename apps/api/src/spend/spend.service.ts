import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';

export interface MemberPolicySpendItem {
  memberId: string;
  memberCode: string;
  memberName: string;
  groupId: string;
  groupName: string;
  policyId: string;
  policyStart: Date;
  policyEnd: Date;
  deductible: string;
  isLasered: boolean;
  spend: string;
  percentUsed: number;
  excess: string;
}

@Injectable()
export class SpendService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  async getSummary(user: AuthenticatedUser) {
    const groupWhere = this.groupAccess.getGroupFilter(user);
    const relationFilter = this.groupAccess.getGroupScopedRelationFilter(user);

    const [
      groupCount,
      memberCount,
      claimCount,
      openAlertCount,
      claims,
      lasers,
      groups,
    ] = await Promise.all([
      this.prisma.employerGroup.count({ where: groupWhere }),
      this.prisma.member.count({ where: relationFilter }),
      this.prisma.claim.count({ where: relationFilter }),
      this.prisma.alert.count({ where: { ...relationFilter, status: 'OPEN' } }),
      this.prisma.claim.findMany({
        where: {
          ...relationFilter,
          policyId: { not: null },
        },
        include: {
          member: {
            select: {
              id: true,
              memberCode: true,
              firstName: true,
              lastName: true,
            },
          },
          group: { select: { id: true, name: true } },
          policy: {
            select: {
              id: true,
              policyStart: true,
              policyEnd: true,
              specificDeductible: true,
            },
          },
          versions: true,
        },
      }),
      this.prisma.laserDeductible.findMany({
        where: relationFilter,
        select: {
          memberId: true,
          policyId: true,
          specificDeductible: true,
        },
      }),
      this.prisma.employerGroup.findMany({
        where: groupWhere,
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
      }),
    ]);

    const laserMap = new Map(
      lasers.map((l) => [`${l.memberId}::${l.policyId}`, l.specificDeductible]),
    );

    const spendByMemberPolicy = new Map<
      string,
      {
        memberId: string;
        memberCode: string;
        memberName: string;
        groupId: string;
        groupName: string;
        policyId: string;
        policyStart: Date;
        policyEnd: Date;
        deductible: Prisma.Decimal;
        isLasered: boolean;
        spend: Prisma.Decimal;
      }
    >();

    const spendByGroup = new Map<string, Prisma.Decimal>(
      groups.map((g) => [g.id, new Prisma.Decimal(0)]),
    );

    for (const claim of claims) {
      if (!claim.policy) continue;
      const currentVersion = claim.versions.find(
        (v) => v.versionNumber === claim.currentVersion,
      );
      if (!currentVersion) continue;

      const effective = new Prisma.Decimal(currentVersion.effectiveAmount);
      const key = `${claim.memberId}::${claim.policy.id}`;

      const prevGroupSpend = spendByGroup.get(claim.groupId) ?? new Prisma.Decimal(0);
      spendByGroup.set(claim.groupId, prevGroupSpend.add(effective));

      const existing = spendByMemberPolicy.get(key);
      if (existing) {
        existing.spend = existing.spend.add(effective);
      } else {
        const laserDeductible = laserMap.get(key);
        const deductible = new Prisma.Decimal(
          laserDeductible ?? claim.policy.specificDeductible,
        );
        spendByMemberPolicy.set(key, {
          memberId: claim.member.id,
          memberCode: claim.member.memberCode,
          memberName: `${claim.member.firstName} ${claim.member.lastName}`,
          groupId: claim.group.id,
          groupName: claim.group.name,
          policyId: claim.policy.id,
          policyStart: claim.policy.policyStart,
          policyEnd: claim.policy.policyEnd,
          deductible,
          isLasered: Boolean(laserDeductible),
          spend: effective,
        });
      }
    }

    let totalSpend = new Prisma.Decimal(0);
    let totalExcess = new Prisma.Decimal(0);

    const rankedMembers: MemberPolicySpendItem[] = Array.from(
      spendByMemberPolicy.values(),
    )
      .map((entry) => {
        totalSpend = totalSpend.add(entry.spend);
        const rawExcess = entry.spend.sub(entry.deductible);
        const excess = rawExcess.gt(0) ? rawExcess : new Prisma.Decimal(0);
        totalExcess = totalExcess.add(excess);

        const percentUsed = entry.deductible.gt(0)
          ? Number(entry.spend.div(entry.deductible).mul(100).toFixed(2))
          : 0;

        return {
          memberId: entry.memberId,
          memberCode: entry.memberCode,
          memberName: entry.memberName,
          groupId: entry.groupId,
          groupName: entry.groupName,
          policyId: entry.policyId,
          policyStart: entry.policyStart,
          policyEnd: entry.policyEnd,
          deductible: entry.deductible.toFixed(2),
          isLasered: entry.isLasered,
          spend: entry.spend.toFixed(2),
          percentUsed,
          excess: excess.toFixed(2),
        };
      })
      .sort((a, b) => b.percentUsed - a.percentUsed);

    return {
      groupCount,
      memberCount,
      claimCount,
      openAlertCount,
      totalSpend: totalSpend.toFixed(2),
      totalExcess: totalExcess.toFixed(2),
      groupSpend: groups.map((g) => ({
        groupId: g.id,
        groupName: g.name,
        spend: Number((spendByGroup.get(g.id) ?? new Prisma.Decimal(0)).toFixed(2)),
      })),
      topMembers: rankedMembers.slice(0, 25),
    };
  }

  async getRankedMembers(user: AuthenticatedUser, groupId?: string) {
    if (groupId) {
      await this.groupAccess.assertCanAccessGroup(user, groupId);
    }
    const summary = await this.getSummary(user);
    return groupId
      ? summary.topMembers.filter((m) => m.groupId === groupId)
      : summary.topMembers;
  }

  async getMemberSpend(user: AuthenticatedUser, memberId: string) {
    const member = await this.prisma.member.findUnique({
      where: { id: memberId },
      include: {
        group: {
          include: { policies: { orderBy: { policyStart: 'asc' } } },
        },
        lasers: true,
        claims: {
          include: {
            versions: { orderBy: { versionNumber: 'desc' } },
          },
          orderBy: { claimNumber: 'asc' },
        },
      },
    });

    if (!member) {
      throw new NotFoundException(`Member ${memberId} not found`);
    }

    await this.groupAccess.assertCanAccessGroup(user, member.groupId);

    const policies = member.group.policies.map((policy) => {
      const laser = member.lasers.find((l) => l.policyId === policy.id);
      const deductible = new Prisma.Decimal(
        laser ? laser.specificDeductible : policy.specificDeductible,
      );

      let spend = new Prisma.Decimal(0);
      for (const claim of member.claims) {
        if (claim.policyId !== policy.id) continue;
        const current = claim.versions.find(
          (v) => v.versionNumber === claim.currentVersion,
        );
        if (current) {
          spend = spend.add(current.effectiveAmount);
        }
      }

      const rawExcess = spend.sub(deductible);
      const excess = rawExcess.gt(0) ? rawExcess : new Prisma.Decimal(0);
      const percentUsed = deductible.gt(0)
        ? Number(spend.div(deductible).mul(100).toFixed(2))
        : 0;

      return {
        policyId: policy.id,
        policyStart: policy.policyStart,
        policyEnd: policy.policyEnd,
        deductible: deductible.toFixed(2),
        isLasered: Boolean(laser),
        spend: spend.toFixed(2),
        percentUsed,
        excess: excess.toFixed(2),
      };
    });

    return {
      memberId: member.id,
      memberCode: member.memberCode,
      firstName: member.firstName,
      lastName: member.lastName,
      groupId: member.groupId,
      policies,
      claims: member.claims.map((c) => ({
        id: c.id,
        claimNumber: c.claimNumber,
        policyId: c.policyId,
        currentVersion: c.currentVersion,
        versions: c.versions.map((v) => ({
          id: v.id,
          versionNumber: v.versionNumber,
          serviceDate: v.serviceDate,
          paidDate: v.paidDate,
          rawAmount: new Prisma.Decimal(v.rawAmount).toFixed(2),
          effectiveAmount: new Prisma.Decimal(v.effectiveAmount).toFixed(2),
          status: v.status,
          diagnosisCode: v.diagnosisCode,
        })),
      })),
    };
  }
}
