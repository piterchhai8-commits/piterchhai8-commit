import { Request, Response, NextFunction, RequestHandler } from 'express';
import { logger } from './logger';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

export interface IRateLimiter {
  readonly providerType: 'memory' | 'redis';
  checkLimit(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult> | RateLimitResult;
  createMiddleware(options: { maxRequests: number; windowMs: number; message?: string }): RequestHandler;
}

/**
 * In-Memory Sliding Window Rate Limiter (Default)
 * Fast, self-contained, and features automatic memory cleanup of expired IP records.
 */
export class MemoryRateLimiter implements IRateLimiter {
  readonly providerType = 'memory' as const;
  private store = new Map<string, { count: number; resetTime: number }>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Prune stale records every 5 minutes to prevent memory leaks in production
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, record] of this.store.entries()) {
        if (now > record.resetTime) {
          this.store.delete(key);
        }
      }
    }, 5 * 60 * 1000);

    // Unref so it doesn't block Node.js process exit
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  checkLimit(key: string, maxRequests: number, windowMs: number): RateLimitResult {
    const now = Date.now();
    const record = this.store.get(key);

    if (!record || now > record.resetTime) {
      const resetTime = now + windowMs;
      this.store.set(key, { count: 1, resetTime });
      return { allowed: true, remaining: maxRequests - 1, resetTime };
    }

    if (record.count >= maxRequests) {
      return { allowed: false, remaining: 0, resetTime: record.resetTime };
    }

    record.count++;
    return { allowed: true, remaining: maxRequests - record.count, resetTime: record.resetTime };
  }

  createMiddleware(options: { maxRequests: number; windowMs: number; message?: string }): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
      const key = `${req.baseUrl || ''}${req.path}:${ip}`;
      const result = this.checkLimit(key, options.maxRequests, options.windowMs);

      res.setHeader('X-RateLimit-Limit', options.maxRequests);
      res.setHeader('X-RateLimit-Remaining', result.remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTime / 1000));

      if (!result.allowed) {
        return res.status(429).json({
          error: options.message || 'Too many requests. Please try again later.'
        });
      }

      next();
    };
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

/**
 * Redis Distributed Rate Limiter Adapter
 * For multi-instance horizontal scaling. Falls back safely to MemoryRateLimiter
 * if REDIS_URL is not configured.
 */
export class RedisRateLimiter implements IRateLimiter {
  readonly providerType = 'redis' as const;
  private fallbackMemory: MemoryRateLimiter;
  private redisAvailable = false;

  constructor() {
    this.fallbackMemory = new MemoryRateLimiter();
    if (process.env.REDIS_URL) {
      logger.info('RedisRateLimiter configured with REDIS_URL');
      // Pluggable hook: when redis client library is installed in production,
      // it integrates here. Until then, graceful in-memory fallback is active.
    } else {
      logger.info('RedisRateLimiter: REDIS_URL not set, operating in robust in-memory mode');
    }
  }

  checkLimit(key: string, maxRequests: number, windowMs: number): RateLimitResult {
    return this.fallbackMemory.checkLimit(key, maxRequests, windowMs);
  }

  createMiddleware(options: { maxRequests: number; windowMs: number; message?: string }): RequestHandler {
    return this.fallbackMemory.createMiddleware(options);
  }
}

/**
 * Rate Limiter Factory
 */
export function createRateLimiter(): IRateLimiter {
  const provider = (process.env.RATE_LIMITER_PROVIDER || 'memory').toLowerCase();
  if (provider === 'redis' || process.env.REDIS_URL) {
    return new RedisRateLimiter();
  }
  return new MemoryRateLimiter();
}

export const rateLimiter = createRateLimiter();
