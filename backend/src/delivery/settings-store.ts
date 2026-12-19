import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { DeliveryPricing, DeliveryDispatchSettings } from '@prisma/client';

type PricingInput = Omit<DeliveryPricing, 'environment' | 'version' | 'updatedAt'>;
type DispatchInput = Pick<DeliveryDispatchSettings, 'radiusEnabled' | 'radiusMeters'>;
const key = (kind: string, environment: string) => ({ PK: `APP#DELIVERY_CONFIG#${environment}`, SK: kind });

export class DynamoDeliverySettingsStore {
  private readonly db: DynamoDBDocumentClient;
  private readonly table: string;
  constructor() {
    if (!process.env.AWS_REGION || !process.env.AWS_DYNAMODB_TABLE)
      throw new Error('AWS_REGION and AWS_DYNAMODB_TABLE are required for delivery settings');
    this.table = process.env.AWS_DYNAMODB_TABLE;
    this.db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));
  }
  async pricing(environment: string): Promise<DeliveryPricing | null> {
    const result = await this.db.send(new GetCommand({ TableName: this.table, Key: key('PRICING', environment), ConsistentRead: true }));
    const item = result.Item?.value;
    return item ? { ...item, updatedAt: new Date(item.updatedAt) } as DeliveryPricing : null;
  }
  async dispatch(environment: string): Promise<DeliveryDispatchSettings | null> {
    const result = await this.db.send(new GetCommand({ TableName: this.table, Key: key('DISPATCH', environment), ConsistentRead: true }));
    const item = result.Item?.value;
    return item ? { ...item, updatedAt: new Date(item.updatedAt) } as DeliveryDispatchSettings : null;
  }
  async savePricing(environment: string, data: PricingInput, actorId: string) {
    const previous = await this.pricing(environment);
    const version = (previous?.version ?? 0) + 1;
    const value = { environment, ...data, version, updatedAt: new Date().toISOString() };
    await this.db.send(new TransactWriteCommand({ TransactItems: [
      { Put: { TableName: this.table, Item: { ...key('PRICING', environment), value, version },
        ConditionExpression: previous ? 'version = :old' : 'attribute_not_exists(PK)',
        ...(previous ? { ExpressionAttributeValues: { ':old': previous.version } } : {}) } },
      { Put: { TableName: this.table, Item: { PK: 'APP#AUDIT', SK: `${new Date().toISOString()}#${randomUUID()}`,
        actorId, action: 'delivery.pricing_updated', resourceId: environment, details: { ...data, version } } } },
    ] }));
    return { ...value, updatedAt: new Date(value.updatedAt) };
  }
  async saveDispatch(environment: string, data: DispatchInput, actorId: string) {
    const value = { environment, ...data, updatedAt: new Date().toISOString() };
    await this.db.send(new TransactWriteCommand({ TransactItems: [
      { Put: { TableName: this.table, Item: { ...key('DISPATCH', environment), value } } },
      { Put: { TableName: this.table, Item: { PK: 'APP#AUDIT', SK: `${new Date().toISOString()}#${randomUUID()}`,
        actorId, action: 'delivery.dispatch_updated', resourceId: environment, details: data } } },
    ] }));
    return { ...value, updatedAt: new Date(value.updatedAt) };
  }
}

let instance: DynamoDeliverySettingsStore | undefined;
export function awsDeliverySettings() {
  return instance ??= new DynamoDeliverySettingsStore();
}
export const awsDeliverySettingsEnabled = () => process.env.AWS_DELIVERY_SETTINGS_ENABLED === 'true';
