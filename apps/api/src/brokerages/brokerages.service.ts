import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BrokeragesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.brokerage.findMany({
      include: { groups: { select: { id: true, name: true } } },
    });
  }
}
