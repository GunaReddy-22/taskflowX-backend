const { Queue } = require("bullmq");
const IORedis = require("ioredis");

const createRedisConnection = () => {
  if (process.env.REDIS_URL) {
    return new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
  }

  return new IORedis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
    maxRetriesPerRequest: null,
  });
};

const connection = createRedisConnection();

connection.on("connect", () => {
  console.log("Redis connected");
});

connection.on("error", (err) => {
  console.error("Redis error:", err.message);
});

const taskQueue = new Queue("task-queue", {
  connection,
});

module.exports = taskQueue;
module.exports.createRedisConnection = createRedisConnection;
