import { dynamoTestDatabase } from './dynamo-test-database.js';
import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  workspace,
  changeWorkspace,
  act,
  saveRecord,
} from "../src/demo/service.js";
import { seedWorkspace } from "../src/demo/seed.js";
test(
  `${process.env.TEST_DYNAMODB_ENDPOINT ? "DynamoDB" : "PostgreSQL"} serializes demo dispatch and keeps fictional records isolated`,
  { skip: !process.env.TEST_DATABASE_URL && !process.env.TEST_DYNAMODB_ENDPOINT },
  async () => {
    const url = process.env.TEST_DATABASE_URL!;
    if (!process.env.TEST_DYNAMODB_ENDPOINT && !new URL(url).pathname.endsWith("_test"))
      throw new Error("Use an isolated test database");
    const db = process.env.TEST_DYNAMODB_ENDPOINT ? await dynamoTestDatabase() : new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    try {
      await workspace(db);
      await changeWorkspace(db, "demo-test", "reset", (data) =>
        Object.assign(data, seedWorkspace()),
      );
      const prepared = await changeWorkspace(
        db,
        "demo-test",
        "prepare",
        (data) => {
          const first = data.modules.orders.find(
              (o) => o.status === "READY_FOR_PICKUP",
            )!,
            captain = data.modules.captains.find(
              (c) => c.city === first.city && c.status === "ONLINE",
            )!;
          const second = saveRecord(
            data,
            "orders",
            null,
            {
              name: "Concurrent demo order",
              customer: "Demo Customer",
              city: first.city,
              area: "Demo Central",
              paymentMethod: "PREPAID",
              amount: 6000,
              distanceKm: 5,
              package: "Demo package",
              notes: "",
            },
            "Test",
          );
          second.status = "READY_FOR_PICKUP";
          return { first: first.id, second: second.id, captain: captain.id };
        },
      );
      const attempts = await Promise.allSettled(
        [prepared.first, prepared.second].map((id) =>
          changeWorkspace(db, "demo-test", "assign", (data) =>
            act(
              data,
              "orders",
              id,
              { action: "Assign captain", targetId: prepared.captain },
              "Test",
            ),
          ),
        ),
      );
      assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(attempts.filter((r) => r.status === "rejected").length, 1);
      const result = await workspace(db);
      assert.equal(
        result.modules.orders.filter(
          (o) =>
            [prepared.first, prepared.second].includes(o.id) &&
            o.fields.captainId === prepared.captain,
        ).length,
        1,
      );
      const snapshot = JSON.stringify(result);
      await assert.rejects(
        changeWorkspace(db, "demo-test", "bad", (data) => {
          data.modules.orders[0].name = "Must roll back";
          throw new Error("Abort");
        }),
      );
      assert.equal(JSON.stringify(await workspace(db)), snapshot);
    } finally {
      await db.$disconnect();
    }
  },
);
