import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ClaimStatus,
  Prisma,
  UploadStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import {
  AlertEvaluatorService,
  MemberPolicyPair,
} from '../alerts/alert-evaluator.service';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { UploadClaimResponseDto } from './dto/upload-claim-response.dto';
import { RowParseFailure } from './parsers/claim-parser.interface';
import { TpaParserRegistry } from './parsers/tpa-parser.registry';
import { ClaimUploadValidator } from './validators/claim-upload.validator';

function toIsoDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

interface PendingNewClaim {
  claimNumber: string;
  memberId: string;
  policyId: string | null;
  currentVersion: number;
}

interface PendingNewVersion {
  claimNumber: string;
  versionNumber: number;
  serviceDate: Date;
  paidDate: Date;
  rawAmount: Prisma.Decimal;
  effectiveAmount: Prisma.Decimal;
  status: ClaimStatus;
  diagnosisCode: string | null;
  rawPayload: Prisma.InputJsonValue;
}

interface PendingClaimUpdate {
  claimId: string;
  currentVersion: number;
  memberId: string;
  policyId: string | null;
}

@Injectable()
export class ClaimsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly validator: ClaimUploadValidator,
    private readonly parserRegistry: TpaParserRegistry,
    private readonly alertEvaluator: AlertEvaluatorService,
  ) {}

  async uploadFile(
    user: AuthenticatedUser,
    file: Express.Multer.File,
  ): Promise<UploadClaimResponseDto> {
    const groupId = this.validator.extractGroupIdFromFilename(file.originalname);
    const group = await this.prisma.employerGroup.findUnique({
      where: { id: groupId },
      select: { id: true },
    });
    if (!group) {
      throw new NotFoundException(`Employer group "${groupId}" not found`);
    }

    const content = file.buffer.toString('utf-8');
    const firstLines = content.split(/\r?\n/, 3).join('\n');
    const tpaFormat = this.validator.detectTpaFormat(firstLines);
    const parser = this.parserRegistry.getParser(tpaFormat);
    const parsed = parser.parse(content);
    const fileHash = crypto
      .createHash('sha256')
      .update(file.buffer)
      .digest('hex');

    return this.prisma.$transaction(
      async (tx) => {
        const upload = await tx.claimUpload.create({
          data: {
            groupId,
            uploadedById: user.id,
            fileName: file.originalname,
            fileHash,
            tpaFormat,
            status: UploadStatus.PENDING,
            totalRows: parsed.totalRows,
          },
        });

        const claimNumbers = Array.from(
          new Set(parsed.rows.map((r) => r.claimNumber)),
        );

        const [members, policies, existingClaims] = await Promise.all([
          tx.member.findMany({ where: { groupId } }),
          tx.policy.findMany({
            where: { groupId },
            orderBy: { policyStart: 'asc' },
          }),
          claimNumbers.length > 0
            ? tx.claim.findMany({
                where: { groupId, claimNumber: { in: claimNumbers } },
                include: { versions: true },
              })
            : Promise.resolve([]),
        ]);

        const memberByCode = new Map(members.map((m) => [m.memberCode, m]));

        // Track in-memory claim state across all rows in this file
        const claimStateMap = new Map<
          string,
          {
            id?: string;
            memberId: string;
            policyId: string | null;
            currentVersion: number;
            versions: Array<{
              versionNumber: number;
              serviceDate: Date;
              paidDate: Date;
              rawAmount: Prisma.Decimal | string;
              status: ClaimStatus;
            }>;
          }
        >(
          existingClaims.map((c) => [
            c.claimNumber,
            {
              id: c.id,
              memberId: c.memberId,
              policyId: c.policyId,
              currentVersion: c.currentVersion,
              versions: c.versions.map((v) => ({
                versionNumber: v.versionNumber,
                serviceDate: v.serviceDate,
                paidDate: v.paidDate,
                rawAmount: v.rawAmount,
                status: v.status,
              })),
            },
          ]),
        );

        const newClaims: PendingNewClaim[] = [];
        const newVersions: PendingNewVersion[] = [];
        const claimUpdates = new Map<string, PendingClaimUpdate>();
        const failures: RowParseFailure[] = [...parsed.failures];
        let successfulRows = 0;
        const affectedMemberPolicies = new Set<string>();

        for (const row of parsed.rows) {
          const member = memberByCode.get(row.memberCode);
          if (!member) {
            failures.push({
              rowNumber: row.rowNumber,
              rawRow: row.rawPayload,
              reason: `Unknown member "${row.memberCode}" for group ${groupId}`,
            });
            continue;
          }

          const policy = policies.find(
            (p) =>
              row.serviceDate.getTime() >= p.policyStart.getTime() &&
              row.serviceDate.getTime() <= p.policyEnd.getTime(),
          );

          const effectiveAmount =
            row.status === ClaimStatus.REVERSED ||
            row.status === ClaimStatus.VOIDED
              ? '0.00'
              : row.rawAmount;

          const state = claimStateMap.get(row.claimNumber);

          if (!state) {
            newClaims.push({
              claimNumber: row.claimNumber,
              memberId: member.id,
              policyId: policy?.id ?? null,
              currentVersion: row.versionNumber,
            });
            newVersions.push({
              claimNumber: row.claimNumber,
              versionNumber: row.versionNumber,
              serviceDate: row.serviceDate,
              paidDate: row.paidDate,
              rawAmount: new Prisma.Decimal(row.rawAmount),
              effectiveAmount: new Prisma.Decimal(effectiveAmount),
              status: row.status,
              diagnosisCode: row.diagnosisCode,
              rawPayload: row.rawPayload as Prisma.InputJsonValue,
            });
            claimStateMap.set(row.claimNumber, {
              memberId: member.id,
              policyId: policy?.id ?? null,
              currentVersion: row.versionNumber,
              versions: [
                {
                  versionNumber: row.versionNumber,
                  serviceDate: row.serviceDate,
                  paidDate: row.paidDate,
                  rawAmount: row.rawAmount,
                  status: row.status,
                },
              ],
            });
            successfulRows++;
            if (policy) {
              affectedMemberPolicies.add(`${member.id}::${policy.id}`);
            }
            continue;
          }

          const existingVersion = state.versions.find(
            (v) => v.versionNumber === row.versionNumber,
          );

          if (existingVersion) {
            const sameValues =
              state.memberId === member.id &&
              toIsoDateKey(existingVersion.serviceDate) ===
                toIsoDateKey(row.serviceDate) &&
              toIsoDateKey(existingVersion.paidDate) ===
                toIsoDateKey(row.paidDate) &&
              new Prisma.Decimal(existingVersion.rawAmount).toFixed(2) ===
                row.rawAmount &&
              existingVersion.status === row.status;

            if (sameValues) {
              successfulRows++;
              continue;
            }

            failures.push({
              rowNumber: row.rowNumber,
              rawRow: row.rawPayload,
              reason: `Claim ${row.claimNumber} version ${row.versionNumber} already exists with different values`,
            });
            continue;
          }

          // New version for an existing claim
          newVersions.push({
            claimNumber: row.claimNumber,
            versionNumber: row.versionNumber,
            serviceDate: row.serviceDate,
            paidDate: row.paidDate,
            rawAmount: new Prisma.Decimal(row.rawAmount),
            effectiveAmount: new Prisma.Decimal(effectiveAmount),
            status: row.status,
            diagnosisCode: row.diagnosisCode,
            rawPayload: row.rawPayload as Prisma.InputJsonValue,
          });
          state.versions.push({
            versionNumber: row.versionNumber,
            serviceDate: row.serviceDate,
            paidDate: row.paidDate,
            rawAmount: row.rawAmount,
            status: row.status,
          });

          if (row.versionNumber > state.currentVersion) {
            const previousPolicyId = state.policyId;
            const previousMemberId = state.memberId;

            state.currentVersion = row.versionNumber;
            state.memberId = member.id;
            state.policyId = policy?.id ?? null;

            if (state.id) {
              claimUpdates.set(state.id, {
                claimId: state.id,
                currentVersion: row.versionNumber,
                memberId: member.id,
                policyId: policy?.id ?? null,
              });
            } else {
              const pendingNew = newClaims.find(
                (c) => c.claimNumber === row.claimNumber,
              );
              if (pendingNew) {
                pendingNew.currentVersion = row.versionNumber;
                pendingNew.memberId = member.id;
                pendingNew.policyId = policy?.id ?? null;
              }
            }

            if (previousPolicyId) {
              affectedMemberPolicies.add(
                `${previousMemberId}::${previousPolicyId}`,
              );
            }
            if (policy) {
              affectedMemberPolicies.add(`${member.id}::${policy.id}`);
            }
          }

          successfulRows++;
        }

        // 1. Bulk-insert new Claim records
        if (newClaims.length > 0) {
          await tx.claim.createMany({
            data: newClaims.map((c) => ({
              groupId,
              claimNumber: c.claimNumber,
              memberId: c.memberId,
              policyId: c.policyId,
              currentVersion: c.currentVersion,
            })),
          });

          const createdClaims = await tx.claim.findMany({
            where: {
              groupId,
              claimNumber: { in: newClaims.map((c) => c.claimNumber) },
            },
            select: { id: true, claimNumber: true },
          });
          for (const created of createdClaims) {
            const state = claimStateMap.get(created.claimNumber);
            if (state) state.id = created.id;
          }
        }

        // 2. Bulk-insert all new ClaimVersion records
        if (newVersions.length > 0) {
          await tx.claimVersion.createMany({
            data: newVersions.map((v) => {
              const claimId = claimStateMap.get(v.claimNumber)?.id;
              if (!claimId) {
                throw new Error(
                  `Missing persisted claim ID for ${v.claimNumber}`,
                );
              }
              return {
                claimId,
                uploadId: upload.id,
                versionNumber: v.versionNumber,
                serviceDate: v.serviceDate,
                paidDate: v.paidDate,
                rawAmount: v.rawAmount,
                effectiveAmount: v.effectiveAmount,
                status: v.status,
                diagnosisCode: v.diagnosisCode,
                rawPayload: v.rawPayload,
              };
            }),
          });
        }

        // 3. Apply updates to existing Claim records whose currentVersion increased
        for (const update of claimUpdates.values()) {
          await tx.claim.update({
            where: { id: update.claimId },
            data: {
              currentVersion: update.currentVersion,
              memberId: update.memberId,
              policyId: update.policyId,
            },
          });
        }

        failures.sort((a, b) => a.rowNumber - b.rowNumber);

        if (failures.length > 0) {
          await tx.failedClaimRow.createMany({
            data: failures.map((f) => ({
              uploadId: upload.id,
              rowNumber: f.rowNumber,
              rawRow: f.rawRow as Prisma.InputJsonValue,
              reason: f.reason,
            })),
          });
        }

        const finalStatus =
          failures.length === 0
            ? UploadStatus.COMPLETED
            : UploadStatus.COMPLETED_WITH_ERRORS;

        await tx.claimUpload.update({
          where: { id: upload.id },
          data: {
            status: finalStatus,
            successfulRows,
            failedRows: failures.length,
          },
        });

        const affectedPairs: MemberPolicyPair[] = Array.from(
          affectedMemberPolicies,
        ).map((key) => {
          const [memberId, policyId] = key.split('::');
          return { memberId, policyId };
        });

        const alertsRaised =
          await this.alertEvaluator.evaluateBatchMemberPolicyAlerts(
            tx,
            groupId,
            affectedPairs,
          );

        return {
          uploadId: upload.id,
          groupId,
          fileName: file.originalname,
          tpaFormat,
          status: finalStatus,
          totalRows: parsed.totalRows,
          successfulRows,
          failedRows: failures.length,
          alertsRaised,
          failures,
        };
      },
      { maxWait: 10000, timeout: 60000 },
    );
  }

  async findUploads(user: AuthenticatedUser) {
    return this.prisma.claimUpload.findMany({
      where: this.groupAccess.getGroupScopedRelationFilter(user),
      include: {
        group: { select: { id: true, name: true } },
        uploadedBy: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findUploadById(user: AuthenticatedUser, id: string) {
    const upload = await this.prisma.claimUpload.findUnique({
      where: { id },
      include: {
        group: { select: { id: true, name: true } },
        uploadedBy: { select: { id: true, email: true, fullName: true } },
        failedClaimRows: { orderBy: { rowNumber: 'asc' } },
      },
    });

    if (!upload) {
      throw new NotFoundException(`Claim upload ${id} not found`);
    }

    await this.groupAccess.assertCanAccessGroup(user, upload.groupId);
    return upload;
  }
}
