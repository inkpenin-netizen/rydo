import { database } from "./db.js";
import { config } from "./config.js";
import { createApp } from "./app.js";
const db = database();
await db.$connect();
const server = createApp(db, config).listen(config.PORT, () =>
  console.log(`Pickus API listening on ${config.PORT}`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.close(() => {
      void db.$disconnect().then(() => process.exit(0));
    });
  });
