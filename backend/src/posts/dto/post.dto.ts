import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsMongoId, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { ListQueryDto } from '../../itineraries/dto/itinerary.dto';
import { MAX_TAG_LENGTH, MAX_TAGS, PostStatus } from '../schemas/post.schema';

/** BLG-08: tags are stored lowercase and trimmed (a leading # is removed) */
export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, ' ');
}

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);
const normalizeTags = ({ value }: TransformFnParams) =>
  Array.isArray(value)
    ? [...new Set(value.filter((tag) => typeof tag === 'string').map(normalizeTag).filter((tag) => tag.length > 0))]
    : value;

// BLG-01, BLG-08
export class CreatePostDto {
  @ApiProperty({ example: 'My week in Cairo', maxLength: 150 })
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title!: string;

  @ApiProperty({ example: 'Day one: we visited the pyramids and ate koshari...' })
  @Transform(trim)
  @IsString()
  @Length(1, 20000)
  body!: string;

  @ApiPropertyOptional({ example: ['egypt', 'food'], type: [String], description: 'Up to 5 tags, max 30 characters each' })
  @IsOptional()
  @Transform(normalizeTags)
  @IsArray()
  @ArrayMaxSize(MAX_TAGS)
  @IsString({ each: true })
  @MaxLength(MAX_TAG_LENGTH, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ enum: PostStatus, default: PostStatus.DRAFT })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus;
}

// BLG-04, BLG-08
export class UpdatePostDto extends PartialType(CreatePostDto) {}

// BLG-02, BLG-09
export class PostListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ example: 'cairo', description: 'Matches title, tags or author name' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ example: 'food' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_TAG_LENGTH)
  tag?: string;

  @ApiPropertyOptional({ description: 'Author user id' })
  @IsOptional()
  @IsMongoId()
  author?: string;

  @ApiPropertyOptional({ enum: ['popular', 'newest'], description: 'Default: popular when searching, otherwise newest' })
  @IsOptional()
  @IsIn(['popular', 'newest'])
  sort?: 'popular' | 'newest';
}

// BLG-03
export class MyPostsQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: PostStatus })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus;
}