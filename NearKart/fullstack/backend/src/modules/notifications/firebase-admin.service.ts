import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getMessaging, type BatchResponse, type Messaging, type MulticastMessage } from 'firebase-admin/messaging';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ValidatedEnv } from '../../config/env.validation';

const FIREBASE_APP_NAME = 'nearkart-fcm';

/**
 * Expands a leading "~/" safely using os.homedir() and resolves absolute paths.
 * Returns null for blank input.
 */
export function resolveServiceAccountPath(rawPath: string | undefined): string | null {
  if (!rawPath || typeof rawPath !== 'string') {
    return null;
  }
  const trimmed = rawPath.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed === '~') {
    return homedir();
  }
  if (trimmed.startsWith('~/')) {
    return resolve(join(homedir(), trimmed.slice(2)));
  }
  return resolve(trimmed);
}

interface ParsedServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export function parseServiceAccountJson(raw: string): ParsedServiceAccount | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.type !== 'service_account') {
    return null;
  }
  const projectId = typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  const clientEmail = typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const privateKey = typeof obj.private_key === 'string' ? obj.private_key : '';
  if (
    !projectId ||
    !clientEmail ||
    !clientEmail.includes('@') ||
    !privateKey.includes('BEGIN PRIVATE KEY') ||
    !privateKey.includes('END PRIVATE KEY')
  ) {
    return null;
  }
  return { projectId, clientEmail, privateKey };
}

/**
 * Singleton-guarded Firebase Admin SDK wrapper (NK-17).
 * - Loads credentials strictly from backend-only FIREBASE_SERVICE_ACCOUNT_PATH.
 * - Initializes named app "nearkart-fcm" exactly once.
 * - Never logs private keys, service-account JSON contents, or full FCM tokens.
 */
@Injectable()
export class FirebaseAdminService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private app: App | null = null;
  private messaging: Messaging | null = null;
  private projectId: string | null = null;
  private initialized = false;

  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {}

  onModuleInit(): void {
    this.ensureInitialized();
  }

  ensureInitialized(): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    const nodeEnv = this.configService.get('NODE_ENV', { infer: true });
    if (nodeEnv === 'test') {
      return;
    }

    const existing = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME);
    if (existing) {
      this.app = existing;
      this.messaging = getMessaging(existing);
      this.projectId = existing.options.projectId ?? null;
      return;
    }

    const rawPath = this.configService.get('FIREBASE_SERVICE_ACCOUNT_PATH', { infer: true });
    const resolvedPath = resolveServiceAccountPath(rawPath);
    if (!resolvedPath) {
      this.logger.warn(JSON.stringify({ event: 'fcm_not_configured' }));
      return;
    }
    if (!existsSync(resolvedPath)) {
      this.logger.warn(JSON.stringify({ event: 'fcm_credential_file_missing' }));
      return;
    }

    let rawJson: string;
    try {
      rawJson = readFileSync(resolvedPath, 'utf8');
    } catch {
      this.logger.warn(JSON.stringify({ event: 'fcm_credential_file_unreadable' }));
      return;
    }

    const account = parseServiceAccountJson(rawJson);
    if (!account) {
      this.logger.warn(JSON.stringify({ event: 'fcm_credential_json_invalid' }));
      return;
    }

    try {
      const credential: ServiceAccount = {
        projectId: account.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      };
      this.app = initializeApp(
        {
          credential: cert(credential),
          projectId: account.projectId,
        },
        FIREBASE_APP_NAME,
      );
      this.messaging = getMessaging(this.app);
      this.projectId = account.projectId;
      this.logger.log(
        JSON.stringify({
          event: 'fcm_admin_initialized',
          projectId: this.projectId,
        }),
      );
    } catch {
      this.logger.warn(JSON.stringify({ event: 'fcm_admin_init_failed' }));
    }
  }

  isEnabled(): boolean {
    this.ensureInitialized();
    return this.messaging !== null;
  }

  getProjectId(): string | null {
    this.ensureInitialized();
    return this.projectId;
  }

  getMessaging(): Messaging | null {
    this.ensureInitialized();
    return this.messaging;
  }

  async sendEachForMulticast(message: MulticastMessage): Promise<BatchResponse | null> {
    const client = this.getMessaging();
    if (!client) {
      return null;
    }
    return client.sendEachForMulticast(message);
  }
}
