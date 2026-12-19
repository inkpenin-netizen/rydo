import { randomUUID } from "node:crypto";
import { DynamoDBClient, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, DeleteCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export async function verifyAwsRuntime(): Promise<void> {
  const region = process.env.AWS_REGION;
  const bucket = process.env.AWS_S3_BUCKET;
  const table = process.env.AWS_DYNAMODB_TABLE;
  if (!region || !bucket || !table) throw new Error("AWSRuntimeConfigurationMissing");

  const s3 = new S3Client({ region });
  const dynamo = new DynamoDBClient({ region });
  const documents = DynamoDBDocumentClient.from(dynamo);
  const token = randomUUID();
  const key = `runtime-check/${token}`;
  const itemKey = { PK: "RUNTIME_CHECK", SK: token };
  let objectWritten = false;
  let itemWritten = false;
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    const described = await dynamo.send(new DescribeTableCommand({ TableName: table }));
    if (described.Table?.TableStatus !== "ACTIVE") throw new Error("DynamoDBTableNotActive");
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: "rydo-runtime-check", ContentType: "text/plain" }));
    objectWritten = true;
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (await object.Body?.transformToString() !== "rydo-runtime-check") throw new Error("S3ReadbackMismatch");
    await documents.send(new PutCommand({ TableName: table, Item: { ...itemKey, checkedAt: new Date().toISOString() }, ConditionExpression: "attribute_not_exists(PK)" }));
    itemWritten = true;
    const row = await documents.send(new GetCommand({ TableName: table, Key: itemKey, ConsistentRead: true }));
    if (row.Item?.SK !== token) throw new Error("DynamoDBReadbackMismatch");
  } finally {
    const cleanup = await Promise.allSettled([
      ...(objectWritten ? [s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))] : []),
      ...(itemWritten ? [documents.send(new DeleteCommand({ TableName: table, Key: itemKey }))] : []),
    ]);
    s3.destroy();
    dynamo.destroy();
    if (cleanup.some(result => result.status === "rejected")) throw new Error("AWSRuntimeCleanupFailed");
  }
}
