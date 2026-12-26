import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ListMembersQueryDto {
  @ApiPropertyOptional({ description: 'Filter by group ID (e.g. GA)' })
  @IsOptional()
  @IsString()
  groupId?: string;

  @ApiPropertyOptional({ description: 'Search by member code or name' })
  @IsOptional()
  @IsString()
  search?: string;
}

