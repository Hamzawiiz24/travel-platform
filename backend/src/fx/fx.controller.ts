import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConvertQueryDto } from './dto/convert-query.dto';
import { FxService } from './fx.service';

@ApiTags('Exchange rates')
@Controller('fx')
export class FxController {
  constructor(private readonly fx: FxService) {}

  @Get('convert')
  @ApiOperation({ summary: 'ITN-18 Convert an amount between two supported currencies (rates cached daily in the DB)' })
  convert(@Query() query: ConvertQueryDto) {
    return this.fx.convert(query.amount, query.from, query.to);
  }
}
