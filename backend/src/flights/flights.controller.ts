import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FlightsService } from './flights.service';
import { MyFlightsService } from './my-flights.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { CabinDto, UpdateCabinDto } from './dto/cabin.dto';
import { SearchFlightsDto } from './dto/search-flights.dto';
import { ListMyFlightsDto } from './dto/list-my-flights.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { UserDocument } from '../users/schemas/user.schema';

@ApiTags('Flights')
@Controller('flights') // -> /api/flights
export class FlightsController {
  constructor(
    private readonly flightsService: FlightsService,
    private readonly myFlightsService: MyFlightsService,
  ) {}

  // ---- Fixed paths FIRST (Part 0 rule), otherwise "search"/"mine" are treated as an :id ----

  @Get('search')
  @ApiOperation({ summary: 'FLT-11, FLT-12, FLT-15 Search flights (public)' })
  search(@Query() dto: SearchFlightsDto) {
    return this.flightsService.search(dto);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-03, FLT-30 List my airline flights with status (airline moderator, paginated)' })
  listMine(@Query() dto: ListMyFlightsDto, @CurrentUser() user: UserDocument) {
    return this.myFlightsService.listMine(user, dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-03, FLT-04 Create a flight for my airline (airline moderator)' })
  create(@Body() dto: CreateFlightDto, @CurrentUser() user: UserDocument) {
    return this.flightsService.create(dto, user);
  }

  // ---- :id routes ----

  @Get(':id')
  @ApiOperation({ summary: 'FLT-17 Flight details (public)' })
  findOne(@Param('id') id: string) {
    return this.flightsService.findDetails(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-05 Edit times/airports of my scheduled flight' })
  update(@Param('id') id: string, @Body() dto: UpdateFlightDto, @CurrentUser() user: UserDocument) {
    return this.flightsService.update(id, dto, user);
  }

  @Post(':id/cabins')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-04 Add a cabin category to my flight' })
  addCabin(@Param('id') id: string, @Body() dto: CabinDto, @CurrentUser() user: UserDocument) {
    return this.flightsService.addCabin(id, dto, user);
  }

  @Patch(':id/cabins/:cabinId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'FLT-04, FLT-05 Change price or seats of a cabin on my flight' })
  updateCabin(
    @Param('id') id: string,
    @Param('cabinId') cabinId: string,
    @Body() dto: UpdateCabinDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.flightsService.updateCabin(id, cabinId, dto, user);
  }
}