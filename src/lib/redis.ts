import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

function createRedisClient(): Redis {
  const client = new Redis({
    host: process.env.REDIS_HOST ?? "localhost",
    port: parseInt(process.env.REDIS_PORT ?? "6379", 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 5) {
        return null;
      }
      return Math.min(times * 200, 2000);
    },
    enableReadyCheck: true,
    lazyConnect: false,
  });

  client.on("error", (err: Error) => {
    console.error("[Redis] Connection error:", err.message);
  });

  client.on("connect", () => {
    console.info("[Redis] Connected successfully");
  });

  return client;
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

export const CACHE_TTL_SECONDS = 60 * 5; // 5 minutes

export async function getCachedDocument(
  documentId: string
): Promise<string | null> {
  try {
    const cached = await redis.get(`doc:${documentId}`);
    return cached;
  } catch (err) {
    console.error("[Redis] getCachedDocument error:", err);
    return null;
  }
}

export async function setCachedDocument(
  documentId: string,
  content: string
): Promise<void> {
  try {
    await redis.setex(`doc:${documentId}`, CACHE_TTL_SECONDS, content);
  } catch (err) {
    console.error("[Redis] setCachedDocument error:", err);
  }
}

export async function invalidateCachedDocument(
  documentId: string
): Promise<void> {
  try {
    await redis.del(`doc:${documentId}`);
  } catch (err) {
    console.error("[Redis] invalidateCachedDocument error:", err);
  }
}
