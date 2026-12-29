const test = require('node:test');
const assert = require('node:assert');

const app = require('../src/app');
const pool = require('../src/db/pool');
let server, BASE;

test.before(async () => {
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  BASE = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { await new Promise(resolve => server.close(resolve)); await pool.end(); });

async function req(path, opts = {}) {
  const r = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

async function registerLogin(email) {
  await req('/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
  const login = await req('/auth/login', { method: 'POST', body: { email, password: 'secret123' } });
  return login.token;
}

test('onboarding: 33000 income, 20 balance, 20000 fixed, 10000 savings is accepted', async () => {
  const email = `onb1_${Date.now()}@paisa.dev`;
  const token = await registerLogin(email);
  const r = await req('/profile/onboarding', { method: 'POST', token, body: {
    monthly_income: 33000, current_balance: 20, fixed_expenses: 20000, savings_target: 10000, daily_limit: 500,
  } });
  assert.equal(r.ok, true);
  const p = await req('/profile', { token });
  assert.equal(Number(p.profile.monthly_income), 33000);
  assert.equal(Number(p.profile.current_balance), 20);
  assert.equal(Number(p.profile.fixed_expenses), 20000);
  assert.equal(Number(p.profile.savings_target), 10000);
  const total = p.jars.reduce((a, j) => a + Number(j.balance), 0);
  assert.equal(total, 20);
});

test('onboarding: 20000 income with 25000 fixed and 10000 savings is rejected', async () => {
  const email = `onb2_${Date.now()}@paisa.dev`;
  const token = await registerLogin(email);
  await assert.rejects(req('/profile/onboarding', { method: 'POST', token, body: {
    monthly_income: 20000, current_balance: 1000, fixed_expenses: 25000, savings_target: 10000, daily_limit: 500,
  } }), /monthly income/i);
});

test('onboarding: 30000 balance with 20000 fixed and 5000 savings funds jars', async () => {
  const email = `onb3_${Date.now()}@paisa.dev`;
  const token = await registerLogin(email);
  const r = await req('/profile/onboarding', { method: 'POST', token, body: {
    monthly_income: 30000, current_balance: 30000, fixed_expenses: 20000, savings_target: 5000, daily_limit: 500,
  } });
  assert.equal(r.ok, true);
  const p = await req('/profile', { token });
  const fixed = p.jars.find(j => j.kind === 'custom' && j.name === 'Fixed Expenses');
  const savings = p.jars.find(j => j.kind === 'savings');
  const spendable = p.jars.find(j => j.kind === 'spendable');
  assert.equal(Number(fixed.balance), 20000);
  assert.equal(Number(savings.balance), 5000);
  assert.equal(Number(spendable.balance), 5000);
  const bal = await req('/transactions/balance', { token });
  assert.equal(Number(bal.total), 30000);
});

test('onboarding: retry does not duplicate jars or change saved data', async () => {
  const email = `onb4_${Date.now()}@paisa.dev`;
  const token = await registerLogin(email);
  await req('/profile/onboarding', { method: 'POST', token, body: {
    monthly_income: 50000, current_balance: 100000, fixed_expenses: 20000, savings_target: 5000, daily_limit: 500,
  } });
  const before = await req('/profile', { token });
  const retry = await req('/profile/onboarding', { method: 'POST', token, body: {
    monthly_income: 99999, current_balance: 1, fixed_expenses: 1, savings_target: 1, daily_limit: 1,
  } });
  assert.equal(retry.ok, true);
  assert.equal(retry.alreadyComplete, true);
  const after = await req('/profile', { token });
  assert.equal(after.jars.length, before.jars.length);
  assert.equal(Number(after.profile.monthly_income), 50000);
  assert.equal(Number(after.profile.current_balance), 100000);
  for (const j of before.jars) {
    const match = after.jars.find(x => x.id === j.id);
    assert.ok(match);
    assert.equal(Number(match.balance), Number(j.balance));
  }
});
test('onboarding funds reserves once and tracks only chosen category budgets', async () => {
  const token = await registerLogin(`jars_${Date.now()}@paisa.dev`);
  const next = new Date(Date.now() + 10 * 86400000).toISOString().slice(0,10);
  const plan = {
    monthly_income: 25000, current_balance: 20000, next_income_date: next,
    fixed_expenses: 6000, savings_target: 5000, daily_limit: 700,
    food: 4000, travel: 0, fun: 0,
  };
  const post = (path, body) => req(path, { method: 'POST', token, body });
  await assert.rejects(post('/profile/onboarding', { ...plan, food: 10000 }), /exceed/);
  await post('/profile/onboarding', plan);
  await post('/profile/onboarding', { ...plan, travel: 500 });
  const balance = await req('/transactions/balance', { token });
  assert.equal(balance.total, 20000);
  assert.equal(balance.spendable, 9000);
  assert.equal(balance.safeToday, 700);
  await post('/transactions', { category: 'Food', type: 'expense', amount: 250 });
  const { budgets } = await req('/budgets', { token });
  assert.deepEqual(budgets.map(b => [b.category_name, b.remaining]), [['Food', 3750]]);
  const after = await req('/transactions/balance', { token });
  assert.equal(after.total, 19750);
  assert.equal(after.safeToday, 450);
});
test('chat turns extract a clear amount without saving a plan or guessing an ambiguous answer', async () => {
  const token = await registerLogin(`chat_${Date.now()}@paisa.dev`);
  const turn = message => req('/profile/onboarding/turn', {
    token, method: 'POST', body: { field: 'monthly_income', message, question: 'When is your next allowance?' },
  });
  assert.equal((await turn('I get 25,000 rupees')).value, '25000');
  assert.equal((await turn('20,000 or 25,000')).value, null);
  assert.equal((await turn('నా భత్యం ₹500.')).value, '500');
  const bundled = await req('/profile/onboarding/turn', {method: 'POST', token,
    body: {field: 'rent', message: 'Rent 4,000, groceries 2,000 and electricity 500', question: 'What is your grocery estimate?'}});
  assert.equal(bundled.value, '4000');
  assert.deepEqual(bundled.updates, {rent: '4000', groceries: '2000', electricity: '500'});
  assert.equal((await req('/profile', { token })).profile.onboarding_complete, false);
});


test('student plan earmarks individual essentials and treats the minimum as part of preferred savings', async () => {
  const token = await registerLogin(`student_${Date.now()}@paisa.dev`);
  const plan = {
    monthly_income: 12000, current_balance: 10000, rent: 2500.50, groceries: 1200,
    electricity: 300, other_essentials: 0, fixed_expenses: 9999, savings_target: 1500,
    savings_floor: 500, food: 500, travel: 0, fun: 0,
    next_income_date: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
  };
  const post = body => req('/profile/onboarding', {method: 'POST', token, body});
  await assert.rejects(post({...plan, savings_floor: 1501}), /minimum savings/i);
  await assert.rejects(post({...plan, rent: 8600}), /monthly income|exceed/i);
  await post(plan);
  await post(plan);
  const balance = await req('/transactions/balance', { token });
  assert.equal(Number(balance.profile.savings_floor), 500);
  assert.equal(Number(balance.profile.fixed_expenses), 4000.50);
  assert.deepEqual(balance.jars.filter(j => j.reserve_field).map(j => [j.name, Number(j.balance)]).sort(), [
    ['Electricity', 300], ['Groceries', 1200], ['Rent', 2500.50],
  ]);
  assert.equal(balance.total, 10000);
  assert.equal(balance.savings, 1500);
  assert.equal(balance.spendable, 4499.50);
  assert.equal(balance.safeToday, Math.floor(449950 / balance.daysLeft) / 100);
  const update = body => req('/profile', {method: 'PUT', token, body});
  await assert.rejects(update({fixed_expenses: 6000}), /itemized/);
  await assert.rejects(update({savings_target: 100}), /minimum savings/i);
  await update({savings_floor: 250, savings_target: 1200});
  const updated = await req('/profile', {token});
  assert.equal(Number(updated.profile.savings_floor), 250);
  assert.equal(Number(updated.jars.find(j => j.kind === 'savings').balance), 1500);
});
