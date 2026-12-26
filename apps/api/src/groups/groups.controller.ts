import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { GroupsService } from './groups.service';

@ApiTags('Groups')
@ApiCookieAuth()
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Get()
  @ApiOperation({ summary: 'List employer groups accessible to the current user' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.groupsService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details for a specific employer group' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.groupsService.findOne(user, id);
  }
}

