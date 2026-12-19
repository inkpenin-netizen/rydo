import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { DynamoDBClient, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

export type StoredRow = {
  PK: string;
  SK: string;
  record: Record<string, unknown>;
};
export type Change = {
  key: { PK: string; SK: string };
  record?: Record<string, unknown>;
};
export interface UnitTransport {
  acquire(owner: string, expires: number): Promise<boolean>;
  renew(owner: string, expires: number): Promise<void>;
  release(owner: string): Promise<void>;
  query(model: string): Promise<StoredRow[]>;
  commit(owner: string, changes: Change[]): Promise<void>;
  ready(): Promise<void>;
  close(): void;
}

// All datastore writers must use this coordinator. A lease condition is included
// in the actual commit so an expired/stalled owner cannot commit after takeover.
export class DynamoUnitTransport implements UnitTransport {
  private client: DynamoDBClient;
  private documents: DynamoDBDocumentClient;
  private lock = { PK: "SYSTEM#DATASTORE", SK: "WRITE_LEASE" };
  constructor(
    private table: string,
    region: string,
    endpoint?: string,
    private requireImported = false,
  ) {
    if (
      endpoint &&
      !["127.0.0.1", "localhost", "[::1]"].includes(new URL(endpoint).hostname)
    )
      throw new Error("Local DynamoDB endpoint must use loopback");
    this.client = new DynamoDBClient({
      region,
      ...(endpoint
        ? {
            endpoint,
            credentials: {
              accessKeyId: "localOnly",
              secretAccessKey: "localOnly",
            },
          }
        : {}),
    });
    this.documents = DynamoDBDocumentClient.from(this.client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  async ready() {
    const response = await this.client.send(
      new DescribeTableCommand({ TableName: this.table }),
    );
    if (
      response.Table?.TableStatus !== "ACTIVE" ||
      !response.Table.KeySchema?.some(
        (key) => key.AttributeName === "PK" && key.KeyType === "HASH",
      ) ||
      !response.Table.KeySchema?.some(
        (key) => key.AttributeName === "SK" && key.KeyType === "RANGE",
      )
    )
      throw new Error(
        "Configure an ACTIVE DynamoDB table with string PK and SK",
      );
    if (this.requireImported) {
      const state = await this.documents.send(
        new GetCommand({
          TableName: this.table,
          Key: { PK: "SYSTEM#DATASTORE", SK: "STATE" },
          ConsistentRead: true,
        }),
      );
      if (state.Item?.status !== "ready")
        throw new Error(
          "DynamoDB live dataset is not ready; complete verified migration first",
        );
    }
  }
  async acquire(owner: string, expires: number) {
    try {
      await this.documents.send(
        new PutCommand({
          TableName: this.table,
          Item: { ...this.lock, owner, expires },
          ConditionExpression: "attribute_not_exists(PK) OR expires < :now",
          ExpressionAttributeValues: { ":now": Date.now() },
        }),
      );
      return true;
    } catch (error) {
      if ((error as Error).name === "ConditionalCheckFailedException")
        return false;
      throw error;
    }
  }
  async renew(owner: string, expires: number) {
    await this.documents.send(
      new UpdateCommand({
        TableName: this.table,
        Key: this.lock,
        UpdateExpression: "SET expires = :expires",
        ConditionExpression: "#owner = :owner AND expires >= :now",
        ExpressionAttributeNames: { "#owner": "owner" },
        ExpressionAttributeValues: {
          ":owner": owner,
          ":expires": expires,
          ":now": Date.now(),
        },
      }),
    );
  }
  async release(owner: string) {
    try {
      await this.documents.send(
        new DeleteCommand({
          TableName: this.table,
          Key: this.lock,
          ConditionExpression: "#owner = :owner",
          ExpressionAttributeNames: { "#owner": "owner" },
          ExpressionAttributeValues: { ":owner": owner },
        }),
      );
    } catch (error) {
      if ((error as Error).name !== "ConditionalCheckFailedException")
        throw error;
    }
  }
  async query(model: string) {
    const rows: StoredRow[] = [];
    let cursor: Record<string, any> | undefined;
    do {
      const page = await this.documents.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "PK = :pk",
          ExpressionAttributeValues: { ":pk": `MODEL#${model}` },
          ConsistentRead: true,
          ExclusiveStartKey: cursor,
        }),
      );
      rows.push(...((page.Items ?? []) as StoredRow[]));
      cursor = page.LastEvaluatedKey;
    } while (cursor);
    return rows;
  }
  async commit(owner: string, changes: Change[]) {
    if (!changes.length) return;
    if (changes.length > 99)
      throw new Error(
        "DynamoUnitTooLarge: maximum 99 changed records per atomic transaction",
      );
    const writes = changes.map((change) =>
      change.record
        ? {
            Put: {
              TableName: this.table,
              Item: { ...change.key, record: change.record },
            },
          }
        : { Delete: { TableName: this.table, Key: change.key } },
    );
    if (Buffer.byteLength(JSON.stringify(writes)) > 3_500_000)
      throw new Error(
        "DynamoUnitTooLarge: transaction payload exceeds safe size",
      );
    await this.documents.send(
      new TransactWriteCommand({
        ClientRequestToken: randomUUID(),
        TransactItems: [
          {
            ConditionCheck: {
              TableName: this.table,
              Key: this.lock,
              ConditionExpression: "#owner = :owner AND expires >= :now",
              ExpressionAttributeNames: { "#owner": "owner" },
              ExpressionAttributeValues: {
                ":owner": owner,
                ":now": Date.now(),
              },
            },
          },
          ...writes,
        ],
      }),
    );
  }
  close() {
    this.client.destroy();
  }
}

export async function withDynamoUnit<T>(
  transport: UnitTransport,
  action: (owner: string) => Promise<T>,
  timeoutMs = 30000,
): Promise<T> {
  const owner = randomUUID(),
    deadline = Date.now() + timeoutMs;
  while (!(await transport.acquire(owner, Date.now() + 45000))) {
    if (Date.now() >= deadline) throw new Error("DynamoDatastoreBusy");
    await delay(15 + Math.floor(Math.random() * 35));
  }
  let lost: unknown,
    renewing = false;
  const timer = setInterval(() => {
    if (renewing || lost) return;
    renewing = true;
    void transport
      .renew(owner, Date.now() + 45000)
      .catch((error) => {
        lost = error;
      })
      .finally(() => {
        renewing = false;
      });
  }, 10000);
  timer.unref();
  try {
    const result = await action(owner);
    if (lost) throw new Error("DynamoDatastoreLeaseLost");
    return result;
  } finally {
    clearInterval(timer);
    await transport.release(owner);
  }
}
