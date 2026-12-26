import 'dotenv/config';
import { getDb } from './db';
import { seedCatalogAndDemoData } from './seed';

async function main() {
  const db = getDb();
  try {
    await db.ping();
    const result = await seedCatalogAndDemoData(db);
    const prodRow = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM products');
    const catRow = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM categories');

    console.log(
      JSON.stringify(
        {
          event: 'seed_complete',
          seededProducts: result.seededProducts,
          seededCategories: result.seededCategories,
          totalProducts: Number(prodRow?.cnt ?? 0),
          totalCategories: Number(catRow?.cnt ?? 0),
          adminBootstrappedFromEnv: result.adminBootstrappedFromEnv,
        },
        null,
        2
      )
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('Seed CLI failed:', err);
  process.exit(1);
});
