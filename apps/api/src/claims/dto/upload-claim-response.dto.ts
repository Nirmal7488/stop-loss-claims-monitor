import { ApiProperty } from '@nestjs/swagger';

export class FailedClaimRowDto {
  @ApiProperty()
  rowNumber!: number;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  rawRow!: Record<string, unknown>;
}

export class UploadClaimResponseDto {
  @ApiProperty()
  uploadId!: string;

  @ApiProperty()
  groupId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  tpaFormat!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  totalRows!: number;

  @ApiProperty()
  successfulRows!: number;

  @ApiProperty()
  failedRows!: number;

  @ApiProperty()
  alertsRaised!: number;

  @ApiProperty({ type: [FailedClaimRowDto] })
  failures!: FailedClaimRowDto[];
}
