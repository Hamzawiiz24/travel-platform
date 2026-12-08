import {
  applyDecorators,
  Body,
  Controller,
  Delete,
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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../common/guards/optional-jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { imageUploadOptions } from '../uploads/upload-options';
import type { UserDocument } from '../users/schemas/user.schema';
import { AdminHotelsQueryDto } from './dto/admin-hotels-query.dto';
import { AddAvailabilityDto, CalendarQueryDto, ChangeAvailabilityDto } from './dto/availability.dto';
import { CreateHotelDto, UpdateHotelDto } from './dto/hotel.dto';
import { HotelPoliciesDto } from './dto/hotel-policies.dto';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { AvailableRoomsQueryDto, HotelReservationsQueryDto, SearchHotelsDto } from './dto/search-hotels.dto';
import { HotelAdminService } from './hotel-admin.service';
import { HotelsService } from './hotels.service';

// Shortcut: logged in + role hotel_moderator + lock icon in Swagger.
// Ownership of the specific hotel is checked in the service (assertOwnsHotel).
const HotelModeratorOnly = () =>
  applyDecorators(UseGuards(JwtAuthGuard, RolesGuard), Roles(Role.HOTEL_MODERATOR), ApiCookieAuth());

@ApiTags('Hotels')
@Controller('hotels') // -> /api/hotels
export class HotelsController {
  constructor(
    private readonly hotelsService: HotelsService,
    private readonly hotelAdminService: HotelAdminService,
  ) {}

  // ---------- Fixed paths FIRST (Part 0 rule), otherwise "search" is treated as an :id ----------

  @Get('search')
  @ApiOperation({ summary: 'HTL-11, HTL-12 Search hotels by city/country, dates, guests (public)' })
  search(@Query() dto: SearchHotelsDto) {
    return this.hotelsService.search(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'ACC-13, ACC-15 List all hotels incl. deactivated (admin, paginated)' })
  listAll(@Query() query: AdminHotelsQueryDto) {
    return this.hotelAdminService.list(query);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'HTL-01 Create a hotel profile (admin only)' })
  create(@Body() dto: CreateHotelDto, @CurrentUser() admin: UserDocument) {
    return this.hotelsService.create(dto, admin);
  }

  // ---------- :id routes with more segments ----------

  @Get(':id/rooms/available')
  @ApiOperation({ summary: 'HTL-15 Rooms of this hotel free for the given dates (public)' })
  availableRooms(@Param('id') id: string, @Query() query: AvailableRoomsQueryDto) {
    return this.hotelsService.availableRooms(id, query);
  }

  @Get(':id/availability')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-08 Room calendar: available / booked (with reference) / blocked' })
  calendar(@Param('id') id: string, @Query() query: CalendarQueryDto, @CurrentUser() user: UserDocument) {
    return this.hotelsService.calendar(id, query, user);
  }

  @Get(':id/reservations')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-22 Reservations of my hotel (filter by status and dates)' })
  reservations(@Param('id') id: string, @Query() query: HotelReservationsQueryDto, @CurrentUser() user: UserDocument) {
    return this.hotelsService.reservations(id, query, user);
  }

  @Get(':id/rooms')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-03 List all rooms of my hotel (incl. deactivated)' })
  listRooms(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.hotelsService.listRooms(id, user);
  }

  // ---------- :id ----------

  @Get(':id')
  @UseGuards(OptionalJwtGuard)
  @ApiOperation({ summary: 'HTL-02 Hotel details (public; deactivated hotels only for admin/its moderator)' })
  findOne(@Param('id') id: string, @CurrentUser() user: UserDocument | null) {
    return this.hotelsService.findPublic(id, user);
  }

  @Patch(':id')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-01 Edit my hotel profile' })
  update(@Param('id') id: string, @Body() dto: UpdateHotelDto, @CurrentUser() user: UserDocument) {
    return this.hotelsService.update(id, dto, user);
  }

  @Put(':id/policies')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-09, HTL-10 Set check-in/out times and cancellation tiers' })
  setPolicies(@Param('id') id: string, @Body() dto: HotelPoliciesDto, @CurrentUser() user: UserDocument) {
    return this.hotelsService.setPolicies(id, dto, user);
  }

  // Field name "file" matches the frontend's shared uploadImage(path, file) helper
  @Post(':id/images')
  @HotelModeratorOnly()
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary', description: 'JPG or PNG, max 5 MB' } },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'HTL-01, GEN-08 Upload a hotel photo (max 5)' })
  addImage(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: UserDocument) {
    return this.hotelsService.addImage(id, file, user);
  }

  @Delete(':id/images/:imageId')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-01, GEN-08 Remove a hotel photo' })
  removeImage(@Param('id') id: string, @Param('imageId') imageId: string, @CurrentUser() user: UserDocument) {
    return this.hotelsService.removeImage(id, imageId, user);
  }

  @Post(':id/rooms')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-03 Add a room to my hotel' })
  addRoom(@Param('id') id: string, @Body() dto: CreateRoomDto, @CurrentUser() user: UserDocument) {
    return this.hotelsService.addRoom(id, dto, user);
  }

  @Patch(':id/rooms/:roomId')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-05, HTL-06 Edit a room (beds, occupancy, price) or deactivate it' })
  updateRoom(
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: UpdateRoomDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.hotelsService.updateRoom(id, roomId, dto, user);
  }

  @Delete(':id/rooms/:roomId')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-06 Delete a room that was never reserved' })
  deleteRoom(@Param('id') id: string, @Param('roomId') roomId: string, @CurrentUser() user: UserDocument) {
    return this.hotelsService.deleteRoom(id, roomId, user);
  }

  @Post(':id/rooms/:roomId/availability')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-04 Add a bookable date range (ranges cannot overlap)' })
  addAvailability(
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: AddAvailabilityDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.hotelsService.addAvailability(id, roomId, dto, user);
  }

  @Patch(':id/rooms/:roomId/availability')
  @HotelModeratorOnly()
  @ApiOperation({ summary: 'HTL-05, HTL-06 Block / unblock dates or remove bookable dates' })
  changeAvailability(
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: ChangeAvailabilityDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.hotelsService.changeAvailability(id, roomId, dto, user);
  }
}
