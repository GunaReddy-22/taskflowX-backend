require("dotenv").config();
const { Worker } = require("bullmq");
const axios = require("axios");
const taskModel = require("./models/taskModel");
const userModel = require("./models/userModel");
const taskQueue = require("./config/queue");
const { createRedisConnection } = require("./config/queue");

const connection = createRedisConnection();
const BACKEND_INTERNAL_URL =
  process.env.BACKEND_INTERNAL_URL || `http://localhost:${process.env.PORT || 8080}`;
const INTERNAL_SECRET =
  process.env.INTERNAL_SECRET || "dev_internal_secret_change_me";

const notify = async (data) => {
  try {
    await axios.post(`${BACKEND_INTERNAL_URL}/internal/task-update`, data, {
      headers: {
        "x-internal-secret": INTERNAL_SECRET,
      },
    });
  } catch (err) {
    console.warn("Notify failed:", err.message);
  }
};

const worker = new Worker(
  "task-queue",
  async (job) => {
    const { taskId } = job.data;
    console.log(`Processing task ${taskId}`);

    const workerData = await userModel.getLeastBusyOnlineWorker();

    if (!workerData) {
      console.log("All workers busy -> keeping task pending");
      await taskModel.updateTask(taskId, { status: "pending" });
      await notify({ taskId, status: "pending" });
      return;
    }

    const updated = await taskModel.updateTask(taskId, {
      worker_id: workerData.id,
      status: "assigned",
      progress: 0,
    });

    if (updated) {
      await notify({ ...updated, taskId: updated.id });
      console.log(`Task ${taskId} assigned to worker ${workerData.id}`);
    }
  },
  { connection }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err?.message);
});

setInterval(async () => {
  try {
    const pendingTasks = await taskModel.getPendingTasks();

    for (const task of pendingTasks) {
      await taskQueue.add(
        "process-task",
        { taskId: task.id },
        { jobId: `task-${task.id}` }
      );
    }
  } catch (err) {
    console.error("Pending task sweep error:", err.message);
  }
}, 10000);
