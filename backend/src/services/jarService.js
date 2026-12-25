const pool = require('../db/pool');
const { paise } = require('../utils/money');

async function list(userId) {
  const { rows } = await pool.query(`SELECT * FROM money_jars WHERE user_id=$1 ORDER BY created_at`, [userId]);
  return rows;
}

async function create(userId, name, kind = 'custom', target = null) {
  if (kind !== 'custom') throw Object.assign(new Error('Primary jars already exist'), {status:400});
  const { rows } = await pool.query(
    `INSERT INTO money_jars (user_id,name,kind,target) VALUES ($1,$2,$3,$4) RETURNING *`,
    [userId, name, kind, target]
  );
  return rows[0];
}

async function transfer(userId, fromId, toId, amount, reason, requestId) {
  paise(amount);
  if (fromId === toId) throw Object.assign(new Error("Choose different jars"),{status:400});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM financial_profiles WHERE user_id=$1 FOR UPDATE',[userId]);
    if (requestId) {
      const prior = (await client.query('SELECT * FROM jar_allocations WHERE user_id=$1 AND request_id=$2',[userId,requestId])).rows[0];
      if (prior) {
        if (prior.from_jar_id !== fromId || prior.to_jar_id !== toId || Number(prior.amount) !== Number(amount)) throw Object.assign(new Error('Transfer request already used'),{status:409});
        await client.query('COMMIT');
        return {ok:true, duplicate:true};
      }
    }
    const { rows: f } = await client.query(`SELECT * FROM money_jars WHERE id=$1 AND user_id=$2 FOR UPDATE`, [fromId, userId]);
    const { rows: t } = await client.query(`SELECT * FROM money_jars WHERE id=$1 AND user_id=$2 FOR UPDATE`, [toId, userId]);
    if (!f.length || !t.length) throw Object.assign(new Error('Jar not found'), { status: 404 });
    if (f[0].locked) throw Object.assign(new Error('Source jar is locked'),{status:400});
    if (Number(f[0].balance) < Number(amount)) throw Object.assign(new Error('Insufficient funds in source jar'), { status: 400 });
    await client.query(`UPDATE money_jars SET balance=balance-$1, updated_at=NOW() WHERE id=$2`, [amount, fromId]);
    await client.query(`UPDATE money_jars SET balance=balance+$1, updated_at=NOW() WHERE id=$2`, [amount, toId]);
    await client.query(`INSERT INTO jar_allocations (user_id,from_jar_id,to_jar_id,amount,reason,request_id) VALUES ($1,$2,$3,$4,$5,$6)`, [userId, fromId, toId, amount, reason || null, requestId || null]);
    await client.query('COMMIT');
    return { ok: true };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function addToSavings(userId, amount, requestId) {
  // move from spendable to savings
  const jars = await list(userId);
  const sp = jars.find(j => j.kind === 'spendable');
  const sv = jars.find(j => j.kind === 'savings');
  if (!sp || !sv) throw new Error('Jars not found');
  return transfer(userId, sp.id, sv.id, amount, 'Manual savings', requestId);
}

async function setLock(userId, jarId, locked) {
  const { rows } = await pool.query(`UPDATE money_jars SET locked=$1, updated_at=NOW() WHERE id=$2 AND user_id=$3 RETURNING *`, [locked, jarId, userId]);
  return rows[0];
}

async function allocationHistory(userId) {
  const { rows } = await pool.query(
    `SELECT ja.*, fj.name AS from_name, tj.name AS to_name FROM jar_allocations ja
     LEFT JOIN money_jars fj ON fj.id=ja.from_jar_id
     LEFT JOIN money_jars tj ON tj.id=ja.to_jar_id
     WHERE ja.user_id=$1 ORDER BY ja.created_at DESC LIMIT 100`,
    [userId]
  );
  return rows;
}

module.exports = { list, create, transfer, addToSavings, setLock, allocationHistory };
