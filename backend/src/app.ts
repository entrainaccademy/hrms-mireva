import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import { env } from "./config/env.config";
import { errorHandler, notFound } from "./middlewares/error.middleware";
import routes from "./routes";

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "2mb" }));
app.use("/api", (req, res, next) => {
  if (req.path === "/health" || mongoose.connection.readyState === 1) {
    next();
    return;
  }
  res.status(503).json({ message: "Database unavailable. Please try again shortly." });
});
app.use("/api", routes);
app.use(notFound);
app.use(errorHandler);

export default app;
