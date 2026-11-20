import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { PostsModule } from '../posts/posts.module';
import { AdminModerationController, ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Report, ReportSchema } from './schemas/report.schema';

// AuditService, NotificationsService, guards and the User model are global
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }]),
    PostsModule, // Post, Comment, Like models + PostsService.deleteWithChildren
    ItinerariesModule, // Itinerary model + ItinerariesService.deleteWithChildren
  ],
  controllers: [ReportsController, AdminModerationController],
  providers: [ReportsService],
})
export class ReportsModule {}