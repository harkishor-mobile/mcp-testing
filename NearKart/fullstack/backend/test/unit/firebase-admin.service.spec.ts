import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ValidatedEnv } from '../../src/config/env.validation';
import {
  FirebaseAdminService,
  parseServiceAccountJson,
  resolveServiceAccountPath,
} from '../../src/modules/notifications/firebase-admin.service';

describe('FirebaseAdminService (NK-17)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('expands ~/ safely and resolves absolute paths', () => {
    expect(resolveServiceAccountPath(undefined)).toBeNull();
    expect(resolveServiceAccountPath('   ')).toBeNull();
    expect(resolveServiceAccountPath('~/')).toBe(resolve(homedir()));
    expect(resolveServiceAccountPath('~/.config/nearkart/firebase-service-account.json')).toBe(
      resolve(join(homedir(), '.config/nearkart/firebase-service-account.json')),
    );
    expect(resolveServiceAccountPath('/tmp/custom-sa.json')).toBe(resolve('/tmp/custom-sa.json'));
  });

  it('validates service-account JSON structure strictly without leaking credentials', () => {
    const valid = JSON.stringify({
      type: 'service_account',
      project_id: 'nearkart-test',
      client_email: 'fb@nearkart-test.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nTEST_KEY\n-----END PRIVATE KEY-----\n',
    });
    expect(parseServiceAccountJson(valid)).toEqual({
      projectId: 'nearkart-test',
      clientEmail: 'fb@nearkart-test.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\nTEST_KEY\n-----END PRIVATE KEY-----\n',
    });

    expect(parseServiceAccountJson('{bad')).toBeNull();
    expect(parseServiceAccountJson('[]')).toBeNull();
    expect(parseServiceAccountJson(JSON.stringify({ type: 'authorized_user' }))).toBeNull();
    expect(
      parseServiceAccountJson(
        JSON.stringify({
          type: 'service_account',
          project_id: 'nearkart-test',
          client_email: 'fb@nearkart-test.iam.gserviceaccount.com',
          private_key: 'not-a-pem',
        }),
      ),
    ).toBeNull();
  });

  it('stays disabled gracefully in test mode and when credential file is missing', () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const testService = new FirebaseAdminService({
      get: (k: string) => (k === 'NODE_ENV' ? 'test' : undefined),
    } as unknown as ConfigService<ValidatedEnv, true>);
    expect(testService.isEnabled()).toBe(false);
    expect(testService.getMessaging()).toBeNull();

    const missingService = new FirebaseAdminService({
      get: (k: string) =>
        k === 'NODE_ENV'
          ? 'development'
          : k === 'FIREBASE_SERVICE_ACCOUNT_PATH'
            ? '/nonexistent/path/firebase-service-account.json'
            : undefined,
    } as unknown as ConfigService<ValidatedEnv, true>);
    expect(missingService.isEnabled()).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('fcm_credential_file_missing'),
    );
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('PRIVATE KEY');
  });
});
