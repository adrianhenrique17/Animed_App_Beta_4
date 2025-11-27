import Redis from "ioredis";

const redis = new Redis({
  host: process.env.REDIS_HOST || "redis",
  port: Number(process.env.REDIS_PORT || 6379),
  retryStrategy(times) {
    const delay = Math.min(times * 50, 60000);
    return delay;
  },
});

redis.on("connect", () => console.log("[redis] connected"));
redis.on("error", (err) => console.warn("[redis] error:", err.message));
redis.on("close", () => console.warn("[redis] closed"));

async function cacheGet(key) {
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    console.warn("[cacheGet] Redis error:", err.message);
    return null;
  }
}

async function cacheSet(key, value, ttl = 60) {
  try {
    await redis.set(key, JSON.stringify(value), "EX", ttl);
  } catch (err) {
    console.warn("[cacheSet] Redis error:", err.message);
  }
}

async function cacheInvalidate(key) {
  try {
    await redis.del(key);
  } catch (err) {
    console.warn("[cacheInvalidate] Redis error:", err.message);
  }
}

async function cacheInvalidatePattern(pattern) {
  try {
    const keys = await redis.keys(pattern); // lista todas as chaves que batem no padrão
    if (keys.length > 0) {
      await redis.del(...keys); // remove todas
    }
    console.log(`[cacheInvalidatePattern] removed ${keys.length} keys`);
  } catch (err) {
    console.warn("[cacheInvalidatePattern] Redis error:", err.message);
  }
}

export default {
  redis,
  cacheGet,
  cacheSet,
  cacheInvalidate,
  cacheInvalidatePattern,
};
