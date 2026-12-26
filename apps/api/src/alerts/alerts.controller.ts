import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AlertStatus, UserRole } from '@prisma/client';
import { AuthenticatedUser } from '../common/auth/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AlertsService } from './alerts.service';
import { AcknowledgeAlertDto } from './dto/acknowledge-alert.dto';

@ApiTags('Alerts')
@ApiCookieAuth()
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @ApiQuery({ name: 'status', enum: AlertStatus, required: false })
  @ApiOperation({ summary: 'List deductible threshold alerts' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: AlertStatus,
  ) {
    return this.alertsService.findAll(user, status);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get alert details' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.alertsService.findOne(user, id);
  }

  @Patch(':id/acknowledge')
  @Roles(UserRole.ANALYST)
  @ApiOperation({ summary: 'Acknowledge an open alert with a note (Analyst only)' })
  acknowledge(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AcknowledgeAlertDto,
  ) {
    return this.alertsService.acknowledge(user, id, dto);
  }
}

