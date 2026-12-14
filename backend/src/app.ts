import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.config";
import { errorHandler, notFound } from "./middlewares/error.middleware";
import { openapiDocument } from "./docs/openapi";
import routes from "./routes";

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "2mb" }));
app.get("/api-docs.json", (_req, res) => res.json(openapiDocument));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapiDocument));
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
