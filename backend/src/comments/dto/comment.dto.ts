import { ApiProperty } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);

// BLG-05 / BLG-07: non-empty, max 500 characters
export class CommentDto {
  @ApiProperty({ example: 'Great tips, thanks!', maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  content!: string;
}