import { Pool } from "pg";

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "referee",
  password: process.env.DB_PASSWORD || "referee",
  database: process.env.DB_NAME || "referee_stats",
  max: 10,
});

export default pool;
