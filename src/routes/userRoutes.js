const express = require("express");
const router = express.Router();
const userModel = require("../models/userModel");
const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = authMiddleware;

router.get("/workers", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const workers = await userModel.getAllWorkers();
    return res.json(workers);
  } catch (err) {
    console.error("Fetch workers error:", err.message);
    return res.status(500).json({ error: "Failed to fetch workers" });
  }
});

module.exports = router;
