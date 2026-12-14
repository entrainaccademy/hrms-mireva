import { env } from "./config/env.config";
import { connectDb } from "./config/db.config";
import app from "./app";

app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port} (${env.nodeEnv})`);
});

async function connectWithRetry() {
  try {
    await connectDb();
  } catch (err) {
    console.error("Database connection failed:", err instanceof Error ? err.message : err);
    setTimeout(connectWithRetry, 5000);
  }
}

void connectWithRetry();
