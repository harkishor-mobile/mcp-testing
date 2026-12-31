import { Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';

/**
 * Shared server-side Cloudinary helper module (NK-4).
 * Intentionally exposes NO standalone public upload routes.
 */
@Module({
  providers: [CloudinaryService],
  exports: [CloudinaryService],
})
export class UploadsModule {}
