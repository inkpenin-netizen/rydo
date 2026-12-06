import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { ApiError, required } from '../../lib/errors.js';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const challenges = new Map();
const sessionLifetimeMs = 7 * 86400000;

export function requestOtp(phone) {
  phone = required(phone, 'phone').replace(/\s/g, '');
  if (!/^\+?[0-9]{10,15}$/.test(phone)) throw new ApiError(400, 'Invalid phone number');
  const previous = challenges.get(phone);
  if (previous && Date.now() - previous.createdAt < 30_000) throw new ApiError(429, 'Wait before requesting another OTP');
  if (challenges.size > 10000) {
    for (const [number, challenge] of challenges) {
      if (Date.now() - challenge.createdAt > 300_000) challenges.delete(number);
    }
    if (challenges.size > 10000) throw new ApiError(429, 'Try again later');
  }
  const code = String(randomInt(100000, 1000000));
  challenges.set(phone, { hash: sha(code), createdAt: Date.now(), attempts: 0 });
  return { phone, expiresInSeconds: 300, ...(process.env.NODE_ENV === 'production' ? {} : { devOtp: code }) };
}

export function verifyOtp(store, phone, code) {
  phone = required(phone, 'phone').replace(/\s/g, '');
  code = required(code, 'code');
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'Invalid OTP');
  const challenge = challenges.get(phone);
  if (!challenge || Date.now() - challenge.createdAt > 300_000) throw new ApiError(400, 'OTP expired or missing');
  challenge.attempts++;
  if (challenge.attempts > 5) {
    challenges.delete(phone);
    throw new ApiError(429, 'Too many attempts');
  }
  if (!timingSafeEqual(Buffer.from(sha(code), 'hex'), Buffer.from(challenge.hash, 'hex'))) {
    throw new ApiError(400, 'Incorrect OTP');
  }
  challenges.delete(phone);
  const token = randomBytes(32).toString('hex');
  const captain = store.update((data) => {
    let current = data.captains.find((entry) => entry.phone === phone);
    if (!current) {
      current = { id: randomUUID(), phone, name: '', email: '', city: '', online: false, kyc: {}, vehicle: {}, settings: { language: 'English', notifications: true, navigationApp: 'Google Maps' }, createdAt: new Date().toISOString() };
      data.captains.push(current);
    }
    data.sessions = data.sessions.filter((entry) => entry.expiresAt > Date.now() && entry.captainId !== current.id);
    data.sessions.push({ tokenHash: sha(token), captainId: current.id, expiresAt: Date.now() + sessionLifetimeMs });
    return current;
  });
  return { token, captain };
}

export function authenticate(store, header) {
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new ApiError(401, 'Invalid bearer token');
  const session = store.data.sessions.find((entry) => entry.tokenHash === sha(token) && entry.expiresAt > Date.now());
  const captain = store.data.captains.find((entry) => entry.id === session?.captainId);
  if (!captain) throw new ApiError(401, 'Invalid or expired token');
  return captain;
}

export function logout(store, header) {
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
  store.update((data) => { data.sessions = data.sessions.filter((entry) => entry.tokenHash !== sha(token)); });
}
