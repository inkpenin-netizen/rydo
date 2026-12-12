import fs from 'node:fs';
if (fs.existsSync(new URL('../.env', import.meta.url))) process.loadEnvFile(new URL('../.env', import.meta.url));
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './lib/store.js';
import { createApp } from './app.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Captain API is a development backend. Configure real OTP, delivery proof, persistent database, and service integrations before production deployment.');
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.env.CAPTAIN_DATA_FILE || path.join(root, 'data', 'captain.json');
const port = Number(process.env.PORT || 3001);
const store = new Store(file);

createApp(store).listen(port, () => console.log(`Captain API listening on http://localhost:${port}`));
