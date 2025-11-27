// src/services/cacheService.js
import redisService from "./redisService.js";

const DEFAULT_TTL = parseInt(process.env.CACHE_TTL || "60", 10); // segundos

function makeKey(prefix, obj = {}) {
  // obj pode ser um string, number ou um objeto de query -> normaliza em string
  if (!obj || (typeof obj === "object" && Object.keys(obj).length === 0)) {
    return prefix;
  }
  if (typeof obj === "string" || typeof obj === "number") {
    return `${prefix}:${String(obj)}`;
  }
  // ordena chaves para consistência
  const keys = Object.keys(obj).sort();
  const parts = keys.map(
    (k) => `${k}=${encodeURIComponent(JSON.stringify(obj[k]))}`
  );
  return `${prefix}:${parts.join("&")}`;
}

async function get(prefix, params = null) {
  const key = makeKey(prefix, params);
  const data = await redisService.cacheGet(key);
  if (data) {
    console.log(`[CACHE] HIT ${key}`);
    return { key, data };
  } else {
    console.log(`[CACHE] MISS ${key}`);
    return { key, data: null };
  }
}

async function set(prefix, params = null, value, ttl = DEFAULT_TTL) {
  const key = makeKey(prefix, params);
  await redisService.cacheSet(key, value, ttl);
  console.log(`[CACHE] SET ${key} (ttl=${ttl}s)`);
  return key;
}

async function invalidate(prefixOrPattern) {
  // Se receber pattern com wildcard '*' permite remoção em batch
  if (prefixOrPattern.includes("*")) {
    // scan + del
    console.log(`[CACHE] INVALIDATE pattern ${prefixOrPattern}`);
    const stream = redisService.redis.scanStream({
      match: prefixOrPattern,
      count: 100,
    });
    const toDel = [];
    return new Promise((resolve, reject) => {
      stream.on("data", (keys) => {
        if (keys.length) {
          toDel.push(...keys);
        }
      });
      stream.on("end", async () => {
        if (toDel.length) {
          await redisService.redis.del(...toDel);
          console.log(`[CACHE] INVALIDATED ${toDel.length} keys`);
        } else {
          console.log("[CACHE] INVALIDATED 0 keys");
        }
        resolve();
      });
      stream.on("error", (err) => reject(err));
    });
  } else {
    console.log(`[CACHE] INVALIDATE key ${prefixOrPattern}`);
    await redisService.cacheInvalidate(prefixOrPattern);
  }
}

export default {
  makeKey,
  get,
  set,
  invalidate,
  DEFAULT_TTL,
};
