import 'dotenv/config';
import { createHash } from 'node:crypto';
import pg from 'pg';
import { Prisma } from '@prisma/client';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const execute = process.argv.includes('--execute');
const region = process.env.AWS_REGION;
const bucket = process.env.AWS_S3_BUCKET;
const table = process.env.AWS_DYNAMODB_TABLE ?? 'Rydo_App';
if (!process.env.DATABASE_URL || !region || !bucket)
  throw new Error('DATABASE_URL, AWS_REGION and AWS_S3_BUCKET are required');
const source = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({ region });
const snapshotAt = new Date().toISOString();
const models = Prisma.dmmf.datamodel.models;

function sourceId(model, row, fields) {
  if (!fields.length) throw new Error(`${model.name} has no primary key`);
  return fields.map(field => String(row[field])).join('#');
}

async function valueForDynamo(value, model, id, field) {
  if (Buffer.isBuffer(value)) {
    const key = `migration-private/${model}/${encodeURIComponent(id)}/${field}`;
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: value,
      ContentType: 'application/octet-stream' }));
    return { s3Bucket: bucket, s3Key: key, bytes: value.length,
      sha256: createHash('sha256').update(value).digest('hex') };
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return Promise.all(value.map((entry, index) =>
    valueForDynamo(entry, model, id, `${field}-${index}`)));
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, entry] of Object.entries(value))
      result[key] = await valueForDynamo(entry, model, id, `${field}-${key}`);
    return result;
  }
  return value;
}

async function destinationCount(model) {
  let count = 0, cursor;
  do {
    const result = await dynamo.send(new QueryCommand({
      TableName: table, KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': `SNAPSHOT#${model}` },
      Select: 'COUNT', ExclusiveStartKey: cursor,
    }));
    count += result.Count ?? 0;
    cursor = result.LastEvaluatedKey;
  } while (cursor);
  return count;
}

try {
  await source.connect();
  // Keep every model on one consistent source snapshot while writes continue.
  await source.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const report = [];
  for (const model of models) {
    const tableName = (model.dbName ?? model.name).replaceAll('"', '""');
    const relation = `public."${tableName}"`;
    const count = Number((await source.query(`SELECT COUNT(*)::int AS count FROM ${relation}`)).rows[0].count);
    if (execute) {
      const keys = (await source.query(`
        SELECT k.column_name FROM information_schema.table_constraints c
        JOIN information_schema.key_column_usage k
          ON c.constraint_name = k.constraint_name AND c.table_schema = k.table_schema
        WHERE c.table_schema = 'public' AND c.table_name = $1 AND c.constraint_type = 'PRIMARY KEY'
        ORDER BY k.ordinal_position`, [model.dbName ?? model.name])).rows.map(row => row.column_name);
      if (!keys.length) throw new Error(`${model.name} has no database primary key`);
      const ordering = keys.map(key => `"${key.replaceAll('"', '""')}"`).join(', ');
      for (let offset = 0; offset < count; offset += 100) {
        const rows = (await source.query(`SELECT * FROM ${relation} ORDER BY ${ordering} LIMIT 100 OFFSET $1`, [offset])).rows;
        for (const row of rows) {
          const id = sourceId(model, row, keys);
          const data = {};
          for (const [field, value] of Object.entries(row))
            data[field] = await valueForDynamo(value, model.name, id, field);
          const item = { PK: `SNAPSHOT#${model.name}`, SK: `ID#${id}`,
            sourceModel: model.name, sourceId: id, snapshotAt, data };
          if (Buffer.byteLength(JSON.stringify(item)) > 350_000)
            throw new Error(`${model.name} record exceeds safe DynamoDB item size`);
          await dynamo.send(new PutCommand({ TableName: table, Item: item }));
        }
      }
    }
    const copied = execute ? await destinationCount(model.name) : undefined;
    report.push({ model: model.name, sourceRows: count, ...(execute ? { destinationRows: copied } : {}) });
    if (execute && copied !== count) throw new Error(`${model.name} snapshot count mismatch`);
  }
  console.log(JSON.stringify({ mode: execute ? 'snapshot-copied' : 'read-only-inventory',
    modelCount: report.length, totalRows: report.reduce((sum, entry) => sum + entry.sourceRows, 0),
    report }));
} finally {
  await source.query('ROLLBACK').catch(() => {});
  await source.end().catch(() => {});
}
