import mongoose from "mongoose";
import { env } from "./env";

const MONGODB_URI = env.MONGODB_URI;

/**
 * Mongoose singleton connection — cached across serverless invocations so each
 * cold start doesn't open a new pool. (Tech-stack doc §3.)
 */
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var _mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global._mongoose ?? { conn: null, promise: null };
if (!global._mongoose) global._mongoose = cached;

export async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    // Don't cache a failed connection — otherwise a warm serverless instance
    // keeps replaying the same failure (e.g. a transient Atlas/whitelist hiccup
    // at cold start) forever. Reset so the next request retries from scratch.
    cached.promise = null;
    throw err;
  }
  return cached.conn;
}
