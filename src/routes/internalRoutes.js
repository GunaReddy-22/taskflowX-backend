const express = require("express");
const router = express.Router();

const INTERNAL_SECRET =
  process.env.INTERNAL_SECRET || "dev_internal_secret_change_me";

router.post("/task-update", async (req, res) => {
  try {
    const providedSecret = req.headers["x-internal-secret"];
    if (providedSecret !== INTERNAL_SECRET) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const taskId = req.body.taskId || req.body.id;
    if (!taskId) {
      return res.status(400).json({ error: "taskId is required" });
    }

    const payload = {
      ...req.body,
      taskId,
    };

    req.app.get("io")?.emit("task_update", payload);

    return res.json({ message: "Update broadcasted" });
  } catch (err) {
    console.error("Internal update error:", err.message);
    return res.status(500).json({ error: "Internal error" });
  }
});

module.exports = router;
