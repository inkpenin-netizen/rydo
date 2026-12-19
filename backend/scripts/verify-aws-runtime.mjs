import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { S3Client, HeadBucketCommand, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, DescribeTableCommand } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

const region = process.env.AWS_REGION;
const bucket = process.env.AWS_S3_BUCKET;
const table = process.env.AWS_DYNAMODB_TABLE;
if (!region || !bucket || !table) throw new Error('AWS_REGION, AWS_S3_BUCKET and AWS_DYNAMODB_TABLE are required');
const s3 = new S3Client({ region });
const dynamo = new DynamoDBClient({ region });
const documents = DynamoDBDocumentClient.from(dynamo);
const token = randomUUID();
const key = `runtime-check/${token}`;
const itemKey = { PK: 'RUNTIME_CHECK', SK: token };
let objectWritten = false, itemWritten = false;
try {
  await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  const described = await dynamo.send(new DescribeTableCommand({ TableName: table }));
  if (described.Table?.TableStatus !== 'ACTIVE') throw new Error('DynamoDB table is not ACTIVE');
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: 'rydo-runtime-check', ContentType: 'text/plain' }));
  objectWritten = true;
  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (await object.Body?.transformToString() !== 'rydo-runtime-check') throw new Error('S3 readback mismatch');
  await documents.send(new PutCommand({ TableName: table, Item: { ...itemKey, checkedAt: new Date().toISOString() },
    ConditionExpression: 'attribute_not_exists(PK)' }));
  itemWritten = true;
  const row = await documents.send(new GetCommand({ TableName: table, Key: itemKey, ConsistentRead: true }));
  if (row.Item?.SK !== token) throw new Error('DynamoDB readback mismatch');
  console.log('AWS runtime verified: S3 and DynamoDB read/write access.');
} catch (error) {
  console.error(`AWS runtime check failed: ${error?.name ?? 'Error'}`);
  process.exitCode = 1;
} finally {
  if (objectWritten) await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => { process.exitCode = 1; });
  if (itemWritten) await documents.send(new DeleteCommand({ TableName: table, Key: itemKey })).catch(() => { process.exitCode = 1; });
}
