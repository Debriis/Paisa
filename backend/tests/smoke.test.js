const test = require('node:test');
const assert = require('node:assert');

const app = require('../src/app');
const pool = require('../src/db/pool');
let server, BASE;
test.before(async () => {
  await new Promise(resolve => {server = app.listen(0,'127.0.0.1',resolve);});
  BASE = 'http://127.0.0.1:'+server.address().port;
});
test.after(async () => {await new Promise(resolve => server.close(resolve)); await pool.end();});

async function req(path, opts = {}) {
  const r = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

test('health endpoint', async () => {
  const r = await fetch(BASE + '/health');
  assert.equal(r.status, 200);
});

test('register/login/dedup flow', async () => {
  const email = `t${Date.now()}@paisa.dev`;
  await req('/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
  const login = await req('/auth/login', { method: 'POST', body: { email, password: 'secret123' } });
  const token = login.token;
  await req('/profile/onboarding', { method: 'POST', token, body: { monthly_income: 1000, current_balance: 1000, fixed_expenses: 0, savings_target: 100, daily_limit: 50 } });
  const r1 = await req('/transactions', { method: 'POST', token, body: { amount: 10, type: 'expense', merchant: 'Test', external_id: 'abc123', source: 'test' } });
  assert.equal(r1.duplicate, false);
  const r2 = await req('/transactions', { method: 'POST', token, body: { amount: 10, type: 'expense', merchant: 'Test', external_id: 'abc123', source: 'test' } });
  assert.equal(r2.duplicate, true);
  const send = (path,method,body) => req(path,{token,method,body});
  const balance = async () => (await send('/transactions/balance')).spendable;
  assert.equal(await balance(),890);
  await send('/transactions/'+r1.transaction.id,'PUT',{amount:15.12});
  assert.equal(await balance(),884.88);
  await send('/transactions/'+r1.transaction.id,'DELETE');
  assert.equal(await balance(),900);
  const pending = await send('/transactions','POST',{amount:25,type:'expense',status:'DETECTED',merchant:'Zomato'});
  assert.equal(await balance(),900);
  await send('/transactions/'+pending.transaction.id,'PUT',{status:'USER_CONFIRMED'});
  await send('/transactions','POST',{type:'refund',amount:0.1});
  assert.equal(await balance(),875.1);
  const {jars} = await send('/jars');
  const transfer = {from_jar_id:jars.find(j=>j.kind==='spendable').id,to_jar_id:jars.find(j=>j.kind==='savings').id,amount:50,request_id:'integration'};
  await Promise.all([send('/jars/transfer','POST',transfer),send('/jars/transfer','POST',transfer)]);
  assert.equal(await balance(),825.1);
  await send('/budgets','POST',{category:'Food',monthly_limit:100});
  assert.equal((await send('/budgets')).budgets[0].remaining,75);
  await send('/goals','POST',{name:'Books',target_amount:200});
  assert.equal((await send('/simulation','POST',{amount:25})).simulation.after,800.1);
  assert.equal((await send('/reports/weekly')).expense ?? (await send('/reports/weekly')).report?.expense,25);
  const row = {date:new Date().toISOString().slice(0,10),description:'Stipend',credit:'100.20',debit:'0',reference:'STIPEND'};
  await send('/statements/commit','POST',{transactions:[row]});
  await send('/statements/commit','POST',{transactions:[row]});
  assert.equal(await balance(),925.3);
  const book = new (require('exceljs').Workbook)();
  const binary = await fetch(BASE+'/export/xlsx',{headers:{Authorization:'Bearer '+token}});
  await book.xlsx.load(await binary.arrayBuffer());
  assert.equal(book.worksheets.length,6);
  assert.equal(book.getWorksheet('Transactions').rowCount,4);
  const other = 'other'+email;
  await req('/auth/register',{method:'POST',body:{email:other,password:'secret123'}});
  const otherLogin = await req('/auth/login',{method:'POST',body:{email:other,password:'secret123'}});
  assert.equal((await req('/transactions',{token:otherLogin.token})).transactions.length,0);
  assert.equal((await fetch(BASE+'/jars')).status,401);
  await assert.rejects(send('/transactions','POST',{type:'expense',amount:-2}));
  await assert.rejects(send('/agent/chat','POST',{confirmed:true,pendingAction:{id:'unissued'}}));

});
