import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { approvalStatus } from './approval.js';
import { ApiError, required } from '../../lib/errors.js';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const challenges = new Map();
const sessionLifetimeMs = 7 * 86400000;
const derivePassword = promisify(scrypt);
const emptySalt = randomBytes(16).toString('hex');
const emptyHash = Buffer.alloc(64);
const usernamePattern = /^[a-z][a-z0-9_.-]{2,29}$/;
const phonePattern = /^\+?[0-9]{10,15}$/;
const passwordOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };

let passwordChecks = 0;
async function hashPassword(password, salt) {
  // Bound memory used by scrypt even across requests from different IPs.
  if (passwordChecks >= 2) throw new ApiError(429, 'Too many authentication requests. Try again later.');
  passwordChecks++;
  try {
    return await derivePassword(password, salt, 64, passwordOptions);
  } finally {
    passwordChecks--;
  }
}

export function publicCaptain(captain) {
  const { passwordCredential, ...profile } = captain;
  return { ...profile, approval: { status: approvalStatus(captain), reason: captain.approval?.reason ?? null } };
}

function issueSession(data, captain) {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  data.sessions = data.sessions.filter((entry) => entry.expiresAt > now && entry.captainId !== captain.id);
  data.sessions.push({ tokenHash: sha(token), captainId: captain.id, expiresAt: now + sessionLifetimeMs });
  return { token, captain: publicCaptain(captain) };
}

export async function setCredentials(store, authorization, username, password) {
  username = typeof username === 'string' ? username.trim().toLowerCase() : '';
  if (!usernamePattern.test(username)) {
    throw new ApiError(400, 'Use 3–30 characters, starting with a letter. Letters, digits, dots, underscores and hyphens are allowed.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new ApiError(400, 'Use 8–128 characters for your password.');
  }
  const captain = authenticate(store, authorization);
  if (captain.passwordCredential) throw new ApiError(409, 'Login credentials are already set up.');
  const salt = randomBytes(16).toString('hex');
  const hash = (await hashPassword(password, salt)).toString('hex');

  // Check again after hashing because another request may have changed the account.
  authenticate(store, authorization);
  if (captain.passwordCredential) throw new ApiError(409, 'Login credentials are already set up.');
  if (store.data.captains.some((entry) => entry.username === username)) {
    throw new ApiError(409, 'That username is already taken.');
  }
  try {
    store.update(() => {
      captain.username = username;
      captain.passwordCredential = { salt, hash };
    });
  } catch (error) {
    delete captain.username;
    delete captain.passwordCredential;
    throw error;
  }
  return { username };
}

export async function loginWithPassword(store, identifier, password) {
  identifier = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  const invalidLogin = () => new ApiError(401, 'Incorrect username, phone number, or password.');
  if (typeof password !== 'string' || password.length === 0 || password.length > 128 || identifier.length > 64) {
    throw invalidLogin();
  }
  const phone = identifier.replace(/\s/g, '');
  const captain = phonePattern.test(phone)
    ? store.data.captains.find((entry) => entry.phone === phone)
    : usernamePattern.test(identifier)
      ? store.data.captains.find((entry) => entry.username === identifier)
      : null;
  const credential = captain?.passwordCredential;
  const candidate = await hashPassword(password, credential?.salt ?? emptySalt);
  const expected = credential ? Buffer.from(credential.hash, 'hex') : emptyHash;
  const valid = timingSafeEqual(candidate, expected);
  if (!valid || !credential || !store.data.captains.includes(captain)) throw invalidLogin();
  return store.update((data) => issueSession(data, captain));
}

export function requestOtp(phone) {
  phone = required(phone, 'phone').replace(/\s/g, '');
  if (!phonePattern.test(phone)) throw new ApiError(400, 'Invalid phone number');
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

export function verifyOtp(store, phone, code, existingOnly = false) {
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
  return store.update((data) => {
    let current = data.captains.find((entry) => entry.phone === phone);
    if (current?.passwordCredential) throw new ApiError(409, 'Sign in with your password.');
    if (!current && existingOnly) throw new ApiError(404, 'No rider account found for that phone number.');
    if (!current) {
      current = { id: randomUUID(), phone, name: '', email: '', city: '', online: false, kyc: {}, vehicle: {}, settings: { language: 'English', notifications: true, navigationApp: 'Google Maps' }, createdAt: new Date().toISOString() };
      data.captains.push(current);
    }
    return issueSession(data, current);
  });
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
