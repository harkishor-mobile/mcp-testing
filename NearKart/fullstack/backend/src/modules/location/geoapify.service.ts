import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ValidatedEnv } from '../../config/env.validation';
import type { NormalizedAddressDto } from './location.dto';

interface GeoapifyFeature {
  properties?: {
    formatted?: string;
    address_line1?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    town?: string;
    village?: string;
    state_code?: string;
    state?: string;
    postcode?: string;
    country_code?: string;
    lat?: number;
    lon?: number;
    place_id?: string;
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

interface GeoapifyResponse {
  features?: GeoapifyFeature[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface AustinBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

const GEOAPIFY_BASE_URL = 'https://api.geoapify.com/v1/geocode';
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Server-side Geoapify integration (NK-4).
 * Keeps GEOAPIFY_API_KEY strictly backend-only, validates coordinates against
 * the Greater Austin metro bounding box (NEW-2), caches short-TTL responses,
 * and enforces configurable request timeouts.
 */
@Injectable()
export class GeoapifyService {
  private readonly logger = new Logger(GeoapifyService.name);
  private readonly apiKey: string | null;
  private readonly bounds: AustinBounds;
  private readonly timeoutMs: number;
  private readonly cache = new Map<string, CacheEntry<NormalizedAddressDto[]>>();

  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {
    const rawKey = this.configService.get('GEOAPIFY_API_KEY', { infer: true });
    this.apiKey =
      typeof rawKey === 'string' && rawKey.length > 0 && !rawKey.includes('replace_with')
        ? rawKey
        : null;

    this.bounds = {
      minLat: this.configService.get('AUSTIN_BOUNDS_MIN_LAT', { infer: true }),
      maxLat: this.configService.get('AUSTIN_BOUNDS_MAX_LAT', { infer: true }),
      minLng: this.configService.get('AUSTIN_BOUNDS_MIN_LNG', { infer: true }),
      maxLng: this.configService.get('AUSTIN_BOUNDS_MAX_LNG', { infer: true }),
    };
    this.timeoutMs = DEFAULT_TIMEOUT_MS;
  }

  getBounds(): AustinBounds {
    return { ...this.bounds };
  }

  isWithinAustinBounds(latitude: number, longitude: number): boolean {
    return (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= this.bounds.minLat &&
      latitude <= this.bounds.maxLat &&
      longitude >= this.bounds.minLng &&
      longitude <= this.bounds.maxLng
    );
  }

  assertValidCoordinates(
    latitude: number,
    longitude: number,
    requireGreaterAustin = true,
  ): void {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new BadRequestException('Invalid latitude or longitude coordinates.');
    }

    if (requireGreaterAustin && !this.isWithinAustinBounds(latitude, longitude)) {
      throw new BadRequestException(
        'Selected location must be within the Greater Austin, Texas metro area.',
      );
    }
  }

  async autocomplete(query: string, limit = 5): Promise<NormalizedAddressDto[]> {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 3 || normalizedQuery.length > 100) {
      throw new BadRequestException('Search query must be between 3 and 100 characters.');
    }
    const safeLimit = Math.min(Math.max(limit, 1), 10);
    const cacheKey = `ac:${normalizedQuery.toLowerCase()}:${safeLimit}`;
    const cached = this.getCached(cacheKey);
    if (cached) {
      return cached;
    }

    this.ensureConfigured();

    const params = new URLSearchParams({
      text: normalizedQuery,
      limit: String(safeLimit),
      filter: `rect:${this.bounds.minLng},${this.bounds.minLat},${this.bounds.maxLng},${this.bounds.maxLat}`,
      bias: `rect:${this.bounds.minLng},${this.bounds.minLat},${this.bounds.maxLng},${this.bounds.maxLat}`,
      apiKey: this.apiKey!,
    });

    const payload = await this.fetchGeoapify(`${GEOAPIFY_BASE_URL}/autocomplete?${params.toString()}`);
    const results = this.normalizeFeatures(payload);
    this.setCached(cacheKey, results);
    return results;
  }

  async geocodeAddress(
    address: string,
    requireGreaterAustin = true,
  ): Promise<NormalizedAddressDto> {
    const normalizedQuery = address.trim();
    if (normalizedQuery.length < 5 || normalizedQuery.length > 300) {
      throw new BadRequestException('Address must be between 5 and 300 characters.');
    }

    const cacheKey = `geo:${normalizedQuery.toLowerCase()}`;
    let results = this.getCached(cacheKey);
    if (!results) {
      this.ensureConfigured();
      const params = new URLSearchParams({
        text: normalizedQuery,
        limit: '1',
        filter: 'countrycode:us',
        bias: `rect:${this.bounds.minLng},${this.bounds.minLat},${this.bounds.maxLng},${this.bounds.maxLat}`,
        apiKey: this.apiKey!,
      });

      const payload = await this.fetchGeoapify(`${GEOAPIFY_BASE_URL}/search?${params.toString()}`);
      results = this.normalizeFeatures(payload);
      this.setCached(cacheKey, results);
    }

    if (results.length === 0) {
      throw new NotFoundException('Address could not be found.');
    }

    const best = results[0];
    this.assertValidCoordinates(best.latitude, best.longitude, requireGreaterAustin);
    return best;
  }

  private ensureConfigured(): void {
    if (!this.apiKey) {
      throw new ServiceUnavailableException('Location service is not configured.');
    }
  }

  private async fetchGeoapify(url: string): Promise<GeoapifyResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        this.logger.warn(
          JSON.stringify({
            event: 'geoapify_http_error',
            status: response.status,
          }),
        );
        throw new BadGatewayException('Location lookup provider returned an error.');
      }

      return (await response.json()) as GeoapifyResponse;
    } catch (error: unknown) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(JSON.stringify({ event: 'geoapify_timeout', timeoutMs: this.timeoutMs }));
        throw new GatewayTimeoutException('Location lookup request timed out.');
      }
      this.logger.warn(JSON.stringify({ event: 'geoapify_request_failed' }));
      throw new BadGatewayException('Unable to reach location lookup provider.');
    } finally {
      clearTimeout(timer);
    }
  }

  private normalizeFeatures(payload: GeoapifyResponse): NormalizedAddressDto[] {
    const features = Array.isArray(payload.features) ? payload.features : [];
    const results: NormalizedAddressDto[] = [];

    for (const feature of features) {
      const props = feature.properties;
      if (!props) continue;

      const lat =
        typeof props.lat === 'number'
          ? props.lat
          : feature.geometry?.coordinates?.[1];
      const lng =
        typeof props.lon === 'number'
          ? props.lon
          : feature.geometry?.coordinates?.[0];

      if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        continue;
      }

      const streetLine =
        props.address_line1 ??
        [props.housenumber, props.street].filter(Boolean).join(' ').trim();
      const city = props.city ?? props.town ?? props.village ?? '';
      const state = (props.state_code ?? props.state ?? '').toUpperCase();
      const postalCode = props.postcode ?? '';
      const country = (props.country_code ?? 'US').toUpperCase();
      const formattedAddress =
        props.formatted ??
        [streetLine, city, [state, postalCode].filter(Boolean).join(' '), country]
          .filter(Boolean)
          .join(', ');

      results.push({
        formattedAddress,
        addressLine1: streetLine || formattedAddress,
        city,
        state,
        postalCode,
        country,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        ...(typeof props.place_id === 'string' ? { placeId: props.place_id } : {}),
        withinGreaterAustin: this.isWithinAustinBounds(lat, lng),
      });
    }

    return results;
  }

  private getCached(key: string): NormalizedAddressDto[] | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached(key: string, value: NormalizedAddressDto[]): void {
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }
}
