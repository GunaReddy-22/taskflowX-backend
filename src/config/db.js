const { Pool } = require("pg");

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.PG_SSL === "true" ||
        (process.env.DATABASE_URL.includes("sslmode=require"))
          ? { rejectUnauthorized: false }
          : false,
    })
  : new Pool({
      user: process.env.PGUSER || "postgres",
      host: process.env.PGHOST || "localhost",
      database: process.env.PGDATABASE || "taskflow",
      password: process.env.PGPASSWORD || "password",
      port: Number(process.env.PGPORT) || 5432,
    });

module.exports = pool;
