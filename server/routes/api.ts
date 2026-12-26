import crypto from 'crypto';
import express, { type NextFunction, type Response, type Router } from 'express';
import { z } from 'zod';
import {
  calculateCartTotals,
  calculateDiscountPercent,
  canCancelOrder,
  slugifyText,
  validatePasswordStrength,
} from '../../src/utils/commerce';
import type { DbAdapter, DbExecutor } from '../db';
import { renderProductSvg, uploadProductImage } from '../media';
import {
  attachOptionalAuth,
  clearSessionCookie,
  createSession,
  csrfOriginCheck,
  extractRawToken,
  hashPassword,
  rateLimit,
  recordAudit,
  recordLoginHistory,
  requireAdmin,
  requireAuth,
  revokeSession,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest,
} from '../security';

type AsyncRouteHandler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>;

function asyncHandler(fn: AsyncRouteHandler) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

function mapProductRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    sku: String(row.sku),
    description: String(row.description),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name || ''),
    categorySlug: String(row.category_slug || ''),
    brand: String(row.brand),
    images: parseJsonSafe<string[]>(row.images_json, []),
    price: Number(row.price),
    mrp: Number(row.mrp),
    discountPercent: Number(row.discount_percent),
    stock: Number(row.stock),
    highlights: parseJsonSafe<string[]>(row.highlights_json, []),
    specifications: parseJsonSafe<{ key: string; value: string }[]>(row.specifications_json, []),
    tags: parseJsonSafe<string[]>(row.tags_json, []),
    sellerName: String(row.seller_name),
    deliveryNote: String(row.delivery_note),
    ratingAvg: Number(row.rating_avg),
    ratingCount: Number(row.rating_count),
    popularityScore: Number(row.popularity_score),
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapOrderRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    userId: String(row.user_id),
    customerName: row.customer_name ? String(row.customer_name) : undefined,
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    addressSnapshot: parseJsonSafe(row.address_snapshot_json, {}),
    items: parseJsonSafe(row.items_snapshot_json, []),
    deliveryOption: String(row.delivery_option),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    taxAmount: Number(row.tax_amount),
    total: Number(row.total),
    status: String(row.status),
    statusHistory: parseJsonSafe(row.status_history_json, []),
    simulatedPaymentState: String(row.simulated_payment_state),
    notes: String(row.notes || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function recomputeProductRatings(db: DbExecutor, productId: string): Promise<void> {
  const stats = await db.queryOne<{ cnt: number; avg_rating: number }>(
    `SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg_rating
     FROM reviews
     WHERE product_id = ? AND moderation_status = 'approved'`,
    [productId]
  );

  await db.execute(`UPDATE products SET rating_avg = ?, rating_count = ? WHERE id = ?`, [
    Number((Number(stats?.avg_rating) || 0).toFixed(1)),
    Number(stats?.cnt || 0),
    productId,
  ]);
}

async function getHydratedCart(db: DbExecutor, userId: string) {
  const rows = await db.query<Record<string, unknown>>(
    `SELECT ci.quantity, p.id AS product_id, p.slug, p.title, p.brand, p.images_json,
            p.price, p.mrp, p.discount_percent, p.stock, p.is_active
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?
     ORDER BY ci.updated_at DESC`,
    [userId]
  );

  const items = rows.map((r) => {
    const images = parseJsonSafe<string[]>(r.images_json, []);
    return {
      productId: String(r.product_id),
      slug: String(r.slug),
      title: String(r.title),
      brand: String(r.brand),
      imageUrl: images[0] || `/api/v1/media/product/${String(r.slug)}.svg`,
      price: Number(r.price),
      mrp: Number(r.mrp),
      discountPercent: Number(r.discount_percent),
      stock: Number(r.stock),
      isActive: Boolean(r.is_active),
      quantity: Math.min(Number(r.quantity), Math.max(1, Number(r.stock))),
    };
  });

  const totals = calculateCartTotals(items);
  return { items, totals };
}

export function createApiRouter(db: DbAdapter): Router {
  const router = express.Router();

  router.use(attachOptionalAuth(db));
  router.use(csrfOriginCheck);

  // ---------------- HEALTH & CONNECTIVITY ----------------

  router.get(
    '/health',
    asyncHandler(async (req, res) => {
      try {
        const info = await db.ping();
        res.json({
          ok: true,
          data: {
            status: 'healthy',
            service: 'smartshop-api',
            database: {
              engine: 'mysql',
              status: 'connected',
              host: info.host,
              database: info.database,
              tablesFound: info.tablesFound,
              latencyMs: info.latencyMs,
            },
            timestamp: new Date().toISOString(),
          },
          requestId: req.requestId,
        });
      } catch {
        res.json({
          ok: true,
          data: {
            status: 'degraded',
            service: 'smartshop-api',
            database: {
              engine: 'mysql',
              status: 'disconnected',
              message: 'MySQL server not connected in current runtime.',
            },
            timestamp: new Date().toISOString(),
          },
          requestId: req.requestId,
        });
      }
    })
  );

  const dbHealthHandler = asyncHandler(async (req, res) => {
    try {
      const info = await db.ping();
      res.json({
        ok: true,
        data: {
          status: 'ready',
          database: 'mysql-connected',
          engine: 'mysql2/promise',
          host: info.host,
          databaseName: info.database,
          tablesFound: info.tablesFound,
          latencyMs: info.latencyMs,
          timestamp: new Date().toISOString(),
        },
        requestId: req.requestId,
      });
    } catch {
      res.status(503).json({
        ok: false,
        error: {
          code: 'DB_NOT_READY',
          message:
            'MySQL database connection failed. Ensure MySQL Server is running on localhost:3306, ecommerce_db exists, and .env credentials match.',
        },
        requestId: req.requestId,
      });
    }
  });

  router.get('/health/db', dbHealthHandler);
  router.get('/ready', dbHealthHandler);

  router.get('/docs', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'SWAMI Marketplace API',
        version: '1.0.0',
        description:
          'REST API under /api/v1 backed by MySQL (mysql2/promise) for SWAMI catalog, cart, simulated checkout, orders, login history, reviews, and admin console.',
      },
      paths: {
        '/api/v1/health': { get: { summary: 'API and MySQL status overview' } },
        '/api/v1/health/db': { get: { summary: 'MySQL database connectivity check (SELECT 1)' } },
        '/api/v1/ready': { get: { summary: 'Database readiness check' } },
        '/api/v1/auth/register': { post: { summary: 'Register customer account' } },
        '/api/v1/auth/login': { post: { summary: 'Login for customer or admin (logs login_history)' } },
        '/api/v1/auth/login-history': { get: { summary: 'View authenticated user login history' } },
        '/api/v1/auth/claim-admin': { post: { summary: 'One-time first-run admin setup' } },
        '/api/v1/auth/logout': { post: { summary: 'Revoke current session' } },
        '/api/v1/auth/me': { get: { summary: 'Get authenticated profile' } },
        '/api/v1/products': { get: { summary: 'Search, filter, sort, and paginate catalog' } },
        '/api/v1/products/suggestions': { get: { summary: 'Debounced search suggestions' } },
        '/api/v1/products/{slug}': { get: { summary: 'Product details by slug' } },
        '/api/v1/cart': { get: { summary: 'Get authenticated cart' } },
        '/api/v1/wishlist': { get: { summary: 'Get authenticated wishlist' } },
        '/api/v1/orders': { get: { summary: 'List user orders' }, post: { summary: 'Place simulated order' } },
        '/api/v1/admin/metrics': { get: { summary: 'Admin KPI metrics (Admin only)' } },
        '/api/v1/admin/products': { get: { summary: 'Admin product list' }, post: { summary: 'Create product' } },
      },
    });
  });

  // Deterministic SVG product studio fallback
  router.get('/media/product/:slug', renderProductSvg);

  // ---------------- AUTH ----------------

  router.get(
    '/auth/bootstrap-status',
    asyncHandler(async (req, res) => {
      const row = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`
      );
      const adminCount = Number(row?.cnt ?? 0);
      const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
      res.json({
        ok: true,
        data: {
          hasAdmin: adminCount > 0,
          canClaimInitialAdmin: adminCount === 0 && !envConfigured,
        },
        requestId: req.requestId,
      });
    })
  );

  const claimAdminSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(8).max(128),
  });

  router.post(
    '/auth/claim-admin',
    rateLimit(10, 15 * 60 * 1000, 'claim_admin'),
    asyncHandler(async (req, res) => {
      const parsed = claimAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Please provide valid name, email, and password.' },
          requestId: req.requestId,
        });
        return;
      }

      const strength = validatePasswordStrength(parsed.data.password);
      if (!strength.valid) {
        res.status(400).json({
          ok: false,
          error: { code: 'WEAK_PASSWORD', message: strength.reason },
          requestId: req.requestId,
        });
        return;
      }

      const envConfigured = Boolean(
        process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim()
      );
      if (envConfigured) {
        res.status(403).json({
          ok: false,
          error: {
            code: 'ADMIN_ALREADY_CONFIGURED',
            message: 'Admin credentials are managed by server environment variables.',
          },
          requestId: req.requestId,
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const now = new Date().toISOString();
      const adminId = crypto.randomUUID();
      const pwHash = hashPassword(parsed.data.password);

      try {
        const claimed = await db.withTransaction(async (tx) => {
          const countRow = await tx.queryOne<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`
          );
          if (Number(countRow?.cnt ?? 0) > 0) {
            return null;
          }
          const existingEmail = await tx.queryOne<{ id: string }>(
            `SELECT id FROM users WHERE email = ?`,
            [email]
          );
          if (existingEmail) {
            throw new Error('EMAIL_IN_USE');
          }
          await tx.execute(
            `INSERT INTO users (id, name, email, phone, password_hash, role, status, last_login_at, created_at, updated_at)
             VALUES (?, ?, ?, '', ?, 'admin', 'active', ?, ?, ?)`,
            [adminId, parsed.data.name, email, pwHash, now, now, now]
          );
          return {
            id: adminId,
            name: parsed.data.name,
            email,
            phone: '',
            role: 'admin' as const,
            status: 'active' as const,
            createdAt: now,
          };
        });

        if (!claimed) {
          res.status(409).json({
            ok: false,
            error: { code: 'ADMIN_ALREADY_CLAIMED', message: 'An admin account has already been claimed.' },
            requestId: req.requestId,
          });
          return;
        }

        await recordAudit(db, {
          actorId: claimed.id,
          actorEmail: claimed.email,
          action: 'ADMIN_INITIAL_CLAIM',
          resource: 'user',
          resourceId: claimed.id,
          metadata: { method: 'first_run_claim' },
        });

        await recordLoginHistory(db, {
          userId: claimed.id,
          email: claimed.email,
          ipAddress: req.ip || req.socket.remoteAddress || '',
          userAgent: String(req.headers['user-agent'] || ''),
          success: true,
        });

        const { rawToken } = await createSession(db, claimed.id);
        setSessionCookie(req, res, rawToken);

        res.status(201).json({
          ok: true,
          data: {
            user: claimed,
            token: rawToken,
            redirectTo: '/admin',
          },
          requestId: req.requestId,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'EMAIL_IN_USE') {
          res.status(409).json({
            ok: false,
            error: { code: 'EMAIL_EXISTS', message: 'That email is already registered as a customer account.' },
            requestId: req.requestId,
          });
          return;
        }
        throw err;
      }
    })
  );

  const registerSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Enter a valid email address').max(120),
    phone: z.string().trim().max(20).optional().default(''),
    password: z.string().min(8).max(128),
  });

  router.post(
    '/auth/register',
    rateLimit(20, 15 * 60 * 1000, 'register'),
    asyncHandler(async (req, res) => {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid registration fields.',
          },
          requestId: req.requestId,
        });
        return;
      }

      const strength = validatePasswordStrength(parsed.data.password);
      if (!strength.valid) {
        res.status(400).json({
          ok: false,
          error: { code: 'WEAK_PASSWORD', message: strength.reason },
          requestId: req.requestId,
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await db.queryOne<{ id: string }>(`SELECT id FROM users WHERE email = ?`, [email]);
      if (existing) {
        res.status(409).json({
          ok: false,
          error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
          requestId: req.requestId,
        });
        return;
      }

      const now = new Date().toISOString();
      const userId = crypto.randomUUID();
      const pwHash = hashPassword(parsed.data.password);

      const { rawToken } = await db.withTransaction(async (tx) => {
        // Always enforce role = 'customer' on self-registration
        await tx.execute(
          `INSERT INTO users (id, name, email, phone, password_hash, role, status, last_login_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'customer', 'active', ?, ?, ?)`,
          [userId, parsed.data.name, email, parsed.data.phone || '', pwHash, now, now, now]
        );

        await recordLoginHistory(tx, {
          userId,
          email,
          ipAddress: req.ip || req.socket.remoteAddress || '',
          userAgent: String(req.headers['user-agent'] || ''),
          success: true,
        });

        return createSession(tx, userId);
      });

      setSessionCookie(req, res, rawToken);

      res.status(201).json({
        ok: true,
        data: {
          user: {
            id: userId,
            name: parsed.data.name,
            email,
            phone: parsed.data.phone || '',
            role: 'customer',
            status: 'active',
            createdAt: now,
          },
          token: rawToken,
          redirectTo: '/account',
        },
        requestId: req.requestId,
      });
    })
  );

  const loginSchema = z.object({
    email: z.string().trim().email().max(120),
    password: z.string().min(1).max(128),
  });

  router.post(
    '/auth/login',
    rateLimit(25, 15 * 60 * 1000, 'login'),
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Valid email and password are required.' },
          requestId: req.requestId,
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const ipAddress = req.ip || req.socket.remoteAddress || '';
      const userAgent = String(req.headers['user-agent'] || '');

      const row = await db.queryOne<{
        id: string;
        name: string;
        email: string;
        phone: string;
        password_hash: string;
        role: 'customer' | 'admin';
        status: 'active' | 'suspended' | 'deletion_requested';
        created_at: string;
      }>(
        `SELECT id, name, email, phone, password_hash, role, status, created_at
         FROM users WHERE email = ?`,
        [email]
      );

      if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
        await recordLoginHistory(db, {
          userId: row?.id ?? null,
          email,
          ipAddress,
          userAgent,
          success: false,
          failureReason: 'INVALID_CREDENTIALS',
        });
        res.status(401).json({
          ok: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
          requestId: req.requestId,
        });
        return;
      }

      if (row.status === 'suspended') {
        await recordLoginHistory(db, {
          userId: row.id,
          email,
          ipAddress,
          userAgent,
          success: false,
          failureReason: 'ACCOUNT_SUSPENDED',
        });
        res.status(403).json({
          ok: false,
          error: { code: 'ACCOUNT_SUSPENDED', message: 'Your account has been suspended. Contact support.' },
          requestId: req.requestId,
        });
        return;
      }

      const now = new Date().toISOString();
      const { rawToken } = await db.withTransaction(async (tx) => {
        await tx.execute(`UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?`, [
          now,
          now,
          row.id,
        ]);
        await recordLoginHistory(tx, {
          userId: row.id,
          email: row.email,
          ipAddress,
          userAgent,
          success: true,
        });
        return createSession(tx, row.id);
      });

      setSessionCookie(req, res, rawToken);

      res.json({
        ok: true,
        data: {
          user: {
            id: row.id,
            name: row.name,
            email: row.email,
            phone: row.phone || '',
            role: row.role,
            status: row.status,
            lastLoginAt: now,
            createdAt: row.created_at,
          },
          token: rawToken,
          redirectTo: row.role === 'admin' ? '/admin' : '/account',
        },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/auth/login-history',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, email, ip_address, user_agent, success, failure_reason, logged_in_at
         FROM login_history
         WHERE user_id = ?
         ORDER BY logged_in_at DESC
         LIMIT 20`,
        [req.authUser!.id]
      );
      res.json({
        ok: true,
        data: {
          items: rows.map((r) => ({
            id: String(r.id),
            email: String(r.email),
            ipAddress: String(r.ip_address || ''),
            userAgent: String(r.user_agent || ''),
            success: Boolean(r.success),
            failureReason: r.failure_reason ? String(r.failure_reason) : null,
            loggedInAt: String(r.logged_in_at),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/auth/logout',
    asyncHandler(async (req, res) => {
      const rawToken = extractRawToken(req);
      if (rawToken) {
        await revokeSession(db, rawToken);
      }
      clearSessionCookie(req, res);
      res.json({ ok: true, data: { loggedOut: true }, requestId: req.requestId });
    })
  );

  router.get('/auth/me', (req: AuthedRequest, res) => {
    res.json({
      ok: true,
      data: { user: req.authUser || null },
      requestId: req.requestId,
    });
  });

  router.patch(
    '/auth/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        name: z.string().trim().min(2).max(80),
        phone: z.string().trim().max(20).optional().default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Please provide a valid name and phone.' },
          requestId: req.requestId,
        });
        return;
      }
      const now = new Date().toISOString();
      await db.execute(`UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?`, [
        parsed.data.name,
        parsed.data.phone,
        now,
        req.authUser!.id,
      ]);
      res.json({
        ok: true,
        data: {
          user: {
            ...req.authUser,
            name: parsed.data.name,
            phone: parsed.data.phone,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/auth/change-password',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8).max(128),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Current and new passwords are required.' },
          requestId: req.requestId,
        });
        return;
      }

      const strength = validatePasswordStrength(parsed.data.newPassword);
      if (!strength.valid) {
        res.status(400).json({
          ok: false,
          error: { code: 'WEAK_PASSWORD', message: strength.reason },
          requestId: req.requestId,
        });
        return;
      }

      const row = await db.queryOne<{ password_hash: string }>(
        `SELECT password_hash FROM users WHERE id = ?`,
        [req.authUser!.id]
      );

      if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect.' },
          requestId: req.requestId,
        });
        return;
      }

      await db.execute(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
        hashPassword(parsed.data.newPassword),
        new Date().toISOString(),
        req.authUser!.id,
      ]);
      res.json({ ok: true, data: { updated: true }, requestId: req.requestId });
    })
  );

  router.post(
    '/auth/forgot-password',
    rateLimit(10, 15 * 60 * 1000, 'forgot_password'),
    asyncHandler(async (req, res) => {
      const schema = z.object({ email: z.string().trim().email() });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' },
          requestId: req.requestId,
        });
        return;
      }

      const user = await db.queryOne<{ id: string }>(`SELECT id FROM users WHERE email = ?`, [
        parsed.data.email.toLowerCase(),
      ]);

      if (user) {
        const rawReset = crypto.randomBytes(24).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawReset).digest('hex');
        const now = new Date();
        const expires = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
        await db.execute(
          `INSERT INTO password_reset_requests (id, user_id, token_hash, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [crypto.randomUUID(), user.id, tokenHash, expires, now.toISOString()]
        );
      }

      res.json({
        ok: true,
        data: {
          message:
            'If an account exists for that email, a password reset request has been recorded (email dispatch is simulated in this environment).',
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/auth/delete-account',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.authUser!.role === 'admin') {
        const countRow = await db.queryOne<{ cnt: number }>(
          `SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND status = 'active'`
        );
        if (Number(countRow?.cnt ?? 0) <= 1) {
          res.status(400).json({
            ok: false,
            error: {
              code: 'LAST_ADMIN',
              message: 'Cannot request deletion for the only active admin account.',
            },
            requestId: req.requestId,
          });
          return;
        }
      }

      const now = new Date().toISOString();
      await db.withTransaction(async (tx) => {
        await tx.execute(`UPDATE users SET status = 'deletion_requested', updated_at = ? WHERE id = ?`, [
          now,
          req.authUser!.id,
        ]);
        await tx.execute(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [now, req.authUser!.id]);
        await recordAudit(tx, {
          actorId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: 'USER_DELETION_REQUESTED',
          resource: 'user',
          resourceId: req.authUser!.id,
        });
      });

      clearSessionCookie(req, res);
      res.json({ ok: true, data: { deletionRequested: true }, requestId: req.requestId });
    })
  );

  // ---------------- ADDRESSES ----------------

  const addressSchema = z.object({
    label: z.string().trim().min(1).max(30).default('Home'),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^[6-9]\d{9}$|^\d{10}$/, 'Enter a valid 10-digit Indian mobile number'),
    line1: z.string().trim().min(4).max(160),
    line2: z.string().trim().max(160).optional().default(''),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian PIN code'),
    isDefault: z.boolean().optional().default(false),
  });

  router.get(
    '/addresses',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC`,
        [req.authUser!.id]
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((r) => ({
            id: String(r.id),
            userId: String(r.user_id),
            label: String(r.label),
            fullName: String(r.full_name),
            phone: String(r.phone),
            line1: String(r.line1),
            line2: String(r.line2 || ''),
            city: String(r.city),
            state: String(r.state),
            pincode: String(r.pincode),
            isDefault: Boolean(r.is_default),
            createdAt: String(r.created_at),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/addresses',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = addressSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid address details.',
          },
          requestId: req.requestId,
        });
        return;
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const userId = req.authUser!.id;

      const shouldBeDefault = await db.withTransaction(async (tx) => {
        const countRow = await tx.queryOne<{ cnt: number }>(
          `SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?`,
          [userId]
        );
        const isDef = parsed.data.isDefault || Number(countRow?.cnt ?? 0) === 0;
        if (isDef) {
          await tx.execute(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`, [userId]);
        }
        await tx.execute(
          `INSERT INTO addresses (id, user_id, label, full_name, phone, line1, line2, city, state, pincode, is_default, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            userId,
            parsed.data.label,
            parsed.data.fullName,
            parsed.data.phone,
            parsed.data.line1,
            parsed.data.line2,
            parsed.data.city,
            parsed.data.state,
            parsed.data.pincode,
            isDef ? 1 : 0,
            now,
          ]
        );
        return isDef;
      });

      res.status(201).json({
        ok: true,
        data: {
          address: {
            id,
            userId,
            ...parsed.data,
            isDefault: shouldBeDefault,
            createdAt: now,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  router.delete(
    '/addresses/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const result = await db.execute(`DELETE FROM addresses WHERE id = ? AND user_id = ?`, [
        req.params.id,
        req.authUser!.id,
      ]);
      if (result.affectedRows === 0) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Address not found.' },
          requestId: req.requestId,
        });
        return;
      }
      res.json({ ok: true, data: { deleted: true }, requestId: req.requestId });
    })
  );

  // ---------------- CATEGORIES & BANNERS ----------------

  router.get(
    '/categories',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at,
                COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
         WHERE c.is_active = 1
         GROUP BY c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at
         ORDER BY c.sort_order ASC, c.name ASC`
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((c) => ({
            id: String(c.id),
            name: String(c.name),
            slug: String(c.slug),
            description: String(c.description),
            imageUrl: String(c.image_url),
            iconName: String(c.icon_name),
            sortOrder: Number(c.sort_order),
            isActive: Boolean(c.is_active),
            productCount: Number(c.product_count || 0),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/categories/:slug',
    asyncHandler(async (req, res) => {
      const row = await db.queryOne<Record<string, unknown>>(
        `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at,
                COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
         WHERE c.slug = ? AND c.is_active = 1
         GROUP BY c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at`,
        [req.params.slug]
      );

      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' },
          requestId: req.requestId,
        });
        return;
      }

      res.json({
        ok: true,
        data: {
          category: {
            id: String(row.id),
            name: String(row.name),
            slug: String(row.slug),
            description: String(row.description),
            imageUrl: String(row.image_url),
            iconName: String(row.icon_name),
            sortOrder: Number(row.sort_order),
            isActive: Boolean(row.is_active),
            productCount: Number(row.product_count || 0),
          },
        },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/banners',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC`
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((b) => ({
            id: String(b.id),
            title: String(b.title),
            subtitle: String(b.subtitle),
            ctaLabel: String(b.cta_label),
            placement: String(b.placement),
            imageUrl: String(b.image_url),
            targetRoute: String(b.target_route),
            sortOrder: Number(b.sort_order),
            isActive: Boolean(b.is_active),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  // ---------------- PRODUCTS & SEARCH ----------------

  router.get(
    '/products/suggestions',
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      if (q.length < 2) {
        res.json({ ok: true, data: { products: [], categories: [], brands: [] }, requestId: req.requestId });
        return;
      }
      const pattern = `%${q}%`;

      const products = await db.query<Record<string, unknown>>(
        `SELECT p.id, p.title, p.slug, p.brand, p.price, p.images_json, c.name AS category_name
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.is_active = 1 AND c.is_active = 1
           AND (p.title LIKE ? OR p.brand LIKE ? OR c.name LIKE ? OR p.tags_json LIKE ?)
         ORDER BY p.popularity_score DESC, p.id ASC
         LIMIT 6`,
        [pattern, pattern, pattern, pattern]
      );

      const categories = await db.query<{ name: string; slug: string }>(
        `SELECT name, slug FROM categories WHERE is_active = 1 AND name LIKE ? ORDER BY sort_order ASC LIMIT 3`,
        [pattern]
      );

      const brands = await db.query<{ brand: string }>(
        `SELECT DISTINCT p.brand FROM products p WHERE p.is_active = 1 AND p.brand LIKE ? ORDER BY p.brand ASC LIMIT 4`,
        [pattern]
      );

      res.json({
        ok: true,
        data: {
          products: products.map((p) => ({
            id: String(p.id),
            title: String(p.title),
            slug: String(p.slug),
            brand: String(p.brand),
            price: Number(p.price),
            categoryName: String(p.category_name),
            imageUrl: parseJsonSafe<string[]>(p.images_json, [])[0] || '',
          })),
          categories,
          brands: brands.map((b) => String(b.brand)),
        },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/products',
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      const category = String(req.query.category || '').trim();
      const brandParam = String(req.query.brand || '').trim();
      const minPriceRaw = req.query.minPrice ? Number(req.query.minPrice) : undefined;
      const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
      const minRatingRaw = req.query.minRating ? Number(req.query.minRating) : undefined;
      const inStock = req.query.inStock === 'true' || req.query.inStock === '1';
      const minDiscountRaw = req.query.minDiscount ? Number(req.query.minDiscount) : undefined;
      const featuredOnly = req.query.featured === 'true';
      const sort = String(req.query.sort || 'popularity');
      const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(60, Math.max(1, Number.parseInt(String(req.query.limit || '24'), 10) || 24));

      const whereClauses: string[] = ['p.is_active = 1', 'c.is_active = 1'];
      const params: (string | number)[] = [];

      if (q) {
        const pattern = `%${q}%`;
        whereClauses.push(
          '(p.title LIKE ? OR p.brand LIKE ? OR c.name LIKE ? OR p.description LIKE ? OR p.tags_json LIKE ? OR p.specifications_json LIKE ?)'
        );
        params.push(pattern, pattern, pattern, pattern, pattern, pattern);
      }

      if (category) {
        whereClauses.push('c.slug = ?');
        params.push(category);
      }

      if (brandParam) {
        const brands = brandParam
          .split(',')
          .map((b) => b.trim())
          .filter(Boolean);
        if (brands.length > 0) {
          whereClauses.push(`p.brand IN (${brands.map(() => '?').join(',')})`);
          params.push(...brands);
        }
      }

      if (minPriceRaw !== undefined && Number.isFinite(minPriceRaw) && minPriceRaw >= 0) {
        whereClauses.push('p.price >= ?');
        params.push(Math.floor(minPriceRaw));
      }

      if (maxPriceRaw !== undefined && Number.isFinite(maxPriceRaw) && maxPriceRaw >= 0) {
        whereClauses.push('p.price <= ?');
        params.push(Math.floor(maxPriceRaw));
      }

      if (minRatingRaw !== undefined && Number.isFinite(minRatingRaw) && minRatingRaw >= 1) {
        whereClauses.push('p.rating_avg >= ?');
        params.push(minRatingRaw);
      }

      if (inStock) {
        whereClauses.push('p.stock > 0');
      }

      if (minDiscountRaw !== undefined && Number.isFinite(minDiscountRaw) && minDiscountRaw > 0) {
        whereClauses.push('p.discount_percent >= ?');
        params.push(Math.floor(minDiscountRaw));
      }

      if (featuredOnly) {
        whereClauses.push('p.is_featured = 1');
      }

      const whereSql = whereClauses.join(' AND ');

      let orderSql = 'p.popularity_score DESC, p.id ASC';
      if (sort === 'price_asc') orderSql = 'p.price ASC, p.id ASC';
      else if (sort === 'price_desc') orderSql = 'p.price DESC, p.id ASC';
      else if (sort === 'rating') orderSql = 'p.rating_avg DESC, p.rating_count DESC, p.id ASC';
      else if (sort === 'newest') orderSql = 'p.created_at DESC, p.id ASC';

      const countRow = await db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${whereSql}`,
        params
      );

      const total = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const safeLimit = Math.max(1, Math.min(60, Math.trunc(limit)));
      const safeOffset = Math.max(0, Math.trunc((safePage - 1) * safeLimit));

      const rows = await db.query<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${whereSql}
         ORDER BY ${orderSql}
         LIMIT ${safeLimit} OFFSET ${safeOffset}`,
        params
      );

      const facetWhereClauses = ['p.is_active = 1', 'c.is_active = 1'];
      const facetParams: (string | number)[] = [];
      if (q) {
        const pattern = `%${q}%`;
        facetWhereClauses.push(
          '(p.title LIKE ? OR p.brand LIKE ? OR c.name LIKE ? OR p.description LIKE ? OR p.tags_json LIKE ?)'
        );
        facetParams.push(pattern, pattern, pattern, pattern, pattern);
      }
      if (category) {
        facetWhereClauses.push('c.slug = ?');
        facetParams.push(category);
      }
      const facetWhereSql = facetWhereClauses.join(' AND ');

      const brandFacets = await db.query<{ name: string; count: number }>(
        `SELECT p.brand AS name, COUNT(*) AS count
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${facetWhereSql}
         GROUP BY p.brand
         ORDER BY count DESC, p.brand ASC`,
        facetParams
      );

      const priceBounds = await db.queryOne<{ minPrice: number; maxPrice: number }>(
        `SELECT COALESCE(MIN(p.price), 0) AS minPrice, COALESCE(MAX(p.price), 0) AS maxPrice
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${facetWhereSql}`,
        facetParams
      );

      res.json({
        ok: true,
        data: {
          items: rows.map(mapProductRow),
          facets: {
            brands: brandFacets.map((b) => ({ name: String(b.name), count: Number(b.count) })),
            priceRange: {
              min: Number(priceBounds?.minPrice ?? 0),
              max: Number(priceBounds?.maxPrice ?? 0),
            },
          },
        },
        meta: {
          pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages,
            hasNext: safePage < totalPages,
            hasPrev: safePage > 1,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/products/:slug',
    asyncHandler(async (req, res) => {
      const row = await db.queryOne<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE (p.slug = ? OR p.id = ?) AND p.is_active = 1`,
        [req.params.slug, req.params.slug]
      );

      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const product = mapProductRow(row);
      const relatedRows = await db.query<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1
         ORDER BY p.popularity_score DESC, p.id ASC
         LIMIT 4`,
        [product.categoryId, product.id]
      );

      res.json({
        ok: true,
        data: {
          product,
          related: relatedRows.map(mapProductRow),
        },
        requestId: req.requestId,
      });
    })
  );

  // ---------------- REVIEWS ----------------

  router.get(
    '/products/:id/reviews',
    asyncHandler(async (req, res) => {
      const product = await db.queryOne<{ id: string; rating_avg: number; rating_count: number }>(
        `SELECT id, rating_avg, rating_count FROM products WHERE id = ? OR slug = ?`,
        [req.params.id, req.params.id]
      );

      if (!product) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const rows = await db.query<Record<string, unknown>>(
        `SELECT r.*, u.name AS user_name
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         WHERE r.product_id = ? AND r.moderation_status = 'approved'
         ORDER BY r.created_at DESC`,
        [product.id]
      );

      const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      for (const r of rows) {
        const rating = Number(r.rating);
        if (rating >= 1 && rating <= 5) breakdown[rating] = (breakdown[rating] || 0) + 1;
      }

      res.json({
        ok: true,
        data: {
          items: rows.map((r) => ({
            id: String(r.id),
            productId: String(r.product_id),
            userId: String(r.user_id),
            userName: String(r.user_name),
            rating: Number(r.rating),
            title: String(r.title),
            body: String(r.body),
            isVerifiedPurchase: Boolean(r.is_verified_purchase),
            moderationStatus: String(r.moderation_status),
            createdAt: String(r.created_at),
          })),
          summary: {
            ratingAvg: Number(product.rating_avg),
            ratingCount: Number(product.rating_count),
            breakdown,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/products/:id/reviews',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(3).max(120),
        body: z.string().trim().min(10).max(1000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Please complete your rating, title, and review.',
          },
          requestId: req.requestId,
        });
        return;
      }

      const product = await db.queryOne<{ id: string }>(
        `SELECT id FROM products WHERE (id = ? OR slug = ?) AND is_active = 1`,
        [req.params.id, req.params.id]
      );

      if (!product) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const existing = await db.queryOne<{ id: string }>(
        `SELECT id FROM reviews WHERE product_id = ? AND user_id = ?`,
        [product.id, req.authUser!.id]
      );
      if (existing) {
        res.status(409).json({
          ok: false,
          error: { code: 'DUPLICATE_REVIEW', message: 'You have already reviewed this product.' },
          requestId: req.requestId,
        });
        return;
      }

      const orders = await db.query<{ items_snapshot_json: string }>(
        `SELECT items_snapshot_json FROM orders WHERE user_id = ? AND status != 'cancelled'`,
        [req.authUser!.id]
      );
      const isVerified = orders.some((o) => {
        const items = parseJsonSafe<{ productId: string }[]>(o.items_snapshot_json, []);
        return items.some((it) => it.productId === product.id);
      });

      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      await db.withTransaction(async (tx) => {
        await tx.execute(
          `INSERT INTO reviews (id, product_id, user_id, rating, title, body, is_verified_purchase, moderation_status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?)`,
          [
            id,
            product.id,
            req.authUser!.id,
            parsed.data.rating,
            parsed.data.title,
            parsed.data.body,
            isVerified ? 1 : 0,
            now,
          ]
        );
        await recomputeProductRatings(tx, product.id);
      });

      res.status(201).json({
        ok: true,
        data: {
          review: {
            id,
            productId: product.id,
            userId: req.authUser!.id,
            userName: req.authUser!.name,
            rating: parsed.data.rating,
            title: parsed.data.title,
            body: parsed.data.body,
            isVerifiedPurchase: isVerified,
            moderationStatus: 'approved',
            createdAt: now,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  // ---------------- CART ----------------

  router.get(
    '/cart',
    requireAuth,
    asyncHandler(async (req, res) => {
      const cart = await getHydratedCart(db, req.authUser!.id);
      res.json({ ok: true, data: cart, requestId: req.requestId });
    })
  );

  router.post(
    '/cart/items',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid product or quantity.' },
          requestId: req.requestId,
        });
        return;
      }

      const product = await db.queryOne<{ id: string; stock: number; is_active: number }>(
        `SELECT id, stock, is_active FROM products WHERE id = ?`,
        [parsed.data.productId]
      );

      if (!product || !product.is_active) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product is unavailable.' },
          requestId: req.requestId,
        });
        return;
      }

      if (Number(product.stock) <= 0) {
        res.status(409).json({
          ok: false,
          error: { code: 'OUT_OF_STOCK', message: 'This item is currently out of stock.' },
          requestId: req.requestId,
        });
        return;
      }

      const existing = await db.queryOne<{ quantity: number }>(
        `SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?`,
        [req.authUser!.id, product.id]
      );

      const desiredQty = (Number(existing?.quantity) || 0) + parsed.data.quantity;
      const cappedQty = Math.min(desiredQty, Number(product.stock), 20);
      const now = new Date().toISOString();

      await db.execute(
        `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = VALUES(updated_at)`,
        [req.authUser!.id, product.id, cappedQty, now]
      );

      const cart = await getHydratedCart(db, req.authUser!.id);
      res.json({ ok: true, data: cart, requestId: req.requestId });
    })
  );

  router.patch(
    '/cart/items/:productId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({ quantity: z.number().int().min(0).max(20) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid quantity.' },
          requestId: req.requestId,
        });
        return;
      }

      if (parsed.data.quantity === 0) {
        await db.execute(`DELETE FROM cart_items WHERE user_id = ? AND product_id = ?`, [
          req.authUser!.id,
          req.params.productId,
        ]);
        res.json({ ok: true, data: await getHydratedCart(db, req.authUser!.id), requestId: req.requestId });
        return;
      }

      const product = await db.queryOne<{ stock: number; is_active: number }>(
        `SELECT stock, is_active FROM products WHERE id = ?`,
        [req.params.productId]
      );

      if (!product || !product.is_active || Number(product.stock) <= 0) {
        res.status(409).json({
          ok: false,
          error: { code: 'OUT_OF_STOCK', message: 'Requested product is out of stock.' },
          requestId: req.requestId,
        });
        return;
      }

      const cappedQty = Math.min(parsed.data.quantity, Number(product.stock));
      await db.execute(
        `UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?`,
        [cappedQty, new Date().toISOString(), req.authUser!.id, req.params.productId]
      );

      res.json({ ok: true, data: await getHydratedCart(db, req.authUser!.id), requestId: req.requestId });
    })
  );

  router.delete(
    '/cart/items/:productId',
    requireAuth,
    asyncHandler(async (req, res) => {
      await db.execute(`DELETE FROM cart_items WHERE user_id = ? AND product_id = ?`, [
        req.authUser!.id,
        req.params.productId,
      ]);
      res.json({ ok: true, data: await getHydratedCart(db, req.authUser!.id), requestId: req.requestId });
    })
  );

  router.post(
    '/cart/merge',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              quantity: z.number().int().min(1).max(20),
            })
          )
          .max(50),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid guest cart payload.' },
          requestId: req.requestId,
        });
        return;
      }

      const now = new Date().toISOString();
      await db.withTransaction(async (tx) => {
        for (const line of parsed.data.items) {
          const product = await tx.queryOne<{ id: string; stock: number; is_active: number }>(
            `SELECT id, stock, is_active FROM products WHERE id = ?`,
            [line.productId]
          );
          if (!product || !product.is_active || Number(product.stock) <= 0) continue;

          const existing = await tx.queryOne<{ quantity: number }>(
            `SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?`,
            [req.authUser!.id, product.id]
          );

          const mergedQty = Math.min((Number(existing?.quantity) || 0) + line.quantity, Number(product.stock), 20);
          await tx.execute(
            `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = VALUES(updated_at)`,
            [req.authUser!.id, product.id, mergedQty, now]
          );
        }
      });

      res.json({ ok: true, data: await getHydratedCart(db, req.authUser!.id), requestId: req.requestId });
    })
  );

  router.post(
    '/cart/hydrate',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              quantity: z.number().int().min(1).max(20),
            })
          )
          .max(50),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success || parsed.data.items.length === 0) {
        res.json({
          ok: true,
          data: { items: [], totals: calculateCartTotals([]) },
          requestId: req.requestId,
        });
        return;
      }

      const ids = parsed.data.items.map((i) => i.productId);
      const placeholders = ids.map(() => '?').join(',');
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, slug, title, brand, images_json, price, mrp, discount_percent, stock, is_active
         FROM products WHERE id IN (${placeholders})`,
        ids
      );

      const byId = new Map(rows.map((r) => [String(r.id), r]));
      const items = [];
      for (const line of parsed.data.items) {
        const r = byId.get(line.productId);
        if (!r || !r.is_active) continue;
        const images = parseJsonSafe<string[]>(r.images_json, []);
        items.push({
          productId: String(r.id),
          slug: String(r.slug),
          title: String(r.title),
          brand: String(r.brand),
          imageUrl: images[0] || `/api/v1/media/product/${String(r.slug)}.svg`,
          price: Number(r.price),
          mrp: Number(r.mrp),
          discountPercent: Number(r.discount_percent),
          stock: Number(r.stock),
          isActive: Boolean(r.is_active),
          quantity: Math.min(line.quantity, Math.max(1, Number(r.stock))),
        });
      }

      res.json({
        ok: true,
        data: { items, totals: calculateCartTotals(items) },
        requestId: req.requestId,
      });
    })
  );

  // ---------------- WISHLIST ----------------

  router.get(
    '/wishlist',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM wishlists w
         JOIN products p ON p.id = w.product_id
         JOIN categories c ON c.id = p.category_id
         WHERE w.user_id = ? AND p.is_active = 1
         ORDER BY w.created_at DESC`,
        [req.authUser!.id]
      );

      res.json({
        ok: true,
        data: { items: rows.map(mapProductRow) },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/wishlist/:productId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const product = await db.queryOne<{ id: string }>(
        `SELECT id FROM products WHERE id = ? AND is_active = 1`,
        [req.params.productId]
      );
      if (!product) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      await db.execute(
        `INSERT IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)`,
        [req.authUser!.id, req.params.productId, new Date().toISOString()]
      );

      res.json({ ok: true, data: { saved: true }, requestId: req.requestId });
    })
  );

  router.delete(
    '/wishlist/:productId',
    requireAuth,
    asyncHandler(async (req, res) => {
      await db.execute(`DELETE FROM wishlists WHERE user_id = ? AND product_id = ?`, [
        req.authUser!.id,
        req.params.productId,
      ]);
      res.json({ ok: true, data: { removed: true }, requestId: req.requestId });
    })
  );

  // ---------------- ORDERS (SIMULATED CHECKOUT WITH TRANSACTIONS) ----------------

  router.post(
    '/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schema = z.object({
        addressId: z.string().min(1),
        deliveryOption: z.enum(['standard_demo', 'express_demo']).default('standard_demo'),
        notes: z.string().trim().max(300).optional().default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Select a valid delivery address and shipping option.' },
          requestId: req.requestId,
        });
        return;
      }

      try {
        const createdOrder = await db.withTransaction(async (tx) => {
          const address = await tx.queryOne<Record<string, unknown>>(
            `SELECT * FROM addresses WHERE id = ? AND user_id = ?`,
            [parsed.data.addressId, req.authUser!.id]
          );

          if (!address) {
            throw Object.assign(new Error('Selected shipping address was not found.'), {
              status: 404,
              code: 'ADDRESS_NOT_FOUND',
            });
          }

          const cartRows = await tx.query<Record<string, unknown>>(
            `SELECT ci.quantity, p.*
             FROM cart_items ci
             JOIN products p ON p.id = ci.product_id
             WHERE ci.user_id = ?
             FOR UPDATE`,
            [req.authUser!.id]
          );

          if (cartRows.length === 0) {
            throw Object.assign(new Error('Your cart is empty.'), { status: 400, code: 'EMPTY_CART' });
          }

          const itemSnapshots = [];
          for (const r of cartRows) {
            const qty = Number(r.quantity);
            const stock = Number(r.stock);
            const isActive = Boolean(r.is_active);
            const title = String(r.title);
            if (!isActive || stock < qty) {
              throw Object.assign(new Error(`Insufficient stock for "${title}". Available: ${stock}.`), {
                status: 409,
                code: 'INSUFFICIENT_STOCK',
              });
            }

            const price = Number(r.price);
            const mrp = Number(r.mrp);
            const images = parseJsonSafe<string[]>(r.images_json, []);

            itemSnapshots.push({
              productId: String(r.id),
              slug: String(r.slug),
              sku: String(r.sku),
              title,
              brand: String(r.brand),
              imageUrl: images[0] || `/api/v1/media/product/${String(r.slug)}.svg`,
              unitPrice: price,
              unitMrp: mrp,
              quantity: qty,
              lineTotal: price * qty,
            });
          }

          const totals = calculateCartTotals(
            itemSnapshots.map((it) => ({
              price: it.unitPrice,
              mrp: it.unitMrp,
              quantity: it.quantity,
              isActive: true,
            })),
            parsed.data.deliveryOption
          );

          const now = new Date().toISOString();
          const orderId = crypto.randomUUID();
          const orderNumber = `SS-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;

          const addressSnapshot = {
            label: String(address.label),
            fullName: String(address.full_name),
            phone: String(address.phone),
            line1: String(address.line1),
            line2: String(address.line2 || ''),
            city: String(address.city),
            state: String(address.state),
            pincode: String(address.pincode),
          };

          const statusHistory = [
            {
              status: 'placed',
              note: 'Simulated demo order placed (no real payment processed)',
              timestamp: now,
            },
          ];

          for (const it of itemSnapshots) {
            const upd = await tx.execute(
              `UPDATE products SET stock = stock - ?, popularity_score = popularity_score + ?, updated_at = ?
               WHERE id = ? AND stock >= ?`,
              [it.quantity, it.quantity * 15, now, it.productId, it.quantity]
            );
            if (upd.affectedRows === 0) {
              throw Object.assign(new Error(`Stock conflict for "${it.title}".`), {
                status: 409,
                code: 'STOCK_CONFLICT',
              });
            }
          }

          await tx.execute(
            `INSERT INTO orders (
               id, order_number, user_id, address_snapshot_json, items_snapshot_json,
               delivery_option, subtotal, delivery_fee, tax_amount, total,
               status, status_history_json, simulated_payment_state, notes, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'placed', ?, 'demo_paid_simulation', ?, ?, ?)`,
            [
              orderId,
              orderNumber,
              req.authUser!.id,
              JSON.stringify(addressSnapshot),
              JSON.stringify(itemSnapshots),
              parsed.data.deliveryOption,
              totals.subtotal,
              totals.deliveryFee,
              totals.grandTotal,
              JSON.stringify(statusHistory),
              parsed.data.notes,
              now,
              now,
            ]
          );

          await tx.execute(`DELETE FROM cart_items WHERE user_id = ?`, [req.authUser!.id]);

          const row = await tx.queryOne<Record<string, unknown>>(`SELECT * FROM orders WHERE id = ?`, [
            orderId,
          ]);
          return mapOrderRow(row!);
        });

        res.status(201).json({
          ok: true,
          data: { order: createdOrder },
          requestId: req.requestId,
        });
      } catch (err: unknown) {
        const e = err as { status?: number; code?: string; message?: string };
        if (e.status) {
          res.status(e.status).json({
            ok: false,
            error: { code: e.code || 'ORDER_ERROR', message: e.message || 'Unable to place order.' },
            requestId: req.requestId,
          });
          return;
        }
        throw err;
      }
    })
  );

  router.get(
    '/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`,
        [req.authUser!.id]
      );
      res.json({
        ok: true,
        data: { items: rows.map(mapOrderRow) },
        requestId: req.requestId,
      });
    })
  );

  router.get(
    '/orders/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const row = await db.queryOne<Record<string, unknown>>(
        `SELECT * FROM orders WHERE (id = ? OR order_number = ?) AND user_id = ?`,
        [req.params.id, req.params.id, req.authUser!.id]
      );

      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' },
          requestId: req.requestId,
        });
        return;
      }

      res.json({ ok: true, data: { order: mapOrderRow(row) }, requestId: req.requestId });
    })
  );

  router.post(
    '/orders/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const row = await db.queryOne<Record<string, unknown>>(
        `SELECT * FROM orders WHERE id = ? AND user_id = ?`,
        [req.params.id, req.authUser!.id]
      );

      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const currentStatus = String(row.status);
      if (!canCancelOrder(currentStatus)) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'CANCELLATION_DISALLOWED',
            message: `Orders in "${currentStatus}" stage can no longer be cancelled.`,
          },
          requestId: req.requestId,
        });
        return;
      }

      const now = new Date().toISOString();
      const items = parseJsonSafe<{ productId: string; quantity: number }[]>(row.items_snapshot_json, []);
      const history = parseJsonSafe<Record<string, unknown>[]>(row.status_history_json, []);
      history.push({
        status: 'cancelled',
        note: 'Cancelled by customer',
        timestamp: now,
      });

      const updated = await db.withTransaction(async (tx) => {
        for (const it of items) {
          await tx.execute(`UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?`, [
            it.quantity,
            now,
            it.productId,
          ]);
        }
        await tx.execute(
          `UPDATE orders SET status = 'cancelled', status_history_json = ?, updated_at = ? WHERE id = ?`,
          [JSON.stringify(history), now, String(row.id)]
        );
        return tx.queryOne<Record<string, unknown>>(`SELECT * FROM orders WHERE id = ?`, [String(row.id)]);
      });

      res.json({ ok: true, data: { order: mapOrderRow(updated!) }, requestId: req.requestId });
    })
  );

  // ---------------- ADMIN API (PROTECTED) ----------------

  router.use('/admin', requireAuth, requireAdmin);

  router.get(
    '/admin/metrics',
    asyncHandler(async (req, res) => {
      const revRow = await db.queryOne<{ total_revenue: number; total_orders: number }>(
        `SELECT COALESCE(SUM(total), 0) AS total_revenue, COUNT(*) AS total_orders
         FROM orders WHERE status != 'cancelled'`
      );

      const activeProdRow = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1`
      );
      const lowStockRow = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1 AND stock > 0 AND stock <= 5`
      );
      const outOfStockRow = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1 AND stock = 0`
      );
      const customersRow = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'`
      );
      const pendingRevRow = await db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM reviews WHERE moderation_status = 'pending'`
      );

      const ordersByStatus = await db.query<{ status: string; count: number }>(
        `SELECT status, COUNT(*) AS count FROM orders GROUP BY status`
      );

      const orderRows = await db.query<{ items_snapshot_json: string }>(
        `SELECT items_snapshot_json FROM orders WHERE status != 'cancelled'`
      );

      const prodCatRows = await db.query<{ id: string; category_name: string }>(
        `SELECT p.id, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id`
      );
      const prodToCat = new Map(prodCatRows.map((r) => [r.id, r.category_name]));

      const catRevMap = new Map<string, { revenue: number; units: number }>();
      for (const o of orderRows) {
        const items = parseJsonSafe<{ productId: string; quantity: number; lineTotal: number }[]>(
          o.items_snapshot_json,
          []
        );
        for (const it of items) {
          const catName = prodToCat.get(it.productId) || 'Other';
          const cur = catRevMap.get(catName) || { revenue: 0, units: 0 };
          cur.revenue += it.lineTotal || 0;
          cur.units += it.quantity || 0;
          catRevMap.set(catName, cur);
        }
      }

      const recentOrdersRows = await db.query<Record<string, unknown>>(
        `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC
         LIMIT 8`
      );

      res.json({
        ok: true,
        data: {
          metrics: {
            totalRevenue: Number(revRow?.total_revenue ?? 0),
            totalOrders: Number(revRow?.total_orders ?? 0),
            activeProducts: Number(activeProdRow?.cnt ?? 0),
            lowStockProducts: Number(lowStockRow?.cnt ?? 0),
            outOfStockProducts: Number(outOfStockRow?.cnt ?? 0),
            totalCustomers: Number(customersRow?.cnt ?? 0),
            pendingReviews: Number(pendingRevRow?.cnt ?? 0),
            ordersByStatus: ordersByStatus.map((s) => ({ status: s.status, count: Number(s.count) })),
            revenueByCategory: Array.from(catRevMap.entries()).map(([categoryName, v]) => ({
              categoryName,
              revenue: v.revenue,
              units: v.units,
            })),
            recentOrders: recentOrdersRows.map(mapOrderRow),
          },
        },
        requestId: req.requestId,
      });
    })
  );

  // Admin Image Upload
  router.post('/admin/upload', (req: AuthedRequest, res) => {
    uploadProductImage.single('image')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({
          ok: false,
          error: { code: 'UPLOAD_ERROR', message: msg },
          requestId: req.requestId,
        });
        return;
      }
      if (!req.file) {
        res.status(400).json({
          ok: false,
          error: { code: 'NO_FILE', message: 'Please attach a JPEG, PNG, or WebP image.' },
          requestId: req.requestId,
        });
        return;
      }
      const url = `/uploads/${req.file.filename}`;
      void recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'MEDIA_UPLOADED',
        resource: 'upload',
        resourceId: req.file.filename,
        metadata: { size: req.file.size, mimetype: req.file.mimetype },
      });
      res.status(201).json({ ok: true, data: { url }, requestId: req.requestId });
    });
  });

  // Admin Products CRUD
  router.get(
    '/admin/products',
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      const status = String(req.query.status || 'all');
      const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '15'), 10) || 15));

      const where: string[] = ['1=1'];
      const params: (string | number)[] = [];

      if (q) {
        const pattern = `%${q}%`;
        where.push('(p.title LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)');
        params.push(pattern, pattern, pattern);
      }
      if (status === 'active') where.push('p.is_active = 1');
      else if (status === 'inactive') where.push('p.is_active = 0');
      else if (status === 'low_stock') where.push('p.is_active = 1 AND p.stock <= 5');

      const whereSql = where.join(' AND ');
      const totalRow = await db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`,
        params
      );
      const total = Number(totalRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
      const safeOffset = Math.max(0, Math.trunc((safePage - 1) * safeLimit));

      const rows = await db.query<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${whereSql}
         ORDER BY p.updated_at DESC, p.id ASC
         LIMIT ${safeLimit} OFFSET ${safeOffset}`,
        params
      );

      res.json({
        ok: true,
        data: { items: rows.map(mapProductRow) },
        meta: {
          pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages,
            hasNext: safePage < totalPages,
            hasPrev: safePage > 1,
          },
        },
        requestId: req.requestId,
      });
    })
  );

  const adminProductSchema = z.object({
    title: z.string().trim().min(3).max(140),
    sku: z.string().trim().min(3).max(40),
    description: z.string().trim().min(10).max(3000),
    categoryId: z.string().min(1),
    brand: z.string().trim().min(2).max(60),
    price: z.number().int().min(1).max(10000000),
    mrp: z.number().int().min(1).max(10000000),
    stock: z.number().int().min(0).max(100000),
    images: z.array(z.string().min(1)).max(8).optional(),
    highlights: z.array(z.string().trim().min(1)).max(10).optional().default([]),
    specifications: z
      .array(z.object({ key: z.string().trim().min(1), value: z.string().trim().min(1) }))
      .max(20)
      .optional()
      .default([]),
    sellerName: z.string().trim().min(2).max(80).optional().default('SWAMI Assured Retail'),
    isFeatured: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  });

  router.post(
    '/admin/products',
    asyncHandler(async (req, res) => {
      const parsed = adminProductSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid product payload.',
          },
          requestId: req.requestId,
        });
        return;
      }

      const data = parsed.data;
      if (data.mrp < data.price) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_PRICE', message: 'MRP must be greater than or equal to selling price.' },
          requestId: req.requestId,
        });
        return;
      }

      const cat = await db.queryOne<{ id: string; slug: string }>(
        `SELECT id, slug FROM categories WHERE id = ?`,
        [data.categoryId]
      );
      if (!cat) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_CATEGORY', message: 'Selected category does not exist.' },
          requestId: req.requestId,
        });
        return;
      }

      const dupSku = await db.queryOne<{ id: string }>(`SELECT id FROM products WHERE sku = ?`, [data.sku]);
      if (dupSku) {
        res.status(409).json({
          ok: false,
          error: { code: 'DUPLICATE_SKU', message: 'A product with this SKU already exists.' },
          requestId: req.requestId,
        });
        return;
      }

      const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
      const baseSlug = slugifyText(data.title) || id;
      const slug = `${baseSlug}-${id.slice(-4)}`;
      const now = new Date().toISOString();
      const discountPercent = calculateDiscountPercent(data.price, data.mrp);
      const defaultImg = `/api/v1/media/product/${slug}.svg?brand=${encodeURIComponent(data.brand)}&category=${encodeURIComponent(cat.slug)}&title=${encodeURIComponent(data.title.slice(0, 32))}`;
      const images = data.images && data.images.length > 0 ? data.images : [defaultImg];

      await db.execute(
        `INSERT INTO products (
           id, title, slug, sku, description, category_id, brand, images_json,
           price, mrp, discount_percent, stock, highlights_json, specifications_json, tags_json,
           seller_name, delivery_note, rating_avg, rating_count, popularity_score,
           is_featured, is_active, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Estimated 2–4 business days (configurable demo estimate)', 0, 0, 100, ?, ?, ?, ?)`,
        [
          id,
          data.title,
          slug,
          data.sku,
          data.description,
          data.categoryId,
          data.brand,
          JSON.stringify(images),
          data.price,
          data.mrp,
          discountPercent,
          data.stock,
          JSON.stringify(data.highlights),
          JSON.stringify(data.specifications),
          JSON.stringify([cat.slug, data.brand.toLowerCase()]),
          data.sellerName,
          data.isFeatured ? 1 : 0,
          data.isActive ? 1 : 0,
          now,
          now,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'PRODUCT_CREATED',
        resource: 'product',
        resourceId: id,
        metadata: { title: data.title, sku: data.sku, price: data.price },
      });

      const created = await db.queryOne<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
        [id]
      );

      res.status(201).json({
        ok: true,
        data: { product: mapProductRow(created!) },
        requestId: req.requestId,
      });
    })
  );

  router.patch(
    '/admin/products/:id',
    asyncHandler(async (req, res) => {
      const existing = await db.queryOne<Record<string, unknown>>(`SELECT * FROM products WHERE id = ?`, [
        req.params.id,
      ]);
      if (!existing) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const patchSchema = adminProductSchema.partial();
      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid update fields.' },
          requestId: req.requestId,
        });
        return;
      }

      const data = parsed.data;
      const price = data.price ?? Number(existing.price);
      const mrp = data.mrp ?? Number(existing.mrp);
      if (mrp < price) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_PRICE', message: 'MRP cannot be less than selling price.' },
          requestId: req.requestId,
        });
        return;
      }

      const now = new Date().toISOString();
      const discountPercent = calculateDiscountPercent(price, mrp);

      await db.execute(
        `UPDATE products SET
           title = ?, sku = ?, description = ?, category_id = ?, brand = ?,
           images_json = ?, price = ?, mrp = ?, discount_percent = ?, stock = ?,
           highlights_json = ?, specifications_json = ?, seller_name = ?,
           is_featured = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
        [
          data.title ?? String(existing.title),
          data.sku ?? String(existing.sku),
          data.description ?? String(existing.description),
          data.categoryId ?? String(existing.category_id),
          data.brand ?? String(existing.brand),
          data.images ? JSON.stringify(data.images) : String(existing.images_json),
          price,
          mrp,
          discountPercent,
          data.stock ?? Number(existing.stock),
          data.highlights ? JSON.stringify(data.highlights) : String(existing.highlights_json),
          data.specifications ? JSON.stringify(data.specifications) : String(existing.specifications_json),
          data.sellerName ?? String(existing.seller_name),
          data.isFeatured !== undefined ? (data.isFeatured ? 1 : 0) : Number(existing.is_featured),
          data.isActive !== undefined ? (data.isActive ? 1 : 0) : Number(existing.is_active),
          now,
          req.params.id,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'PRODUCT_UPDATED',
        resource: 'product',
        resourceId: req.params.id,
        metadata: { fields: Object.keys(data) },
      });

      const updated = await db.queryOne<Record<string, unknown>>(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
        [req.params.id]
      );

      res.json({ ok: true, data: { product: mapProductRow(updated!) }, requestId: req.requestId });
    })
  );

  router.delete(
    '/admin/products/:id',
    asyncHandler(async (req, res) => {
      const existing = await db.queryOne<{ id: string; title: string; is_active: number }>(
        `SELECT id, title, is_active FROM products WHERE id = ?`,
        [req.params.id]
      );
      if (!existing) {
        res.status(404).json({
          ok: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const mode = req.query.mode === 'hard' ? 'hard' : 'soft';
      if (mode === 'hard') {
        await db.execute(`DELETE FROM products WHERE id = ?`, [req.params.id]);
        await recordAudit(db, {
          actorId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: 'PRODUCT_DELETED',
          resource: 'product',
          resourceId: req.params.id,
          metadata: { title: existing.title },
        });
        res.json({ ok: true, data: { deleted: true, mode: 'hard' }, requestId: req.requestId });
        return;
      }

      await db.execute(`UPDATE products SET is_active = 0, updated_at = ? WHERE id = ?`, [
        new Date().toISOString(),
        req.params.id,
      ]);
      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'PRODUCT_DEACTIVATED',
        resource: 'product',
        resourceId: req.params.id,
        metadata: { title: existing.title },
      });
      res.json({ ok: true, data: { deleted: true, mode: 'soft' }, requestId: req.requestId });
    })
  );

  // Admin Categories
  router.get(
    '/admin/categories',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at,
                COUNT(p.id) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
         GROUP BY c.id, c.name, c.slug, c.description, c.image_url, c.icon_name, c.sort_order, c.is_active, c.created_at
         ORDER BY c.sort_order ASC`
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((c) => ({
            id: String(c.id),
            name: String(c.name),
            slug: String(c.slug),
            description: String(c.description),
            imageUrl: String(c.image_url),
            iconName: String(c.icon_name),
            sortOrder: Number(c.sort_order),
            isActive: Boolean(c.is_active),
            productCount: Number(c.product_count || 0),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/admin/categories',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        name: z.string().trim().min(2).max(60),
        description: z.string().trim().max(300).default(''),
        imageUrl: z.string().trim().min(1).default('/src/assets/images/cat_electronics_1797241345185.jpg'),
        iconName: z.string().trim().min(1).default('Package'),
        sortOrder: z.number().int().min(0).max(999).default(10),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid category payload.' },
          requestId: req.requestId,
        });
        return;
      }

      const slug = slugifyText(parsed.data.name);
      const existing = await db.queryOne<{ id: string }>(`SELECT id FROM categories WHERE slug = ?`, [slug]);
      if (existing) {
        res.status(409).json({
          ok: false,
          error: { code: 'CATEGORY_EXISTS', message: 'A category with this slug already exists.' },
          requestId: req.requestId,
        });
        return;
      }

      const id = `cat-${slug}`;
      const now = new Date().toISOString();
      await db.execute(
        `INSERT INTO categories (id, name, slug, description, image_url, icon_name, sort_order, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          id,
          parsed.data.name,
          slug,
          parsed.data.description,
          parsed.data.imageUrl,
          parsed.data.iconName,
          parsed.data.sortOrder,
          now,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'CATEGORY_CREATED',
        resource: 'category',
        resourceId: id,
        metadata: { name: parsed.data.name },
      });

      res.status(201).json({
        ok: true,
        data: { category: { id, slug, ...parsed.data, isActive: true, productCount: 0 } },
        requestId: req.requestId,
      });
    })
  );

  router.patch(
    '/admin/categories/:id',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        name: z.string().trim().min(2).max(60).optional(),
        description: z.string().trim().max(300).optional(),
        sortOrder: z.number().int().min(0).max(999).optional(),
        isActive: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid category update.' },
          requestId: req.requestId,
        });
        return;
      }
      const existing = await db.queryOne<Record<string, unknown>>(
        `SELECT * FROM categories WHERE id = ?`,
        [req.params.id]
      );
      if (!existing) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Category not found.' },
          requestId: req.requestId,
        });
        return;
      }

      await db.execute(
        `UPDATE categories SET name = ?, description = ?, sort_order = ?, is_active = ? WHERE id = ?`,
        [
          parsed.data.name ?? String(existing.name),
          parsed.data.description ?? String(existing.description),
          parsed.data.sortOrder ?? Number(existing.sort_order),
          parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : Number(existing.is_active),
          req.params.id,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'CATEGORY_UPDATED',
        resource: 'category',
        resourceId: req.params.id,
        metadata: parsed.data,
      });

      res.json({ ok: true, data: { updated: true }, requestId: req.requestId });
    })
  );

  // Admin Users
  router.get(
    '/admin/users',
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      const where = q ? `WHERE name LIKE ? OR email LIKE ?` : '';
      const params = q ? [`%${q}%`, `%${q}%`] : [];
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, name, email, phone, role, status, last_login_at, created_at
         FROM users ${where} ORDER BY created_at DESC LIMIT 100`,
        params
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((u) => ({
            id: String(u.id),
            name: String(u.name),
            email: String(u.email),
            phone: String(u.phone || ''),
            role: String(u.role),
            status: String(u.status),
            lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
            createdAt: String(u.created_at),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.patch(
    '/admin/users/:id',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        status: z.enum(['active', 'suspended']).optional(),
        role: z.enum(['customer', 'admin']).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid status or role.' },
          requestId: req.requestId,
        });
        return;
      }

      if (req.params.id === req.authUser!.id) {
        if (parsed.data.status === 'suspended' || parsed.data.role === 'customer') {
          res.status(400).json({
            ok: false,
            error: {
              code: 'SELF_LOCKOUT_PREVENTED',
              message: 'You cannot suspend or demote your own active admin account.',
            },
            requestId: req.requestId,
          });
          return;
        }
      }

      const target = await db.queryOne<{ id: string; email: string; role: string; status: string }>(
        `SELECT id, email, role, status FROM users WHERE id = ?`,
        [req.params.id]
      );

      if (!target) {
        res.status(404).json({
          ok: false,
          error: { code: 'USER_NOT_FOUND', message: 'User not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const nextRole = parsed.data.role ?? target.role;
      const nextStatus = parsed.data.status ?? target.status;
      const now = new Date().toISOString();

      await db.withTransaction(async (tx) => {
        await tx.execute(`UPDATE users SET role = ?, status = ?, updated_at = ? WHERE id = ?`, [
          nextRole,
          nextStatus,
          now,
          target.id,
        ]);
        if (nextStatus === 'suspended') {
          await tx.execute(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [now, target.id]);
        }
        await recordAudit(tx, {
          actorId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: 'USER_UPDATED',
          resource: 'user',
          resourceId: target.id,
          metadata: { targetEmail: target.email, nextRole, nextStatus },
        });
      });

      res.json({ ok: true, data: { updated: true }, requestId: req.requestId });
    })
  );

  // Admin Orders
  router.get(
    '/admin/orders',
    asyncHandler(async (req, res) => {
      const status = String(req.query.status || 'all');
      const q = String(req.query.q || '').trim();
      const where: string[] = ['1=1'];
      const params: string[] = [];
      if (status !== 'all') {
        where.push('o.status = ?');
        params.push(status);
      }
      if (q) {
        where.push('(o.order_number LIKE ? OR u.email LIKE ? OR u.name LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }

      const rows = await db.query<Record<string, unknown>>(
        `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o JOIN users u ON u.id = o.user_id
         WHERE ${where.join(' AND ')}
         ORDER BY o.created_at DESC LIMIT 100`,
        params
      );

      res.json({ ok: true, data: { items: rows.map(mapOrderRow) }, requestId: req.requestId });
    })
  );

  router.patch(
    '/admin/orders/:id/status',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        status: z.enum(['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']),
        note: z.string().trim().max(200).optional().default('Updated by admin'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid order status.' },
          requestId: req.requestId,
        });
        return;
      }

      const row = await db.queryOne<Record<string, unknown>>(`SELECT * FROM orders WHERE id = ?`, [
        req.params.id,
      ]);
      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const prevStatus = String(row.status);
      const now = new Date().toISOString();
      const history = parseJsonSafe<Record<string, unknown>[]>(row.status_history_json, []);
      history.push({
        status: parsed.data.status,
        note: parsed.data.note,
        timestamp: now,
        actorName: req.authUser!.name,
      });

      await db.withTransaction(async (tx) => {
        if (parsed.data.status === 'cancelled' && prevStatus !== 'cancelled') {
          const items = parseJsonSafe<{ productId: string; quantity: number }[]>(row.items_snapshot_json, []);
          for (const it of items) {
            await tx.execute(`UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?`, [
              it.quantity,
              now,
              it.productId,
            ]);
          }
        }
        await tx.execute(
          `UPDATE orders SET status = ?, status_history_json = ?, updated_at = ? WHERE id = ?`,
          [parsed.data.status, JSON.stringify(history), now, req.params.id]
        );
        await recordAudit(tx, {
          actorId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: 'ORDER_STATUS_UPDATED',
          resource: 'order',
          resourceId: req.params.id,
          metadata: { orderNumber: row.order_number, from: prevStatus, to: parsed.data.status },
        });
      });

      const updated = await db.queryOne<Record<string, unknown>>(
        `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`,
        [req.params.id]
      );

      res.json({ ok: true, data: { order: mapOrderRow(updated!) }, requestId: req.requestId });
    })
  );

  // Admin Reviews Moderation
  router.get(
    '/admin/reviews',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT r.*, u.name AS user_name, u.email AS user_email, p.title AS product_title, p.slug AS product_slug
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         JOIN products p ON p.id = r.product_id
         ORDER BY r.created_at DESC LIMIT 100`
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((r) => ({
            id: String(r.id),
            productId: String(r.product_id),
            productTitle: String(r.product_title),
            productSlug: String(r.product_slug),
            userName: String(r.user_name),
            userEmail: String(r.user_email),
            rating: Number(r.rating),
            title: String(r.title),
            body: String(r.body),
            isVerifiedPurchase: Boolean(r.is_verified_purchase),
            moderationStatus: String(r.moderation_status),
            createdAt: String(r.created_at),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.patch(
    '/admin/reviews/:id',
    asyncHandler(async (req, res) => {
      const schema = z.object({ moderationStatus: z.enum(['approved', 'pending', 'hidden']) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid moderation status.' },
          requestId: req.requestId,
        });
        return;
      }

      const row = await db.queryOne<{ id: string; product_id: string }>(
        `SELECT id, product_id FROM reviews WHERE id = ?`,
        [req.params.id]
      );
      if (!row) {
        res.status(404).json({
          ok: false,
          error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found.' },
          requestId: req.requestId,
        });
        return;
      }

      await db.withTransaction(async (tx) => {
        await tx.execute(`UPDATE reviews SET moderation_status = ? WHERE id = ?`, [
          parsed.data.moderationStatus,
          row.id,
        ]);
        await recomputeProductRatings(tx, row.product_id);
        await recordAudit(tx, {
          actorId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: 'REVIEW_MODERATED',
          resource: 'review',
          resourceId: row.id,
          metadata: { moderationStatus: parsed.data.moderationStatus },
        });
      });

      res.json({ ok: true, data: { updated: true }, requestId: req.requestId });
    })
  );

  // Admin Banners
  router.get(
    '/admin/banners',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM banners ORDER BY sort_order ASC`
      );
      res.json({
        ok: true,
        data: {
          items: rows.map((b) => ({
            id: String(b.id),
            title: String(b.title),
            subtitle: String(b.subtitle),
            ctaLabel: String(b.cta_label),
            placement: String(b.placement),
            imageUrl: String(b.image_url),
            targetRoute: String(b.target_route),
            sortOrder: Number(b.sort_order),
            isActive: Boolean(b.is_active),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  router.post(
    '/admin/banners',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        title: z.string().trim().min(3).max(120),
        subtitle: z.string().trim().min(3).max(240),
        ctaLabel: z.string().trim().min(2).max(40),
        placement: z.enum(['hero', 'strip']).default('hero'),
        imageUrl: z.string().trim().min(1),
        targetRoute: z.string().trim().min(1).default('/products'),
        sortOrder: z.number().int().min(0).max(99).default(1),
        isActive: z.boolean().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid banner payload.' },
          requestId: req.requestId,
        });
        return;
      }
      const id = `ban-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();
      await db.execute(
        `INSERT INTO banners (id, title, subtitle, cta_label, placement, image_url, target_route, sort_order, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          parsed.data.title,
          parsed.data.subtitle,
          parsed.data.ctaLabel,
          parsed.data.placement,
          parsed.data.imageUrl,
          parsed.data.targetRoute,
          parsed.data.sortOrder,
          parsed.data.isActive ? 1 : 0,
          now,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'BANNER_CREATED',
        resource: 'banner',
        resourceId: id,
        metadata: { title: parsed.data.title },
      });

      res.status(201).json({ ok: true, data: { id, ...parsed.data }, requestId: req.requestId });
    })
  );

  router.patch(
    '/admin/banners/:id',
    asyncHandler(async (req, res) => {
      const existing = await db.queryOne<Record<string, unknown>>(`SELECT * FROM banners WHERE id = ?`, [
        req.params.id,
      ]);
      if (!existing) {
        res.status(404).json({
          ok: false,
          error: { code: 'BANNER_NOT_FOUND', message: 'Banner not found.' },
          requestId: req.requestId,
        });
        return;
      }

      const schema = z.object({
        title: z.string().trim().min(3).max(120).optional(),
        subtitle: z.string().trim().min(3).max(240).optional(),
        ctaLabel: z.string().trim().min(2).max(40).optional(),
        targetRoute: z.string().trim().min(1).optional(),
        isActive: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid banner update.' },
          requestId: req.requestId,
        });
        return;
      }

      await db.execute(
        `UPDATE banners SET title = ?, subtitle = ?, cta_label = ?, target_route = ?, is_active = ? WHERE id = ?`,
        [
          parsed.data.title ?? String(existing.title),
          parsed.data.subtitle ?? String(existing.subtitle),
          parsed.data.ctaLabel ?? String(existing.cta_label),
          parsed.data.targetRoute ?? String(existing.target_route),
          parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : Number(existing.is_active),
          req.params.id,
        ]
      );

      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'BANNER_UPDATED',
        resource: 'banner',
        resourceId: req.params.id,
        metadata: parsed.data,
      });

      res.json({ ok: true, data: { updated: true }, requestId: req.requestId });
    })
  );

  router.delete(
    '/admin/banners/:id',
    asyncHandler(async (req, res) => {
      await db.execute(`DELETE FROM banners WHERE id = ?`, [req.params.id]);
      await recordAudit(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'BANNER_DELETED',
        resource: 'banner',
        resourceId: req.params.id,
      });
      res.json({ ok: true, data: { deleted: true }, requestId: req.requestId });
    })
  );

  // Admin Audit Logs
  router.get(
    '/admin/audit-logs',
    asyncHandler(async (req, res) => {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 120`
      );

      res.json({
        ok: true,
        data: {
          items: rows.map((l) => ({
            id: String(l.id),
            actorId: String(l.actor_id),
            actorEmail: String(l.actor_email),
            action: String(l.action),
            resource: String(l.resource),
            resourceId: String(l.resource_id),
            metadata: parseJsonSafe<Record<string, unknown>>(l.metadata_json, {}),
            createdAt: String(l.created_at),
          })),
        },
        requestId: req.requestId,
      });
    })
  );

  return router;
}
