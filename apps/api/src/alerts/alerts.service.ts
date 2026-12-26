import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AlertStatus } from '@prisma/client';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { AcknowledgeAlertDto } from './dto/acknowledge-alert.dto';

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  async findAll(user: AuthenticatedUser, status?: AlertStatus) {
    return this.prisma.alert.findMany({
      where: {
        ...this.groupAccess.getGroupScopedRelationFilter(user),
        ...(status ? { status } : {}),
      },
      include: {
        group: { select: { id: true, name: true } },
        member: {
          select: {
            id: true,
            memberCode: true,
            firstName: true,
            lastName: true,
          },
        },
        policy: { select: { id: true, policyStart: true, policyEnd: true } },
        acknowledgement: {
          include: {
            acknowledgedBy: { select: { id: true, email: true, fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const alert = await this.prisma.alert.findUnique({
      where: { id },
      include: {
        group: { select: { id: true, name: true } },
        member: true,
        policy: true,
        acknowledgement: {
          include: {
            acknowledgedBy: { select: { id: true, email: true, fullName: true } },
          },
        },
      },
    });

    if (!alert) {
      throw new NotFoundException(`Alert ${id} not found`);
    }

    await this.groupAccess.assertCanAccessGroup(user, alert.groupId);
    return alert;
  }

  async acknowledge(
    user: AuthenticatedUser,
    id: string,
    dto: AcknowledgeAlertDto,
  ) {
    const alert = await this.prisma.alert.findUnique({
      where: { id },
      include: { acknowledgement: true },
    });

    if (!alert) {
      throw new NotFoundException(`Alert ${id} not found`);
    }

    if (alert.status === AlertStatus.ACKNOWLEDGED || alert.acknowledgement) {
      throw new BadRequestException('Alert has already been acknowledged');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.alertAcknowledgement.create({
        data: {
          alertId: id,
          acknowledgedById: user.id,
          note: dto.note.trim(),
        },
      });

      return tx.alert.update({
        where: { id },
        data: { status: AlertStatus.ACKNOWLEDGED },
        include: {
          acknowledgement: {
            include: {
              acknowledgedBy: {
                select: { id: true, email: true, fullName: true },
              },
            },
          },
        },
      });
    });
  }
}

