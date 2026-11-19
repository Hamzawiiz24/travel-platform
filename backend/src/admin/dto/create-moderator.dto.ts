import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsMongoId, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MIN_LENGTH, PASSWORD_REGEX, PASSWORD_RULE_MESSAGE } from '../../auth/auth.constants';

export class CreateModeratorDto {
  @ApiProperty({ example: 'hotel.mod@travel.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Nile Hotel Moderator' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'TempPass123', description: 'Temporary password the moderator will use' })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(64)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_RULE_MESSAGE })
  password!: string;

  @ApiProperty({ enum: ['airline', 'hotel'], example: 'hotel' })
  @IsIn(['airline', 'hotel'])
  providerType!: 'airline' | 'hotel';

  @ApiProperty({ example: '665f1c2b9a1b2c3d4e5f6a7b', description: 'ID of the airline or hotel' })
  @IsMongoId()
  providerId!: string;
}
