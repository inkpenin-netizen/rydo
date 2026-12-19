import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { HttpError } from '../errors.js';

let client: DynamoDBDocumentClient | undefined;
export async function claimBridgeNonce(environment: string, nonce: string) {
  const region = process.env.AWS_REGION;
  const table = process.env.AWS_DYNAMODB_TABLE;
  if (!region || !table) throw new HttpError(503, 'Configure AWS DynamoDB for delivery bridge replay protection');
  client ??= DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
  const now = Math.floor(Date.now() / 1000);
  try {
    await client.send(new PutCommand({ TableName: table,
      Item: { PK: `APP#BRIDGE_NONCE#${environment}`, SK: nonce, expiresAtEpoch: now + 120 },
      ConditionExpression: 'attribute_not_exists(PK) OR expiresAtEpoch < :now',
      ExpressionAttributeValues: { ':now': now },
    }));
  } catch (error) {
    if ((error as { name?: string }).name === 'ConditionalCheckFailedException')
      throw new HttpError(409, 'Bridge request replayed');
    throw error;
  }
}
