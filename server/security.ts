import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DbAdapter, DbExecutor } from './db';

export const SESSION_COOKIE_NAME = 'smartshop_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function pickRuntimeSecret(): string {
  const candidates = [process.env.JWT_SECRET, process.env.SESSION_SECRET];
  for (const raw of candidates) {
    const val = raw?.trim();
    if (
      val &&
      val.length >= 16 &&
      !val.startsWith('CHANGE_ME') &&
      !val.startsWith('REPLACE_') &&
      !val.startsWith('MY_')
    ) {
      return val;
    }
  }
  return crypto.randomBytes(32).toString('hex');
}

const RUNTIME_SECRET = pickRuntimeSecret();

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  status: 'active' | 'suspended' | 'deletion_requested';
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface AuthedRequest extends Request {
  requestId?: string;
  authUser?: AuthUser;
  sessionTokenHash?: string;
  db?: DbAdapter;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

export function hashSessionToken(token: string): string {
  return crypto.createHmac('sha256', RUNTIME_SECRET).update(token).digest('hex');
}

export async function createSession(
  db: DbExecutor,
  userId: string
): Promise<{ rawToken: string; expiresAt: string }> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  await db.execute(
    `INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), tokenHash, userId, expiresAt, now.toISOString()]
  );

  return { rawToken, expiresAt };
}

export async function revokeSession(db: DbExecutor, rawToken: string): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.execute(`UPDATE sessions SET revoked_at = ? WHERE token_hash = ?`, [
    new Date().toISOString(),
    tokenHash,
  ]);
}

export async function recordLoginHistory(
  db: DbExecutor,
  params: {
    userId: string | null;
    email: string;
    ipAddress: string;
    userAgent: string;
    success: boolean;
    failureReason?: string | null;
  }
): Promise<void> {
  await db.execute(
    `INSERT INTO login_history (id, user_id, email, ip_address, user_agent, success, failure_reason, logged_in_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      params.userId,
      params.email,
      params.ipAddress.slice(0, 100),
      params.userAgent.slice(0, 512),
      params.success ? 1 : 0,
      params.failureReason ?? null,
      new Date().toISOString(),
    ]
  );
}

export function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  if (isHttps) {
    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  } else {
    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export function extractRawToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export async function resolveSessionUser(
  db: DbExecutor,
  rawToken: string
): Promise<{ user: AuthUser; tokenHash: string } | null> {
  const tokenHash = hashSessionToken(rawToken);
  const row = await db.queryOne<{
    id: string;
    name: string;
    email: string;
    phone: string;
    role: 'customer' | 'admin';
    status: 'active' | 'suspended' | 'deletion_requested';
    last_login_at: string | null;
    created_at: string;
    expires_at: string;
    revoked_at: string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.last_login_at, u.created_at, s.expires_at, s.revoked_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [tokenHash]
  );

  if (!row) return null;
  if (row.revoked_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;
  if (row.status === 'suspended') return null;

  return {
    tokenHash,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone || '',
      role: row.role,
      status: row.status,
      lastLoginAt: row.last_login_at,
      createdAt: row.created_at,
    },
  };
}

export function attachOptionalAuth(db: DbAdapter) {
  return async (req: AuthedRequest, _res: Response, next: NextFunction) => {
    req.db = db;
    if (req.path === '/health' || req.path === '/health/db' || req.path === '/ready') {
      next();
      return;
    }
    const rawToken = extractRawToken(req);
    if (rawToken) {
      try {
        const resolved = await resolveSessionUser(db, rawToken);
        if (resolved) {
          req.authUser = resolved.user;
          req.sessionTokenHash = resolved.tokenHash;
        }
      } catch {
        // Leave unauthenticated if DB is unavailable; protected routes will respond with proper DB error
      }
    }
    next();
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in to continue.',
      },
      requestId: req.requestId,
    });
    return;
  }
  if (req.authUser.status === 'suspended') {
    res.status(403).json({
      ok: false,
      error: {
        code: 'ACCOUNT_SUSPENDED',
        message: 'This account is currently suspended.',
      },
      requestId: req.requestId,
    });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      },
      requestId: req.requestId,
    });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({
      ok: false,
      error: {
        code: 'FORBIDDEN_ADMIN_ONLY',
        message: 'Admin privileges are required for this action.',
      },
      requestId: req.requestId,
    });
    return;
  }
  next();
}

export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  const xRequestedWith = req.headers['x-requested-with'];
  if (
    xRequestedWith === 'XMLHttpRequest' ||
    xRequestedWith === 'SMARTSHOP' ||
    xRequestedWith === 'SWAMI'
  ) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to deny
    }
  }
  if (!origin && !req.cookies?.[SESSION_COOKIE_NAME]) {
    next();
    return;
  }

  res.status(403).json({
    ok: false,
    error: {
      code: 'CSRF_CHECK_FAILED',
      message: 'Request origin check failed.',
    },
  });
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number, scope: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') {
      next();
      return;
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${scope}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and try again.',
        },
        requestId: req.requestId,
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

export async function recordAudit(
  db: DbExecutor,
  params: {
    actorId: string;
    actorEmail: string;
    action: string;
    resource: string;
    resourceId: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  const safeMeta: Record<string, unknown> = {};
  if (params.metadata) {
    for (const [k, v] of Object.entries(params.metadata)) {
      const lower = k.toLowerCase();
      if (lower.includes('password') || lower.includes('token') || lower.includes('secret')) {
        continue;
      }
      safeMeta[k] = v;
    }
  }
  await db.execute(
    `INSERT INTO audit_logs (id, actor_id, actor_email, action, resource, resource_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      params.actorId,
      params.actorEmail,
      params.action,
      params.resource,
      params.resourceId,
      JSON.stringify(safeMeta),
      new Date().toISOString(),
    ]
  );
}

export function requestIdMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const id = crypto.randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
