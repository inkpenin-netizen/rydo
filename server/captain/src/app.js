import { partnerDelivery, partnerOrdersEnabled } from './lib/partner-delivery.js';
import sharp from 'sharp';
import { approvalRoutes, requireApproved } from './modules/auth/approval.js';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { ApiError, required } from './lib/errors.js';
import { authenticate, loginWithPassword, logout, publicCaptain, requestOtp, setCredentials, verifyOtp } from './modules/auth/service.js';
import { listOrders, moveOrder, orderFor, orderResponse } from './modules/orders/service.js';
import { walletSummary, walletTransaction, walletTransactions } from './modules/wallet/service.js';
import { captainNotifications, markNotificationsRead, unreadCount } from './modules/notifications/service.js';

function json(res, status, value) {
  res.set('Cache-Control', 'no-store').status(status).json(value);
}

const clean = (value, max = 120) => required(value, 'value').slice(0, max);
const supportCategories = new Set([
  'orders', 'wallet', 'bank', 'kyc', 'account', 'gps', 'app', 'other',
]);
function publicTicket({ requestId, ...ticket }) {
  return ticket;
}
const photoData = (value) => {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 350000) throw new ApiError(400, 'Invalid profile photo');
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new ApiError(400, 'Use a JPEG, PNG, or WebP photo');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length < 12 || bytes.length > 256000) throw new ApiError(400, 'Profile photo must be under 256 KB');
  const valid = match[1] === 'jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : match[1] === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid) throw new ApiError(400, 'Photo content does not match its type');
  return value;
};

