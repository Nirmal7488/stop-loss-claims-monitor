import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  findByGroup(groupId: string) {
    return this.prisma.policy.findMany({
      where: { groupId },
      orderBy: { policyStart: 'asc' },
    });
  }
}
