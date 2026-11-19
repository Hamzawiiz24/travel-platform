import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MIN_LENGTH, PASSWORD_REGEX, PASSWORD_RULE_MESSAGE } from '../../auth/auth.constants';

export class AdminResetPasswordDto {
  @ApiProperty({ example: 'TempReset123', description: 'Temporary password given to the user' })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(64)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_RULE_MESSAGE })
  newPassword!: string;
}
