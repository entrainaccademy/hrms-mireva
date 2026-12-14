import mongoose from "mongoose";
import { env } from "./env.config";

export async function connectDb(): Promise<void> {
  if (!env.mongodbUri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(env.mongodbUri, { dbName: env.dbName, serverSelectionTimeoutMS: 5000 });
  console.log(`MongoDB connected (db: ${env.dbName})`);
}
