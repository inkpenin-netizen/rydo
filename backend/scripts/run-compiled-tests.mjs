import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const inputs = readdirSync('tests').filter(name => name.endsWith('.test.ts'))
  .map(name => `tests/${name}`);
const output = resolve('.test-build');
await build({ entryPoints: inputs, outdir: output, bundle: true, platform: 'node',
  format: 'esm', packages: 'external', target: 'node22', logLevel: 'warning' });
const files = inputs.map(name => resolve(output, name.replace(/^tests\//, '').replace(/\.ts$/, '.js')));
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files],
  { stdio: 'inherit', env: process.env });
process.exitCode = result.status ?? 1;
