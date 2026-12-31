import { Module } from '@nestjs/common';
import { LocationModule } from '../location/location.module';
import { UploadsModule } from '../uploads/uploads.module';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { OwnerBusinessController } from './owner-business.controller';

@Module({
  imports: [LocationModule, UploadsModule],
  controllers: [BusinessesController, OwnerBusinessController],
  providers: [BusinessesService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
