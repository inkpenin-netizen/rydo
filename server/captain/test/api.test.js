import sharp from 'sharp';
const photo = 'data:image/jpeg;base64,' + (await sharp({create:{width:8,height:8,channels:3,background:'#ffffff'}}).jpeg().toBuffer()).toString('base64');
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
let testStore;

before(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'captain-api-'));
  testStore = new Store(path.join(directory, 'data.json'));
  const app = createApp(testStore);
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
  const offers = await call('GET', '/api/v1/orders?status=requested', undefined, token);
  assert.equal(offers.data.length, 2);
  assert.deepEqual(offers.data[0].customer, { area: 'Adyar' });
  assert.deepEqual((await call('GET', '/api/v1/orders/ORD-98214', undefined, token)).data.customer, { area: 'Adyar' });
  const route = '/api/v1/orders/ORD-98214/actions/';
  assert.equal((await call('POST', route + 'delivered', { proofType: 'otp', photo }, token)).status, 409);
  for (const action of ['accepted', 'at_pickup']) {
    const result = await call('POST', route + action, {}, token);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.customer, {});
    assert.deepEqual((await call('GET', '/api/v1/orders/ORD-98214', undefined, token)).data.customer, {});
    const orders = await call('GET', '/api/v1/orders', undefined, token);
    assert.deepEqual(orders.data.find(order => order.id === 'ORD-98214').customer, {});
  }
  assert.equal((await call('POST', route + 'picked_up', {}, token)).status, 400);
  assert.equal((await call('POST', route + 'picked_up', {sealIntact:true}, token)).status, 400);
  assert.equal((await call('POST', route + 'picked_up', { sealIntact: true, photo }, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/orders/ORD-98214', undefined, token)).data.customer.name, 'Ananya R.');
  assert.equal((await call('POST', route + 'at_delivery', {}, token)).status, 200);
  assert.equal((await call('POST', route + 'delivered', {proofType:'otp'}, token)).status, 400);
  assert.equal((await call('POST', route + 'delivered', {proofType:'otp',photo:'data:image/jpeg;base64,aW52YWxpZA=='}, token)).status, 400);
  assert.equal((await call('POST', route + 'delivered', { proofType: 'otp', photo }, token)).status, 200);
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
  assert.equal((await call('GET', '/api/v1/earnings', undefined, token)).data.total, 0);
  assert.equal((await call('GET', '/api/v1/wallet', undefined, token)).data.balance, 0);
  assert.equal((await call('PATCH', '/api/v1/captain/me', { name: 'Safe Name', email: '' }, token)).status, 400);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).data.name, '');
  assert.equal((await call('PATCH', '/api/v1/captain/settings', { language: 'Hindi', notifications: 'yes' }, token)).status, 400);
  assert.equal((await call('GET', '/api/v1/captain/settings', undefined, token)).data.language, 'English');
  assert.equal((await call('PATCH', '/api/v1/captain/settings', { notifications: false }, token)).data.notifications, false);
  assert.equal((await call('GET', '/api/v1/captain/settings', undefined, token)).data.notifications, false);
  const ticket = await call('POST', '/api/v1/support/tickets', { subject: 'Order question', message: 'Please help' }, token);
  assert.equal(ticket.status, 201);
  assert.equal((await call('GET', '/api/v1/support/tickets', undefined, token)).data.length, 1);
  assert.equal((await call('POST', '/api/v1/safety/incidents', { description: 'Road closure' }, token)).status, 201);
  assert.equal((await call('PATCH', '/api/v1/captain/me', { photoData: 'data:image/png;base64,AAAA' }, token)).status, 400);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9KfS8AAAAASUVORK5CYII=';
  assert.equal((await call('PATCH', '/api/v1/captain/me', { photoData: png, name: 'Safe Name' }, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).data.photoData, png);
  assert.equal((await call('DELETE', '/api/v1/captain/me', undefined, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).status, 401);
  assert.equal(testStore.data.captains.some((entry) => entry.phone === '9876543211'), false);
  assert.equal(testStore.data.tickets.some((entry) => entry.id === ticket.data.id), false);
});

test('simultaneous acceptance assigns an order to exactly one captain', async () => {
  async function onlineCaptain(phone) {
    const otp = await call('POST', '/api/v1/auth/otp/request', { phone });
    const login = await call('POST', '/api/v1/auth/otp/verify', { phone, code: otp.data.devOtp });
    const token = login.data.token;
    await call('PATCH', '/api/v1/captain/availability', { online: true }, token);
    return { token, id: login.data.captain.id };
  }

  const [first, second] = await Promise.all([
    onlineCaptain('9876543212'), onlineCaptain('9876543213'),
  ]);
  const created = await call('POST', '/api/v1/dev/orders', {}, first.token);
  const route = `/api/v1/orders/${created.data.id}/actions/accepted`;
  const [a, b] = await Promise.all([
    call('POST', route, {}, first.token),
    call('POST', route, {}, second.token),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const winner = a.status === 200 ? first : second;
  const loser = a.status === 200 ? second : first;
  assert.equal((a.status === 200 ? a : b).data.captainId, winner.id);
  assert.equal((await call('DELETE', '/api/v1/captain/me', undefined, winner.token)).status, 409);
  assert.match((a.status === 409 ? a : b).data.error, /already accepted/);
  assert.equal((await call('GET', `/api/v1/orders/${created.data.id}`, undefined, loser.token)).status, 404);
  assert.equal((await call('GET', '/api/v1/orders?status=requested', undefined, loser.token))
    .data.some((order) => order.id === created.data.id), false);
});

test('account deletion after delivery removes identity but keeps an unlinked order record', async () => {
  const phone = '9876543214';
  const otp = await call('POST', '/api/v1/auth/otp/request', { phone });
  const login = await call('POST', '/api/v1/auth/otp/verify', { phone, code: otp.data.devOtp });
  const token = login.data.token;
  const captainId = login.data.captain.id;
  await call('PATCH', '/api/v1/captain/availability', { online: true }, token);
  const created = await call('POST', '/api/v1/dev/orders', {}, token);
  const route = `/api/v1/orders/${created.data.id}/actions/`;
  for (const action of ['accepted', 'at_pickup']) {
    assert.equal((await call('POST', route + action, {}, token)).status, 200);
  }
  assert.equal((await call('POST', route + 'picked_up', { sealIntact: true, photo }, token)).status, 200);
  assert.equal((await call('POST', route + 'at_delivery', {}, token)).status, 200);
  assert.equal((await call('POST', route + 'delivered', {proofType:'otp'}, token)).status, 400);
  assert.equal((await call('POST', route + 'delivered', {proofType:'otp',photo:'data:image/jpeg;base64,aW52YWxpZA=='}, token)).status, 400);
  assert.equal((await call('POST', route + 'delivered', { proofType: 'otp', photo }, token)).status, 200);
  assert.equal((await call('DELETE', '/api/v1/captain/me', undefined, token)).status, 200);
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, token)).status, 401);
  assert.equal(testStore.data.captains.some((entry) => entry.id === captainId), false);
  const record = testStore.data.orders.find((entry) => entry.id === created.data.id);
  assert.equal(record.captainId, null);
  assert.equal(record.captainDeleted, true);
});

