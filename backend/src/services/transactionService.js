const pool = require('../db/pool');
const atomic = require('../db/atomic');
const { paise, round2 } = require('../utils/money');
const categoryService = require('./categoryService');

// Deterministic merchant -> category rules
const MERCHANT_RULES = [
  { match: /swiggy|zomato|dominos|mcdonald|kfc|restaurant|cafe|food/i, category: 'Food' },
  { match: /bigbasket|blinkit|zepto|grofers|grocery|supermarket|dmart/i, category: 'Groceries' },
  { match: /uber|ola|rapido|metro|irctc|railway|petrol|fuel/i, category: 'Transport' },
  { match: /myntra|meesho|shopping/i, category: 'Shopping' },
  { match: /netflix|spotify|prime|hotstar|subscription/i, category: 'Subscriptions' },
  { match: /electricity|water|gas|broadband|recharge|bill/i, category: 'Bills' },
  { match: /pharmacy|hospital|clinic|apollo|health/i, category: 'Health' },
  { match: /rent|landlord/i, category: 'Rent' },
  { match: /udemy|coursera|college|tuition|book/i, category: 'Education' },
  { match: /salon|barber|spa|personal/i, category: 'Personal Care' },
  { match: /movie|cinema|pvr|inox|game/i, category: 'Entertainment' },
  { match: /flight|hotel|travel|makemytrip|goibibo/i, category: 'Travel' },
];

function categorizeByMerchant(merchant) {
  if (!merchant) return 'Miscellaneous';
  for (const r of MERCHANT_RULES) {
    if (r.match.test(merchant)) return r.category;
  }
  return null; // ambiguous -> AI later
}

async function resolveCategory(userId, name) {
  const cat = await categoryService.getOrCreate(userId, name);
  return cat.id;
}

async function createTransaction(userId, data, opts = {}) {
  const {
    amount, type = 'expense', merchant, category, occurred_at, source = 'manual',
    status = 'USER_CONFIRMED', payment_reference, notes, external_id, idempotency_key,
  } = data;

  paise(amount);
  validate(data);
  let categoryName = category;
  if (!categoryName && merchant) {
    const saved = await pool.query('SELECT c.name FROM category_preferences p JOIN categories c ON c.id=p.category_id WHERE p.user_id=$1 AND p.merchant=lower(trim($2))', [userId, merchant]);
    categoryName = saved.rows[0]?.name;
  }
  categoryName ||= categorizeByMerchant(merchant);
  if (!categoryName && type === 'expense' && merchant) {
    const {hasKey,decide} = require('./sarvam/sarvamClient');
    if (hasKey()) {
      const categories = await categoryService.listForUser(userId);
      const criteria = Object.fromEntries(categories.slice(0,100).map((c,i)=>['c'+i,c.name]));
      try {
        const decision = await decide({merchant,description:notes},{category:{type:'choice',instructions:'Select the purchase category. Use Miscellaneous when there is insufficient detail.',criteria}});
        const answer = decision.answers?.category;
        if (answer?.probabilities?.[answer.choice]>=0.8) categoryName=criteria[answer.choice];
      } catch { /* Manual entry remains available during provider outages. */ }
    }
  }
  const categoryId = await resolveCategory(userId, categoryName || 'Miscellaneous');
  return atomic(async client => {
    await lockProfile(client, userId);
    const prior = await client.query(
      'SELECT * FROM transactions WHERE user_id=$1 AND ((source=$2 AND external_id=$3) OR idempotency_key=$4 OR (payment_reference=$5 AND amount=$6 AND type=$7)) LIMIT 1',
      [userId, source, external_id || null, idempotency_key || null, payment_reference || null, amount, type]);
    if (prior.rowCount) {
      let tx=prior.rows[0];
      if (source==='statement_import' && ['DETECTED','UNVERIFIED'].includes(tx.status)) {
        const posted=posting(amount,type,status);
        await adjust(client,userId,posted,tx.posted_amount);
        tx=(await client.query('UPDATE transactions SET posted_amount=$2,status=$3 WHERE id=$1 RETURNING *',[tx.id,posted,status])).rows[0];
        await client.query('INSERT INTO transaction_verification_events(transaction_id,status,evidence) VALUES ($1,$2,$3)',[tx.id,status,'Reviewed statement']);
        await client.query('INSERT INTO transaction_sources(transaction_id,source_type) VALUES ($1,$2)',[tx.id,source]);
      }
      return { transaction:tx, duplicate:true };
    }
    const { rows } = await client.query(
      `INSERT INTO transactions (user_id,amount,type,merchant,category_id,occurred_at,source,status,payment_reference,notes,external_id,idempotency_key,posted_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [userId, round2(amount), type, merchant || null, categoryId, occurred_at || new Date(), source, status, payment_reference || null, notes || null, external_id || null, idempotency_key || null, posting(amount,type,status)]
    );
    const tx = rows[0];
    // record source
    await client.query(`INSERT INTO transaction_sources (transaction_id,source_type,raw_payload) VALUES ($1,$2,$3)`, [tx.id, source, data.raw_payload || null]);
    // verification event
    await client.query(`INSERT INTO transaction_verification_events (transaction_id,status,evidence) VALUES ($1,$2,$3)`, [tx.id, status, opts.evidence || null]);
    await adjust(client,userId,tx.posted_amount,0);
    return { transaction: tx, duplicate: false };
  });
}

function validate(data) {
  if (data.amount !== undefined) paise(data.amount);
  if (data.occurred_at && !Number.isFinite(new Date(data.occurred_at).getTime())) throw Object.assign(new Error('Invalid transaction date'),{status:400});
  if (data.merchant != null && (typeof data.merchant!=='string' || data.merchant.length>250)) throw Object.assign(new Error('Invalid merchant'),{status:400});
  if (data.category != null && (typeof data.category!=='string' || data.category.length>100)) throw Object.assign(new Error('Invalid category'),{status:400});
  if (data.type && !['income','expense','refund','transfer'].includes(data.type)) throw Object.assign(new Error('Invalid transaction type'), {status:400});
  if (data.status && !['USER_CONFIRMED','DETECTED','UNVERIFIED','FAILED','REVERSED'].includes(data.status)) throw Object.assign(new Error('Invalid transaction status'), {status:400});
}
function posting(amount,type,status) {
  if (!['USER_CONFIRMED','VERIFIED'].includes(status) || type === 'transfer') return 0;
  return (type === 'expense' ? -1 : 1) * paise(amount) / 100;
}
async function lockProfile(client,userId) {
  const p = await client.query('SELECT onboarding_complete FROM financial_profiles WHERE user_id=$1 FOR UPDATE',[userId]);
  if (!p.rows[0]?.onboarding_complete) throw Object.assign(new Error('Complete onboarding first'),{status:409});
}
async function adjust(client,userId,current,previous) {
  await client.query("UPDATE money_jars SET balance=balance+$2::numeric-$3::numeric WHERE user_id=$1 AND kind='spendable'",[userId,current,previous]);
  await client.query('UPDATE financial_profiles SET current_balance=(SELECT SUM(balance) FROM money_jars WHERE user_id=$1) WHERE user_id=$1',[userId]);
}

async function listTransactions(userId, filters = {}, all = false) {
  const params = [userId];
  let where = 'WHERE t.user_id=$1';
  if (filters.category) { params.push(filters.category); where += ` AND c.name=$${params.length}`; }
  if (filters.type) { params.push(filters.type); where += ` AND t.type=$${params.length}`; }
  if (filters.from) { params.push(filters.from); where += ` AND t.occurred_at >= $${params.length}`; }
  if (filters.to) { params.push(/^\d{4}-\d{2}-\d{2}$/.test(filters.to) ? filters.to+"T23:59:59.999" : filters.to); where += ` AND t.occurred_at <= $${params.length}`; }
  if (filters.search) { params.push(`%${filters.search}%`); where += ` AND (t.merchant ILIKE $${params.length} OR t.notes ILIKE $${params.length})`; }
  const { rows } = await pool.query(
    `SELECT t.*, c.name AS category_name FROM transactions t LEFT JOIN categories c ON c.id=t.category_id ${where} ORDER BY t.occurred_at DESC ${all ? '' : 'LIMIT 200'}`,
    params
  );
  return rows;
}

async function updateTransaction(userId, id, data) {
  const fields = [];
  const params = [userId, id];
  // build dynamic
  const allowed = ['amount','type','merchant','occurred_at','status','payment_reference','notes'];
  for (const k of allowed) {
    if (data[k] !== undefined) {
      params.push(data[k]);
      fields.push(`${k}=$${params.length}`);
    }
  }
  if (data.category) {
    const cat = await categoryService.getOrCreate(userId, data.category);
    params.push(cat.id);
    fields.push(`category_id=$${params.length}`);
    // remember correction: nothing special, category exists
  }
  if (!fields.length) return null;
  validate(data);
  return atomic(async client => {
    await lockProfile(client,userId);
    const old = (await client.query('SELECT * FROM transactions WHERE user_id=$1 AND id=$2 FOR UPDATE',[userId,id])).rows[0];
    if (!old) return null;
    const next = {...old,...data};
    params.push(posting(next.amount,next.type,next.status));
    fields.push('posted_amount=$'+params.length);
    const updated = (await client.query(`UPDATE transactions SET ${fields.join(',')}, updated_at=NOW() WHERE user_id=$1 AND id=$2 RETURNING *`,params)).rows[0];
    await adjust(client,userId,updated.posted_amount,old.posted_amount);
    if (data.category && updated.merchant) await client.query('INSERT INTO category_preferences VALUES ($1,lower(trim($2)),$3) ON CONFLICT(user_id,merchant) DO UPDATE SET category_id=excluded.category_id',[userId,updated.merchant,updated.category_id]);
    if (old.status !== updated.status) await client.query('INSERT INTO transaction_verification_events(transaction_id,status) VALUES ($1,$2)',[id,updated.status]);
    return updated;
  });
}
async function deleteTransaction(userId,id) {
  return atomic(async client => {
    await lockProfile(client,userId);
    const deleted = await client.query('DELETE FROM transactions WHERE user_id=$1 AND id=$2 RETURNING posted_amount',[userId,id]);
    if (!deleted.rowCount) return false;
    await adjust(client,userId,0,deleted.rows[0].posted_amount);
    return true;
  });
}
async function getBalance(userId) {
  return atomic(async client => {
    await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const { rows: jars } = await client.query(`SELECT * FROM money_jars WHERE user_id=$1`, [userId]);
    const spendable = jars.find(j => j.kind === 'spendable');
    const savings = jars.find(j => j.kind === 'savings');
    const { rows: prof } = await client.query(`SELECT p.*, u.full_name, p.next_income_date - CURRENT_DATE AS days_left FROM financial_profiles p JOIN users u ON u.id=p.user_id WHERE p.user_id=$1`, [userId]);
    const profile = prof[0];
    // today's spend
    const { rows: today } = await client.query(
      `SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE user_id=$1 AND type='expense' AND status IN ('VERIFIED','USER_CONFIRMED') AND occurred_at::date = CURRENT_DATE`,
      [userId]
    );
    const {rows:[totals]} = await client.query(`SELECT
      coalesce(sum(amount) filter(where type='income' and status in ('VERIFIED','USER_CONFIRMED')),0) AS income,
      coalesce(sum(amount) filter(where type='expense' and status in ('VERIFIED','USER_CONFIRMED')),0) AS expenses,
      count(*) filter(where status in ('DETECTED','UNVERIFIED'))::int AS pending
      FROM transactions WHERE user_id=$1`,[userId]);
    const todaySpend = Number(today[0].s);
    const dailyLimit = Number(profile?.daily_limit || 0);
    const daysLeft = profile?.days_left;
    const flexible = Math.max(0, Math.round(Number(spendable?.balance || 0) * 100));
    const unfunded = Math.max(0, Number(profile?.fixed_expenses || 0) -
      jars.filter(j => j.reserve_field).reduce((sum, j) => sum + Number(j.balance), 0));
    const minimumShortfall = Math.max(0, Number(profile?.savings_floor || 0) - Number(savings?.balance || 0));
    const available = Math.max(0, flexible - Math.round(unfunded * 100) - Math.round(minimumShortfall * 100));
    const safeToday = daysLeft > 0
      ? Math.min(Math.floor(available / daysLeft), dailyLimit > 0
        ? Math.max(0, Math.round((dailyLimit - todaySpend) * 100)) : available) / 100
      : null;
    return {
      ...totals,
      balanceBasis: 'user-recorded estimate',
      reserved: round2(jars.filter(j=>j.kind==='custom').reduce((sum,j)=>sum+Math.round(Number(j.balance)*100),0)/100),
      jars,
      spendable: Number(spendable?.balance || 0),
      savings: Number(savings?.balance || 0),
      total: jars.reduce((a, j) => a + Math.round(Number(j.balance)*100), 0) / 100,
      profile,
      todaySpend: round2(todaySpend),
      dailyRemaining: round2(dailyLimit - todaySpend),
      dailyLimit, daysLeft, safeToday,
    };
  });
}

module.exports = { createTransaction, listTransactions, updateTransaction, deleteTransaction, getBalance, categorizeByMerchant };
