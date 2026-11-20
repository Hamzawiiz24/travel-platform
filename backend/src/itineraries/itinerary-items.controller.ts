import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { imageUploadOptions } from '../media/image-upload';
import type { UserDocument } from '../users/schemas/user.schema';
import {
  CreateActivityDto,
  CreateBudgetDto,
  CreateTransportCostDto,
  UpdateActivityDto,
  UpdateBudgetDto,
  UpdateTransportCostDto,
} from './dto/items.dto';
import { ItineraryItemsService } from './itinerary-items.service';

// All routes: logged in + owner of the parent itinerary (checked in the service, 404 otherwise)
@ApiTags('Itinerary activities, budgets and transport')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard)
@Controller()
export class ItineraryItemsController {
  constructor(private readonly items: ItineraryItemsService) {}

  // ---------- Activities (ITN-10) ----------

  @Post('itineraries/:id/days/:dayId/activities')
  @ApiOperation({ summary: 'ITN-10 Add an activity to a day (optional time and cost)' })
  createActivity(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Body() dto: CreateActivityDto,
  ) {
    return this.items.createActivity(id, dayId, user, dto);
  }

  @Patch('activities/:id')
  @ApiOperation({ summary: 'ITN-10 Edit an activity' })
  updateActivity(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.items.updateActivity(id, user, dto);
  }

  @Delete('activities/:id')
  @ApiOperation({ summary: 'ITN-10 Delete an activity (and its images)' })
  deleteActivity(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.items.deleteActivity(id, user._id);
  }

  // ---------- Activity images (ITN-12, GEN-08) ----------

  @Post('activities/:id/images')
  @ApiOperation({ summary: 'ITN-12, GEN-08 Upload an image (JPG/PNG, max 5 MB, max 5 per activity)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
  })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  addActivityImage(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.items.addActivityImage(id, user._id, file);
  }

  @Delete('activities/:id/images/:imageId')
  @ApiOperation({ summary: 'ITN-12 Remove an image from an activity' })
  removeActivityImage(@CurrentUser() user: UserDocument, @Param('id') id: string, @Param('imageId') imageId: string) {
    return this.items.removeActivityImage(id, imageId, user._id);
  }

  // ---------- Budget entries (ITN-14) ----------

  @Post('itineraries/:id/days/:dayId/budgets')
  @ApiOperation({ summary: 'ITN-14 Add a budget entry to a day (food, accommodation, local_transport, activities)' })
  createBudget(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Body() dto: CreateBudgetDto,
  ) {
    return this.items.createBudget(id, dayId, user._id, dto);
  }

  @Patch('budgets/:id')
  @ApiOperation({ summary: 'ITN-14 Edit a budget entry' })
  updateBudget(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.items.updateBudget(id, user._id, dto);
  }

  @Delete('budgets/:id')
  @ApiOperation({ summary: 'ITN-14 Delete a budget entry' })
  deleteBudget(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.items.deleteBudget(id, user._id);
  }

  // ---------- Transport costs (ITN-16) ----------

  @Post('itineraries/:id/transport-costs')
  @ApiOperation({ summary: 'ITN-16 Add an intercity transport cost (mode, from-city, to-city, amount, currency, day)' })
  createTransport(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: CreateTransportCostDto) {
    return this.items.createTransport(id, user._id, dto);
  }

  @Patch('transport-costs/:id')
  @ApiOperation({ summary: 'ITN-16 Edit a transport cost' })
  updateTransport(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: UpdateTransportCostDto) {
    return this.items.updateTransport(id, user._id, dto);
  }

  @Delete('transport-costs/:id')
  @ApiOperation({ summary: 'ITN-16 Delete a transport cost' })
  deleteTransport(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.items.deleteTransport(id, user._id);
  }
}
