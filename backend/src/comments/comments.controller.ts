import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../common/guards/optional-jwt.guard';
import { ListQueryDto } from '../itineraries/dto/itinerary.dto';
import type { UserDocument } from '../users/schemas/user.schema';
import { CommentsService } from './comments.service';
import { CommentDto } from './dto/comment.dto';

@ApiTags('Blog comments')
@ApiCookieAuth('access_token')
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Post('posts/:id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-05 Comment on a published post (max 500 characters)' })
  create(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: CommentDto) {
    return this.comments.create(id, user, dto);
  }

  @Get('posts/:id/comments')
  @UseGuards(OptionalJwtGuard)
  @ApiOperation({ summary: 'BLG-05 Comments of a post, oldest first' })
  list(@CurrentUser() viewer: UserDocument | null, @Param('id') id: string, @Query() query: ListQueryDto) {
    return this.comments.list(id, viewer, query);
  }

  @Patch('comments/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-07 Edit my comment (403 if not the author)' })
  update(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: CommentDto) {
    return this.comments.update(id, user._id, dto);
  }

  @Delete('comments/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-07 Delete my comment (403 if not the author)' })
  remove(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.comments.remove(id, user._id);
  }
}