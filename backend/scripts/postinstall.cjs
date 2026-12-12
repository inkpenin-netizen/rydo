const { execSync } = require("node:child_process");

// Render's default build command only installs dependencies.
if (process.env.RENDER === "true") {
  execSync("npm run db:generate && npm run build", { stdio: "inherit" });
}
