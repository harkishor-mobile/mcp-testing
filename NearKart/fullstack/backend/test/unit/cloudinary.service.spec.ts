import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { PassThrough } from 'node:stream';
import { v2 as cloudinary, type UploadResponseCallback } from 'cloudinary';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { CLOUDINARY_PROFILES } from '../../src/modules/uploads/cloudinary.profiles';
import { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import { validateImageBuffer } from '../../src/modules/uploads/image-validation.util';

const MAX_BYTES = 4_194_304;

function makePng(width = 100, height = 80): Buffer {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeJpeg(width = 200, height = 150): Buffer {
  const buf = Buffer.alloc(20);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  buf[3] = 0xc0; // SOF0
  buf.writeUInt16BE(11, 4);
  buf[6] = 8;
  buf.writeUInt16BE(height, 7);
  buf.writeUInt16BE(width, 9);
  return buf;
}

function makeWebpVp8x(width = 300, height = 200): Buffer {
  const buf = Buffer.alloc(32);
  buf.write('RIFF', 0, 'ascii');
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUIntLE(width - 1, 24, 3);
  buf.writeUIntLE(height - 1, 27, 3);
  return buf;
}

function makeConfig(overrides: Partial<Record<keyof ValidatedEnv, unknown>> = {}) {
  const values: Record<string, unknown> = {
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: '123456789',
    CLOUDINARY_API_SECRET: 'test-secret',
    MAX_IMAGE_UPLOAD_BYTES: MAX_BYTES,
    ...overrides,
  };
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

function mockUploadStream(
  handler: (cb: UploadResponseCallback | undefined) => void,
) {
  return jest.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation(((
    _opts: unknown,
    cb?: UploadResponseCallback,
  ) => {
    const stream = new PassThrough();
    stream.on('finish', () => handler(cb));
    return stream;
  }) as unknown as typeof cloudinary.uploader.upload_stream);
}

describe('image-validation & CloudinaryService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('validates real PNG, JPEG, and WebP magic bytes and dimensions', () => {
    expect(validateImageBuffer(makePng(120, 90), 'image/png', MAX_BYTES)).toMatchObject({
      format: 'png',
      mimeType: 'image/png',
      width: 120,
      height: 90,
    });
    expect(validateImageBuffer(makeJpeg(240, 180), 'image/jpeg', MAX_BYTES)).toMatchObject({
      format: 'jpeg',
      mimeType: 'image/jpeg',
      width: 240,
      height: 180,
    });
    expect(validateImageBuffer(makeWebpVp8x(320, 240), 'image/webp', MAX_BYTES)).toMatchObject({
      format: 'webp',
      mimeType: 'image/webp',
      width: 320,
      height: 240,
    });
  });

  it('rejects SVG, spoofed MIME, invalid bytes, oversized files, and extreme dimensions', () => {
    expect(() =>
      validateImageBuffer(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        'image/svg+xml',
        MAX_BYTES,
      ),
    ).toThrow(BadRequestException);

    expect(() => validateImageBuffer(makeJpeg(), 'image/png', MAX_BYTES)).toThrow(
      /does not match/,
    );

    expect(() =>
      validateImageBuffer(Buffer.from('MZ executable bytes'), 'image/png', MAX_BYTES),
    ).toThrow(BadRequestException);

    const big = Buffer.concat([makePng(), Buffer.alloc(MAX_BYTES + 1)]);
    expect(() => validateImageBuffer(big, 'image/png', MAX_BYTES)).toThrow(
      PayloadTooLargeException,
    );

    expect(() => validateImageBuffer(makePng(9000, 100), 'image/png', MAX_BYTES)).toThrow(
      /dimensions/,
    );
  });

  it('defines f_auto and q_auto optimization profiles for avatar, gallery, and thumbnail', () => {
    expect(CLOUDINARY_PROFILES.AVATAR).toMatchObject({
      folder: 'nearkart/avatars',
      width: 512,
      height: 512,
      crop: 'fill',
      gravity: 'face',
      fetchFormat: 'auto',
      quality: 'auto',
    });
    expect(CLOUDINARY_PROFILES.BUSINESS_GALLERY).toMatchObject({
      folder: 'nearkart/businesses',
      width: 1600,
      height: 1200,
      crop: 'limit',
      fetchFormat: 'auto',
      quality: 'auto',
    });
    expect(CLOUDINARY_PROFILES.BUSINESS_THUMBNAIL).toMatchObject({
      width: 600,
      height: 450,
      fetchFormat: 'auto',
      quality: 'auto',
    });
  });

  it('uploads business gallery image and generates optimized + thumbnail URLs without re-uploading', async () => {
    const uploadStreamSpy = mockUploadStream((cb) => {
      cb?.(undefined, {
        public_id: 'nearkart/businesses/biz-1/uuid-1',
        format: 'png',
        width: 1600,
        height: 1200,
        bytes: 12345,
      } as never);
    });
    const urlSpy = jest.spyOn(cloudinary, 'url').mockImplementation(((
      id: string,
      opts?: { transformation?: Array<{ width: number; height: number }> },
    ) => {
      const t = opts?.transformation?.[0];
      return `https://res.cloudinary.com/test-cloud/image/upload/f_auto,q_auto,w_${t?.width},h_${t?.height}/${id}`;
    }) as unknown as typeof cloudinary.url);

    const service = new CloudinaryService(makeConfig());
    const result = await service.uploadImage({
      buffer: makePng(800, 600),
      mimeType: 'image/png',
      profile: 'BUSINESS_GALLERY',
      ownerScopeId: 'biz-1',
    });

    expect(uploadStreamSpy).toHaveBeenCalledTimes(1);
    expect(urlSpy).toHaveBeenCalledTimes(2);
    expect(result.url).toContain('w_1600,h_1200');
    expect(result.thumbnailUrl).toContain('w_600,h_450');
  });

  it('handles missing Cloudinary config and provider upload failure gracefully', async () => {
    const unconfigured = new CloudinaryService(
      makeConfig({ CLOUDINARY_API_SECRET: 'replace_with_secret' }),
    );
    await expect(
      unconfigured.uploadImage({
        buffer: makePng(),
        mimeType: 'image/png',
        profile: 'AVATAR',
        ownerScopeId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    mockUploadStream((cb) => {
      cb?.({ message: 'provider boom', http_code: 500 } as never, undefined);
    });

    const service = new CloudinaryService(makeConfig());
    await expect(
      service.uploadImage({
        buffer: makePng(),
        mimeType: 'image/png',
        profile: 'AVATAR',
        ownerScopeId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('replaces images safely with compensating cleanup on DB failure and enforces ownership prefix on delete', async () => {
    let counter = 0;
    mockUploadStream((cb) => {
      counter += 1;
      cb?.(undefined, {
        public_id: `nearkart/avatars/user-1/new-${counter}`,
        format: 'png',
        width: 512,
        height: 512,
        bytes: 500,
      } as never);
    });
    jest.spyOn(cloudinary, 'url').mockImplementation((id) => `https://cdn.example/${id}`);
    const destroySpy = jest
      .spyOn(cloudinary.uploader, 'destroy')
      .mockResolvedValue({ result: 'ok' } as never);

    const service = new CloudinaryService(makeConfig());

    // Success: old asset deleted AFTER DB persist succeeds
    await service.replaceImage({
      upload: {
        buffer: makePng(),
        mimeType: 'image/png',
        profile: 'AVATAR',
        ownerScopeId: 'user-1',
      },
      oldPublicId: 'nearkart/avatars/user-1/old-1',
      persist: async () => ({ saved: true }),
    });
    expect(destroySpy).toHaveBeenCalledWith('nearkart/avatars/user-1/old-1', expect.any(Object));

    // DB failure: compensating cleanup deletes newly uploaded asset, NOT old asset
    destroySpy.mockClear();
    await expect(
      service.replaceImage({
        upload: {
          buffer: makePng(),
          mimeType: 'image/png',
          profile: 'AVATAR',
          ownerScopeId: 'user-1',
        },
        oldPublicId: 'nearkart/avatars/user-1/old-1',
        persist: async () => {
          throw new Error('DB write failed');
        },
      }),
    ).rejects.toThrow('DB write failed');
    expect(destroySpy).toHaveBeenCalledWith('nearkart/avatars/user-1/new-2', expect.any(Object));

    // Cross-user asset delete blocked
    await expect(
      service.deleteAsset('nearkart/avatars/other-user/pic-1', 'nearkart/avatars/user-1/'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
