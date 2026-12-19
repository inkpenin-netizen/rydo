# Viewing application records in DynamoDB

The 27 Prisma model names are PostgreSQL tables. The current DynamoDB migration snapshot uses a single physical table named `Rydo_App` in `ap-south-1`. Searching the AWS table list for `CaptainAccount` will therefore return no match; that name is stored in item partition keys.

The new runtime supports live data in `MODEL#CaptainAccount` and corresponding model partitions after a verified full import and DATASTORE=dynamodb deployment. Until that live cutover is actually run, use SNAPSHOT partitions to view the earlier copy. An empty MODEL query does not mean the running PostgreSQL records have been migrated.

## AWS console steps

1. In DynamoDB Explore items, clear the `CaptainAccount` table-name filter.
2. Search for and select `Rydo_App` in the Mumbai region.
3. Choose Query on the base table, not Scan.
4. Set partition key `PK` to the exact string `SNAPSHOT#CaptainAccount`.
5. Leave the sort-key condition empty and run the query.

Each matching record has a sort key beginning with `ID#`. Use the model name after `SNAPSHOT#` to inspect another model, for example `SNAPSHOT#DeliveryOrder`, `SNAPSHOT#Admin` or `SNAPSHOT#MobileAccount`.

Alternatively, in the PartiQL editor use:

```sql
SELECT * FROM "Rydo_App" WHERE "PK" = 'SNAPSHOT#CaptainAccount';
```

These items can contain personal or authentication data. Share model names/counts when diagnosing; avoid exporting records into chat or public files.

## Read only inventory

From `backend`, run:

```powershell
npm.cmd run inspect:dynamo-models
```

This checks the configured physical table and prints snapshot counts for all 27 models without printing row contents. AWS credentials must be available to that process through the usual AWS provider chain. Render environment variables do not automatically configure this local terminal.

## What this does and does not establish

A model can have zero snapshot items because the source model was empty or the snapshot was not copied. Verify source and destination counts before declaring data missing. A successful query only confirms snapshot records exist; it does not confirm current data is written to DynamoDB.

The runtime still uses PostgreSQL through `backend/src/db.ts`. New captain registrations and orders do not automatically update the snapshot. The snapshot script is not live replication. Creating 27 empty DynamoDB tables would not migrate these reads/writes or fix that remaining implementation work. Keep PostgreSQL until the cutover gates in `DYNAMODB_CUTOVER_PLAN.md` are satisfied.
