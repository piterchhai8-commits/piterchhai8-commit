/**
 * CHENLLA Platform Production Configuration & Environment Validator
 * Enforces fail-safe validation of required settings and manages fallbacks.
 */

import { logger } from './logger';

export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  jwtSecret: string;
  appUrl: string;
  chenllaDomain: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  storageProvider: 'local' | 'r2' | 's3' | 'gcs';
  storageBucket?: string;
  storageEndpoint?: string;
  storageCdnDomain?: string;
  r2AccountId?: string;
  r2AccessKeyId?: string;
  r2SecretAccessKey?: string;
  r2BucketName?: string;
  r2PublicUrl?: string;
  rateLimiterProvider: 'memory' | 'redis';
  redisUrl?: string;
  databaseUrl?: string;
  databaseType: 'json' | 'postgres';
  geminiApiKey?: string;
  isProduction: boolean;
}

const DEFAULT_DEV_JWT_SECRET = 'chenlla_jwt_secret_key_2026';

export interface ValidationResult {
  valid: boolean;
  config: AppConfig;
  errors: string[];
  warnings: string[];
}

/**
 * Validates environment variables and provides structured, safe configurations.
 * Does not expose secret values in returned error messages or logs.
 */
export function validateEnvironment(env: Record<string, string | undefined> = process.env): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const rawEnv = (env.NODE_ENV || 'development').toLowerCase();
  const nodeEnv: 'development' | 'production' | 'test' = 
    rawEnv === 'production' ? 'production' : rawEnv === 'test' ? 'test' : 'development';
  const isProduction = nodeEnv === 'production';

  // 1. Port Validation
  let port = 3000;
  
  // Check CLI arguments first (--port 3000 or -p 3000)
  const args = typeof process !== 'undefined' && process.argv ? process.argv : [];
  const portArgIndex = args.findIndex(arg => arg === '--port' || arg === '-p');
  if (portArgIndex !== -1 && args[portArgIndex + 1]) {
    const cliPort = parseInt(args[portArgIndex + 1], 10);
    if (!isNaN(cliPort) && cliPort >= 1 && cliPort <= 65535) {
      port = cliPort;
    }
  } else if (env.DEFAULT_APP_PORT && (!env.PORT || env.PORT === env.NGINX_PORT || !isProduction)) {
    // In AI Studio / multi-process environments, NGINX binds to NGINX_PORT (8080)
    // while the app dev server MUST bind to DEFAULT_APP_PORT (3000).
    const parsedDefault = parseInt(env.DEFAULT_APP_PORT, 10);
    if (!isNaN(parsedDefault) && parsedDefault >= 1 && parsedDefault <= 65535) {
      port = parsedDefault;
    }
  } else if (env.PORT) {
    const parsedPort = parseInt(env.PORT, 10);
    if (isNaN(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      errors.push(`PORT must be a valid port number between 1 and 65535 (received: "${env.PORT}")`);
    } else {
      if (!isProduction && env.NGINX_PORT && parsedPort === parseInt(env.NGINX_PORT, 10)) {
        warnings.push(`PORT (${parsedPort}) matches NGINX_PORT. Binding to default app port 3000 to prevent port collision.`);
        port = 3000;
      } else {
        port = parsedPort;
      }
    }
  }

  // 2. JWT_SECRET Validation
  let jwtSecret = env.JWT_SECRET || '';
  if (isProduction) {
    if (!jwtSecret) {
      errors.push('JWT_SECRET is required in production environment.');
    } else if (jwtSecret === DEFAULT_DEV_JWT_SECRET || jwtSecret === 'your_jwt_secret_key_here') {
      errors.push('JWT_SECRET must not use a default placeholder key in production.');
    } else if (jwtSecret.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters long in production for cryptographic safety.');
    }
  } else {
    if (!jwtSecret) {
      warnings.push('JWT_SECRET is not set; falling back to development default secret.');
      jwtSecret = DEFAULT_DEV_JWT_SECRET;
    } else if (jwtSecret.length < 16) {
      warnings.push('JWT_SECRET is shorter than 16 characters; consider a stronger key.');
    }
  }

  // 3. Storage Provider Validation
  const rawStorage = (env.STORAGE_PROVIDER || 'local').toLowerCase();
  let storageProvider: 'local' | 'r2' | 's3' | 'gcs' = 'local';
  if (['local', 'r2', 's3', 'gcs'].includes(rawStorage)) {
    storageProvider = rawStorage as 'local' | 'r2' | 's3' | 'gcs';
  } else {
    warnings.push(`Unrecognized STORAGE_PROVIDER "${rawStorage}". Defaulting to "local".`);
    storageProvider = 'local';
  }

  // Cloudflare R2 & S3 Configuration Extraction
  const r2AccountId = env.R2_ACCOUNT_ID;
  const r2AccessKeyId = env.R2_ACCESS_KEY_ID || env.AWS_ACCESS_KEY_ID;
  const r2SecretAccessKey = env.R2_SECRET_ACCESS_KEY || env.AWS_SECRET_ACCESS_KEY;
  const r2BucketName = env.R2_BUCKET_NAME || env.STORAGE_BUCKET;
  let r2PublicUrl = env.R2_PUBLIC_URL || env.STORAGE_CDN_DOMAIN;
  if (r2PublicUrl) {
    r2PublicUrl = r2PublicUrl.replace(/\/$/, '');
    if (!r2PublicUrl.startsWith('http://') && !r2PublicUrl.startsWith('https://')) {
      r2PublicUrl = `https://${r2PublicUrl}`;
    }
  }

  // Validate R2 configuration strictly when STORAGE_PROVIDER=r2
  if (storageProvider === 'r2') {
    const missingR2: string[] = [];
    if (!r2AccountId) missingR2.push('R2_ACCOUNT_ID');
    if (!r2AccessKeyId) missingR2.push('R2_ACCESS_KEY_ID');
    if (!r2SecretAccessKey) missingR2.push('R2_SECRET_ACCESS_KEY');
    if (!r2BucketName) missingR2.push('R2_BUCKET_NAME');

    if (missingR2.length > 0) {
      errors.push(`STORAGE_PROVIDER is set to "r2" but required credentials are missing: ${missingR2.join(', ')}. Local mode remains available by setting STORAGE_PROVIDER=local.`);
    }
  }

  const storageBucket = r2BucketName;
  if ((storageProvider === 's3' || storageProvider === 'gcs') && !storageBucket) {
    warnings.push(`STORAGE_BUCKET is unset while STORAGE_PROVIDER is "${storageProvider}". Falling back to default container bucket.`);
  }

  let storageCdnDomain = env.STORAGE_CDN_DOMAIN;
  if (storageCdnDomain) {
    // Strip leading https:// or http:// if user accidentally passed full URL
    storageCdnDomain = storageCdnDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }

  // 4. Rate Limiter Validation
  const rawLimiter = (env.RATE_LIMITER_PROVIDER || 'memory').toLowerCase();
  let rateLimiterProvider: 'memory' | 'redis' = 'memory';
  if (['memory', 'redis'].includes(rawLimiter)) {
    rateLimiterProvider = rawLimiter as 'memory' | 'redis';
  } else {
    warnings.push(`Unrecognized RATE_LIMITER_PROVIDER "${rawLimiter}". Defaulting to "memory".`);
    rateLimiterProvider = 'memory';
  }

  const redisUrl = env.REDIS_URL;
  if (rateLimiterProvider === 'redis' && !redisUrl) {
    warnings.push('RATE_LIMITER_PROVIDER is set to "redis" but REDIS_URL is missing. Limiter will use in-memory fallback.');
  }

  // 5. Log Level Validation
  const rawLogLevel = (env.LOG_LEVEL || 'info').toLowerCase();
  let logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info';
  if (['debug', 'info', 'warn', 'error'].includes(rawLogLevel)) {
    logLevel = rawLogLevel as 'debug' | 'info' | 'warn' | 'error';
  } else {
    warnings.push(`Unrecognized LOG_LEVEL "${rawLogLevel}". Defaulting to "info".`);
    logLevel = 'info';
  }

  // 6. Domain & URL Validation
  const chenllaDomain = env.CHENLLA_DOMAIN || 'chenlla.com';
  let appUrl = env.APP_URL || `http://localhost:${port}`;
  if (appUrl.endsWith('/')) {
    appUrl = appUrl.slice(0, -1);
  }

  const storageEndpoint = env.STORAGE_ENDPOINT || (r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : undefined);

  // 7. Database Provider Configuration (Dual-Mode: JSON vs PostgreSQL)
  const rawDbType = (env.DATABASE_TYPE || 'json').toLowerCase();
  let databaseType: 'json' | 'postgres' = 'json';
  if (rawDbType === 'postgres') {
    databaseType = 'postgres';
    if (!env.DATABASE_URL) {
      errors.push('DATABASE_TYPE is set to "postgres" but DATABASE_URL is missing. Local JSON mode remains available by setting DATABASE_TYPE=json.');
    }
  } else if (rawDbType === 'json') {
    databaseType = 'json';
  } else {
    warnings.push(`Unrecognized DATABASE_TYPE "${rawDbType}". Defaulting to "json".`);
    databaseType = 'json';
  }

  const databaseUrl = env.DATABASE_URL;
  const geminiApiKey = env.GEMINI_API_KEY;

  const config: AppConfig = {
    nodeEnv,
    port,
    jwtSecret,
    appUrl,
    chenllaDomain,
    logLevel,
    storageProvider,
    storageBucket,
    storageEndpoint,
    storageCdnDomain,
    r2AccountId,
    r2AccessKeyId,
    r2SecretAccessKey,
    r2BucketName,
    r2PublicUrl,
    rateLimiterProvider,
    redisUrl,
    databaseUrl,
    databaseType,
    geminiApiKey,
    isProduction
  };

  return {
    valid: errors.length === 0,
    config,
    errors,
    warnings
  };
}

/**
 * Validates and logs environment startup status.
 * Throws non-sensitive Error if required configuration is missing in production.
 */
export function initConfig(): AppConfig {
  const result = validateEnvironment(process.env);

  if (result.warnings.length > 0) {
    result.warnings.forEach(w => logger.warn(`[Config Warning] ${w}`));
  }

  if (!result.valid) {
    const errorDetails = result.errors.join(' | ');
    logger.error(`[Config Error] Startup configuration validation failed: ${errorDetails}`);
    if (result.config.isProduction) {
      throw new Error(`Production configuration validation failed: ${errorDetails}`);
    }
  }

  logger.info('Environment configuration loaded and validated', {
    nodeEnv: result.config.nodeEnv,
    port: result.config.port,
    storageProvider: result.config.storageProvider,
    databaseType: result.config.databaseType,
    rateLimiterProvider: result.config.rateLimiterProvider,
    appUrl: result.config.appUrl,
    chenllaDomain: result.config.chenllaDomain
  });

  return result.config;
}
