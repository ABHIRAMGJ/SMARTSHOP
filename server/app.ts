import express, { type NextFunction, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { evaluateCorsOrigin, extractFirstHost, parseAllowedOrigins } from './cors';
import { getDb, isDatabaseConnectionError, type DbAdapter } from './db';
import { UPLOADS_DIR } from './media';
import { createApiRouter } from './routes/api';
import { requestIdMiddleware, type AuthedRequest } from './security';

export function createApp(customDb?: DbAdapter) {
  const db = customDb || getDb();

  const app = express();
  app.set('trust proxy', 1);

  app.use(requestIdMiddleware);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = parseAllowedOrigins({
    rawCorsOrigins: process.env.CORS_ORIGINS,
    appUrl: process.env.APP_URL,
    port: process.env.PORT || 3000,
  });

  app.use((req: AuthedRequest, res: Response, next: NextFunction) => {
    const requestHost = extractFirstHost(req.headers['x-forwarded-host'] || req.headers.host);
    const evaluation = evaluateCorsOrigin({
      origin: req.headers.origin,
      requestHost,
      allowedOrigins,
    });

    if (!evaluation.allowed) {
      res.status(403).json({
        ok: false,
        error: {
          code: 'CORS_ORIGIN_DENIED',
          message: 'Origin not allowed by CORS policy.',
        },
        requestId: req.requestId,
      });
      return;
    }

    cors({
      origin: evaluation.normalizedOrigin || false,
      credentials: true,
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })(req, res, next);
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', fallthrough: false }));

  app.use('/api/v1', (req: AuthedRequest, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test') {
        const ms = Date.now() - start;
        console.log(
          JSON.stringify({
            level: res.statusCode >= 500 ? 'error' : 'info',
            requestId: req.requestId,
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            durationMs: ms,
          })
        );
      }
    });
    next();
  });

  app.use('/api/v1', createApiRouter(db));

  app.use((err: unknown, req: AuthedRequest, res: Response, _next: NextFunction) => {
    if (isDatabaseConnectionError(err)) {
      console.error(
        JSON.stringify({
          level: 'error',
          requestId: req.requestId,
          code: (err as { code?: string }).code || 'DB_UNAVAILABLE',
          message: 'MySQL database error on request',
        })
      );
      res.status(503).json({
        ok: false,
        error: {
          code: 'DB_UNAVAILABLE',
          message:
            'MySQL database is unavailable. Check localhost:3306, ecommerce_db schema, and .env credentials.',
        },
        requestId: req.requestId,
      });
      return;
    }

    console.error(
      JSON.stringify({
        level: 'error',
        requestId: req.requestId,
        message: err instanceof Error ? err.message : 'Unexpected server error',
      })
    );
    res.status(500).json({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again.',
      },
      requestId: req.requestId,
    });
  });

  return { app, db };
}
