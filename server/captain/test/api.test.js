import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../src/lib/store.js';
import { createApp } from '../src/app.js';

let server;
let base;
let directory;

before(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'captain-api-'));
  const app = createApp(new Store(path.join(directory, 'data.json')));
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(directory, { recursive: true, force: true });
});

async function call(method, route, body, token) {
  const response = await fetch(base + route, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}

test('health and auth guard', async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  assert.equal((await call('GET', '/api/v1/captain/me')).status, 401);
});

test('Flutter web preflight accepts changing local development ports', async () => {
  const response = await fetch(base + '/api/v1/orders', {
    method: 'OPTIONS',
    headers: {
      origin: 'http://localhost:50442',
      'access-control-request-method': 'GET',
      'access-control-request-headers': 'authorization',
    },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:50442');
  assert.match(response.headers.get('access-control-allow-headers'), /authorization/);
});

test('captain onboarding and delivery lifecycle', async () => {
  const otp = await call('POST', '/api/v1/auth/otp/request', { phone: '9876543210' });
  assert.equal(otp.status, 200);
  assert.equal((await call('POST', '/api/v1/auth/otp/verify', { phone: '9876543210', code: '000000' })).status, 400);
  const login = await call('POST', '/api/v1/auth/otp/verify', { phone: '9876543210', code: otp.data.devOtp });
  assert.equal(login.status, 200);
  const token = login.data.token;
  assert.equal((await call('PATCH', '/api/v1/captain/me', { name: 'Test Captain', city: 'Chennai' }, token)).data.name, 'Test Captain');
  assert.equal((await call('GET', '/api/v1/orders', undefined, token)).data.length, 0);
  assert.equal((await call('PATCH', '/api/v1/captain/availability', { online: true }, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/orders', undefined, token)).data.length, 1);
  const testOrder = await call('POST', '/api/v1/dev/orders', {}, token);
  assert.equal(testOrder.status, 201);
  assert.equal(testOrder.data.status, 'requested');
  assert.equal((await call('GET', '/api/v1/orders?status=requested', undefined, token)).data.length, 2);
  const route = '/api/v1/orders/ORD-98214/actions/';
  assert.equal((await call('POST', route + 'delivered', { proofType: 'otp' }, token)).status, 409);
  for (const action of ['accepted', 'at_pickup']) assert.equal((await call('POST', route + action, {}, token)).status, 200);
  assert.equal((await call('POST', route + 'picked_up', {}, token)).status, 400);
  assert.equal((await call('POST', route + 'picked_up', { sealIntact: true }, token)).status, 200);
  assert.equal((await call('POST', route + 'at_delivery', {}, token)).status, 200);
  assert.equal((await call('POST', route + 'delivered', { proofType: 'otp' }, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/earnings', undefined, token)).data.total, 72);
  assert.equal((await call('GET', '/api/v1/dashboard', undefined, token)).data.deliveries, 1);
  assert.equal((await call('POST', '/api/v1/auth/logout', {}, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).status, 401);
});

test('validation and captain data isolation', async () => {
  const otp = await call('POST', '/api/v1/auth/otp/request', { phone: '9876543211' });
  const login = await call('POST', '/api/v1/auth/otp/verify', { phone: '9876543211', code: otp.data.devOtp });
  const token = login.data.token;
  assert.equal((await call('GET', '/api/v1/orders/ORD-98214', undefined, token)).status, 404);
  assert.equal((await call('PATCH', '/api/v1/captain/me', { name: 'Safe Name', email: '' }, token)).status, 400);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).data.name, '');
  assert.equal((await call('PATCH', '/api/v1/captain/settings', { language: 'Hindi', notifications: 'yes' }, token)).status, 400);
  assert.equal((await call('GET', '/api/v1/captain/settings', undefined, token)).data.language, 'English');
  const ticket = await call('POST', '/api/v1/support/tickets', { subject: 'Order question', message: 'Please help' }, token);
  assert.equal(ticket.status, 201);
  assert.equal((await call('GET', '/api/v1/support/tickets', undefined, token)).data.length, 1);
  assert.equal((await call('POST', '/api/v1/safety/incidents', { description: 'Road closure' }, token)).status, 201);
});
