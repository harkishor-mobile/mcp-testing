export type ImageProfileName =
  | 'AVATAR'
  | 'BUSINESS_GALLERY'
  | 'BUSINESS_THUMBNAIL'
  | 'SERVICE_IMAGE';

export interface CloudinaryProfileConfig {
  folder: string;
  width: number;
  height: number;
  crop: 'fill' | 'limit';
  gravity?: 'face' | 'auto';
  fetchFormat: 'auto';
  quality: 'auto';
}

/**
 * Centralized Cloudinary optimization profiles (NK-4).
 * Every delivered variant enforces automatic format (f_auto) and quality (q_auto)
 * with aspect-ratio-preserving or face-centered resizing.
 */
export const CLOUDINARY_PROFILES: Record<ImageProfileName, CloudinaryProfileConfig> = {
  AVATAR: {
    folder: 'nearkart/avatars',
    width: 512,
    height: 512,
    crop: 'fill',
    gravity: 'face',
    fetchFormat: 'auto',
    quality: 'auto',
  },
  BUSINESS_GALLERY: {
    folder: 'nearkart/businesses',
    width: 1600,
    height: 1200,
    crop: 'limit',
    fetchFormat: 'auto',
    quality: 'auto',
  },
  BUSINESS_THUMBNAIL: {
    folder: 'nearkart/businesses',
    width: 600,
    height: 450,
    crop: 'fill',
    gravity: 'auto',
    fetchFormat: 'auto',
    quality: 'auto',
  },
  SERVICE_IMAGE: {
    folder: 'nearkart/services',
    width: 1200,
    height: 900,
    crop: 'limit',
    fetchFormat: 'auto',
    quality: 'auto',
  },
};

export const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MIN_IMAGE_DIMENSION_PX = 1;
export const MAX_IMAGE_DIMENSION_PX = 8000;
