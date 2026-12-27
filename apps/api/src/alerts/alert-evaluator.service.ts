import { Injectable } from '@nestjs/common';
import { AlertStatus, AlertThreshold, Prisma } from '@prisma/client';

const THRESHOLD_RATIOS: ReadonlyArray<{
  threshold: AlertThreshold;
  ratio: string;
}> = [
  { threshold: AlertThreshold.PCT_50, ratio: '0.50' },
  { threshold: AlertThreshold.PCT_75, ratio: '0.75' },
  { threshold: AlertThreshold.PCT_100, ratio: '1.00' },
];

export interface MemberPolicyPair {
  memberId: string;
  policyId: string;
}

@Injectable()
export class AlertEvaluatorService {
  /**
   * Evaluates 50/75/100% deductible alerts for a batch of (memberId, policyId)
   * pairs in 3 bulk queries + 1 createMany, avoiding N+1 roundtrips.
   */
  async evaluateBatchMemberPolicyAlerts(
    tx: Prisma.TransactionClient,
    groupId: string,
    pairs: MemberPolicyPair[],
  ): Promise<number> {
    if (pairs.length === 0) return 0;

    const memberIds = Array.from(new Set(pairs.map((p) => p.memberId)));
    const policyIds = Array.from(new Set(pairs.map((p) => p.policyId)));

    const [claims, policies, lasers] = await Promise.all([
      tx.claim.findMany({
        where: {
          groupId,
          memberId: { in: memberIds },
          policyId: { in: policyIds },
        },
        include: { versions: true },
      }),
      tx.policy.findMany({
        where: { id: { in: policyIds } },
        select: { id: true, specificDeductible: true },
      }),
      tx.laserDeductible.findMany({
        where: {
          memberId: { in: memberIds },
          policyId: { in: policyIds },
        },
        select: { memberId: true, policyId: true, specificDeductible: true },
      }),
    ]);

    const policyMap = new Map(policies.map((p) => [p.id, p.specificDeductible]));
    const laserMap = new Map(
      lasers.map((l) => [`${l.memberId}::${l.policyId}`, l.specificDeductible]),
    );

    const spendMap = new Map<string, Prisma.Decimal>();
    for (const claim of claims) {
      if (!claim.policyId) continue;
      const current = claim.versions.find(
        (v) => v.versionNumber === claim.currentVersion,
      );
      if (!current) continue;
      const key = `${claim.memberId}::${claim.policyId}`;
      const prev = spendMap.get(key) ?? new Prisma.Decimal(0);
      spendMap.set(key, prev.add(current.effectiveAmount));
    }

    const alertsToCreate: Prisma.AlertCreateManyInput[] = [];
    for (const { memberId, policyId } of pairs) {
      const policyDeductible = policyMap.get(policyId);
      if (!policyDeductible) continue;

      const key = `${memberId}::${policyId}`;
      const deductible = new Prisma.Decimal(
        laserMap.get(key) ?? policyDeductible,
      );
      if (deductible.lte(0)) continue;

      const spend = spendMap.get(key) ?? new Prisma.Decimal(0);
      for (const { threshold, ratio } of THRESHOLD_RATIOS) {
        if (spend.gte(deductible.mul(ratio))) {
          alertsToCreate.push({
            groupId,
            memberId,
            policyId,
            threshold,
            spendAtTrigger: spend,
            deductibleAtTrigger: deductible,
            status: AlertStatus.OPEN,
          });
        }
      }
    }

    if (alertsToCreate.length === 0) return 0;

    const result = await tx.alert.createMany({
      data: alertsToCreate,
      skipDuplicates: true,
    });

    return result.count;
  }

  /**
   * Single-pair convenience wrapper.
   */
  async evaluateMemberPolicyAlerts(
    tx: Prisma.TransactionClient,
    groupId: string,
    memberId: string,
    policyId: string,
  ): Promise<number> {
    return this.evaluateBatchMemberPolicyAlerts(tx, groupId, [
      { memberId, policyId },
    ]);
  }
}
