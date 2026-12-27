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

@Injectable()
export class AlertEvaluatorService {
  /**
   * Recomputes current spend for (memberId, policyId) using only the currentVersion
   * of each claim, compares against effective deductible (laser override or policy
   * default), and inserts any newly crossed 50/75/100% alerts (at most once each).
   */
  async evaluateMemberPolicyAlerts(
    tx: Prisma.TransactionClient,
    groupId: string,
    memberId: string,
    policyId: string,
  ): Promise<number> {
    const [claims, policy, laser] = await Promise.all([
      tx.claim.findMany({
        where: { memberId, policyId },
        include: {
          versions: true,
        },
      }),
      tx.policy.findUnique({
        where: { id: policyId },
        select: { specificDeductible: true },
      }),
      tx.laserDeductible.findUnique({
        where: {
          memberId_policyId: { memberId, policyId },
        },
        select: { specificDeductible: true },
      }),
    ]);

    if (!policy) return 0;

    const deductible = new Prisma.Decimal(
      laser ? laser.specificDeductible : policy.specificDeductible,
    );
    if (deductible.lte(0)) return 0;

    let spend = new Prisma.Decimal(0);
    for (const claim of claims) {
      const current = claim.versions.find(
        (v) => v.versionNumber === claim.currentVersion,
      );
      if (current) {
        spend = spend.add(current.effectiveAmount);
      }
    }

    const alertsToCreate: Prisma.AlertCreateManyInput[] = [];
    for (const { threshold, ratio } of THRESHOLD_RATIOS) {
      const thresholdAmount = deductible.mul(ratio);
      if (spend.gte(thresholdAmount)) {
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

    if (alertsToCreate.length === 0) return 0;

    const result = await tx.alert.createMany({
      data: alertsToCreate,
      skipDuplicates: true,
    });

    return result.count;
  }
}
