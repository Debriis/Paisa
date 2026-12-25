const atomic = require('../db/atomic');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const env = require('../config/env');

async function register(email, password, fullName) {
  const hash = await bcrypt.hash(password, 10);
  return atomic(async client => {
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name) VALUES ($1,$2,$3) RETURNING id,email,full_name`,
      [email.toLowerCase(), hash, fullName || null]
    );
    const user = rows[0];
    await client.query(`INSERT INTO financial_profiles (user_id) VALUES ($1)`, [user.id]);
    // create default jars
    await client.query(`INSERT INTO money_jars (user_id,name,kind,balance) VALUES ($1,'Spendable','spendable',0),($1,'Savings','savings',0)`, [user.id]);
    return user;
  });
}

async function login(email, password) {
  const { rows } = await pool.query(`SELECT id,email,password_hash,full_name FROM users WHERE email=$1`, [email.toLowerCase()]);
  if (!rows.length) throw Object.assign(new Error('Invalid credentials'), { status: 401 });
  const user = rows[0];
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw Object.assign(new Error('Invalid credentials'), { status: 401 });
  const token = jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  return { token, user: { id: user.id, email: user.email, full_name: user.full_name } };
}

module.exports = { register, login };
