import { Module } from '@nestjs/common';
import { BrokeragesService } from './brokerages.service';

@Module({
  providers: [BrokeragesService],
  exports: [BrokeragesService],
})
export class BrokeragesModule {}
