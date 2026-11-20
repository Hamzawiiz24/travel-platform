import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsEnum, IsIn, IsMongoId, IsOptional, IsString, Length } from 'class-validator';
import { ListQueryDto } from '../../itineraries/dto/itinerary.dto';
import { ReportStatus, ReportTargetType } from '../schemas/report.schema';

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);

// GEN-09: report a post, comment, review or itinerary with a reason
export class CreateReportDto {
  @ApiProperty({ enum: ReportTargetType, example: ReportTargetType.POST })
  @IsEnum(ReportTargetType)
  targetType!: ReportTargetType;

  @ApiProperty({ description: 'Id of the reported post / comment / itinerary / review' })
  @IsMongoId()
  targetId!: string;

  @ApiProperty({ example: 'Spam / offensive content', minLength: 3, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(3, 500)
  reason!: string;
}

// GEN-10: admin list (default: open reports)
export class ReportListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: ReportStatus, default: ReportStatus.OPEN })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @ApiPropertyOptional({ enum: ReportTargetType })
  @IsOptional()
  @IsEnum(ReportTargetType)
  targetType?: ReportTargetType;
}

// GEN-10: resolve a report by dismissing it, hiding the content or deleting it
export class ResolveReportDto {
  @ApiProperty({ enum: ['dismiss', 'hide', 'delete'], example: 'hide' })
  @IsIn(['dismiss', 'hide', 'delete'])
  action!: 'dismiss' | 'hide' | 'delete';
}