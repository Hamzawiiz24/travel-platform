import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

// Body for POST /api/hotels (HTL-01) - admin only
export class CreateHotelDto {
  @ApiProperty({ example: 'Nile View Hotel' })
  @IsString()
  @Length(2, 100)
  name!: string;

  @ApiPropertyOptional({ example: 'A calm hotel on the Nile corniche.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ example: 'cairo', description: 'cityId from GET /api/reference/cities' })
  @IsString()
  @Length(1, 100)
  cityId!: string;

  @ApiProperty({ example: '12 Corniche El Nil, Garden City' })
  @IsString()
  @Length(3, 200)
  address!: string;

  @ApiProperty({ example: 4, description: 'Star class 1-5' })
  @IsInt()
  @Min(1)
  @Max(5)
  stars!: number;

  @ApiPropertyOptional({ example: ['wifi', 'pool', 'breakfast'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  amenities?: string[];
}

// Body for PATCH /api/hotels/:id (HTL-01) - the hotel's own moderator, every field optional
export class UpdateHotelDto extends PartialType(CreateHotelDto) {}
