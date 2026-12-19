import {
  S3Client, CreateBucketCommand, HeadBucketCommand,
  PutPublicAccessBlockCommand, PutBucketEncryptionCommand, PutBucketVersioningCommand,
} from '@aws-sdk/client-s3';
import {
  DynamoDBClient, CreateTableCommand, DescribeTableCommand,
} from '@aws-sdk/client-dynamodb';

const region = process.env.AWS_REGION;
const account = process.env.AWS_ACCOUNT_ID;
if (!region || !account || !/^\d{12}$/.test(account))
  throw new Error('Set AWS_REGION and the verified 12-digit AWS_ACCOUNT_ID');
const bucket = `rydo-media-${account}-${region}`;
const table = 'Rydo_App';
const s3 = new S3Client({ region });
const dynamo = new DynamoDBClient({ region });
let s3Ready = false;

try {
try {
  await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  console.log(`S3 bucket already exists: ${bucket}`);
} catch (error) {
  if (error.name !== 'NotFound' && error.name !== 'NoSuchBucket' &&
      error.$metadata?.httpStatusCode !== 404 && error.$metadata?.httpStatusCode !== 403)
    throw new Error(`Cannot inspect S3 bucket: ${error.name}`);
  try {
    await s3.send(new CreateBucketCommand({
      Bucket: bucket,
      CreateBucketConfiguration: { LocationConstraint: region },
    }));
    console.log(`Created S3 bucket: ${bucket}`);
  } catch (createError) {
    if (createError.name !== 'BucketAlreadyOwnedByYou') throw createError;
    console.log(`S3 bucket already exists: ${bucket}`);
  }
}
await s3.send(new PutPublicAccessBlockCommand({
  Bucket: bucket,
  PublicAccessBlockConfiguration: {
    BlockPublicAcls: true, IgnorePublicAcls: true,
    BlockPublicPolicy: true, RestrictPublicBuckets: true,
  },
}));
await s3.send(new PutBucketEncryptionCommand({
  Bucket: bucket,
  ServerSideEncryptionConfiguration: { Rules: [{ ApplyServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }] },
}));
await s3.send(new PutBucketVersioningCommand({
  Bucket: bucket,
  VersioningConfiguration: { Status: 'Enabled' },
}));
s3Ready = true;
} catch (error) {
  console.error(`S3 provisioning failed: ${error.name}${error.message?.includes('s3:CreateBucket') ? ' (IAM permission s3:CreateBucket is missing)' : ''}`);
}

let dynamoReady = false;
try {
  const existing = await dynamo.send(new DescribeTableCommand({ TableName: table }));
  const keys = existing.Table?.KeySchema ?? [];
  if (!keys.some(k => k.AttributeName === 'PK' && k.KeyType === 'HASH') ||
      !keys.some(k => k.AttributeName === 'SK' && k.KeyType === 'RANGE'))
    throw new Error(`Existing ${table} has a different key schema`);
  console.log(`DynamoDB table already exists: ${table}`);
} catch (error) {
  if (error.name !== 'ResourceNotFoundException') throw error;
  await dynamo.send(new CreateTableCommand({
    TableName: table,
    AttributeDefinitions: [{ AttributeName: 'PK', AttributeType: 'S' }, { AttributeName: 'SK', AttributeType: 'S' }],
    KeySchema: [{ AttributeName: 'PK', KeyType: 'HASH' }, { AttributeName: 'SK', KeyType: 'RANGE' }],
    BillingMode: 'PAY_PER_REQUEST',
  }));
  console.log(`Created DynamoDB table: ${table}`);
}
dynamoReady = true;

console.log(JSON.stringify({ bucket, s3Ready, table, dynamoReady }));
if (!s3Ready || !dynamoReady) process.exitCode = 1;
