import { randomUUID } from "node:crypto";
import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import type { PrismaClient } from "@prisma/client";
import { DynamoDocumentClient } from "../src/datastore/dynamo-client.js";
import { DynamoUnitTransport } from "../src/datastore/dynamo-unit.js";

export async function dynamoTestDatabase(): Promise<PrismaClient> {
  const endpoint = process.env.TEST_DYNAMODB_ENDPOINT!;
  if (
    !endpoint ||
    !["127.0.0.1", "localhost"].includes(new URL(endpoint).hostname)
  )
    throw new Error("DynamoDB tests require loopback");
  const table = `Rydo_Test_${randomUUID().replaceAll("-", "")}`;
  const admin = new DynamoDBClient({
    region: "ap-south-1",
    endpoint,
    credentials: { accessKeyId: "localOnly", secretAccessKey: "localOnly" },
  });
  await admin.send(
    new CreateTableCommand({
      TableName: table,
      BillingMode: "PAY_PER_REQUEST",
      AttributeDefinitions: [
        { AttributeName: "PK", AttributeType: "S" },
        { AttributeName: "SK", AttributeType: "S" },
      ],
      KeySchema: [
        { AttributeName: "PK", KeyType: "HASH" },
        { AttributeName: "SK", KeyType: "RANGE" },
      ],
    }),
  );
  // Binary storage is deliberately isolated from AWS S3 in this suite.
  const objects = new Map<string, Uint8Array>();
  const storage: any = {
    destroy() {},
    async send(command: any) {
      const input = command.input;
      if (command.constructor.name === "PutObjectCommand") {
        objects.set(input.Key, Uint8Array.from(input.Body));
        return {};
      }
      if (command.constructor.name === "GetObjectCommand")
        return {
          Body: { transformToByteArray: async () => objects.get(input.Key) },
        };
      throw new Error("Unsupported test S3 operation");
    },
  };
  const db = new DynamoDocumentClient(
    new DynamoUnitTransport(table, "ap-south-1", endpoint),
    "test-private",
    "ap-south-1",
    storage,
  ).asClient();
  return new Proxy(db, {
    get(target, key) {
      if (key === "$testTable") return table;
      if (key === "$disconnect")
        return async () => {
          await target.$disconnect();
          await admin.send(new DeleteTableCommand({ TableName: table }));
          admin.destroy();
        };
      return (target as any)[key];
    },
  });
}
