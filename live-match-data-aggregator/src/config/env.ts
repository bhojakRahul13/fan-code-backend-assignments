import dotenv from 'dotenv';

dotenv.config();

export type ProviderName = 'provider-a' | 'provider-b';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  db: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
  };
  providerAWebhookUrl: string;
  providerBBaseUrl: string;
  providerBPort: number;
  pollIntervalMs: number;
  providerTimeoutMs: number;
  primaryProvider: ProviderName;
}

function parsePositiveInt(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid configuration for ${name}: expected a positive integer`);
  }
  return parsed;
}

function parsePrimaryProvider(value: string | undefined): ProviderName {
  const normalized = (value ?? 'provider-a').trim();
  if (normalized !== 'provider-a' && normalized !== 'provider-b') {
    throw new Error(`Invalid configuration for PRIMARY_PROVIDER: ${normalized}`);
  }
  return normalized;
}

export function loadConfig(): AppConfig {
  const isTest = process.env.NODE_ENV === 'test';
  const dbName = isTest
    ? process.env.TEST_DB_NAME?.trim() || 'match_aggregator_test'
    : process.env.DB_NAME?.trim() || 'match_aggregator';

  const dbHost = process.env.DB_HOST?.trim() || 'localhost';
  const dbUser = process.env.DB_USER?.trim() || 'root';

  if (!dbHost || !dbName || !dbUser) {
    throw new Error('Missing required database configuration (DB_HOST, DB_NAME, DB_USER)');
  }

  return {
    port: parsePositiveInt(process.env.PORT, 3000, 'PORT'),
    nodeEnv: process.env.NODE_ENV?.trim() || 'development',
    db: {
      host: dbHost,
      port: parsePositiveInt(process.env.DB_PORT, 3306, 'DB_PORT'),
      name: dbName,
      user: dbUser,
      password: process.env.DB_PASSWORD ?? '',
    },
    providerAWebhookUrl:
      process.env.PROVIDER_A_WEBHOOK_URL?.trim() || 'http://localhost:3000/webhooks/provider-a',
    providerBBaseUrl: process.env.PROVIDER_B_BASE_URL?.trim() || 'http://localhost:4002',
    providerBPort: parsePositiveInt(process.env.PROVIDER_B_PORT, 4002, 'PROVIDER_B_PORT'),
    pollIntervalMs: parsePositiveInt(process.env.POLL_INTERVAL_MS, 5000, 'POLL_INTERVAL_MS'),
    providerTimeoutMs: parsePositiveInt(process.env.PROVIDER_TIMEOUT_MS, 3000, 'PROVIDER_TIMEOUT_MS'),
    primaryProvider: parsePrimaryProvider(process.env.PRIMARY_PROVIDER),
  };
}
