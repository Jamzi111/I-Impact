import dns from "node:dns";
import mongoose from "mongoose";

// Prefer IPv4 on Windows/local networks to avoid IPv6 DNS SRV timeouts
if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null,
  };
}

async function connectWithRetry(uri, opts) {
  try {
    return await mongoose.connect(uri, opts);
  } catch (err) {
    const isSrvDnsError =
      err?.syscall === "querySrv" ||
      err?.code === "ETIMEOUT" ||
      err?.code === "ESERVFAIL" ||
      err?.message?.includes("querySrv");

    if (isSrvDnsError) {
      // Fallback to public DNS resolvers when local router/ISP DNS drops SRV queries
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      return await mongoose.connect(uri, opts);
    }
    throw err;
  }
}

async function connectDB() {
  const MONGODB_URI = process.env.MONGODB_URI;

  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is not defined. Please add MONGODB_URI to your environment variables (in Vercel Project Settings or .env.local)."
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      family: 4,
    };

    cached.promise = connectWithRetry(MONGODB_URI, opts).then((mongoose) => {
      return mongoose;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectDB;