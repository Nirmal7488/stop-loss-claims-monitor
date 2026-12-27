import { ClaimStatus } from '@prisma/client';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { SpendService } from './spend.service';

describe('Spend Calculation Rules', () => {
  const analyst: AuthenticatedUser = {
    id: 'user-analyst',
    email: 'analyst@example.test',
    fullName: 'Analyst',
    role: 'ANALYST',
    brokerageId: null,
  };

  it('computes policy-year spend using currentVersion, excludes out-of-policy claims, applies laser deductible, and calculates excess', async () => {
    const prisma = {
      member: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'm-7',
          memberCode: 'A-0007',
          firstName: 'Hannah',
          lastName: 'Lopez',
          groupId: 'GA',
          group: {
            policies: [
              {
                id: 'pol-2026',
                policyStart: new Date('2026-01-01T00:00:00.000Z'),
                policyEnd: new Date('2026-12-31T00:00:00.000Z'),
                specificDeductible: '50000.00',
              },
            ],
          },
          lasers: [
            {
              policyId: 'pol-2026',
              specificDeductible: '120000.00',
            },
          ],
          claims: [
            {
              id: 'c-1',
              claimNumber: '1001',
              policyId: 'pol-2026',
              currentVersion: 1,
              versions: [
                {
                  id: 'v-0',
                  versionNumber: 0,
                  serviceDate: new Date('2026-02-01T00:00:00.000Z'),
                  paidDate: new Date('2026-02-10T00:00:00.000Z'),
                  rawAmount: '50000.00',
                  effectiveAmount: '50000.00',
                  status: ClaimStatus.PAID,
                  diagnosisCode: 'I10',
                },
                {
                  id: 'v-1',
                  versionNumber: 1,
                  serviceDate: new Date('2026-02-01T00:00:00.000Z'),
                  paidDate: new Date('2026-03-01T00:00:00.000Z'),
                  rawAmount: '135000.00',
                  effectiveAmount: '135000.00',
                  status: ClaimStatus.PAID,
                  diagnosisCode: 'I10',
                },
              ],
            },
            {
              id: 'c-2-outside',
              claimNumber: '1002',
              policyId: null, // outside policy year
              currentVersion: 0,
              versions: [
                {
                  id: 'v-out',
                  versionNumber: 0,
                  serviceDate: new Date('2025-12-15T00:00:00.000Z'),
                  paidDate: new Date('2026-01-05T00:00:00.000Z'),
                  rawAmount: '10000.00',
                  effectiveAmount: '10000.00',
                  status: ClaimStatus.PAID,
                  diagnosisCode: 'I10',
                },
              ],
            },
          ],
        }),
      },
    };

    const service = new SpendService(
      prisma as unknown as PrismaService,
      new GroupAccessService(prisma as unknown as PrismaService),
    );

    const res = await service.getMemberSpend(analyst, 'm-7');
    expect(res.policies).toHaveLength(1);
    expect(res.policies[0].isLasered).toBe(true);
    expect(res.policies[0].deductible).toBe('120000.00');
    expect(res.policies[0].spend).toBe('135000.00');
    expect(res.policies[0].percentUsed).toBe(112.5);
    expect(res.policies[0].excess).toBe('15000.00');
  });

  it('returns $0.00 excess when spend is below deductible', async () => {
    const prisma = {
      member: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'm-1',
          memberCode: 'A-0001',
          firstName: 'Ryan',
          lastName: 'Johnson',
          groupId: 'GA',
          group: {
            policies: [
              {
                id: 'pol-2026',
                policyStart: new Date('2026-01-01T00:00:00.000Z'),
                policyEnd: new Date('2026-12-31T00:00:00.000Z'),
                specificDeductible: '50000.00',
              },
            ],
          },
          lasers: [],
          claims: [
            {
              id: 'c-1',
              claimNumber: '1001',
              policyId: 'pol-2026',
              currentVersion: 0,
              versions: [
                {
                  id: 'v-0',
                  versionNumber: 0,
                  serviceDate: new Date('2026-02-01T00:00:00.000Z'),
                  paidDate: new Date('2026-02-10T00:00:00.000Z'),
                  rawAmount: '12500.00',
                  effectiveAmount: '12500.00',
                  status: ClaimStatus.PAID,
                  diagnosisCode: 'I10',
                },
              ],
            },
          ],
        }),
      },
    };

    const service = new SpendService(
      prisma as unknown as PrismaService,
      new GroupAccessService(prisma as unknown as PrismaService),
    );

    const res = await service.getMemberSpend(analyst, 'm-1');
    expect(res.policies[0].spend).toBe('12500.00');
    expect(res.policies[0].percentUsed).toBe(25);
    expect(res.policies[0].excess).toBe('0.00');
  });
});
