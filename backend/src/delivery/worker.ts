import 'dotenv/config';
import pg from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import { database } from '../db.js';
import { expireUnassigned } from './service.js';
import { deliverEvent } from './webhooks.js';
import { logEvent } from '../logger.js';
const db = database(), lock = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopping = true; });
lock.on('error', () => { logEvent('error', 'delivery.worker_lock_lost'); process.exit(1); });
try {
  await lock.connect();
  if (!(await lock.query('SELECT pg_try_advisory_lock(601283) AS acquired')).rows[0]?.acquired) throw new Error('Delivery worker already running');
  logEvent('info', 'delivery.worker_ready');
  while (!stopping) {
    try {
      await lock.query('SELECT 1');
      await expireUnassigned(db);
      if (process.env.AWS_BRIDGE_NONCE_ENABLED !== 'true')
        await db.deliveryBridgeNonce.deleteMany({ where: { expiresAt: { lt: new Date() } } });
      const events = await db.deliveryEvent.findMany({ where: { deliveredAt: null, nextAttemptAt: { lte: new Date() } }, orderBy: { createdAt: 'asc' }, take: 100 });
      for (const event of events) { if (stopping) break; await lock.query('SELECT 1'); await deliverEvent(db, event); }
    } catch { logEvent('error', 'delivery.worker_iteration_failed'); }
    if (!stopping) await delay(2000);
  }
} finally { await lock.end(); await db.$disconnect(); }
