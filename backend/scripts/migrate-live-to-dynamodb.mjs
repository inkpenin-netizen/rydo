import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import internals from '@prisma/internals';
import { readFileSync } from 'node:fs';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const execute = process.argv.includes('--execute');
if (execute && !process.argv.includes('--writes-paused')) throw new Error('Pause API and both workers before using --execute --writes-paused');
const { DATABASE_URL: sourceUrl, AWS_REGION: region, AWS_S3_BUCKET: bucket, AWS_DYNAMODB_TABLE: table } = process.env;
if (!sourceUrl || !region || !bucket || !table) throw new Error('Source database and AWS configuration are required');
const models = (await internals.getDMMF({ datamodel: readFileSync('prisma/schema.prisma', 'utf8') })).datamodel.models;
const source = new pg.Client({ connectionString: sourceUrl, connectionTimeoutMillis: 10000 });
const dynamo = new DynamoDBClient({ region });
const documents = DynamoDBDocumentClient.from(dynamo, { marshallOptions: { removeUndefinedValues: true } });
const s3 = new S3Client({ region });
const stateKey = { PK: 'SYSTEM#DATASTORE', SK: 'STATE' }, migrationId = randomUUID();
const digest = value => createHash('sha256').update(value).digest('hex');
const canonical = value => value && typeof value === 'object'
  ? Array.isArray(value) ? value.map(canonical) : Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const recordDigest = value => digest(JSON.stringify(canonical(value)));
const identity = (model, row) => (model.primaryKey?.fields ?? model.fields.filter(field => field.isId).map(field => field.name))
  .map(field => encodeURIComponent(String(row[field]))).join('#');
const report = [];
let initialized = false;
async function upload(model, bytes, json = false) {
  const hash = digest(bytes), key = `application-private/${model.name}/${hash}`;
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: 'application/octet-stream' }));
  return { s3Bucket: bucket, s3Key: key, bytes: bytes.length, sha256: hash, ...(json ? { $rydoJsonBlob: true } : {}) };
}
async function encode(model, row) {
  const result = {};
  for (const field of model.fields.filter(field => field.kind !== 'object')) {
    const value = row[field.name];
    result[field.name] = value instanceof Date ? value.toISOString()
      : field.type === 'Bytes' && value != null ? await upload(model, Buffer.from(value))
      : field.type === 'Json' && value != null && Buffer.byteLength(JSON.stringify(value)) > 150000
        ? await upload(model, Buffer.from(JSON.stringify(value)), true)
        : field.type === 'Json' && value != null ? { $rydoValue: value } : value;
  }
  if (Buffer.byteLength(JSON.stringify(result)) > 350000) throw new Error(`${model.name} exceeds safe item size`);
  return result;
}
async function destinationRows(model) {
  let cursor;
  const rows = [];
  do {
    const page = await documents.send(new QueryCommand({ TableName: table, ConsistentRead: true,
      KeyConditionExpression: 'PK = :pk', ExpressionAttributeValues: { ':pk': `MODEL#${model.name}` }, ExclusiveStartKey: cursor }));
    rows.push(...page.Items ?? []); cursor = page.LastEvaluatedKey;
  } while (cursor);
  return rows;
}
try {
  await source.connect();
  await source.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  if (execute) {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    const state = await documents.send(new GetCommand({ TableName: table, Key: stateKey, ConsistentRead: true }));
    if (state.Item) throw new Error('Target dataset already initialized. Use a fresh table or reconcile the previous migration explicitly.');
    for (const model of models) if ((await destinationRows(model)).length) throw new Error(`Target ${model.name} is not empty`);
    await documents.send(new PutCommand({ TableName: table, Item: { ...stateKey, status: 'importing', migrationId, startedAt: new Date().toISOString() }, ConditionExpression: 'attribute_not_exists(PK)' }));
    initialized = true;
  }
  for (const model of models) {
    const relation = `public."${(model.dbName ?? model.name).replaceAll('"', '""')}"`;
    const rows = (await source.query(`SELECT * FROM ${relation}`)).rows;
    if (!execute) { report.push({ model: model.name, sourceRows: rows.length }); continue; }
    const expected = new Map();
    for (const row of rows) {
      const record = await encode(model, row), id = identity(model, row);
      expected.set(`ID#${id}`, recordDigest(record));
      await documents.send(new PutCommand({ TableName: table,
        Item: { PK: `MODEL#${model.name}`, SK: `ID#${id}`, record }, ConditionExpression: 'attribute_not_exists(PK)' }));
    }
    const saved = await destinationRows(model);
    if (saved.length !== rows.length || saved.some(item => expected.get(item.SK) !== recordDigest(item.record)))
      throw new Error(`${model.name} count or checksum reconciliation failed`);
    report.push({ model: model.name, sourceRows: rows.length, destinationRows: saved.length });
  }
  await source.query('COMMIT');
  if (execute) await documents.send(new TransactWriteCommand({ TransactItems: [{ Update: {
    TableName: table, Key: stateKey, UpdateExpression: 'SET #status = :ready, completedAt = :completed, models = :models',
    ConditionExpression: 'migrationId = :id AND #status = :importing', ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':ready': 'ready', ':importing': 'importing', ':completed': new Date().toISOString(), ':models': report, ':id': migrationId },
  } }] }));
  console.log(JSON.stringify({ mode: execute ? 'verified-live-import' : 'read-only-source-inventory', table, region, models: report }, null, 2));
} catch (error) {
  console.error(`Migration failed: ${error?.name ?? 'Error'}: ${error?.message ?? ''}. ${initialized ? 'Target remains blocked in importing state; keep PostgreSQL and investigate before retrying.' : 'No completed cutover was recorded.'}`);
  process.exitCode = 1;
} finally {
  await source.end(); dynamo.destroy(); s3.destroy();
}
