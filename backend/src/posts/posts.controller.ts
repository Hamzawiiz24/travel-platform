import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../common/guards/optional-jwt.guard';
import { ListQueryDto } from '../itineraries/dto/itinerary.dto';
import { imageUploadOptions } from '../media/image-upload';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreatePostDto, MyPostsQueryDto, PostListQueryDto, UpdatePostDto } from './dto/post.dto';
import { PostsService } from './posts.service';

@ApiTags('Blog posts')
@ApiCookieAuth('access_token')
@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-01 Create a post (Draft by default, or Published)' })
  create(@CurrentUser() user: UserDocument, @Body() dto: CreatePostDto) {
    return this.posts.create(user._id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'BLG-02, BLG-09 Published posts: filter by tag/author, search keyword, sort popular/newest' })
  list(@Query() query: PostListQueryDto) {
    return this.posts.list(query);
  }

  // "mine" BEFORE ":id"
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-03 My posts, including drafts' })
  mine(@CurrentUser() user: UserDocument, @Query() query: MyPostsQueryDto) {
    return this.posts.mine(user._id, query);
  }

  @Get(':id')
  @UseGuards(OptionalJwtGuard)
  @ApiOperation({ summary: 'BLG-02 Post page (drafts only visible to their author)' })
  findOne(@CurrentUser() viewer: UserDocument | null, @Param('id') id: string) {
    return this.posts.findOne(id, viewer);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-04, BLG-08 Edit my post (title, body, tags, status) - 403 if not the author' })
  update(@CurrentUser() user: UserDocument, @Param('id') id: string, @Body() dto: UpdatePostDto) {
    return this.posts.update(id, user._id, dto);
  }
  
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-04 Delete my post (with its comments, likes and images)' })
  remove(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.posts.remove(id, user._id);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-06 Like a post (once; a second like returns 409)' })
  like(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.posts.like(id, user);
  }

  @Delete(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-06 Remove my like' })
  unlike(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.posts.unlike(id, user._id);
  }

  @Post(':id/images')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-10, GEN-08 Upload an image (JPG/PNG, max 5 MB, max 5 per post)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
  })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  addImage(@CurrentUser() user: UserDocument, @Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    return this.posts.addImage(id, user._id, file);
  }

  @Delete(':id/images/:imageId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'BLG-10 Remove an image from my post' })
  removeImage(@CurrentUser() user: UserDocument, @Param('id') id: string, @Param('imageId') imageId: string) {
    return this.posts.removeImage(id, imageId, user._id);
  }
}

@ApiTags('Blog posts')
@Controller('tags')
export class TagsController {
  constructor(private readonly posts: PostsService) {}

  @Get(':tag/posts')
  @ApiOperation({ summary: 'BLG-08 Published posts with this tag' })
  tagPosts(@Param('tag') tag: string, @Query() query: ListQueryDto) {
    return this.posts.tagPosts(tag, query);
  }
}

@ApiTags('Blog posts')
@Controller('authors')
export class AuthorsController {
  constructor(private readonly posts: PostsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'BLG-12 Public author page: name, join date, published posts, public itineraries' })
  authorPage(@Param('id') id: string, @Query() query: ListQueryDto) {
    return this.posts.authorPage(id, query);
  }
}