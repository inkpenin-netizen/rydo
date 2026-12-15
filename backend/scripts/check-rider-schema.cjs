require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
(async () => {
  try {
    await db.connect();
    const columns = await db.query('SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ANY($1) ORDER BY table_name, ordinal_position', [['CaptainAccount', 'MobileAccount', 'DeliveryDispatchSettings']]);
    console.log(JSON.stringify(columns.rows));
    const migrations = await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY migration_name');
    console.log(JSON.stringify(migrations.rows));
  } finally { await db.end(); }
})().catch(error => { console.error('Schema check failed:', error.code || error.name); process.exitCode = 1; });
