import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class AcknowledgeAlertDto {
  @ApiProperty({ example: 'Case manager assigned' })
  @IsString()
  @MinLength(2)
  note!: string;
}

