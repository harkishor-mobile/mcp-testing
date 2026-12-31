import { BadRequestException, PayloadTooLargeException } from "@nestjs/common";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_DIMENSION_PX,
  MIN_IMAGE_DIMENSION_PX,
} from "./cloudinary.profiles";

export type SupportedImageFormat = "jpeg" | "png" | "webp";

export interface ValidatedImageMetadata {
  format: SupportedImageFormat;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  width: number;
  height: number;
  sizeBytes: number;
}

const MIME_BY_FORMAT: Record<
  SupportedImageFormat,
  "image/jpeg" | "image/png" | "image/webp"
> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Validates uploaded image buffers strictly by binary magic bytes, declared MIME match,
 * byte size cap (4 MB per NEW-9), and parsed pixel dimensions.
 * Rejects SVG, XML, HTML, GIF, PDF, executables, and spoofed Content-Type headers.
 */
export function validateImageBuffer(
  buffer: Buffer | undefined,
  declaredMimeType: string | undefined,
  maxBytes: number,
): ValidatedImageMetadata {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new BadRequestException("Image file is required.");
  }

  if (buffer.length > maxBytes) {
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new PayloadTooLargeException(
      `Image file exceeds the maximum allowed size of ${limitMb} MB.`,
    );
  }

  if (looksLikeSvgOrMarkup(buffer)) {
    throw new BadRequestException("SVG and markup files are not allowed.");
  }

  const detected = detectFormatByMagicBytes(buffer);
  if (!detected) {
    throw new BadRequestException(
      "Unsupported or invalid image file. Only JPEG, PNG, and WebP images are allowed.",
    );
  }

  const normalizedMime = declaredMimeType?.trim().toLowerCase();
  if (normalizedMime) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
      throw new BadRequestException(
        "Unsupported image MIME type. Only image/jpeg, image/png, and image/webp are allowed.",
      );
    }
    const expectedMime = MIME_BY_FORMAT[detected];
    if (normalizedMime !== expectedMime) {
      throw new BadRequestException(
        "Image content does not match the declared MIME type.",
      );
    }
  }

  const dimensions = parseImageDimensions(buffer, detected);
  if (!dimensions) {
    throw new BadRequestException("Unable to read valid image dimensions.");
  }

  if (
    dimensions.width < MIN_IMAGE_DIMENSION_PX ||
    dimensions.height < MIN_IMAGE_DIMENSION_PX ||
    dimensions.width > MAX_IMAGE_DIMENSION_PX ||
    dimensions.height > MAX_IMAGE_DIMENSION_PX
  ) {
    throw new BadRequestException(
      `Image dimensions must be between ${MIN_IMAGE_DIMENSION_PX}px and ${MAX_IMAGE_DIMENSION_PX}px.`,
    );
  }

  return {
    format: detected,
    mimeType: MIME_BY_FORMAT[detected],
    width: dimensions.width,
    height: dimensions.height,
    sizeBytes: buffer.length,
  };
}

function looksLikeSvgOrMarkup(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, 256)
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html")
  );
}

function detectFormatByMagicBytes(buffer: Buffer): SupportedImageFormat | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpeg";
  }

  // WebP: "RIFF" <4 bytes size> "WEBP"
  if (
    buffer.length >= 16 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

function parseImageDimensions(
  buffer: Buffer,
  format: SupportedImageFormat,
): { width: number; height: number } | null {
  if (format === "png") {
    return parsePngDimensions(buffer);
  }
  if (format === "jpeg") {
    return parseJpegDimensions(buffer);
  }
  return parseWebpDimensions(buffer);
}

function parsePngDimensions(
  buffer: Buffer,
): { width: number; height: number } | null {
  if (buffer.length < 24) {
    return null;
  }
  const chunkType = buffer.subarray(12, 16).toString("ascii");
  if (chunkType !== "IHDR") {
    return null;
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function parseJpegDimensions(
  buffer: Buffer,
): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 3 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      return null;
    }
    // Skip fill bytes
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) {
      return null;
    }
    const marker = buffer[offset];
    offset += 1;

    // Markers without payload length
    if (
      marker === 0xd8 ||
      marker === 0xd9 ||
      (marker >= 0xd0 && marker <= 0xd7) ||
      marker === 0x01
    ) {
      continue;
    }
    if (offset + 1 >= buffer.length) {
      return null;
    }
    const segmentLength = buffer.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buffer.length) {
      return null;
    }

    const isSofMarker =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSofMarker) {
      if (offset + 6 >= buffer.length) {
        return null;
      }
      return {
        height: buffer.readUInt16BE(offset + 3),
        width: buffer.readUInt16BE(offset + 5),
      };
    }

    offset += segmentLength;
  }
  return null;
}

function parseWebpDimensions(
  buffer: Buffer,
): { width: number; height: number } | null {
  if (buffer.length < 30) {
    return null;
  }
  const chunk = buffer.subarray(12, 16).toString("ascii");

  if (chunk === "VP8X") {
    const width = 1 + buffer.readUIntLE(24, 3);
    const height = 1 + buffer.readUIntLE(27, 3);
    return { width, height };
  }

  if (chunk === "VP8L") {
    if (buffer[20] !== 0x2f) {
      return null;
    }
    const b1 = buffer[21];
    const b2 = buffer[22];
    const b3 = buffer[23];
    const b4 = buffer[24];
    const width = 1 + (((b2 & 0x3f) << 8) | b1);
    const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
    return { width, height };
  }

  if (chunk === "VP8 ") {
    if (buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) {
      return null;
    }
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }

  return null;
}
