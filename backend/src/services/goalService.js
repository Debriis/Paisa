const pool = require('../db/pool');
const { paise } = require('../utils/money');

async function list(userId) {
  const { rows } = await pool.query(`SELECT * FROM savings_goals WHERE user_id=$1 ORDER BY created_at DESC`, [userId]);
  return rows;
}
async function create(userId, data) {
  paise(data.target_amount);
  paise(data.current_amount ?? 0,true);
  if (!data.name?.trim()) throw Object.assign(new Error('Enter a goal name'),{status:400});
  const { rows } = await pool.query(
    `INSERT INTO savings_goals (user_id,name,target_amount,current_amount,target_date) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [userId, data.name, data.target_amount, data.current_amount || 0, data.target_date || null]
  );
  return rows[0];
}
async function update(userId, id, data) {
  if (data.target_amount !== undefined) paise(data.target_amount);
  if (data.current_amount !== undefined) paise(data.current_amount,true);
  const fields=[]; const params=[userId,id];
  if (data.name !== undefined) { params.push(data.name); fields.push(`name=$${params.length}`); }
  if (data.target_amount !== undefined) { params.push(data.target_amount); fields.push(`target_amount=$${params.length}`); }
  if (data.current_amount !== undefined) { params.push(data.current_amount); fields.push(`current_amount=$${params.length}`); }
  if (data.target_date !== undefined) { params.push(data.target_date); fields.push(`target_date=$${params.length}`); }
  if (!fields.length) return null;
  const { rows } = await pool.query(`UPDATE savings_goals SET ${fields.join(',')}, updated_at=NOW() WHERE user_id=$1 AND id=$2 RETURNING *`, params);
  return rows[0] || null;
}
async function remove(userId, id) {
  const r = await pool.query(`DELETE FROM savings_goals WHERE user_id=$1 AND id=$2`, [userId, id]);
  return r.rowCount > 0;
}
module.exports = { list, create, update, remove };
