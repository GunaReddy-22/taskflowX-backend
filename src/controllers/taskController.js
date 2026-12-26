const taskQueue = require("../config/queue");
const taskModel = require("../models/taskModel");

const createTask = async (req, res) => {
  const io = req.app.get("io");
  try {
    const { title, description, priority } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Title is required" });
    }

    const allowedPriorities = ["low", "medium", "high"];
    const taskPriority = allowedPriorities.includes(priority)
      ? priority
      : "medium";

    const fileUrl = req.file ? req.file.path : null;
    const userId = req.user.id;

    const created = await taskModel.createTask(
      title.trim(),
      description || null,
      taskPriority,
      userId,
      fileUrl
    );
    const task = await taskModel.getTaskById(created.id);

    await taskQueue.add(
      "process-task",
      { taskId: task.id, title: task.title },
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000,
        },
        jobId: `task-${task.id}`,
      }
    );

    io?.emit("task_created", task);

    return res.status(201).json(task);
  } catch (err) {
    console.error("Create task error:", err.message);
    return res.status(500).json({ error: "Failed to create task" });
  }
};

const getTasks = async (req, res) => {
  try {
    const user = req.user;
    let tasks;

    if (user.role === "admin") {
      tasks = await taskModel.getAllTasks();
    } else if (user.role === "worker") {
      tasks = await taskModel.getTasksByWorker(user.id);
    } else {
      tasks = await taskModel.getTasksByUser(user.id);
    }

    return res.json(tasks);
  } catch (err) {
    console.error("Fetch tasks error:", err.message);
    return res.status(500).json({ error: "Failed to fetch tasks" });
  }
};

const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;
    const task = await taskModel.getTaskById(id);

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    const { role, id: userId } = req.user;
    const isAllowed =
      role === "admin" || task.user_id === userId || task.worker_id === userId;

    if (!isAllowed) {
      return res.status(403).json({ error: "Forbidden" });
    }

    return res.json(task);
  } catch (err) {
    console.error("Fetch task error:", err.message);
    return res.status(500).json({ error: "Error fetching task" });
  }
};

const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await taskModel.getTaskById(id);

    if (!existing) {
      return res.status(404).json({ error: "Task not found" });
    }

    const { role, id: userId } = req.user;
    if (role !== "admin" && existing.worker_id !== userId) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { status, result, progress, result_url } = req.body;

    const started_at =
      status === "processing" && !existing.started_at ? new Date() : null;
    const completed_at =
      (status === "completed" || status === "failed") && !existing.completed_at
        ? new Date()
        : null;

    const updated = await taskModel.updateTask(id, {
      status,
      result,
      progress,
      result_url,
      started_at,
      completed_at,
    });

    req.app.get("io")?.emit("task_update", {
      ...updated,
      taskId: updated.id,
    });

    return res.json(updated);
  } catch (err) {
    console.error("Update task error:", err.message);
    return res.status(500).json({ error: "Error updating task" });
  }
};

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
};
