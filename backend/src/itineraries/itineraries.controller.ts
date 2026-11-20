import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import {
  AddDayDto,
  CreateItineraryDto,
  CurrencyQueryDto,
  ListQueryDto,
  PublicItinerarySearchDto,
  ReorderDaysDto,
  UpdateDayDto,
  UpdateItineraryDto,
} from './dto/itinerary.dto';
import { ItinerariesService } from './itineraries.service';

@ApiTags('Itineraries')
@ApiCookieAuth('access_token')
@Controller('itineraries')
export class ItinerariesController {
  constructor(private readonly itineraries: ItinerariesService) {}

  // ---------- PUBLIC routes first (so "public" is never read as an :id) ----------

  @Get('public/search')
  @ApiOperation({ summary: 'ITN-20, ITN-21 Search public itineraries (no login needed)' })
  searchPublic(@Query() query: PublicItinerarySearchDto) {
    return this.itineraries.searchPublic(query);
  }

  @Get('public/:id')
  @ApiOperation({ summary: 'ITN-21 View a public itinerary read-only (author, days, activities, budget)' })
  findPublic(@Param('id') id: string, @Query() query: CurrencyQueryDto) {
    return this.itineraries.findPublic(id, query.currency);
  }

  // ---------- Private routes (owner only) ----------

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-01 Create an itinerary (private by default)' })
  create(@CurrentUser() user: UserDocument, @Body() dto: CreateItineraryDto) {
    return this.itineraries.create(user._id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-03 List my itineraries (most recently updated first)' })
  findMine(@CurrentUser() user: UserDocument, @Query() query: ListQueryDto) {
    return this.itineraries.findMine(user._id, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-03 Full details of my itinerary' })
  findOne(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.itineraries.findOneMine(id, user._id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-01, ITN-20 Edit title, description, countries, start date, visibility' })
  update(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: UpdateItineraryDto) {
    return this.itineraries.update(id, user._id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-01 Delete my itinerary (with its activities, budgets and transport costs)' })
  remove(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.itineraries.remove(id, user._id);
  }

  // ---------- Days (reorder BEFORE :dayId) ----------

  @Post(':id/days')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-05 Add a day (at the end, or at a position)' })
  addDay(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: AddDayDto) {
    return this.itineraries.addDay(id, user._id, dto);
  }

  @Patch(':id/days/reorder')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-08 Reorder days (send ALL day ids in the new order)' })
  reorderDays(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: ReorderDaysDto) {
    return this.itineraries.reorderDays(id, user._id, dto);
  }

  @Patch(':id/days/:dayId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-05 Edit a day (city, notes)' })
  updateDay(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Body() dto: UpdateDayDto,
  ) {
    return this.itineraries.updateDay(id, dayId, user._id, dto);
  }

  @Delete(':id/days/:dayId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-07 Delete a day (remaining days renumbered, dates recalculated)' })
  removeDay(@CurrentUser() user: UserDocument, @Param('id') id: string, @Param('dayId') dayId: string) {
    return this.itineraries.removeDay(id, dayId, user._id);
  }

  // ---------- Budget summary and clone ----------

  @Get(':id/budget-summary')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-09, ITN-14, ITN-18 Budget totals by category, day and city group, converted to one currency' })
  budgetSummary(@CurrentUser() user: UserDocument, @Param('id') id: string, @Query() query: CurrencyQueryDto) {
    return this.itineraries.budgetSummary(id, user, query.currency);
  }

  @Post(':id/clone')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ITN-21 Clone a public itinerary into my own private copy (keeps attribution)' })
  clone(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.itineraries.clone(id, user);
  }
}
