process.env.NODE_ENV = 'test';

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from './app';
import { evaluateCorsOrigin, parseAllowedOrigins } from './cors';
import { getMysqlConfig, isDatabaseConnectionError, type DbAdapter } from './db';
import { createInMemoryDbAdapter } from './preview-db';
import { seedCatalogAndDemoData } from './seed';

async function startTestServer(customDb?: DbAdapter) {
  const db = customDb || createInMemoryDbAdapter();
  if (!customDb) {
    await seedCatalogAndDemoData(db);
  }
  const { app } = createApp(db);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
  return {
    baseUrl,
    db,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('schema.sql and seed.sql define all 13 MySQL tables and 151 seeded products with .jpg photos', () => {
  const schemaPath = path.resolve(process.cwd(), 'schema.sql');
  const seedPath = path.resolve(process.cwd(), 'seed.sql');
  const envExamplePath = path.resolve(process.cwd(), '.env.example');

  assert.equal(fs.existsSync(schemaPath), true);
  assert.equal(fs.existsSync(seedPath), true);
  assert.equal(fs.existsSync(envExamplePath), true);

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  for (const tableName of [
    'users',
    'sessions',
    'login_history',
    'password_reset_requests',
    'addresses',
    'categories',
    'products',
    'cart_items',
    'wishlists',
    'orders',
    'reviews',
    'banners',
    'audit_logs',
  ]) {
    assert.ok(schemaSql.includes(`CREATE TABLE IF NOT EXISTS \`${tableName}\``), `Missing table ${tableName} in schema.sql`);
  }
  assert.ok(schemaSql.includes('FOREIGN KEY'));
  assert.ok(schemaSql.includes('PRIMARY KEY'));

  const seedSql = fs.readFileSync(seedPath, 'utf8');
  const productInserts = seedSql.match(/INSERT IGNORE INTO `products`/g) || [];
  assert.equal(productInserts.length, 151);

  const envExample = fs.readFileSync(envExamplePath, 'utf8');
  for (const key of ['DB_HOST=localhost', 'DB_PORT=3306', 'DB_USER=ecommerce_app', 'DB_NAME=ecommerce_db', 'PORT=5000']) {
    assert.ok(envExample.includes(key), `Missing ${key} in .env.example`);
  }
});

test('MySQL config parsing and health-check API handle connected and offline states cleanly', async () => {
  const cfg = getMysqlConfig();
  assert.equal(cfg.host, 'localhost');
  assert.equal(cfg.port, 3306);
  assert.equal(cfg.user, 'ecommerce_app');
  assert.equal(cfg.database, 'ecommerce_db');

  const connectedSrv = await startTestServer();
  try {
    const res = await fetch(`${connectedSrv.baseUrl}/health/db`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.data.database, 'mysql-connected');
    assert.equal(body.data.tablesFound, 13);
  } finally {
    await connectedSrv.close();
  }

  const offlineErr = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), { code: 'ECONNREFUSED' });
  assert.equal(isDatabaseConnectionError(offlineErr), true);

  const offlineDb: DbAdapter = {
    async query() {
      throw offlineErr;
    },
    async queryOne() {
      throw offlineErr;
    },
    async execute() {
      throw offlineErr;
    },
    async withTransaction() {
      throw offlineErr;
    },
    async ping() {
      throw offlineErr;
    },
    async close() {
      return;
    },
  };

  const offlineSrv = await startTestServer(offlineDb);
  try {
    const healthDb = await fetch(`${offlineSrv.baseUrl}/health/db`);
    assert.equal(healthDb.status, 503);
    const prodRes = await fetch(`${offlineSrv.baseUrl}/products`);
    assert.equal(prodRes.status, 503);
    const prodBody = await prodRes.json();
    assert.equal(prodBody.error.code, 'DB_UNAVAILABLE');
  } finally {
    await offlineSrv.close();
  }
});

