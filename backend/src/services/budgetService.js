const pool = require('../db/pool');
const { round2 } = require('../utils/money');

function elapsedDays(period) {
  const date=new Date();
  return period==='day' ? 1 : period==='week' ? ((date.getDay()+6)%7)+1 : date.getDate();
}
function periodLength(period) {
  const date=new Date();
  return period==='day' ? 1 : period==='week' ? 7 : new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
}
async function list(userId) {
  const { rows } = await pool.query(
    `SELECT b.*, c.name AS category_name FROM budgets b JOIN categories c ON c.id=b.category_id WHERE b.user_id=$1`,
    [userId]
  );
  // compute spent this month per category
  const out = [];
  for (const b of rows) {
    const { rows: s } = await pool.query(
      `SELECT COALESCE(SUM(amount),0) AS spent FROM transactions
       WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND category_id=$2 AND type='expense'
       AND date_trunc($3, occurred_at) = date_trunc($3, CURRENT_DATE)`,
      [userId, b.category_id,b.period]
    );
    const spent = Number(s[0].spent);
    out.push({
      ...b,
      predicted:round2(spent * periodLength(b.period) / elapsedDays(b.period)),
      spent: round2(spent),
      remaining: round2(Number(b.monthly_limit) - spent),
      percent: b.monthly_limit > 0 ? round2((spent / Number(b.monthly_limit)) * 100) : 0,
    });
  }
  return out;
}

async function upsert(userId, categoryId, limit, period="month") {
  require('../utils/money').paise(limit,true);
  if (!['day','week','month'].includes(period)) throw Object.assign(new Error('Unknown budget period'),{status:400});
  const { rows } = await pool.query(
    `INSERT INTO budgets (user_id,category_id,monthly_limit,period) SELECT $1,$2,$3,$4 FROM categories WHERE id=$2 AND (user_id IS NULL OR user_id=$1)
     ON CONFLICT (user_id,category_id,period) DO UPDATE SET monthly_limit=$3, updated_at=NOW() RETURNING *`,
    [userId, categoryId, limit,period]
  );
  if (!rows.length) throw Object.assign(new Error('Category unavailable'),{status:400});
  return rows[0];
}

async function remove(userId, id) {
  const r = await pool.query(`DELETE FROM budgets WHERE user_id=$1 AND id=$2`, [userId, id]);
  return r.rowCount > 0;
}

async function status(userId) {
  const budgets = await list(userId);
  return budgets.map(b => ({
    category: b.category_name,
    limit: Number(b.monthly_limit),
    spent: b.spent,
    remaining: b.remaining,
    percent: b.percent,
    warning: b.percent >= 80 && b.percent < 100,
    exceeded: b.spent > Number(b.monthly_limit),
  }));
}

module.exports = { list, upsert, remove, status };
