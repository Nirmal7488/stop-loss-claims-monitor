import { Global, Module } from '@nestjs/common';
import { GroupAccessService } from './auth/group-access.service';

@Global()
@Module({
  providers: [GroupAccessService],
  exports: [GroupAccessService],
})
export class CommonModule {}