test('Catalog seeding, categories, banners, search, filters, and non-overlapping pagination', async () => {
  const srv = await startTestServer();
  try {
    const catRes = await fetch(`${srv.baseUrl}/categories`);
    const catBody = await catRes.json();
    assert.equal(catRes.status, 200);
    assert.equal(catBody.data.items.length, 8);

    const banRes = await fetch(`${srv.baseUrl}/banners`);
    const banBody = await banRes.json();
    assert.equal(banRes.status, 200);
    assert.equal(banBody.data.items.length, 3);

    const res1 = await fetch(`${srv.baseUrl}/products?page=1&limit=20&sort=price_asc`);
    const body1 = await res1.json();
    assert.equal(res1.status, 200);
    assert.equal(body1.ok, true);
    assert.ok(body1.meta.pagination.total >= 120);
    assert.equal(body1.data.items.length, 20);

    const res2 = await fetch(`${srv.baseUrl}/products?page=2&limit=20&sort=price_asc`);
    const body2 = await res2.json();
    const ids1 = new Set(body1.data.items.map((p: { id: string }) => p.id));
    for (const p of body2.data.items) {
      assert.equal(ids1.has(p.id), false);
    }

    const searchRes = await fetch(`${srv.baseUrl}/products?q=Headphones&inStock=true`);
    const searchBody = await searchRes.json();
    assert.ok(searchBody.data.items.length > 0);
    for (const p of searchBody.data.items) {
      assert.ok(p.stock > 0);
      assert.equal(p.images[0].endsWith('.jpg'), true);
    }
  } finally {
    await srv.close();
  }
});

test('Auth, login history, wishlist, privilege escalation protection, IDOR guard, and simulated order flow', async () => {
  const srv = await startTestServer();
  try {
    const regRes = await fetch(`${srv.baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Nair',
        email: 'priya.nair@example.in',
        password: 'SecureShop2026',
        role: 'admin',
      }),
    });
    const regBody = await regRes.json();
    assert.equal(regRes.status, 201);
    assert.equal(regBody.data.user.role, 'customer');

    const badLogin = await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'priya.nair@example.in', password: 'WrongPassword!' }),
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'priya.nair@example.in', password: 'SecureShop2026' }),
    });
    assert.equal(okLogin.status, 200);
    const loginBody = await okLogin.json();
    const customerToken = loginBody.data.token;

    const historyRes = await fetch(`${srv.baseUrl}/auth/login-history`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const historyBody = await historyRes.json();
    assert.equal(historyRes.status, 200);
    assert.ok(historyBody.data.items.length >= 2);
    assert.equal(historyBody.data.items.some((h: { success: boolean }) => h.success === false), true);
    assert.equal(historyBody.data.items.some((h: { success: boolean }) => h.success === true), true);

    const blockedRes = await fetch(`${srv.baseUrl}/admin/metrics`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(blockedRes.status, 403);

    const addrRes = await fetch(`${srv.baseUrl}/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        label: 'Home',
        fullName: 'Priya Nair',
        phone: '9876501234',
        line1: '18 MG Road',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682016',
      }),
    });
    const addrBody = await addrRes.json();
    assert.equal(addrRes.status, 201);
    const addressId = addrBody.data.address.id;

    const catRes = await fetch(`${srv.baseUrl}/products?inStock=true&limit=1`);
    const catBody = await catRes.json();
    const prod = catBody.data.items[0];
    const initialStock = prod.stock;

    // Wishlist save & fetch
    const wishAdd = await fetch(`${srv.baseUrl}/wishlist/${prod.id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(wishAdd.status, 200);
    const wishList = await fetch(`${srv.baseUrl}/wishlist`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const wishBody = await wishList.json();
    assert.equal(wishBody.data.items.some((w: { id: string }) => w.id === prod.id), true);

    const cartRes = await fetch(`${srv.baseUrl}/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ productId: prod.id, quantity: 2 }),
    });
    assert.equal(cartRes.status, 200);

    const orderRes = await fetch(`${srv.baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ addressId, deliveryOption: 'standard_demo' }),
    });
    const orderBody = await orderRes.json();
    assert.equal(orderRes.status, 201);
    assert.equal(orderBody.data.order.simulatedPaymentState, 'demo_paid_simulation');
    const orderId = orderBody.data.order.id;

    const prodAfterRes = await fetch(`${srv.baseUrl}/products/${prod.slug}`);
    const prodAfterBody = await prodAfterRes.json();
    assert.equal(prodAfterBody.data.product.stock, initialStock - 2);

    const reg2Res = await fetch(`${srv.baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Vikram Singh',
        email: 'vikram@example.in',
        password: 'SecureShop2026',
      }),
    });
    const reg2Body = await reg2Res.json();
    const otherToken = reg2Body.data.token;

    const idorRes = await fetch(`${srv.baseUrl}/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(idorRes.status, 404);

    const cancelRes = await fetch(`${srv.baseUrl}/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(cancelRes.status, 200);
    const prodRestoredRes = await fetch(`${srv.baseUrl}/products/${prod.slug}`);
    const prodRestoredBody = await prodRestoredRes.json();
    assert.equal(prodRestoredBody.data.product.stock, initialStock);
  } finally {
    await srv.close();
  }
});

