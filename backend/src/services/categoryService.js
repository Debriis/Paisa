const pool = require('../db/pool');

async function listForUser(userId) {
  const { rows } = await pool.query(
    `SELECT * FROM categories WHERE user_id IS NULL OR user_id=$1 ORDER BY is_system DESC, name`,
    [userId]
  );
  return rows;
}

async function getOrCreate(userId, name) {
  const { rows } = await pool.query(
    `SELECT * FROM categories WHERE (user_id IS NULL OR user_id=$1) AND LOWER(name)=LOWER($2) LIMIT 1`,
    [userId, name]
  );
  if (rows.length) return rows[0];
  const ins = await pool.query(
    `INSERT INTO categories (user_id,name,is_system) VALUES ($1,$2,FALSE) ON CONFLICT (user_id,name) DO UPDATE SET name=excluded.name RETURNING *`,
    [userId, name]
  );
  return ins.rows[0];
}

module.exports = { listForUser, getOrCreate };
