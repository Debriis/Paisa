const atomic = require('../db/atomic');
const { paise } = require('../utils/money');
const pool = require('../db/pool');

function toNumber(v, fallback = 0) {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  if (Number.isNaN(n)) throw Object.assign(new Error('Invalid number'), { status: 400 });
  return n;
}

function normalizeDate(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s === '') return null;
  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(s + 'T00:00:00Z');
    if (Number.isNaN(d.getTime())) throw Object.assign(new Error('Enter a valid date in YYYY-MM-DD format'), { status: 400 });
    return s;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    const yyyy = m[3];
    const d = new Date(`${yyyy}-${mm}-${dd}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) throw Object.assign(new Error('Enter a valid date in YYYY-MM-DD format'), { status: 400 });
    return `${yyyy}-${mm}-${dd}`;
  }
  // Fallback: try native parse
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  throw Object.assign(new Error('Enter a valid date in YYYY-MM-DD format'), { status: 400 });
}

function validateAmount(name, v) {
  try {
    paise(v, true);
  } catch (e) {
    throw Object.assign(new Error(`${name} must be a valid amount with up to two decimal places`), { status: 400 });
  }
  const n = toNumber(v, 0);
  if (n < 0) throw Object.assign(new Error(`${name} cannot be negative`), { status: 400 });
  return n;
}

async function getProfile(req, res, next) {
  try {
    const { rows } = await pool.query(`SELECT p.*, u.full_name FROM financial_profiles p JOIN users u ON u.id=p.user_id WHERE p.user_id=$1`, [req.userId]);
    const { rows: jars } = await pool.query(`SELECT * FROM money_jars WHERE user_id=$1`, [req.userId]);
    res.json({ profile: rows[0], jars });
  } catch (e) { next(e); }
}

async function updateProfile(req, res, next) {
  try {
    const b = req.body || {};
    const fields = []; const params = [req.userId];
    const allowed = ['monthly_income','fixed_expenses','savings_target','daily_limit','income_frequency','next_income_date'];
    for (const k of allowed) {
      if (b[k] !== undefined) {
        if (k === 'next_income_date') {
          const nd = normalizeDate(b[k]);
          params.push(nd);
        } else if (k === 'income_frequency') {
          params.push(b[k] || 'monthly');
        } else {
          validateAmount(k.replace(/_/g, ' '), b[k]);
          params.push(toNumber(b[k], 0));
        }
        fields.push(`${k}=$${params.length}`);
      }
    }
    if (fields.length) {
      await pool.query(`UPDATE financial_profiles SET ${fields.join(',')}, updated_at=NOW() WHERE user_id=$1`, params);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
}

async function onboarding(req, res, next) {
  try {
    const b = req.body || {};
    let alreadyComplete = false;
    await atomic(async client => {
      const profile = await client.query('SELECT onboarding_complete FROM financial_profiles WHERE user_id=$1 FOR UPDATE', [req.userId]);
      if (profile.rows[0] && profile.rows[0].onboarding_complete) {
        alreadyComplete = true;
        return;
      }
      const monthlyIncome = validateAmount('Monthly income', b.monthly_income ?? 0);
      const opening = validateAmount('Current balance', b.current_balance ?? 0);
      const fixed = validateAmount('Fixed expenses', b.fixed_expenses ?? 0);
      const savings = validateAmount('Savings target', b.savings_target ?? 0);
      const daily = validateAmount('Daily spending limit', b.daily_limit ?? 0);
      const freq = b.income_frequency || 'monthly';
      const nextDate = normalizeDate(b.next_income_date);
      if (fixed + savings > monthlyIncome) {
        throw Object.assign(new Error('Planned fixed expenses and savings target cannot exceed monthly income'), { status: 400 });
      }
      await client.query(
        `UPDATE financial_profiles SET monthly_income=$2, current_balance=$3, fixed_expenses=$4, savings_target=$5, daily_limit=$6, income_frequency=$7, next_income_date=$8, onboarding_complete=TRUE, updated_at=NOW() WHERE user_id=$1`,
        [req.userId, monthlyIncome, opening, fixed, savings, daily, freq, nextDate]
      );
      const categories = [['Food', b.food], ['Transport', b.travel], ['Entertainment', b.fun]]
        .map(([name, value]) => [name, validateAmount(name, value ?? 0)]);
      const planned = categories.reduce((total, [, limit]) => total + paise(limit, true), 0);
      if (planned && planned + paise(fixed, true) + paise(savings, true) > paise(opening, true)) {
        throw Object.assign(new Error('Your planned jars exceed your current balance.'), { status: 400 });
      }
      for (const [name, limit] of categories) {
        if (!limit) continue;
        const category = await client.query(
          'SELECT id FROM categories WHERE user_id IS NULL AND name=$1 LIMIT 1', [name]
        );
        if (!category.rowCount) throw Object.assign(new Error('Please seed the system categories first.'), {status: 503});
        await client.query(`INSERT INTO budgets (user_id,category_id,monthly_limit,period)
          VALUES ($1,$2,$3,'month') ON CONFLICT (user_id,category_id,period)
          DO UPDATE SET monthly_limit=excluded.monthly_limit`, [req.userId, category.rows[0].id, limit]);
      }
      // Fund jars only with actual available balance; planned allocations are stored in the profile.
      let remaining = opening;
      const fixedFunded = Math.min(fixed, remaining);
      remaining -= fixedFunded;
      const savingsFunded = Math.min(savings, remaining);
      remaining -= savingsFunded;
      const spendableFunded = remaining > 0 ? remaining : 0;
      await client.query(`UPDATE money_jars SET balance=$1 WHERE user_id=$2 AND kind='spendable'`, [spendableFunded, req.userId]);
      await client.query(`UPDATE money_jars SET balance=$1, target=$2 WHERE user_id=$3 AND kind='savings'`, [savingsFunded, savings, req.userId]);
      const { rows: fj } = await client.query(`SELECT id FROM money_jars WHERE user_id=$1 AND kind='custom' AND name='Fixed Expenses'`, [req.userId]);
      if (!fixed && !fj.length) return;
      if (fj.length) {
        await client.query(`UPDATE money_jars SET balance=$1, target=$3, locked=TRUE WHERE id=$2`, [fixedFunded, fj[0].id, fixed]);
      } else {
        await client.query(`INSERT INTO money_jars (user_id,name,kind,balance,locked,target) VALUES ($1,'Fixed Expenses','custom',$2,TRUE,$3)`, [req.userId, fixedFunded, fixed]);
      }
    });

    res.json({ ok: true, alreadyComplete });
  } catch (e) { next(e); }
}

module.exports = { getProfile, updateProfile, onboarding };
