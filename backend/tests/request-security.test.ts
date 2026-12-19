import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { apiRequestLimit, rejectEncodedBodies } from '../src/request-security.js';
import { createApp } from '../src/app.js';

test('API limits request floods and refuses compressed bodies before parsing', async () => {
  const app = express();
  app.use(apiRequestLimit(), rejectEncodedBodies, express.json());
  app.all('/test', (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/test`;
  try {
    const compressed = await fetch(base, { method: 'POST', headers: { 'content-encoding': 'gzip', 'content-type': 'application/json' }, body: 'unparsed' });
    assert.equal(compressed.status, 415);
    for (let index = 0; index < 299; index++) assert.equal((await fetch(base)).status, 200);
    const blocked = await fetch(base);
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get('retry-after'));
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});

test('production CORS, cache policy and body limits apply before database access', async () => {
  const config: any = { NODE_ENV: 'production', ADMIN_ORIGIN: 'https://admin.example', MOBILE_ORIGIN: 'https://captain.example', JWT_SECRET: 'test-only-secret'.repeat(4) };
  assert.throws(() => createApp({} as any, { ...config, ADMIN_ORIGIN: 'http://admin.example' }), /HTTPS/);
  const server = createApp({} as any, config).listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const [origin, allowed] of [['https://captain.example', true], ['https://untrusted.example', false]] as const) {
      const response = await fetch(`${base}/api/v1/auth/login`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } });
      assert.equal(response.headers.get('access-control-allow-origin'), allowed ? origin : null);
    }
    const large = await fetch(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: 'x'.repeat(513 * 1024) }) });
    assert.equal(large.status, 413);
    assert.equal(large.headers.get('cache-control'), 'no-store');
    assert.equal(large.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(large.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(large.headers.get('x-powered-by'), null);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});
