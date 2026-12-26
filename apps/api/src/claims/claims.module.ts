import { Module } from '@nestjs/common';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { ClaimUploadValidator } from './validators/claim-upload.validator';

@Module({
  controllers: [ClaimsController],
  providers: [ClaimsService, ClaimUploadValidator],
  exports: [ClaimsService],
})
export class ClaimsModule {}