export function createApp(store, options = {}) {
  const app = express();
  const authAttempts = new Map();
  function limitAuth(req, kind, limit) {
    const now = Date.now();
    const key = `${kind}:${req.ip}`;
    const previous = authAttempts.get(key);
    const entry = previous && previous.resetAt > now ? previous : { count: 0, resetAt: now + 600_000 };
    entry.count++;
    authAttempts.set(key, entry);
    if (authAttempts.size > 10000) {
      for (const [client, value] of authAttempts) {
        if (value.resetAt <= now) authAttempts.delete(client);
      }
      if (authAttempts.size > 10000) throw new ApiError(429, 'Too many authentication requests. Try again later.');
    }
    if (entry.count > limit) throw new ApiError(429, 'Too many authentication requests. Try again later.');
  }
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cache-Control': 'no-store',
    });
    next();
  });
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const localFlutterOrigin = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin ?? '');
    if (origin && (origin === process.env.CAPTAIN_CORS_ORIGIN || localFlutterOrigin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.set('Access-Control-Allow-Headers', 'authorization,content-type');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  approvalRoutes(app, store, options.adminKey ?? process.env.CAPTAIN_ADMIN_KEY);
  app.use(async (req, res, next) => {
    try {
      const path = req.path;
      const method = req.method;
      if (method === 'GET' && path === '/health') return json(res, 200, { status: 'ok' });
      if (!path.startsWith('/api/v1/')) throw new ApiError(404, 'Route not found');
      const body = req.body ?? {};

      if (method === 'POST' && path === '/api/v1/auth/otp/request') {
        limitAuth(req, 'request', 20);
        return json(res, 200, requestOtp(body.phone));
      }
      if (method === 'POST' && path === '/api/v1/auth/otp/verify') {
        limitAuth(req, 'verify', 30);
        return json(res, 200, verifyOtp(store, body.phone, body.code, body.existingOnly === true));
      }

      if (method === 'POST' && path === '/api/v1/auth/login') {
        limitAuth(req, 'login', 20);
        return json(res, 200, await loginWithPassword(store, body.identifier, body.password));
      }
      if (method === 'POST' && path === '/api/v1/auth/credentials') {
        limitAuth(req, 'credentials', 20);
        return json(res, 200, await setCredentials(store, req.headers.authorization, body.username, body.password));
      }

      const captain = authenticate(store, req.headers.authorization);
      let partnerList;
      const orderStore = async () => {
        if (!partnerOrdersEnabled()) return store;
        partnerList ??= partnerDelivery(captain, 'list');
        return { data: { ...store.data, orders: await partnerList } };
      };
      if (partnerOrdersEnabled() && method === 'GET' && path === '/api/v1/orders') {
        const rows = (await orderStore()).data.orders;
        return json(res, 200, req.query.status ? rows.filter(order => order.status === req.query.status) : rows);
      }
      const partnerMatch = path.match(/^\/api\/v1\/orders\/([^/]+)(?:\/actions\/([^/]+))?$/);
      if (partnerOrdersEnabled() && partnerMatch) {
        if (method === 'GET' && !partnerMatch[2]) return json(res, 200, await partnerDelivery(captain, 'get', partnerMatch[1]));
        if (method === 'POST' && partnerMatch[2]) return json(res, 200, await partnerDelivery(captain, 'action', partnerMatch[1], { ...body, action: partnerMatch[2] }));
      }

      if (method === 'POST' && path === '/api/v1/auth/logout') {
        logout(store, req.headers.authorization);
        return json(res, 200, { ok: true });
      }
      if (method === 'GET' && path === '/api/v1/captain/me') return json(res, 200, publicCaptain(captain));
      if (method === 'DELETE' && path === '/api/v1/captain/me') {
        const active = (await orderStore()).data.orders.some((order) => order.captainId === captain.id &&
          ['accepted', 'at_pickup', 'picked_up', 'at_delivery', 'failed'].includes(order.status));
        if (active) throw new ApiError(409, 'Finish or resolve your active delivery before deleting your account');
        store.update((data) => {
          data.captains = data.captains.filter((entry) => entry.id !== captain.id);
          data.sessions = data.sessions.filter((entry) => entry.captainId !== captain.id);
          data.tickets = data.tickets.filter((entry) => entry.captainId !== captain.id);
          data.incidents = data.incidents.filter((entry) => entry.captainId !== captain.id);
          data.notifications = data.notifications.filter((entry) => entry.captainId !== captain.id);
          for (const order of data.orders) {
            if (order.captainId === captain.id) {
              order.captainId = null;
              order.captainDeleted = true;
            }
          }
        });
        return json(res, 200, { deleted: true });
      }
      if (method === 'PATCH' && path === '/api/v1/captain/me') {
        const changes = {};
        for (const field of ['name', 'email', 'city']) {
          if (body[field] !== undefined) {
            changes[field] = field === 'email' && body[field] === null ? '' : clean(body[field]);
          }
        }
        if (changes.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
          throw new ApiError(400, 'Invalid email address');
        }
        if (body.photoData !== undefined) changes.photoData = photoData(body.photoData);
        const updated = store.update(() => {
          Object.assign(captain, changes);
          return captain;
        });
        return json(res, 200, publicCaptain(updated));
      }
      if (method === 'PATCH' && path === '/api/v1/captain/availability') {
        if (typeof body.online !== 'boolean') throw new ApiError(400, 'online must be a boolean');
        if (body.online) requireApproved(captain);
        store.update(() => { captain.online = body.online; });
        return json(res, 200, { online: captain.online });
      }
      if (method === 'PUT' && path === '/api/v1/captain/vehicle') {
        const vehicle = { plate: clean(body.plate, 20), model: clean(body.model), type: clean(body.type, 40) };
        store.update(() => { captain.vehicle = vehicle; });
        return json(res, 200, vehicle);
      }
      if (method === 'PUT' && path === '/api/v1/captain/kyc') {
        const kyc = { identityId: clean(body.identityId, 40), licenceId: clean(body.licenceId, 40), vehicleRcId: clean(body.vehicleRcId, 40), status: 'submitted' };
        store.update(() => { captain.kyc = kyc; });
        return json(res, 200, kyc);
      }
      if (method === 'GET' && path === '/api/v1/dashboard') {
        const view = await orderStore();
        const own = view.data.orders.filter((order) => order.captainId === captain.id);
        return json(res, 200, { online: captain.online, newOrders: partnerOrdersEnabled() ? view.data.orders.filter(order => order.status === 'requested').length : listOrders(store, captain, 'requested').length, inProgress: own.filter((order) => !['delivered', 'failed', 'return_requested'].includes(order.status)).length, deliveries: own.filter((order) => order.status === 'delivered').length, earnings: own.filter((order) => order.status === 'delivered').reduce((sum, order) => sum + order.fee, 0) });
      }
      if (method === 'GET' && path === '/api/v1/orders') return json(res, 200, listOrders(store, captain, req.query.status).map(orderResponse));
      if (method === 'POST' && path === '/api/v1/dev/orders') {
        if (process.env.NODE_ENV === 'production' || options.demoOrders !== true) throw new ApiError(404, 'Route not found');
        const order = store.update((data) => {
          const entry = { id: `ORD-${Date.now()}`, status: 'requested', captainId: null, store: { name: 'CityCare Pharmacy', area: 'Velachery' }, customer: { name: 'Ananya R.', area: 'Adyar' }, items: 3, pickupKm: 2.4, deliveryKm: 6.8, fee: 72, createdAt: new Date().toISOString(), events: [] };
          data.orders.push(entry);
          return entry;
        });
        return json(res, 201, orderResponse(order));
      }
      const orderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)(?:\/actions\/([^/]+))?$/);
      if (orderMatch && method === 'GET' && !orderMatch[2]) return json(res, 200, orderResponse(orderFor(store, captain, orderMatch[1])));
      if (orderMatch && method === 'POST' && orderMatch[2]) {
        if (['picked_up', 'delivered'].includes(orderMatch[2])) {
          orderFor(store, captain, orderMatch[1]);
          if (typeof body.photo !== 'string' || !body.photo.startsWith('data:image/jpeg;base64,') || body.photo.length > 470000) throw new ApiError(400, 'Product photo required (maximum 350 KB)');
          try {
            const image = await sharp(Buffer.from(body.photo.split(',')[1], 'base64'), { limitInputPixels: 12000000 }).rotate().resize(1024,1024,{fit:'inside',withoutEnlargement:true}).jpeg({quality:65}).toBuffer();
            body.photo = 'data:image/jpeg;base64,' + image.toString('base64');
          } catch { throw new ApiError(400, 'Invalid product photo. Retake the photo.'); }
        }
        return json(res, 200, orderResponse(moveOrder(store, captain, orderMatch[1], orderMatch[2], body)));
      }
      if (method === 'GET' && path === '/api/v1/earnings') {
        const delivered = (await orderStore()).data.orders.filter((order) => order.captainId === captain.id && order.status === 'delivered');
        return json(res, 200, { deliveries: delivered.length, total: delivered.reduce((sum, order) => sum + order.fee, 0), orders: delivered.map((order) => ({ id: order.id, fee: order.fee })) });
      }
      if (method === 'GET' && path === '/api/v1/wallet') {
        return json(res, 200, walletSummary(await orderStore(), captain));
      }
      if (method === 'GET' && path === '/api/v1/wallet/transactions') {
        if (typeof req.query.id === 'string' && req.query.id) {
          return json(res, 200, walletTransaction(await orderStore(), captain, req.query.id));
        }
        return json(res, 200, walletTransactions(await orderStore(), captain, req.query));
      }
      if (method === 'GET' && path === '/api/v1/notifications') {
        return json(res, 200, req.query.summary === '1'
          ? { unreadCount: unreadCount(store, captain) }
          : captainNotifications(store, captain));
      }
      if (method === 'PATCH' && path === '/api/v1/notifications/read-all') {
        return json(res, 200, markNotificationsRead(store, captain));
      }
      const notificationRead = path.match(/^\/api\/v1\/notifications\/([^/]+)\/read$/);
      if (method === 'PATCH' && notificationRead) {
        let id;
        try {
          id = decodeURIComponent(notificationRead[1]);
        } catch {
          throw new ApiError(400, 'Invalid notification identifier');
        }
        return json(res, 200, markNotificationsRead(store, captain, id));
      }
      if (method === 'GET' && path === '/api/v1/support/tickets') {
        return json(res, 200, store.data.tickets.filter((item) => item.captainId === captain.id).map(publicTicket));
      }
      if (method === 'POST' && path === '/api/v1/support/tickets') {
        if (body.category !== undefined && !supportCategories.has(body.category)) {
          throw new ApiError(400, 'Choose a valid support category');
        }
        if (body.requestId !== undefined &&
            (typeof body.requestId !== 'string' || !/^[a-f0-9]{32}$/.test(body.requestId))) {
          throw new ApiError(400, 'Invalid ticket request identifier');
        }
        const subject = clean(body.subject);
        const message = clean(body.message, 2000);
        if (body.requestId !== undefined) {
          const existing = store.data.tickets.find((entry) =>
            entry.captainId === captain.id && entry.requestId === body.requestId);
          if (existing) {
            if (existing.subject !== subject || existing.message !== message ||
                existing.category !== body.category || existing.orderId !== body.orderId) {
              throw new ApiError(409, 'Ticket request identifier is already in use');
            }
            return json(res, 200, publicTicket(existing));
          }
        }
        if (body.orderId !== undefined && !(await orderStore()).data.orders.some((order) =>
          order.id === body.orderId && order.captainId === captain.id)) {
          throw new ApiError(404, 'Order not found');
        }
        const ticket = {
          id: randomUUID(),
          captainId: captain.id,
          subject,
          message,
          status: 'open',
          createdAt: new Date().toISOString(),
          ...(body.category !== undefined && { category: body.category }),
          ...(body.orderId !== undefined && { orderId: body.orderId }),
          ...(body.requestId !== undefined && { requestId: body.requestId }),
        };
        try {
          store.update((data) => { data.tickets.push(ticket); });
        } catch (error) {
          if (store.data.tickets.at(-1) === ticket) store.data.tickets.pop();
          throw error;
        }
        return json(res, 201, publicTicket(ticket));
      }
      if (method === 'POST' && path === '/api/v1/safety/incidents') {
        const incident = { id: randomUUID(), captainId: captain.id, description: clean(body.description, 2000), createdAt: new Date().toISOString() };
        store.update((data) => { data.incidents.push(incident); });
        return json(res, 201, incident);
      }
      if (method === 'GET' && path === '/api/v1/captain/settings') return json(res, 200, captain.settings);
      if (method === 'PATCH' && path === '/api/v1/captain/settings') {
        const changes = {};
        if (body.language !== undefined) changes.language = clean(body.language, 40);
        if (body.navigationApp !== undefined) changes.navigationApp = clean(body.navigationApp, 40);
        if (body.notifications !== undefined) {
          if (typeof body.notifications !== 'boolean') throw new ApiError(400, 'notifications must be a boolean');
          changes.notifications = body.notifications;
        }
        const settings = store.update(() => {
          Object.assign(captain.settings, changes);
          return captain.settings;
        });
        return json(res, 200, settings);
      }
      throw new ApiError(404, 'Route not found');
    } catch (error) { next(error); }
  });
  app.use((error, req, res, next) => {
    const status = error instanceof ApiError ? error.status : error.status === 413 ? 413 : error instanceof SyntaxError ? 400 : 500;
    if (status === 500) console.error(error);
    json(res, status, { error: status === 500 ? 'Internal server error' : status === 400 && error instanceof SyntaxError ? 'Invalid JSON body' : error.message });
  });
  return app;
}
