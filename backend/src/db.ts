import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { dynamoDatabase } from './datastore/dynamo-client.js';
export function database() {
  if (process.env.DATASTORE === 'dynamodb') return dynamoDatabase();
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
}