test('First-run admin claim, lock after claim, and admin product CRUD + audit log', async () => {
  const srv = await startTestServer();
  try {
    const bootRes = await fetch(`${srv.baseUrl}/auth/bootstrap-status`);
    const bootBody = await bootRes.json();
    assert.equal(bootBody.data.canClaimInitialAdmin, true);

    const claimRes = await fetch(`${srv.baseUrl}/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Store Owner',
        email: 'owner@smartshop.in',
        password: 'AdminPassword2026',
      }),
    });
    const claimBody = await claimRes.json();
    assert.equal(claimRes.status, 201);
    assert.equal(claimBody.data.user.role, 'admin');
    const adminToken = claimBody.data.token;

    const secondClaim = await fetch(`${srv.baseUrl}/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Attacker',
        email: 'attacker@smartshop.in',
        password: 'AdminPassword2026',
      }),
    });
    assert.equal(secondClaim.status, 409);

    const createProd = await fetch(`${srv.baseUrl}/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'SMARTSHOP Studio Mechanical Keyboard',
        sku: 'SS-TEST-KB-01',
        description: 'Gasket-mounted hot-swappable wireless mechanical keyboard with PBT keycaps.',
        categoryId: 'cat-electronics',
        brand: 'VoltEdge',
        price: 4999,
        mrp: 6999,
        stock: 25,
        highlights: ['Hot-swappable switches', 'Tri-mode wireless'],
        specifications: [{ key: 'Layout', value: '75% Compact' }],
      }),
    });
    const createdBody = await createProd.json();
    assert.equal(createProd.status, 201);
    assert.equal(createdBody.data.product.discountPercent, 29);

    const auditRes = await fetch(`${srv.baseUrl}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const auditBody = await auditRes.json();
    assert.ok(auditBody.data.items.some((a: { action: string }) => a.action === 'PRODUCT_CREATED'));
  } finally {
    await srv.close();
  }
});

test('Strict credentialed CORS rejects wildcards and untrusted origins while allowing app origins', async () => {
  const allowed = parseAllowedOrigins({
    rawCorsOrigins: '*, https://store.example.in/path',
    appUrl: 'https://ais-dev-demo.run.app',
    port: 5000,
  });

  assert.equal(allowed.has('*'), false);
  assert.equal(allowed.has('https://store.example.in'), true);
  assert.equal(allowed.has('https://ais-dev-demo.run.app'), true);
  assert.equal(allowed.has('http://localhost:5000'), true);
  assert.equal(allowed.has('http://localhost:3000'), true);

  assert.deepEqual(
    evaluateCorsOrigin({
      origin: 'https://ais-pre-shared.run.app',
      requestHost: 'ais-pre-shared.run.app',
      allowedOrigins: allowed,
    }),
    { allowed: true, normalizedOrigin: 'https://ais-pre-shared.run.app' }
  );

  assert.deepEqual(
    evaluateCorsOrigin({
      origin: 'https://evil.example.com',
      requestHost: 'ais-pre-shared.run.app',
      allowedOrigins: allowed,
    }),
    { allowed: false, normalizedOrigin: null }
  );

  const prevAppUrl = process.env.APP_URL;
  const prevCors = process.env.CORS_ORIGINS;
  process.env.APP_URL = 'https://ais-dev-demo.run.app';
  process.env.CORS_ORIGINS = '*';

  const srv = await startTestServer();
  try {
    const okRes = await fetch(`${srv.baseUrl}/health`, {
      headers: { Origin: 'https://ais-dev-demo.run.app' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('access-control-allow-origin'), 'https://ais-dev-demo.run.app');
    assert.equal(okRes.headers.get('access-control-allow-credentials'), 'true');
    assert.notEqual(okRes.headers.get('access-control-allow-origin'), '*');

    const deniedRes = await fetch(`${srv.baseUrl}/health`, {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(deniedRes.status, 403);
    assert.equal(deniedRes.headers.get('access-control-allow-origin'), null);
    const deniedBody = await deniedRes.json();
    assert.equal(deniedBody.error.code, 'CORS_ORIGIN_DENIED');
  } finally {
    await srv.close();
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    if (prevCors === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = prevCors;
  }
});
