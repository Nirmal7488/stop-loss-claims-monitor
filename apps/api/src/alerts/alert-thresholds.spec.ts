import { AlertThreshold, Prisma } from '@prisma/client';
import { AlertEvaluatorService } from './alert-evaluator.service';

describe('Alert Threshold Rules', () => {
  const evaluator = new AlertEvaluatorService();

  it('raises 50%, 75%, and 100% alerts in a single pass using skipDuplicates for alert-once enforcement', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 3 });
    const tx = {
      claim: {
        findMany: jest.fn().mockResolvedValue([
          {
            memberId: 'm-1',
            policyId: 'pol-1',
            currentVersion: 0,
            versions: [{ versionNumber: 0, effectiveAmount: '52000.00' }],
          },
        ]),
      },
      policy: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'pol-1', specificDeductible: '50000.00' },
        ]),
      },
      laserDeductible: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      alert: { createMany },
    } as unknown as Prisma.TransactionClient;

    const count = await evaluator.evaluateMemberPolicyAlerts(
      tx,
      'GA',
      'm-1',
      'pol-1',
    );

    expect(count).toBe(3);
    expect(createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ threshold: AlertThreshold.PCT_50 }),
        expect.objectContaining({ threshold: AlertThreshold.PCT_75 }),
        expect.objectContaining({ threshold: AlertThreshold.PCT_100 }),
      ]),
      skipDuplicates: true,
    });
  });

  it('evaluates thresholds against laser deductible when member is lasered', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      claim: {
        findMany: jest.fn().mockResolvedValue([
          {
            memberId: 'm-7',
            policyId: 'pol-1',
            currentVersion: 0,
            versions: [{ versionNumber: 0, effectiveAmount: '60000.00' }],
          },
        ]),
      },
      policy: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'pol-1', specificDeductible: '50000.00' },
        ]),
      },
      laserDeductible: {
        findMany: jest.fn().mockResolvedValue([
          {
            memberId: 'm-7',
            policyId: 'pol-1',
            specificDeductible: '120000.00',
          },
        ]),
      },
      alert: { createMany },
    } as unknown as Prisma.TransactionClient;

    const count = await evaluator.evaluateMemberPolicyAlerts(
      tx,
      'GA',
      'm-7',
      'pol-1',
    );

    expect(count).toBe(1);
    const createdAlerts = createMany.mock.calls[0][0].data;
    expect(createdAlerts).toHaveLength(1);
    expect(createdAlerts[0].threshold).toBe(AlertThreshold.PCT_50);
  });
});
