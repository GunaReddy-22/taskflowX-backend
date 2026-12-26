const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const taskQueue = require("./config/queue");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
const internalRoutes = require("./routes/internalRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use("/api/tasks", taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/internal", internalRoutes);
app.use("/api/users", userRoutes);

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "TaskFlowX API" });
});

app.get("/api/health", async (req, res) => {
  const health = {
    status: "ok",
    service: "TaskFlowX API",
    postgres: "unknown",
    redis: "unknown",
    timestamp: new Date().toISOString(),
  };

  try {
    await pool.query("SELECT 1");
    health.postgres = "connected";
  } catch {
    health.postgres = "disconnected";
    health.status = "degraded";
  }

  try {
    const client = await taskQueue.client;
    const pong = await client.ping();
    health.redis = pong === "PONG" ? "connected" : "disconnected";
  } catch {
    health.redis = "disconnected";
    health.status = "degraded";
  }

  const code = health.status === "ok" ? 200 : 503;
  res.status(code).json(health);
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
