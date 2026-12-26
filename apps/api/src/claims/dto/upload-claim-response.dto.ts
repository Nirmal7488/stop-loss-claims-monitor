import { ApiProperty } from '@nestjs/swagger';

export class UploadClaimResponseDto {
  @ApiProperty()
  uploadId!: string;

  @ApiProperty()
  groupId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  message!: string;
}
