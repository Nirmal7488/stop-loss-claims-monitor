import {
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { GroupAccessService } from '../common/auth/group-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { ClaimUploadValidator } from './validators/claim-upload.validator';

@Injectable()
export class ClaimsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly validator: ClaimUploadValidator,
  ) {}

  async uploadFile(
    _user: AuthenticatedUser,
    file: Express.Multer.File,
  ): Promise<never> {
    // Validate filename prefix & TPA header detection early
    this.validator.extractGroupIdFromFilename(file.originalname);
    const firstLines = file.buffer.toString('utf-8').split(/\r?\n/, 2).join('\n');
    this.validator.detectTpaFormat(firstLines);

    throw new NotImplementedException(
      'Claim file ingestion, version reconciliation, and alert evaluation are scheduled for the next implementation phase.',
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
