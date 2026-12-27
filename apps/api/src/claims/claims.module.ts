import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { TpaParserRegistry } from './parsers/tpa-parser.registry';
import { ClaimUploadValidator } from './validators/claim-upload.validator';

@Module({
  imports: [AlertsModule],
  controllers: [ClaimsController],
  providers: [ClaimsService, ClaimUploadValidator, TpaParserRegistry],
  exports: [ClaimsService],
})
export class ClaimsModule {}
