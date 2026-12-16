import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { HttpError } from '../errors.js';

const endpoint = z.string().trim().max(500).refine(value => value === '' || (
  value.startsWith('/') && !value.startsWith('//') && !/[\\\r\n#?]/.test(value) &&
  !value.split('/').includes('..')
), 'Use a relative path such as /orders, without query strings');
export const connectionSettings = z.object({
  name: z.string().trim().min(1).max(80),
  baseUrl: z.url().max(500).refine(value => {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash &&
      u.pathname === '/' && (!u.port || u.port === '443');
  }, 'Use an HTTPS origin, for example https://api.partner.example'),
  ordersPath: endpoint.refine(value => value.length > 0, 'Orders path is required'),
  detailsPath: endpoint.default(''),
  statusPath: endpoint.default(''),
  authType: z.enum(['none', 'bearer', 'apiKey']),
  headerName: z.string().regex(/^[A-Za-z][A-Za-z0-9-]{0,63}$/).default('X-API-Key')
    .refine(value => !/^(host|cookie|set-cookie|content-length|transfer-encoding|connection|proxy-.*|accept|accept-encoding|user-agent)$/i.test(value), 'Choose an authentication header'),
  listPath: z.string().max(150).regex(/^$|^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/)
    .refine(value => !value.split('.').some(key => ['__proto__', 'prototype', 'constructor'].includes(key)), 'Invalid list path'),
}).strict();
export type ConnectionSettings = z.infer<typeof connectionSettings>;
export const saveConnection = z.object({
  settings: connectionSettings,
  credential: z.string().min(1).max(4096).regex(/^[\x21-\x7E]+$/, 'Credential cannot contain whitespace or control characters').optional(),
  clearCredential: z.boolean().default(false),
  revision: z.number().int().min(0),
}).strict();

function encryptionKey() {
  const value = process.env.PARTNER_API_ENCRYPTION_KEY ?? '';
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new HttpError(503, 'Configure PARTNER_API_ENCRYPTION_KEY as 64 hex characters in the backend');
  return Buffer.from(value, 'hex');
}
export function encryptionReady() { return /^[a-f0-9]{64}$/i.test(process.env.PARTNER_API_ENCRYPTION_KEY ?? ''); }
export function encryptCredential(value: string, environment: string) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from(`partner-api:${environment}:v1`));
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join('.');
}
export function decryptCredential(value: string, environment: string) {
  const [version, iv, tag, body] = value.split('.');
  if (version !== 'v1' || !iv || !tag || !body) throw new Error('Invalid encrypted credential');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAAD(Buffer.from(`partner-api:${environment}:v1`));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64')), decipher.final()]).toString('utf8');
}
export function extractOrderList(body: unknown, path: string) {
  let value = body;
  for (const key of path ? path.split('.') : []) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) throw new HttpError(422, 'Orders list path was not found in the JSON response');
    value = (value as Record<string, unknown>)[key];
  }
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== 'object' || Array.isArray(item)))
    throw new HttpError(422, 'Expected an array of order objects at the orders list path');
  return { count: value.length, firstOrderFields: value.length ? Object.keys(value[0]).slice(0, 40).map(key => key.slice(0, 100)) : [] };
}
