import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AlertsModule } from './alerts/alerts.module';
import { AuthModule } from './auth/auth.module';
import { BrokeragesModule } from './brokerages/brokerages.module';
import { ClaimsModule } from './claims/claims.module';
import { CommonModule } from './common/common.module';
import { GroupsModule } from './groups/groups.module';
import { MembersModule } from './members/members.module';
import { PoliciesModule } from './policies/policies.module';
import { PrismaModule } from './prisma/prisma.module';
import { SpendModule } from './spend/spend.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    PrismaModule,
    CommonModule,
    AuthModule,
    UsersModule,
    BrokeragesModule,
    GroupsModule,
    MembersModule,
    PoliciesModule,
    ClaimsModule,
    SpendModule,
    AlertsModule,
  ],
})
export class AppModule {}

