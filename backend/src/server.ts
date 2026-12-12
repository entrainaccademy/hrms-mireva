import { env } from "./config/env.config";
import { connectDb } from "./config/db.config";
import app from "./app";

async function start() {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`API running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
