import { Module } from '@nestjs/common';
import { AlertEvaluatorService } from './alert-evaluator.service';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  controllers: [AlertsController],
  providers: [AlertsService, AlertEvaluatorService],
  exports: [AlertsService, AlertEvaluatorService],
})
export class AlertsModule {}
