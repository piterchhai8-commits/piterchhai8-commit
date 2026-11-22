import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { dbService, DBUser } from './db';

/**
 * Returns the validated JWT secret.
 * Enforces production safety: fails if missing or weak in production.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const isProduction = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error('JWT_SECRET is required in production environment.');
    }
    // Development-safe fallback that does not expose production credentials
    return 'chenlla_jwt_secret_key_2026_dev_safe_token_storage';
  }

  if (isProduction) {
    if (secret.length < 32 || secret.includes('placeholder') || secret.includes('chenlla_jwt_secret_key_2026')) {
      throw new Error('JWT_SECRET must be at least 32 characters and not use a default placeholder in production.');
    }
  }

  return secret;
}

function verifyTokenPayload(token: string): any {
  return jwt.verify(token, getJwtSecret());
}

export interface AuthRequest extends Request {
  user?: DBUser;
  token?: string;
}

export function generateToken(user: DBUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      handle: user.handle,
      jti: crypto.randomUUID()
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

// -------------------------------------------------------------
// TOKEN REVOCATION STORE (SEC-05)
// Stores SHA-256 hashes of revoked tokens with automated pruning
// -------------------------------------------------------------
interface RevokedTokenRecord {
  tokenHash: string;
  expiresAt: number;
  revokedAt: string;
}

const REVOKED_TOKENS_FILE = path.join(
  process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), 'data'),
  'revoked_tokens.json'
);
const revokedTokens: Map<string, RevokedTokenRecord> = new Map();

export function initRevocationStore(): void {
  try {
    if (fs.existsSync(REVOKED_TOKENS_FILE)) {
      const data = JSON.parse(fs.readFileSync(REVOKED_TOKENS_FILE, 'utf-8'));
      if (Array.isArray(data)) {
        const now = Date.now();
        revokedTokens.clear();
        for (const item of data) {
          if (item && item.tokenHash && item.expiresAt > now) {
            revokedTokens.set(item.tokenHash, item);
          }
        }
      }
    }
  } catch (err) {
    console.error('[CHENLLA Auth] Failed to load revoked tokens store:', err);
  }
}

function persistRevocationStore(): void {
  try {
    const dataDir = path.dirname(REVOKED_TOKENS_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const cleanList = Array.from(revokedTokens.values()).filter(r => r.expiresAt > Date.now());
    const tmp = `${REVOKED_TOKENS_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tmp, JSON.stringify(cleanList, null, 2), 'utf-8');
    fs.renameSync(tmp, REVOKED_TOKENS_FILE);
  } catch (err) {
    console.error('[CHENLLA Auth] Failed to save revoked tokens store:', err);
  }
}

export function cleanExpiredRevocations(): number {
  const now = Date.now();
  let cleaned = 0;
  for (const [hash, record] of revokedTokens.entries()) {
    if (record.expiresAt <= now) {
      revokedTokens.delete(hash);
      cleaned++;
    }
  }
  if (cleaned > 0) {
    persistRevocationStore();
  }
  return cleaned;
}

export function revokeToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  try {
    const decoded = jwt.decode(token) as { exp?: number } | null;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = decoded?.exp ? decoded.exp * 1000 : Date.now() + 30 * 24 * 3600 * 1000;

    cleanExpiredRevocations();

    revokedTokens.set(tokenHash, {
      tokenHash,
      expiresAt,
      revokedAt: new Date().toISOString()
    });
    persistRevocationStore();
    return true;
  } catch {
    return false;
  }
}

export function isTokenRevoked(token: string): boolean {
  if (!token || typeof token !== 'string') return true;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = revokedTokens.get(tokenHash);
  if (!record) return false;
  if (record.expiresAt <= Date.now()) {
    revokedTokens.delete(tokenHash);
    return false;
  }
  return true;
}

export function getRevocationCount(): number {
  return revokedTokens.size;
}

// -------------------------------------------------------------
// PASSWORD RESET TOKEN STORE (SEC-01)
// Stores SHA-256 hashed reset tokens with strict 30m expiration & single-use
// -------------------------------------------------------------
interface ResetTokenRecord {
  email: string;
  tokenHash: string;
  expires: number;
}
const resetTokens: Record<string, ResetTokenRecord> = {};

export function createPasswordResetToken(email: string): string {
  // Generate cryptographically secure random token (64 hex characters)
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  // Prune any existing tokens for this email and expired tokens
  const now = Date.now();
  for (const [key, record] of Object.entries(resetTokens)) {
    if (record.email === email || now > record.expires) {
      delete resetTokens[key];
    }
  }

  resetTokens[tokenHash] = {
    email,
    tokenHash,
    expires: Date.now() + 1000 * 60 * 30 // 30 minutes TTL
  };
  return token;
}

export function verifyPasswordResetToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = resetTokens[tokenHash];
  if (!record) return null;
  if (Date.now() > record.expires) {
    delete resetTokens[tokenHash];
    return null;
  }
  return record.email;
}

export function invalidatePasswordResetToken(token: string): void {
  if (!token || typeof token !== 'string') return;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  delete resetTokens[tokenHash];
}

// Middleware: require authenticated user
export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  if (isTokenRevoked(token)) {
    return res.status(401).json({ error: 'Token has been revoked. Please log in again.' });
  }

  try {
    const decoded = verifyTokenPayload(token) as { id: string };
    const user = await dbService.getUserById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    if (user.status === 'suspended' && user.role !== 'admin') {
      return res.status(403).json({ 
        error: 'Your account has been suspended by administration', 
        suspended: true, 
        reason: user.suspensionReason || 'Account suspended for community policy violations' 
      });
    }
    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Middleware: optional auth (sets req.user if token provided)
export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  if (isTokenRevoked(token)) {
    return next();
  }

  try {
    const decoded = verifyTokenPayload(token) as { id: string };
    const user = await dbService.getUserById(decoded.id);
    if (user && (user.role === 'admin' || user.status !== 'suspended')) {
      req.user = user;
      req.token = token;
    }
  } catch (err) {
    // Ignore invalid token for optional auth
  }
  next();
}

// Middleware: require admin role
export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required' });
  }
  next();
}

// Middleware: require creator or admin
export function requireCreator(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || (req.user.role !== 'creator' && req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'Creator account required' });
  }
  next();
}

