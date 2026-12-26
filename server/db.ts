import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

export type DbRow = Record<string, unknown>;

export interface DbExecResult {
  affectedRows: number;
  insertId?: number;
}

export interface DbExecutor {
  query<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T | undefined>;
  execute(sql: string, params?: unknown[]): Promise<DbExecResult>;
}

export interface DbAdapter extends DbExecutor {
  withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  ping(): Promise<{ latencyMs: number; database: string; host: string; tablesFound: number }>;
  close(): Promise<void>;
}

let sharedAdapter: DbAdapter | null = null;
let sharedPool: Pool | null = null;

type SqlParam = string | number | boolean | Buffer | Date | null;

function sanitizeParams(params: unknown[] = []): SqlParam[] {
  return params.map((p) => (p === undefined ? null : (p as SqlParam)));
}

function wrapConnection(conn: PoolConnection): DbExecutor {
  return {
    async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
      const [rows] = await conn.execute<RowDataPacket[]>(sql, sanitizeParams(params));
      return rows as unknown as T[];
    },
    async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const [rows] = await conn.execute<RowDataPacket[]>(sql, sanitizeParams(params));
      return (rows[0] as unknown as T | undefined) ?? undefined;
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbExecResult> {
      const [res] = await conn.execute<ResultSetHeader>(sql, sanitizeParams(params));
      return {
        affectedRows: res.affectedRows ?? 0,
        insertId: res.insertId,
      };
    },
  };
}

export function getMysqlConfig() {
  return {
    host: process.env.DB_HOST?.trim() || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER?.trim() || 'ecommerce_app',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME?.trim() || 'ecommerce_db',
  };
}

export function createMysqlPool(): Pool {
  const cfg = getMysqlConfig();
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    charset: 'utf8mb4',
  });
}

export function createMysqlAdapter(pool: Pool): DbAdapter {
  const cfg = getMysqlConfig();

  return {
    async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
      const [rows] = await pool.execute<RowDataPacket[]>(sql, sanitizeParams(params));
      return rows as unknown as T[];
    },
    async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const [rows] = await pool.execute<RowDataPacket[]>(sql, sanitizeParams(params));
      return (rows[0] as unknown as T | undefined) ?? undefined;
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbExecResult> {
      const [res] = await pool.execute<ResultSetHeader>(sql, sanitizeParams(params));
      return {
        affectedRows: res.affectedRows ?? 0,
        insertId: res.insertId,
      };
    },
    async withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const tx = wrapConnection(conn);
        const result = await fn(tx);
        await conn.commit();
        return result;
      } catch (err) {
        try {
          await conn.rollback();
        } catch {
          // ignore rollback error when connection already dropped
        }
        throw err;
      } finally {
        conn.release();
      }
    },
    async ping() {
      const start = Date.now();
      await pool.execute('SELECT 1 AS ok');
      const [tableRows] = await pool.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = DATABASE()`
      );
      const latencyMs = Date.now() - start;
      return {
        latencyMs,
        database: cfg.database,
        host: `${cfg.host}:${cfg.port}`,
        tablesFound: Number((tableRows[0] as { cnt?: number } | undefined)?.cnt ?? 0),
      };
    },
    async close() {
      await pool.end();
    },
  };
}

export function getDbPool(): Pool {
  if (!sharedPool) {
    sharedPool = createMysqlPool();
  }
  return sharedPool;
}

export function getDb(): DbAdapter {
  if (!sharedAdapter) {
    sharedAdapter = createMysqlAdapter(getDbPool());
  }
  return sharedAdapter;
}

export function isDatabaseConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: string }).code || '');
  return [
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'EHOSTUNREACH',
    'ER_ACCESS_DENIED_ERROR',
    'ER_BAD_DB_ERROR',
    'ER_NO_SUCH_TABLE',
    'PROTOCOL_CONNECTION_LOST',
  ].includes(code);
}
