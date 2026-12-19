import http from "http";
import { env } from "./config/env.config";
import { connectDb } from "./config/db.config";
import { ensureDefaultSalaryComponents } from "./models/salary-component.model";
import { initSocket } from "./realtime/socket";
import app from "./app";

const server = http.createServer(app);
initSocket(server);

server.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port} (${env.nodeEnv})`);
});

async function connectWithRetry() {
  try {
    await connectDb();
    await ensureDefaultSalaryComponents();
  } catch (err) {
    console.error("Database connection failed:", err instanceof Error ? err.message : err);
    setTimeout(connectWithRetry, 5000);
  }
}

void connectWithRetry();
