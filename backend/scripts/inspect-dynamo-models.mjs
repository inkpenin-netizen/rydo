import 'dotenv/config';
import { Prisma } from '@prisma/client';
import { DynamoDBClient, DescribeTableCommand } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

// Read-only inventory: never prints row contents, credentials or personal data.
const region = process.env.AWS_REGION;
const table = process.env.AWS_DYNAMODB_TABLE;
if (!region || !table) throw new Error('AWS_REGION and AWS_DYNAMODB_TABLE are required');
const client = new DynamoDBClient({ region });
const documents = DynamoDBDocumentClient.from(client);
try {
  const result = await client.send(new DescribeTableCommand({ TableName: table }));
  if (!result.Table?.KeySchema?.some(key => key.AttributeName === 'PK' && key.KeyType === 'HASH'))
    throw new Error('Expected a DynamoDB table with PK partition key');
  console.log(`Region: ${region}; physical DynamoDB table: ${table}`);
  const state = await documents.send(new GetCommand({ TableName: table, Key: { PK: 'SYSTEM#DATASTORE', SK: 'STATE' }, ConsistentRead: true }));
  console.log('Live dataset state: ' + (state.Item?.status ?? 'not initialized'));
  console.log('Snapshot counts and live MODEL counts are separate.');
  const rows = [];
  for (const model of Prisma.dmmf.datamodel.models) {
    const counts = {};
    for (const prefix of ['SNAPSHOT', 'MODEL']) {
    const partition = `${prefix}#${model.name}`;
    let count = 0, cursor;
    do {
      const page = await documents.send(new QueryCommand({
        TableName: table, KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': partition }, Select: 'COUNT',
        ConsistentRead: true, ExclusiveStartKey: cursor,
      }));
      count += page.Count ?? 0;
      cursor = page.LastEvaluatedKey;
    } while (cursor);
    counts[prefix] = count;
    }
    rows.push({ model: model.name, snapshotItems: counts.SNAPSHOT, liveItems: counts.MODEL });
  }
  console.table(rows);
  console.log('A zero count can mean an empty source model or an absent snapshot; it does not prove data loss.');
} catch (error) {
  console.error(`DynamoDB inventory could not run: ${error?.name ?? 'Error'}`);
  process.exitCode = 1;
} finally {
  client.destroy();
}
