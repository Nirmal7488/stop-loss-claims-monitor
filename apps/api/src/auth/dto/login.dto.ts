import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'analyst@example.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'DevPassword123!' })
  @IsString()
  @MinLength(6)
  password!: string;
}

