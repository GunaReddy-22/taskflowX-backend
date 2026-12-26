const express = require("express");
const router = express.Router();

const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
} = require("../controllers/taskController");

const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = authMiddleware;
const rateLimiter = require("../middleware/rateLimiter");
const upload = require("../config/upload");
const taskModel = require("../models/taskModel");

router.post(
  "/",
  authMiddleware,
  rateLimiter,
  upload.single("file"),
  createTask
);

router.get("/", authMiddleware, getTasks);

router.get("/:id", authMiddleware, getTaskById);

router.put("/:id", authMiddleware, requireRole("worker", "admin"), updateTask);

router.post(
  "/assign",
  authMiddleware,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { taskId, workerId } = req.body;

      if (!taskId || !workerId) {
        return res
          .status(400)
          .json({ error: "taskId and workerId are required" });
      }

      const updated = await taskModel.updateTask(taskId, {
        worker_id: workerId,
        status: "assigned",
      });

      if (!updated) {
        return res.status(404).json({ error: "Task not found" });
      }

      req.app.get("io")?.emit("task_update", {
        ...updated,
        taskId: updated.id,
      });

      return res.json({ message: "Task assigned", task: updated });
    } catch (err) {
      console.error("Assign task error:", err.message);
      return res.status(500).json({ error: "Failed to assign task" });
    }
  }
);

router.post(
  "/upload-result/:id",
  authMiddleware,
  requireRole("worker", "admin"),
  upload.single("file"),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!req.file) {
        return res.status(400).json({ error: "Result file is required" });
      }

      const existing = await taskModel.getTaskById(id);
      if (!existing) {
        return res.status(404).json({ error: "Task not found" });
      }

      if (req.user.role !== "admin" && existing.worker_id !== req.user.id) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const resultUrl = req.file.path;

      const updated = await taskModel.updateTask(id, {
        status: "completed",
        result: "done",
        result_url: resultUrl,
        progress: 100,
        completed_at: new Date(),
      });

      req.app.get("io")?.emit("task_update", {
        ...updated,
        taskId: updated.id,
      });

      return res.json(updated);
    } catch (err) {
      console.error("Upload result error:", err.message);
      return res.status(500).json({ error: "Failed to upload result" });
    }
  }
);

module.exports = router;
