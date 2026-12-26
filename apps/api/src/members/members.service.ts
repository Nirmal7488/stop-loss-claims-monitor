import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { ListMembersQueryDto } from './dto/list-members-query.dto';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  async findAll(user: AuthenticatedUser, query: ListMembersQueryDto) {
    if (query.groupId) {
      await this.groupAccess.assertCanAccessGroup(user, query.groupId);
    }

    const where: Prisma.MemberWhereInput = {
      ...this.groupAccess.getGroupScopedRelationFilter(user),
      ...(query.groupId ? { groupId: query.groupId } : {}),
      ...(query.search
        ? {
            OR: [
              { memberCode: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.member.findMany({
      where,
      include: {
        group: { select: { id: true, name: true } },
        lasers: {
          select: { policyId: true, specificDeductible: true },
        },
      },
      orderBy: [{ groupId: 'asc' }, { memberCode: 'asc' }],
      take: 200,
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const member = await this.prisma.member.findUnique({
      where: { id },
      include: {
        group: {
          include: { policies: { orderBy: { policyStart: 'asc' } } },
        },
        lasers: true,
      },
    });

    if (!member) {
      throw new NotFoundException(`Member ${id} not found`);
    }

    await this.groupAccess.assertCanAccessGroup(user, member.groupId);
    return member;
  }
}