test('password login accepts a username or a verified phone number', async () => {
  const phone = '+919876543220';
  const password = 'test password with spaces ';
  const username = 'Test.Rider';
  const otpRequest = '/api/v1/auth/otp/request';
  const otpVerify = '/api/v1/auth/otp/verify';
  const setup = '/api/v1/auth/credentials';
  const login = '/api/v1/auth/login';
  const details = '/api/v1/captain/me';

  const request = await call('POST', otpRequest, { phone });
  const legacy = await call('POST', otpVerify, { phone, code: request.data.devOtp });
  assert.equal(legacy.status, 200);
  assert.equal((await call('POST', setup, { username, password })).status, 401);
  assert.equal((await call('POST', login, { identifier: phone, password })).status, 401);
  assert.equal((await call('POST', setup, { username, password }, legacy.data.token)).status, 200);
  assert.equal((await call('POST', setup, { username, password }, legacy.data.token)).status, 409);

  const account = testStore.data.captains.find((captain) => captain.phone === phone);
  assert.ok(account.passwordCredential.hash);
  assert.notEqual(account.passwordCredential.hash, password);
  const retry = await call('POST', otpRequest, { phone });
  const bypass = await call('POST', otpVerify, { phone, code: retry.data.devOtp });
  assert.equal(bypass.status, 409);
  assert.equal(bypass.data.token, undefined);

  const wrong = await call('POST', login, { identifier: username, password: password.trim() });
  const missing = await call('POST', login, { identifier: 'unknown.rider', password });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, missing);

  for (const identifier of ['TEST.RIDER', '+91 98765 43220']) {
    const signedIn = await call('POST', login, { identifier, password });
    assert.equal(signedIn.status, 200);
    assert.equal(signedIn.data.captain.id, legacy.data.captain.id);
    assert.equal(signedIn.data.captain.passwordCredential, undefined);
    const response = await call('GET', details, undefined, signedIn.data.token);
    assert.equal(response.status, 200);
    assert.equal(response.data.username, 'test.rider');
    assert.equal(response.data.passwordCredential, undefined);
    const updated = await call('PATCH', details, { name: 'Password Captain' }, signedIn.data.token);
    assert.equal(updated.data.passwordCredential, undefined);
  }

  const otherPhone = '9876543221';
  const otherRequest = await call('POST', otpRequest, { phone: otherPhone });
  const other = await call('POST', otpVerify, { phone: otherPhone, code: otherRequest.data.devOtp });
  assert.equal((await call('POST', setup, { username: 'TEST.RIDER', password }, other.data.token)).status, 409);
});

test('API sends protective headers and limits repeated OTP requests', async () => {
  const response = await fetch(base + '/health');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await call('GET', '/api/v1/captain/me', undefined, 'bad-token')).status, 401);
  let limited = false;
  for (let i = 0; i < 21; i++) {
    const result = await call('POST', '/api/v1/auth/otp/request', { phone: 'invalid' });
    if (result.status === 429) { limited = true; break; }
    assert.equal(result.status, 400);
  }
  assert.equal(limited, true);
});
