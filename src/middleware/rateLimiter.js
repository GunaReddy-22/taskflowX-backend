const { createRedisConnection } = require("../config/queue");

const redis = createRedisConnection();

const rateLimiter = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const key = `rate:${userId}`;

    const count = await redis.incr(key);

    if (count === 1) {
      await redis.expire(key, 60);
    }

    if (count > 5) {
      return res.status(429).json({
        error: "Too many requests. Please try again in a minute.",
      });
    }

    next();
  } catch (err) {
    console.error("Rate limiter error:", err.message);
    next();
  }
};

module.exports = rateLimiter;
