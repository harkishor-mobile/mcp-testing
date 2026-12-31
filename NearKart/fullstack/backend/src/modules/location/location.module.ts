import { Module } from '@nestjs/common';
import { GeoapifyService } from './geoapify.service';
import { LocationController } from './location.controller';

@Module({
  controllers: [LocationController],
  providers: [GeoapifyService],
  exports: [GeoapifyService],
})
export class LocationModule {}
