import { BadRequestException, Injectable } from '@nestjs/common';
import { TpaFormat } from '@prisma/client';

@Injectable()
export class ClaimUploadValidator {
  extractGroupIdFromFilename(fileName: string): string {
    const baseName = fileName.trim();
    const match = /^([A-Za-z0-9]+)_/.exec(baseName);
    if (!match) {
      throw new BadRequestException(
        `Cannot infer group ID from filename "${fileName}". Expected prefix like GA_YYYY-MM.csv.`,
      );
    }
    return match[1].toUpperCase();
  }

  detectTpaFormat(headerLine: string): TpaFormat {
    if (headerLine.startsWith('# TPA Two') || headerLine.includes('claim_number')) {
      return TpaFormat.TPA_TWO;
    }
    if (headerLine.includes('Claim ID') && headerLine.includes('Adj Seq')) {
      return TpaFormat.TPA_ONE;
    }
    throw new BadRequestException(
      'Unrecognized TPA CSV layout. Expected TPA One (Claim ID, Adj Seq) or TPA Two (claim_number, version).',
    );
  }
}

