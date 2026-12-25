const pool = require('../db/pool');
const { round2 } = require('../utils/money');

async function weekly(userId) {
  const { rows } = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense,
       COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) AS income
     FROM transactions WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND occurred_at >= NOW() - INTERVAL '7 days'`,
    [userId]
  );
  const { rows: prev } = await pool.query(
    `SELECT COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense
     FROM transactions WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND occurred_at >= NOW() - INTERVAL '14 days' AND occurred_at < NOW() - INTERVAL '7 days'`,
    [userId]
  );
  const { rows: cats } = await pool.query(
    `SELECT c.name, COALESCE(SUM(t.amount),0) AS spent
     FROM transactions t JOIN categories c ON c.id=t.category_id
     WHERE t.user_id=$1 AND t.status IN ('USER_CONFIRMED','VERIFIED') AND t.type='expense' AND t.occurred_at >= NOW() - INTERVAL '7 days'
     GROUP BY c.name ORDER BY spent DESC`,
    [userId]
  );
  const { rows: largest } = await pool.query(
    `SELECT merchant, amount, occurred_at FROM transactions WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND type='expense' AND occurred_at >= NOW() - INTERVAL '7 days' ORDER BY amount DESC LIMIT 5`,
    [userId]
  );
  const { rows: recurring } = await pool.query(
    `SELECT merchant, COUNT(*) AS cnt, SUM(amount) AS total FROM transactions
     WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND type='expense' AND occurred_at >= NOW() - INTERVAL '30 days'
     GROUP BY merchant HAVING COUNT(*) >= 2 ORDER BY total DESC LIMIT 5`,
    [userId]
  );
  const expense = Number(rows[0].expense);
  const income = Number(rows[0].income);
  return {
    budgetViolations:(await require('./budgetService').list(userId)).filter(b=>b.remaining<0),
    savingsGoals:await require('./goalService').list(userId),
    period: 'weekly',
    expense: round2(expense),
    income: round2(income),
    savings: round2(income - expense),
    previousWeekExpense: round2(Number(prev[0].expense)),
    change: round2(expense - Number(prev[0].expense)),
    categories: cats.map(c => ({ name: c.name, spent: round2(Number(c.spent)) })),
    largestExpenses: largest,
    recurring,
  };
}

async function monthly(userId) {
  const { rows } = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) AS income,
       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense
     FROM transactions WHERE user_id=$1 AND status IN ('USER_CONFIRMED','VERIFIED') AND date_trunc('month', occurred_at)=date_trunc('month', CURRENT_DATE)`,
    [userId]
  );
  const income = Number(rows[0].income);
  const expense = Number(rows[0].expense);
  const { rows: cats } = await pool.query(
    `SELECT c.name, COALESCE(SUM(t.amount),0) AS spent
     FROM transactions t JOIN categories c ON c.id=t.category_id
     WHERE t.user_id=$1 AND t.status IN ('USER_CONFIRMED','VERIFIED') AND t.type='expense' AND date_trunc('month', t.occurred_at)=date_trunc('month', CURRENT_DATE)
     GROUP BY c.name ORDER BY spent DESC`,
    [userId]
  );
  // projected month-end expense based on daily average so far
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const projected = dayOfMonth > 0 ? (expense / dayOfMonth) * daysInMonth : expense;
  return {
    recurring:(await pool.query("SELECT merchant,count(*)::int AS occurrences,sum(amount) AS total FROM transactions WHERE user_id=$1 AND type='expense' AND status IN ('USER_CONFIRMED','VERIFIED') AND date_trunc('month',occurred_at)=date_trunc('month',CURRENT_DATE) GROUP BY merchant,amount HAVING count(*)>=2",[userId])).rows,
    period: 'monthly',
    income: round2(income),
    expense: round2(expense),
    savings: round2(income - expense),
    savingsRate: income > 0 ? round2(((income - expense) / income) * 100) : 0,
    categories: cats.map(c => ({ name: c.name, spent: round2(Number(c.spent)) })),
    projectedMonthEndExpense: round2(projected),
  };
}

module.exports = { weekly, monthly };
