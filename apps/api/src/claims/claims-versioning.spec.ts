import { ClaimStatus, TpaFormat } from '@prisma/client';
import { AlertEvaluatorService } from '../alerts/alert-evaluator.service';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { ClaimsService } from './claims.service';
import { TpaOneParser } from './parsers/tpa-one.parser';
import { TpaParserRegistry } from './parsers/tpa-parser.registry';
import { TpaTwoParser } from './parsers/tpa-two.parser';
import { ClaimUploadValidator } from './validators/claim-upload.validator';

describe('TPA Parsers & Claim Versioning Rules', () => {
  const analyst: AuthenticatedUser = {
    id: 'user-analyst',
    email: 'analyst@example.test',
    fullName: 'Analyst',
    role: 'ANALYST',
    brokerageId: null,
  };

  describe('TpaOneParser & TpaTwoParser', () => {
    it('parses TPA One CSV, skips TRAILER row, and flags invalid amount', () => {
      const parser = new TpaOneParser();
      const csv = [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '100190,0,A-0099,01/13/2026,01/20/2026,"14,455.00",PAID,J45.909',
        '101995,0,A-0030,05/02/2026,05/12/2026,N/A,PAID,Z00.00',
        '100283,1,A-0099,01/13/2026,02/01/2026,"4,011.12",REVERSED,J45.909',
        'TRAILER,3,,,,"18,466.12",,',
      ].join('\n');

      const result = parser.parse(csv);
      expect(result.tpaFormat).toBe(TpaFormat.TPA_ONE);
      expect(result.totalRows).toBe(3);
      expect(result.rows).toHaveLength(2);
      expect(result.rows[0].rawAmount).toBe('14455.00');
      expect(result.rows[1].status).toBe(ClaimStatus.REVERSED);
      expect(result.failures).toHaveLength(1);
      expect(result.failures[0].rowNumber).toBe(3);
      expect(result.failures[0].reason).toContain('Invalid Paid Amount');
    });

    it('parses TPA Two CSV, skips # comment line, trims member IDs, and maps V to VOIDED', () => {
      const parser = new TpaTwoParser();
      const csv = [
        '# TPA Two claims extract, generated 2026-05-02',
        'claim_number,version,member,dos,paid_dt,amount,claim_status',
        '7700076,1, B-0179 ,2026-03-15,2026-04-09,$615.09,P',
        '7700284,2,B-0179,2026-03-15,2026-06-01,"$12,693.10",V',
      ].join('\n');

      const result = parser.parse(csv);
      expect(result.tpaFormat).toBe(TpaFormat.TPA_TWO);
      expect(result.totalRows).toBe(2);
      expect(result.failures).toHaveLength(0);
      expect(result.rows[0].memberCode).toBe('B-0179');
      expect(result.rows[0].rawAmount).toBe('615.09');
      expect(result.rows[1].status).toBe(ClaimStatus.VOIDED);
      expect(result.rows[1].rawAmount).toBe('12693.10');
    });
  });

  describe('ClaimsService versioning rules', () => {
    function buildService(existingClaims: unknown[] = []) {
      let findManyCall = 0;
      const tx = {
        claimUpload: {
          create: jest.fn().mockResolvedValue({ id: 'upload-1' }),
          update: jest.fn().mockResolvedValue({}),
        },
        member: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'm-1', groupId: 'GA', memberCode: 'A-0001' },
          ]),
        },
        policy: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'pol-1',
              groupId: 'GA',
              policyStart: new Date('2026-01-01T00:00:00.000Z'),
              policyEnd: new Date('2026-12-31T00:00:00.000Z'),
            },
          ]),
        },
        claim: {
          findMany: jest.fn().mockImplementation(({ where }) => {
            findManyCall++;
            if (findManyCall === 1) {
              return Promise.resolve(existingClaims);
            }
            const numbers: string[] = where?.claimNumber?.in ?? [];
            return Promise.resolve(
              numbers.map((num, idx) => ({ id: `claim-new-${idx}`, claimNumber: num })),
            );
          }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          update: jest.fn().mockResolvedValue({}),
        },
        claimVersion: {
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        failedClaimRow: {
          createMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };

      const prisma = {
        employerGroup: {
          findUnique: jest.fn().mockResolvedValue({ id: 'GA' }),
        },
        $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) =>
          fn(tx),
        ),
      };

      const alertEvaluator = {
        evaluateBatchMemberPolicyAlerts: jest.fn().mockResolvedValue(0),
      };

      const service = new ClaimsService(
        prisma as unknown as PrismaService,
        new GroupAccessService(prisma as unknown as PrismaService),
        new ClaimUploadValidator(),
        new TpaParserRegistry(),
        alertEvaluator as unknown as AlertEvaluatorService,
      );

      return { service, tx, alertEvaluator };
    }

    function makeCsvFile(name: string, lines: string[]): Express.Multer.File {
      return {
        originalname: name,
        buffer: Buffer.from(lines.join('\n'), 'utf-8'),
      } as Express.Multer.File;
    }

    it('replaces earlier claim version when a higher version number arrives', async () => {
      const { service, tx } = buildService([
        {
          id: 'claim-1',
          groupId: 'GA',
          claimNumber: '1001',
          memberId: 'm-1',
          policyId: 'pol-1',
          currentVersion: 0,
          versions: [
            {
              versionNumber: 0,
              serviceDate: new Date('2026-02-01T00:00:00.000Z'),
              paidDate: new Date('2026-02-10T00:00:00.000Z'),
              rawAmount: '500.00',
              effectiveAmount: '500.00',
              status: ClaimStatus.PAID,
            },
          ],
        },
      ]);

      const file = makeCsvFile('GA_2026-03.csv', [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '1001,1,A-0001,02/01/2026,03/01/2026,750.00,PAID,I10',
      ]);

      const res = await service.uploadFile(analyst, file);
      expect(res.successfulRows).toBe(1);
      expect(res.failedRows).toBe(0);
      expect(tx.claim.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'claim-1' },
          data: expect.objectContaining({ currentVersion: 1 }),
        }),
      );
    });

    it('sets effective amount to $0.00 when status is REVERSED', async () => {
      const { service, tx } = buildService();
      const file = makeCsvFile('GA_2026-03.csv', [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '1002,1,A-0001,02/01/2026,03/01/2026,"4,011.12",REVERSED,I10',
      ]);

      await service.uploadFile(analyst, file);
      const createArg = tx.claimVersion.createMany.mock.calls[0][0].data[0];
      expect(createArg.rawAmount.toFixed(2)).toBe('4011.12');
      expect(createArg.effectiveAmount.toFixed(2)).toBe('0.00');
    });

    it('ignores older claim version arriving after a newer version without updating currentVersion', async () => {
      const { service, tx } = buildService([
        {
          id: 'claim-1',
          groupId: 'GA',
          claimNumber: '1001',
          memberId: 'm-1',
          policyId: 'pol-1',
          currentVersion: 2,
          versions: [
            {
              versionNumber: 2,
              serviceDate: new Date('2026-02-01T00:00:00.000Z'),
              paidDate: new Date('2026-03-01T00:00:00.000Z'),
              rawAmount: '750.00',
              effectiveAmount: '750.00',
              status: ClaimStatus.PAID,
            },
          ],
        },
      ]);

      const file = makeCsvFile('GA_2026-03.csv', [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '1001,1,A-0001,02/01/2026,02/15/2026,500.00,PAID,I10',
      ]);

      const res = await service.uploadFile(analyst, file);
      expect(res.successfulRows).toBe(1);
      expect(tx.claim.update).not.toHaveBeenCalled();
    });

    it('treats identical version with identical values as an idempotent no-op', async () => {
      const { service, tx } = buildService([
        {
          id: 'claim-1',
          groupId: 'GA',
          claimNumber: '1001',
          memberId: 'm-1',
          policyId: 'pol-1',
          currentVersion: 0,
          versions: [
            {
              versionNumber: 0,
              serviceDate: new Date('2026-02-01T00:00:00.000Z'),
              paidDate: new Date('2026-02-10T00:00:00.000Z'),
              rawAmount: '500.00',
              effectiveAmount: '500.00',
              status: ClaimStatus.PAID,
            },
          ],
        },
      ]);

      const file = makeCsvFile('GA_2026-04_resend.csv', [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '1001,0,A-0001,02/01/2026,02/10/2026,500.00,PAID,I10',
      ]);

      const res = await service.uploadFile(analyst, file);
      expect(res.successfulRows).toBe(1);
      expect(res.failedRows).toBe(0);
      expect(tx.claimVersion.createMany).not.toHaveBeenCalled();
      expect(tx.claim.update).not.toHaveBeenCalled();
    });

    it('records a failed row error when identical version arrives with different values', async () => {
      const { service, tx } = buildService([
        {
          id: 'claim-1',
          groupId: 'GA',
          claimNumber: '1001',
          memberId: 'm-1',
          policyId: 'pol-1',
          currentVersion: 0,
          versions: [
            {
              versionNumber: 0,
              serviceDate: new Date('2026-02-01T00:00:00.000Z'),
              paidDate: new Date('2026-02-10T00:00:00.000Z'),
              rawAmount: '500.00',
              effectiveAmount: '500.00',
              status: ClaimStatus.PAID,
            },
          ],
        },
      ]);

      const file = makeCsvFile('GA_2026-04_conflict.csv', [
        'Claim ID,Adj Seq,Member ID,Service Date,Paid Date,Paid Amount,Status,Diagnosis Code',
        '1001,0,A-0001,02/01/2026,02/10/2026,999.00,PAID,I10',
      ]);

      const res = await service.uploadFile(analyst, file);
      expect(res.failedRows).toBe(1);
      expect(res.failures[0].reason).toContain('different values');
      expect(tx.failedClaimRow.createMany).toHaveBeenCalled();
    });
  });
});
