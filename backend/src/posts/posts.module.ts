import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Comment, CommentSchema } from '../comments/schemas/comment.schema';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { AuthorsController, PostsController, TagsController } from './posts.controller';
import { PostsService } from './posts.service';
import { Like, LikeSchema } from './schemas/like.schema';
import { Post, PostSchema } from './schemas/post.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Post.name, schema: PostSchema },
      { name: Like.name, schema: LikeSchema },
      { name: Comment.name, schema: CommentSchema },
    ]),
    ItinerariesModule, // Itinerary model for the author page (BLG-12)
  ],
  controllers: [PostsController, TagsController, AuthorsController],
  providers: [PostsService],
  exports: [PostsService, MongooseModule], // comments + moderation use Post, Like, Comment
})
export class PostsModule {}