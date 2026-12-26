const pool = require("../config/db");

const TASK_SELECT = `
  SELECT t.*, w.email AS worker_email, u.email AS user_email
  FROM tasks t
  LEFT JOIN users w ON t.worker_id = w.id
  LEFT JOIN users u ON t.user_id = u.id
`;

const createTask = async (title, description, priority, userId, fileUrl) => {
  const result = await pool.query(
    `INSERT INTO tasks (title, description, priority, user_id, worker_id, file_url)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [title, description, priority, userId, null, fileUrl]
  );
  return result.rows[0];
};

const getAllTasks = async () => {
  const res = await pool.query(`${TASK_SELECT} ORDER BY t.id DESC`);
  return res.rows;
};

const getTaskById = async (id) => {
  const result = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
  return result.rows[0];
};

const updateTask = async (id, data) => {
  const {
    status = null,
    result = null,
    progress = null,
    retry_count = null,
    started_at = null,
    completed_at = null,
    worker_id = null,
    result_url = null,
  } = data;

  const res = await pool.query(
    `UPDATE tasks SET
      status = COALESCE($1, status),
      result = COALESCE($2, result),
      progress = COALESCE($3, progress),
      retry_count = COALESCE($4, retry_count),
      started_at = COALESCE($5, started_at),
      completed_at = COALESCE($6, completed_at),
      worker_id = COALESCE($7, worker_id),
      result_url = COALESCE($8, result_url)
      WHERE id = $9 RETURNING *`,
    [
      status,
      result,
      progress,
      retry_count,
      started_at,
      completed_at,
      worker_id,
      result_url,
      id,
    ]
  );

  if (!res.rows[0]) return undefined;
  return getTaskById(res.rows[0].id);
};

const getTasksByWorker = async (workerId) => {
  const result = await pool.query(
    `${TASK_SELECT} WHERE t.worker_id = $1 ORDER BY t.id DESC`,
    [workerId]
  );
  return result.rows;
};

const getTasksByUser = async (userId) => {
  const result = await pool.query(
    `${TASK_SELECT} WHERE t.user_id = $1 ORDER BY t.id DESC`,
    [userId]
  );
  return result.rows;
};

const getPendingTasks = async () => {
  const res = await pool.query("SELECT * FROM tasks WHERE status = 'pending'");
  return res.rows;
};

module.exports = {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  getTasksByWorker,
  getTasksByUser,
  getPendingTasks,
};
