import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AirlinesService } from './airlines.service';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';
import { ListAirlinesDto } from './dto/list-airlines.dto';
import { BaggagePolicyDto, CancellationPolicyDto } from './dto/airline-policies.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { imageUploadOptions } from '../uploads/upload-options';
import type { UserDocument } from '../users/schemas/user.schema';

@ApiTags('Airlines')
@Controller('airlines') // + global prefix /api  ->  /api/airlines
export class AirlinesController {
  constructor(private readonly airlinesService: AirlinesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-01 Create an airline (admin only)' })
  create(@Body() dto: CreateAirlineDto, @CurrentUser() user: UserDocument) {
    return this.airlinesService.create(dto, user);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'ACC-13 List all airlines incl. inactive (admin, paginated)' })
  list(@Query() dto: ListAirlinesDto) {
    return this.airlinesService.list(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'FLT-01 Get an airline profile (public)' })
  findOne(@Param('id') id: string) {
    return this.airlinesService.findById(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-01 Update my assigned airline (airline moderator)' })
  update(@Param('id') id: string, @Body() dto: UpdateAirlineDto, @CurrentUser() user: UserDocument) {
    return this.airlinesService.update(id, dto, user);
  }

  @Post(':id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { image: { type: 'string', format: 'binary', description: 'JPG or PNG, max 5 MB' } },
      required: ['image'],
    },
  })
  @ApiOperation({ summary: 'FLT-01, GEN-08 Upload the logo of my airline (replaces the old one)' })
  uploadLogo(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: UserDocument) {
    return this.airlinesService.setLogo(id, file, user);
  }

  @Put(':id/baggage-policy')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-04, FLT-08 Set baggage policy of my airline' })
  setBaggagePolicy(@Param('id') id: string, @Body() dto: BaggagePolicyDto, @CurrentUser() user: UserDocument) {
    return this.airlinesService.setBaggagePolicy(id, dto, user);
  }

  @Put(':id/cancellation-policy')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-09 Set cancellation policy of my airline' })
  setCancellationPolicy(@Param('id') id: string, @Body() dto: CancellationPolicyDto, @CurrentUser() user: UserDocument) {
    return this.airlinesService.setCancellationPolicy(id, dto, user);
  }
}