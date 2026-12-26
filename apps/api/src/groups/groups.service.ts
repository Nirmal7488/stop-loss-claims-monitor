import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  async findAll(user: AuthenticatedUser) {
    return this.prisma.employerGroup.findMany({
      where: this.groupAccess.getGroupFilter(user),
      include: {
        policies: { orderBy: { policyStart: 'asc' } },
        _count: { select: { members: true, alerts: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    await this.groupAccess.assertCanAccessGroup(user, id);
    const group = await this.prisma.employerGroup.findUnique({
      where: { id },
      include: {
        policies: { orderBy: { policyStart: 'asc' } },
        _count: { select: { members: true, alerts: true, claimUploads: true } },
      },
    });
    if (!group) {
      throw new NotFoundException(`Employer group ${id} not found`);
    }
    return group;
  }
}
