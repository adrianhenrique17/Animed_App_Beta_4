import Redis from "ioredis";

const publisher = new Redis({
  host: process.env.REDIS_HOST || "redis",
  port: Number(process.env.REDIS_PORT || 6379),
});
const subscriber = new Redis({
  host: process.env.REDIS_HOST || "redis",
  port: Number(process.env.REDIS_PORT || 6379),
});

publisher.on("error", (e) => console.warn("[event-pub] error:", e.message));
subscriber.on("error", (e) => console.warn("[event-sub] error:", e.message));

subscriber.subscribe(
  "servicos-events",
  "veterinarios-events",
  "consultas-events",
  (err) => {
    if (err) console.warn("[event-sub] subscribe error:", err);
  }
);

subscriber.on("message", (channel, msg) => {
  try {
    console.log(`[EVENT-SUB] canal=${channel} msg=${msg}`);
    // aqui você poderia processar eventos se necessário
  } catch (e) {
    console.warn("[EVENT-SUB] parse error", e.message);
  }
});

async function publishEvent(channel, message) {
  try {
    console.log(`[EVENT-PUB] canal=${channel} msg=${JSON.stringify(message)}`);
    await publisher.publish(channel, JSON.stringify(message));
  } catch (err) {
    console.warn("[EVENT-PUB] error:", err.message);
  }
}

export default { publishEvent, publisher, subscriber };
