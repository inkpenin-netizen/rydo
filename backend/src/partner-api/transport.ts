import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { request } from 'node:https';
import { HttpError } from '../errors.js';

const blocked = new BlockList();
for (const [network, prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]] as const) blocked.addSubnet(network, prefix, 'ipv4');
const globalV6 = new BlockList(); globalV6.addSubnet('2000::', 3, 'ipv6');
for (const [network, prefix] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]] as const) blocked.addSubnet(network, prefix, 'ipv6');
export function publicAddress(address: string) {
  const type = isIP(address);
  return type === 4 ? !blocked.check(address, 'ipv4') : type === 6 && globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
}
export function allowedHosts() {
  return (process.env.PARTNER_API_ALLOWED_HOSTS ?? '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
}
export function validateTarget(url: URL) {
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || (url.port && url.port !== '443') || isIP(url.hostname.replace(/^\[|\]$/g, '')) || !allowedHosts().includes(url.hostname.toLowerCase()))
    throw new HttpError(400, 'Partner hostname must be listed in PARTNER_API_ALLOWED_HOSTS on the backend');
}
// Resolve once and pin the connection to the verified address; never follow redirects.
export async function readPartnerJson(url: URL, headers: Record<string, string>, resolve = lookup): Promise<unknown> {
  validateTarget(url);
  let addresses;
  try { addresses = await Promise.race([resolve(url.hostname, { all: true }), new Promise<never>((_, reject) => { const t = setTimeout(() => reject(new Error('DNS timeout')), 3000); t.unref(); })]); }
  catch { throw new HttpError(502, 'Partner hostname could not be resolved'); }
  if (!addresses.length || addresses.some(item => !publicAddress(item.address))) throw new HttpError(400, 'Partner endpoint must resolve only to public internet addresses');
  const chosen = addresses[0];
  return new Promise((resolveBody, reject) => {
    const req = request(url, {
      method: 'GET', headers: { Accept: 'application/json', 'Accept-Encoding': 'identity', ...headers },
      lookup: (_host, options, callback) => {
        if (typeof options === 'object' && options.all) callback(null, [chosen] as any);
        else callback(null, chosen.address, chosen.family);
      },
    }, res => {
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) { res.resume(); reject(new HttpError(502, `Partner returned HTTP ${res.statusCode ?? 0}; redirects are not followed`)); req.destroy(); return; }
      if (!/application\/(?:[\w.+-]*\+)?json/i.test(String(res.headers['content-type'] ?? ''))) { res.resume(); reject(new HttpError(502, 'Partner must return JSON')); req.destroy(); return; }
      const chunks: Buffer[] = []; let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > 1024 * 1024) { reject(new HttpError(502, 'Partner response exceeds the 1 MB test limit')); req.destroy(); return; }
        chunks.push(chunk);
      });
      res.on('error', () => reject(new HttpError(502, 'Partner response was interrupted')));
      res.on('end', () => {
        try { resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch { reject(new HttpError(502, 'Partner returned invalid JSON')); }
      });
    });
    const deadline = setTimeout(() => req.destroy(new Error('deadline')), 8000);
    req.on('close', () => clearTimeout(deadline));
    req.on('error', () => reject(new HttpError(502, 'Partner connection failed or timed out; check hostname, credentials and TLS')));
    req.end();
  });
}
