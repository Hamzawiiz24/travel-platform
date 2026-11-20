import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, Length, Matches } from 'class-validator';

// Body for POST /api/airlines (FLT-01)
export class CreateAirlineDto {
  @ApiProperty({ example: 'EgyptAir' })
  @IsString()
  @Length(2, 100)
  name!: string;

  @ApiProperty({ example: 'MS', description: 'Airline code: 2-3 letters or digits' })
  @Matches(/^[A-Za-z0-9]{2,3}$/, {
    message: 'code must be 2-3 letters or digits',
  })
  code!: string;

  @ApiPropertyOptional({ example: 'https://example.com/egyptair.png' })
  @IsOptional()
  @IsUrl()
  logo?: string;
}