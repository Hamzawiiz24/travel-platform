import { HotelBookingsModule } from './hotel-bookings/hotel-bookings.module';
import { HotelsModule } from './hotels/hotels.module';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { AirlinesModule } from './airlines/airlines.module';
import { FlightsModule } from './flights/flights.module';
import { FlightBookingsModule } from './flight-bookings/flight-bookings.module';
import { PaymentsModule } from './payments/payments.module';
import { AirportsModule } from './airports/airports.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReferenceDataModule } from './reference-data/reference-data.module';
import { SeedModule } from './seed/seed.module';
import { UsersModule } from './users/users.module';
import { FxModule } from './fx/fx.module';
import { ItinerariesModule } from './itineraries/itineraries.module';
import { PostsModule } from './posts/posts.module';
import { CommentsModule } from './comments/comments.module';

@Module({
  imports: [
    HotelBookingsModule,
    HotelsModule,
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    ScheduleModule.forRoot(),
    CommonModule,
    ReferenceDataModule,
    SeedModule,
    NotificationsModule,
    AuditModule,
    AuthModule,
    UsersModule,
    AdminModule,
    // Team members add their modules BELOW this line (one line each)
    AirlinesModule,
    FlightsModule,
    FlightBookingsModule,
    PaymentsModule,
    AirportsModule,
    FxModule,
    ItinerariesModule,
    PostsModule,
    CommentsModule,
  ],
})
export class AppModule {}




