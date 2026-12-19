import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { saveImage } from '../dist/notifications/image-storage.js';
import { publicMediaRoutes } from '../dist/public-media.js';

const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const path = `notification-media/${randomUUID()}.jpg`;
const file = await saveImage(path, bytes);
const app = express();
app.use('/api/public', publicMediaRoutes());
app.use((error, _req, res, _next) => res.status(error.status ?? 500).end());
const server = app.listen(0, '127.0.0.1');
try {
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/public/media`;
  const full = await fetch(`${base}/${path}`);
  if (full.status !== 200 || !Buffer.from(await full.arrayBuffer()).equals(bytes))
    throw new Error('Public media GET failed');
  const partial = await fetch(`${base}/${path}`, { headers: { Range: 'bytes=0-1' } });
  if (partial.status !== 206 || !Buffer.from(await partial.arrayBuffer()).equals(bytes.subarray(0, 2)))
    throw new Error('Public media range GET failed');
  const privateObject = await fetch(`${base}/migration-private/${randomUUID()}.jpg`);
  if (privateObject.status !== 404) throw new Error('Private S3 prefix was exposed');
  console.log('Public media GET, range GET and private path rejection verified');
} finally {
  server.close();
  await file.remove();
}
