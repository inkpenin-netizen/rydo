import 'dotenv/config';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

const execute = process.argv.includes('--execute');
const region = process.env.AWS_REGION;
const table = process.env.AWS_DYNAMODB_TABLE;
const bucket = process.env.AWS_S3_BUCKET;
const publicBase = process.env.AWS_PUBLIC_MEDIA_BASE_URL?.replace(/\/+$/, '');
if (!region || !table || !bucket || !publicBase)
  throw new Error('AWS_REGION, AWS_DYNAMODB_TABLE, AWS_S3_BUCKET and AWS_PUBLIC_MEDIA_BASE_URL are required');
const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
const s3 = new S3Client({ region });

async function snapshot(model) {
  const rows = [];
  let cursor;
  do {
    const page = await db.send(new QueryCommand({ TableName: table,
      KeyConditionExpression: 'PK = :pk', ExpressionAttributeValues: { ':pk': `SNAPSHOT#${model}` },
      ExclusiveStartKey: cursor, ConsistentRead: true }));
    rows.push(...(page.Items ?? []).map(item => item.data));
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return rows;
}

async function save(key, value, extras = {}) {
  const current = await db.send(new GetCommand({ TableName: table, Key: key, ConsistentRead: true }));
  if (current.Item) {
    const stored = Object.hasOwn(current.Item, 'value') ? current.Item.value
      : Object.hasOwn(current.Item, 'video') ? current.Item.video : current.Item.videoId;
    if (JSON.stringify(stored) !== JSON.stringify(value))
      throw new Error(`Existing live item differs: ${key.PK}/${key.SK}`);
    return 'existing';
  }
  await db.send(new PutCommand({ TableName: table, Item: { ...key, ...extras },
    ConditionExpression: 'attribute_not_exists(PK)' }));
  return 'created';
}

async function videoObject(row) {
  const key = `splash-videos/${row.id}.mp4`;
  const url = `${publicBase}/${key}`;
  if (row.url === url) {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { ...row, storagePath: key, url };
  }
  let source;
  try { source = new URL(row.url); }
  catch { throw new Error(`Splash video ${row.id} has an invalid source URL`); }
  if (source.protocol !== 'https:' || source.username || source.password)
    throw new Error(`Splash video ${row.id} has an invalid source URL`);
  if (!process.env.SUPABASE_URL || source.origin !== new URL(process.env.SUPABASE_URL).origin)
    throw new Error(`Splash video ${row.id} source is outside the configured storage origin`);
  let response;
  try { response = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error(`Splash video ${row.id} could not be downloaded`); }
  if (!response.ok || !response.body) throw new Error(`Splash video ${row.id} could not be downloaded`);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 20 * 1024 * 1024) throw new Error(`Splash video ${row.id} exceeds 20 MB`);
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  if (body.length < 12 || body.toString('ascii', 4, 8) !== 'ftyp')
    throw new Error(`Splash video ${row.id} is not MP4`);
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: 'video/mp4' }));
  return { ...row, bytes: body.length, storagePath: key, url };
}

const models = ['SplashVideo', 'DeliveryPricing', 'DeliveryDispatchSettings', 'AppSplash'];
const source = Object.fromEntries(await Promise.all(models.map(async model => [model, await snapshot(model)])));
console.log(JSON.stringify({ mode: execute ? 'execute' : 'read-only', sourceRows: Object.fromEntries(models.map(model => [model, source[model].length])) }));
if (!execute) process.exit(0);

const counts = { created: 0, existing: 0 };
for (const row of source.SplashVideo) {
  const video = await videoObject(row);
  counts[await save({ PK: 'APP#SPLASH', SK: `VIDEO#${row.id}` }, video, { video })]++;
}
for (const [model, kind] of [['DeliveryPricing', 'PRICING'], ['DeliveryDispatchSettings', 'DISPATCH']]) {
  for (const row of source[model]) {
    const key = { PK: `APP#DELIVERY_CONFIG#${row.environment}`, SK: kind };
    counts[await save(key, row, { value: row, ...(kind === 'PRICING' ? { version: row.version } : {}) })]++;
  }
}
for (const row of source.AppSplash) {
  if (row.id !== 'captain') continue;
  if (row.videoId) {
    const linked = await db.send(new GetCommand({ TableName: table,
      Key: { PK: 'APP#SPLASH', SK: `VIDEO#${row.videoId}` }, ConsistentRead: true }));
    if (!linked.Item) throw new Error('Published splash video was not migrated');
  }
  counts[await save({ PK: 'APP#SPLASH', SK: 'CONFIG#captain' }, row.videoId ?? null,
    { videoId: row.videoId ?? null, updatedAt: row.updatedAt })]++;
}
console.log(JSON.stringify({ mode: 'migrated', counts }));
