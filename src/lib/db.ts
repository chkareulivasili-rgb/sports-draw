import mongoose from "mongoose";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const g = globalThis as unknown as { __sdMongo?: Cache };
const cache: Cache = g.__sdMongo ?? (g.__sdMongo = { conn: null, promise: null });

/**
 * Connects to MongoDB once per server instance.
 * With no MONGODB_URI (local development), starts a temporary in-memory MongoDB
 * and fills it with demo data. That data is lost when the dev server stops.
 */
export async function dbConnect() {
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    cache.promise = (async () => {
      let uri = process.env.MONGODB_URI;
      let inMemory = false;
      if (!uri) {
        if (process.env.NODE_ENV === "production") {
          throw new Error("MONGODB_URI is not set");
        }
        const { MongoMemoryServer } = await import("mongodb-memory-server");
        const server = await MongoMemoryServer.create();
        uri = server.getUri("sports-draw");
        inMemory = true;
        console.log("[db] Using in-memory MongoDB with demo data");
      }
      const conn = await mongoose.connect(uri, { bufferCommands: false });
      if (inMemory) {
        const { seedDemoData } = await import("./seed");
        await seedDemoData();
      }
      return conn;
    })();
  }
  try {
    cache.conn = await cache.promise;
  } catch (e) {
    cache.promise = null;
    throw e;
  }
  return cache.conn;
}

export const isDemoMode = () => !process.env.MONGODB_URI;
