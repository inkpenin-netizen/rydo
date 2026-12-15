require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });

async function main() {
  await db.connect();
  try {
    await db.query('BEGIN');
    const workspaces = await db.query('SELECT id, data FROM "DemoWorkspace" WHERE id = $1 FOR UPDATE', ['sandbox']);
    const orders = await db.query('SELECT id, "quoteId" FROM "DeliveryOrder" WHERE environment = $1 AND "externalOrderId" LIKE $2 FOR UPDATE', ['test', 'demo:%']);
    const counts = {};
    for (const row of workspaces.rows) {
      for (const [key, records] of Object.entries(row.data.modules ?? {})) counts[key] = Array.isArray(records) ? records.length : 0;
    }
    console.log(JSON.stringify({ sandboxRecords: counts, publishedDemoOrders: orders.rowCount }));
    if (!process.argv.includes('--apply')) { await db.query('ROLLBACK'); return; }
    const ids = orders.rows.map(order => order.id);
    const quoteIds = orders.rows.map(order => order.quoteId);
    await db.query('DELETE FROM "DeliveryPhoto" WHERE "orderId" = ANY($1::text[])', [ids]);
    await db.query('DELETE FROM "DeliveryEvent" WHERE "orderId" = ANY($1::text[])', [ids]);
    await db.query('DELETE FROM "DeliveryOrder" WHERE id = ANY($1::text[])', [ids]);
    await db.query('DELETE FROM "DeliveryQuote" q WHERE q.id = ANY($1::text[]) AND NOT EXISTS (SELECT 1 FROM "DeliveryOrder" o WHERE o."quoteId" = q.id)', [quoteIds]);
    for (const row of workspaces.rows) {
      for (const key of Object.keys(row.data.modules ?? {})) row.data.modules[key] = [];
      await db.query('UPDATE "DemoWorkspace" SET data = $1::jsonb, "updatedAt" = NOW() WHERE id = $2', [JSON.stringify(row.data), row.id]);
    }
    await db.query('COMMIT');
    console.log('Removed sandbox data and published demo deliveries. Real accounts and other deliveries preserved.');
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { await db.end(); }
}
main().catch(error => { console.error('Cleanup failed:', error.code || error.name); process.exitCode = 1; });
