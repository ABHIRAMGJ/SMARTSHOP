import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { createApp } from './server/app';
import { getDb, isDatabaseConnectionError } from './server/db';
import { createInMemoryDbAdapter } from './server/preview-db';
import { seedCatalogAndDemoData } from './server/seed';

function hasConfiguredMysqlPassword(): boolean {
  const pw = process.env.DB_PASSWORD?.trim();
  return Boolean(pw && pw !== 'YOUR_PASSWORD');
}

function isAiStudioPreviewEnvironment(): boolean {
  if (process.env.CONTROL_PLANE_PORT || process.env.NGINX_PORT) {
    return true;
  }
  const appUrl = (process.env.APP_URL || '').trim();
  return /\.run\.app(?::\d+)?$/i.test(appUrl);
}

async function resolveRuntimeDatabase() {
  const mysqlDb = getDb();

  try {
    const info = await mysqlDb.ping();
    console.log(
      JSON.stringify({
        event: 'mysql_connected',
        host: info.host,
        database: info.database,
        tablesFound: info.tablesFound,
        latencyMs: info.latencyMs,
      })
    );
    if (info.tablesFound > 0) {
      const seeded = await seedCatalogAndDemoData(mysqlDb);
      console.log(JSON.stringify({ event: 'mysql_seed_check', ...seeded }));
    } else {
      console.warn(
        JSON.stringify({
          event: 'mysql_schema_missing',
          message: 'Database connected but no tables found. Execute schema.sql in MySQL Workbench.',
        })
      );
    }
    return mysqlDb;
  } catch (err) {
    const errCode = (err as { code?: string })?.code || 'ECONNREFUSED';

    // In AI Studio cloud preview (where no local mysqld daemon runs on localhost:3306)
    // or when DB_PASSWORD is not configured yet, serve the seeded preview catalog so
    // the storefront renders cleanly while /api/v1/health/db still checks real MySQL.
    if ((!hasConfiguredMysqlPassword() || isAiStudioPreviewEnvironment()) && isDatabaseConnectionError(err)) {
      console.log(
        JSON.stringify({
          event: 'preview_catalog_mode',
          reason: errCode,
          message:
            'MySQL daemon is not reachable in this cloud preview; serving seeded preview catalog. Local export with running MySQL connects directly to MySQL.',
        })
      );
      const previewDb = createInMemoryDbAdapter({
        onPing: () => mysqlDb.ping(),
      });
      await seedCatalogAndDemoData(previewDb);
      return previewDb;
    }

    console.warn(
      JSON.stringify({
        event: 'mysql_connection_failed',
        code: errCode,
        message: 'Check MySQL Server on DB_HOST:DB_PORT, ecommerce_db schema, and .env credentials.',
      })
    );
    return mysqlDb;
  }
}

async function startServer() {
  const db = await resolveRuntimeDatabase();
  const { app } = createApp(db);
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Endpoint not found.' },
        });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        event: 'server_started',
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      })
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start SMARTSHOP server:', err);
  process.exit(1);
});
