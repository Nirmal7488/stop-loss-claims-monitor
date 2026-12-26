import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { SpendService } from './spend.service';

@ApiTags('Spend')
@ApiCookieAuth()
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class SpendController {
  constructor(private readonly spendService: SpendService) {}

  @Get('spend/summary')
  @ApiOperation({ summary: 'Get high-level spend and portfolio summary' })
  getSummary(@CurrentUser() user: AuthenticatedUser) {
    return this.spendService.getSummary(user);
  }

  @Get('members/:id/spend')
  @ApiOperation({ summary: 'Get policy-year spend breakdown for a member' })
  getMemberSpend(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.spendService.getMemberSpend(user, id);
  }
}

