const pool = require('../db/pool');
const {paise,round2} = require('../utils/money');
const {getBalance} = require('./transactionService');
const budgetService = require('./budgetService');
const goalService = require('./goalService');

async function evaluate(userId, amount, category) {
  const cost = paise(amount);
  const balance = await getBalance(userId);
  const [budgets, goals, upcoming] = await Promise.all([
    budgetService.list(userId), goalService.list(userId), pool.query(
      `WITH history AS (
        SELECT merchant,amount,occurred_at::date AS paid,
          lag(occurred_at::date) OVER (PARTITION BY merchant,amount ORDER BY occurred_at) AS previous
        FROM transactions WHERE user_id=$1 AND merchant IS NOT NULL AND type='expense'
          AND status IN ('VERIFIED','USER_CONFIRMED') AND occurred_at::date >= CURRENT_DATE-100
      ), patterns AS (
        SELECT merchant,amount,max(paid) AS last_paid, round(avg(paid-previous))::int AS cadence
        FROM history WHERE previous IS NOT NULL GROUP BY merchant,amount
        HAVING count(*)>=2 AND max(paid-previous)-min(paid-previous)<=3
      ) SELECT merchant,amount,last_paid+cadence AS due FROM patterns
        WHERE cadence BETWEEN 6 AND 32 AND last_paid+cadence BETWEEN CURRENT_DATE AND COALESCE($2::date,CURRENT_DATE+7)
        UNION ALL SELECT merchant,amount,next_expected FROM recurring_expenses
        WHERE user_id=$1 AND next_expected BETWEEN CURRENT_DATE AND COALESCE($2::date,CURRENT_DATE+7)`,
      [userId,balance.profile?.next_income_date || null])
  ]);
  const before=Math.round(balance.spendable*100);
  const next=balance.profile?.next_income_date;
  const daysUntilIncome=next ? Math.max(0,Math.ceil((new Date(next)-new Date())/86400000)) : null;
  const obligations=upcoming.rows.reduce((sum,r)=>sum+paise(r.amount),0);
  const reserved=Math.round(balance.reserved*100);
  const uncovered=Math.max(0,obligations-reserved);
  const applicable=category ? budgets.filter(b=>b.category_name.toLowerCase()===category.toLowerCase()) : [];
  function scenario(price) {
    const after=before-price;
    const breaches=applicable.filter(b=>Math.round(b.remaining*100)<price);
    const affordable=after>=uncovered && !breaches.length;
    return {amount:price/100,before:before/100,after:after/100,affordable,daysUntilIncome,
      upcomingExpenses:obligations/100, obligations:upcoming.rows, uncoveredObligations:uncovered/100,
      savings:balance.savings, savingsGoals:goals, budgets:budgets.map(b=>({category:b.category_name,period:b.period,remaining:b.remaining})),
      budgetWarnings:breaches.map(b=>b.category_name+' '+b.period),
      dailyAmountAfterObligations:daysUntilIncome>0?round2((after-uncovered)/100/daysUntilIncome):null,
      verdict:after<0?'This purchase exceeds your spendable balance.':after<uncovered?'This would leave too little for upcoming obligations.':breaches.length?'This would exceed your category budget.':'Your recorded spendable funds cover this purchase.'};
  }
  const buyNow=scenario(cost);
  return {simulation:buyNow,scenarios:{buyNow,cheaperAlternative:scenario(Math.max(1,Math.round(cost*0.7))),wait:scenario(0)}};
}
async function simulate(userId,amount,category){return (await evaluate(userId,amount,category)).simulation;}
module.exports={evaluate,simulate};
