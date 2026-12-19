import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Run before removing PostgreSQL. A passing result means no backend runtime
// source still calls Prisma or pg; integration tests and data reconciliation
// remain separate release gates.
const root = fileURLToPath(new URL('../src/', import.meta.url));
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.name.endsWith('.ts')) files.push(path);
  }
}
walk(root);
const forbidden = [
  /@prisma\/client/,
  /@prisma\/adapter-pg/,
  /\bfrom\s+['"]pg['"]/,
  /\bDATABASE_URL\b/,
  /\$queryRaw\b/,
  /\$executeRaw\b/,
];
const offenders = files.flatMap(path => {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  return lines.flatMap((line, index) => forbidden.some(pattern => pattern.test(line))
    ? [`${relative(root, path)}:${index + 1}`] : []);
});
if (offenders.length) {
  console.error(`AWS-only cutover blocked: ${offenders.length} PostgreSQL references remain in runtime source.`);
  console.error(offenders.join('\n'));
  process.exitCode = 1;
} else console.log('Runtime source has no PostgreSQL or Prisma references.');
