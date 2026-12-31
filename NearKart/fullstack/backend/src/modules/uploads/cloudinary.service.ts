import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary, type UploadApiErrorResponse, type UploadApiResponse } from 'cloudinary';
import type { ValidatedEnv } from '../../config/env.validation';
import {
  CLOUDINARY_PROFILES,
  type ImageProfileName,
} from './cloudinary.profiles';
import { validateImageBuffer } from './image-validation.util';

export interface UploadedImageResult {
  publicId: string;
  url: string;
  thumbnailUrl?: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

export interface UploadImageInput {
  buffer: Buffer | undefined;
  mimeType: string | undefined;
  profile: Exclude<ImageProfileName, 'BUSINESS_THUMBNAIL'>;
  ownerScopeId: string;
}

/**
 * Backend-only Cloudinary wrapper (NK-4).
 * API secrets remain strictly server-side; all uploads are buffer-streamed after
 * magic-byte + size + dimension validation (no arbitrary external URL uploads).
 */
@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;
  private readonly maxUploadBytes: number;

  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {
    const cloudName = this.configService.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const apiKey = this.configService.get('CLOUDINARY_API_KEY', { infer: true });
    const apiSecret = this.configService.get('CLOUDINARY_API_SECRET', { infer: true });
    this.maxUploadBytes = this.configService.get('MAX_IMAGE_UPLOAD_BYTES', { infer: true });

    const isReal = (value: string | undefined): value is string =>
      typeof value === 'string' && value.length > 0 && !value.includes('replace_with');

    this.configured = isReal(cloudName) && isReal(apiKey) && isReal(apiSecret);

    if (this.configured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    }
  }

  getOwnerPrefix(
    profile: Exclude<ImageProfileName, 'BUSINESS_THUMBNAIL'>,
    ownerScopeId: string,
  ): string {
    const folder = CLOUDINARY_PROFILES[profile].folder;
    const safeScope = this.sanitizePathSegment(ownerScopeId);
    return `${folder}/${safeScope}/`;
  }

  assertOwnershipPrefix(
    publicId: string,
    expectedPrefix: string,
  ): void {
    if (!publicId || !publicId.startsWith(expectedPrefix)) {
      throw new ForbiddenException('You do not have permission to modify this image asset.');
    }
  }

  async uploadImage(input: UploadImageInput): Promise<UploadedImageResult> {
    const metadata = validateImageBuffer(
      input.buffer,
      input.mimeType,
      this.maxUploadBytes,
    );

    if (!this.configured) {
      throw new ServiceUnavailableException('Image upload service is not configured.');
    }

    const profileConfig = CLOUDINARY_PROFILES[input.profile];
    const safeScope = this.sanitizePathSegment(input.ownerScopeId);
    const publicId = `${profileConfig.folder}/${safeScope}/${randomUUID()}`;

    const uploaded = await this.streamUpload(input.buffer!, publicId, profileConfig);
    const optimizedUrl = this.buildOptimizedUrl(uploaded.public_id, input.profile);
    const thumbnailUrl =
      input.profile === 'BUSINESS_GALLERY'
        ? this.buildOptimizedUrl(uploaded.public_id, 'BUSINESS_THUMBNAIL')
        : undefined;

    return {
      publicId: uploaded.public_id,
      url: optimizedUrl,
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      format: uploaded.format ?? metadata.format,
      width: uploaded.width ?? metadata.width,
      height: uploaded.height ?? metadata.height,
      bytes: uploaded.bytes ?? metadata.sizeBytes,
    };
  }

  /**
   * Safe image replacement workflow:
   * 1. Validate & upload the new asset.
   * 2. Persist the new DB reference via `persist`.
   * 3. On DB failure, run compensating cleanup deleting the newly uploaded asset.
   * 4. Only after DB commit succeeds, safely delete the old asset.
   */
  async replaceImage<T>(params: {
    upload: UploadImageInput;
    oldPublicId?: string | null;
    persist: (uploaded: UploadedImageResult) => Promise<T>;
  }): Promise<{ uploaded: UploadedImageResult; persisted: T }> {
    const uploaded = await this.uploadImage(params.upload);
    const expectedPrefix = this.getOwnerPrefix(
      params.upload.profile,
      params.upload.ownerScopeId,
    );

    let persisted: T;
    try {
      persisted = await params.persist(uploaded);
    } catch (error: unknown) {
      // Compensating cleanup so failed DB updates leave no orphan Cloudinary asset.
      await this.deleteAssetSafely(uploaded.publicId, expectedPrefix);
      throw error;
    }

    if (params.oldPublicId && params.oldPublicId !== uploaded.publicId) {
      await this.deleteAssetSafely(params.oldPublicId, expectedPrefix);
    }

    return { uploaded, persisted };
  }

  async deleteAsset(
    publicId: string,
    expectedPrefix?: string,
  ): Promise<{ deleted: boolean }> {
    if (expectedPrefix) {
      this.assertOwnershipPrefix(publicId, expectedPrefix);
    }

    if (!this.configured) {
      throw new ServiceUnavailableException('Image upload service is not configured.');
    }

    try {
      const result = (await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      })) as { result?: string };
      return { deleted: result.result === 'ok' || result.result === 'not found' };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unknown Cloudinary error';
      this.logger.warn(
        JSON.stringify({ event: 'cloudinary_delete_failed', error: msg }),
      );
      throw new BadGatewayException('Failed to delete image asset.');
    }
  }

  async deleteAssetSafely(publicId: string, expectedPrefix?: string): Promise<void> {
    if (!this.configured) {
      this.logger.warn(
        JSON.stringify({ event: 'cloudinary_delete_skipped_unconfigured' }),
      );
      return;
    }
    try {
      if (expectedPrefix && !publicId.startsWith(expectedPrefix)) {
        this.logger.warn(
          JSON.stringify({ event: 'cloudinary_delete_skipped_prefix_mismatch' }),
        );
        return;
      }
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unknown Cloudinary error';
      this.logger.warn(
        JSON.stringify({ event: 'cloudinary_cleanup_failed', error: msg }),
      );
    }
  }

  buildOptimizedUrl(publicId: string, profile: ImageProfileName): string {
    const cfg = CLOUDINARY_PROFILES[profile];
    return cloudinary.url(publicId, {
      secure: true,
      resource_type: 'image',
      transformation: [
        {
          width: cfg.width,
          height: cfg.height,
          crop: cfg.crop,
          ...(cfg.gravity ? { gravity: cfg.gravity } : {}),
          fetch_format: cfg.fetchFormat,
          quality: cfg.quality,
        },
      ],
    });
  }

  private streamUpload(
    buffer: Buffer,
    publicId: string,
    profile: (typeof CLOUDINARY_PROFILES)[ImageProfileName],
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          overwrite: false,
          unique_filename: false,
          resource_type: 'image',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          transformation: [
            {
              width: profile.width,
              height: profile.height,
              crop: profile.crop,
              ...(profile.gravity ? { gravity: profile.gravity } : {}),
              fetch_format: profile.fetchFormat,
              quality: profile.quality,
            },
          ],
        },
        (error?: UploadApiErrorResponse, result?: UploadApiResponse) => {
          if (error || !result) {
            this.logger.warn(
              JSON.stringify({
                event: 'cloudinary_upload_failed',
                status: error?.http_code ?? 502,
              }),
            );
            reject(new BadGatewayException('Failed to upload image asset.'));
            return;
          }
          resolve(result);
        },
      );

      stream.end(buffer);
    });
  }

  private sanitizePathSegment(value: string): string {
    return value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'unknown';
  }
}
