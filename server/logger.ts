/**
 * CHENLLA Production-Safe Structured Logger
 * Enforces sanitization of passwords, tokens, API keys, and sensitive headers.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'authorization',
  'jwt_secret',
  'secret',
  'apikey',
  'cookie',
  'credential',
  'bearer',
  'access_key',
  'accesskey',
  'secret_access_key',
  'r2_secret_access_key',
  'database_url',
  'postgres_url',
  'db_pass',
  'connectionstring',
  'pgpassword',
  'pguser'
]);

function sanitizeValue(key: string, value: any): any {
  if (value === null || value === undefined) return value;
  
  const lowerKey = key.toLowerCase();
  for (const sensitive of SENSITIVE_KEYS) {
    if (lowerKey.includes(sensitive)) {
      return '[REDACTED]';
    }
  }

  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.map((item, idx) => sanitizeValue(String(idx), item));
    }
    const cleanObj: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      cleanObj[k] = sanitizeValue(k, v);
    }
    return cleanObj;
  }

  if (typeof value === 'string' && value.length > 500) {
    return `${value.slice(0, 500)}... [truncated]`;
  }

  return value;
}

const LOG_LEVEL_WEIGHTS: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

class Logger {
  private isProduction = process.env.NODE_ENV === 'production';

  private log(level: LogLevel, message: string, meta?: any) {
    const configuredLevel = (process.env.LOG_LEVEL || 'info').toLowerCase() as LogLevel;
    const minWeight = LOG_LEVEL_WEIGHTS[configuredLevel] ?? LOG_LEVEL_WEIGHTS.info;
    const currentWeight = LOG_LEVEL_WEIGHTS[level] ?? LOG_LEVEL_WEIGHTS.info;
    if (currentWeight < minWeight) {
      return;
    }

    const timestamp = new Date().toISOString();
    const cleanMeta = meta ? sanitizeValue('meta', meta) : undefined;
    
    if (this.isProduction) {
      // Structured JSON format for Cloud Run / Datadog / CloudWatch
      const logEntry: Record<string, any> = {
        timestamp,
        level: level.toUpperCase(),
        platform: 'CHENLLA',
        message
      };
      if (cleanMeta !== undefined) {
        logEntry.meta = cleanMeta;
      }
      const serialized = JSON.stringify(logEntry);
      if (level === 'error') {
        console.error(serialized);
      } else if (level === 'warn') {
        console.warn(serialized);
      } else {
        console.log(serialized);
      }
    } else {
      // Readable format for local dev & audit tests
      const prefix = `[CHENLLA ${level.toUpperCase()}] ${timestamp}:`;
      if (level === 'error') {
        if (cleanMeta) console.error(prefix, message, cleanMeta);
        else console.error(prefix, message);
      } else if (level === 'warn') {
        if (cleanMeta) console.warn(prefix, message, cleanMeta);
        else console.warn(prefix, message);
      } else {
        if (cleanMeta) console.log(prefix, message, cleanMeta);
        else console.log(prefix, message);
      }
    }
  }

  info(message: string, meta?: any) {
    this.log('info', message, meta);
  }

  warn(message: string, meta?: any) {
    this.log('warn', message, meta);
  }

  error(message: string, meta?: any) {
    this.log('error', message, meta);
  }

  debug(message: string, meta?: any) {
    this.log('debug', message, meta);
  }
}

export const logger = new Logger();
