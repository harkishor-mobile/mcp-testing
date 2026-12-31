import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { GeoapifyService } from '../../src/modules/location/geoapify.service';

function makeConfig(apiKey = 'geo-test-key'): ConfigService<ValidatedEnv, true> {
  const values: Record<string, unknown> = {
    GEOAPIFY_API_KEY: apiKey,
    AUSTIN_BOUNDS_MIN_LAT: 29.95,
    AUSTIN_BOUNDS_MAX_LAT: 30.75,
    AUSTIN_BOUNDS_MIN_LNG: -98.15,
    AUSTIN_BOUNDS_MAX_LNG: -97.35,
  };
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('GeoapifyService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('returns normalized Greater Austin autocomplete results and caches repeated queries', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [
          {
            properties: {
              formatted: '100 Congress Ave, Austin, TX 78701, United States',
              address_line1: '100 Congress Ave',
              city: 'Austin',
              state_code: 'tx',
              postcode: '78701',
              country_code: 'us',
              lat: 30.263651,
              lon: -97.744873,
              place_id: 'place-1',
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new GeoapifyService(makeConfig());
    const first = await service.autocomplete('Congress Ave', 5);
    const second = await service.autocomplete('congress ave', 5);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(first[0]).toMatchObject({
      city: 'Austin',
      state: 'TX',
      country: 'US',
      latitude: 30.263651,
      longitude: -97.744873,
      withinGreaterAustin: true,
    });
    expect(JSON.stringify(first)).not.toContain('geo-test-key');
  });

  it('rejects queries shorter than 3 characters', async () => {
    const service = new GeoapifyService(makeConfig());
    await expect(service.autocomplete('ab')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns 404 on empty geocode result and 400 for addresses outside Greater Austin', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ features: [] }),
    }) as unknown as typeof fetch;

    const service = new GeoapifyService(makeConfig());
    await expect(service.geocodeAddress('Nonexistent Place')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        features: [
          {
            properties: {
              formatted: 'New York, NY',
              city: 'New York',
              state_code: 'NY',
              lat: 40.7128,
              lon: -74.006,
            },
          },
        ],
      }),
    }) as unknown as typeof fetch;
    await expect(service.geocodeAddress('123 Broadway New York')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects invalid coordinates and handles provider failures, timeouts, and missing config', async () => {
    const service = new GeoapifyService(makeConfig());
    expect(() => service.assertValidCoordinates(95, -97.7, false)).toThrow(BadRequestException);
    expect(() => service.assertValidCoordinates(30.26, -200, false)).toThrow(BadRequestException);

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
    }) as unknown as typeof fetch;
    await expect(service.autocomplete('South Congress')).rejects.toBeInstanceOf(
      BadGatewayException,
    );

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn().mockRejectedValueOnce(abortErr) as unknown as typeof fetch;
    await expect(service.autocomplete('Domain Northside')).rejects.toBeInstanceOf(
      GatewayTimeoutException,
    );

    const unconfigured = new GeoapifyService(makeConfig('replace_with_geoapify_api_key'));
    await expect(unconfigured.autocomplete('Austin TX')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
