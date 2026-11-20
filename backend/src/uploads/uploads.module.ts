import { Module } from '@nestjs/common';
import { UploadsService } from './uploads.service';

// GEN-08: shared image upload service.
// Other modules (hotels, Person 4's blog/itineraries) add UploadsModule to their imports.
@Module({
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
