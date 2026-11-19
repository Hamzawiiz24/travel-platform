import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean, IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MIN_LENGTH, PASSWORD_REGEX, PASSWORD_RULE_MESSAGE } from '../auth.constants';

export class RegisterDto {
  @ApiProperty({ example: 'sara@example.com' })
  @IsEmail({}, { message: 'email must be a valid email address' })
  email!: string;

  @ApiProperty({ example: 'Sara Ahmed' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'Travel123' })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(64)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_RULE_MESSAGE })
  password!: string;

  @ApiProperty({ example: true, description: 'ACC-01: mandatory terms-and-privacy consent' })
  @IsBoolean()
  @Equals(true, { message: 'you must accept the terms and privacy policy' })
  acceptTerms!: boolean;
}
