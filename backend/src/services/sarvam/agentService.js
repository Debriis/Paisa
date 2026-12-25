const { chat, hasKey } = require('./sarvamClient');
const transactionService = require('../transactionService');
const budgetService = require('../budgetService');
const jarService = require('../jarService');
const goalService = require('../goalService');
const reportService = require('../reportService');
const simulationService = require('../simulationService');

const TOOLS = [
  { type: 'function', function: { name: 'get_balance', description: 'Get current balance, spendable, savings, today spend.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'get_spending_summary', description: 'Get weekly spending summary.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'get_transactions', description: 'List recent transactions.', parameters: { type: 'object', properties: { limit: { type: 'number' }, category:{type:'string'}, from:{type:'string'}, to:{type:'string'} }, required: [] } } },
  { type: 'function', function: { name: 'add_expense', description: 'Add an expense transaction. Requires user confirmation.', parameters: { type: 'object', properties: { amount: { type: 'number' }, merchant: { type: 'string' }, category: { type: 'string' } }, required: ['amount'] } } },
  { type: 'function', function: { name: 'update_transaction_category', description: 'Update a transaction category.', parameters: { type: 'object', properties: { transaction_id: { type: 'string' }, category: { type: 'string' } }, required: ['transaction_id', 'category'] } } },
  { type: 'function', function: { name: 'update_budget', description: 'Set monthly budget for a category.', parameters: { type: 'object', properties: { category: { type: 'string' }, monthly_limit: { type: 'number' }, category:{type:'string'}, from:{type:'string'}, to:{type:'string'} }, required: ['category', 'monthly_limit'] } } },
  { type: 'function', function: { name: 'create_savings_goal', description: 'Create a savings goal.', parameters: { type: 'object', properties: { name: { type: 'string' }, target_amount: { type: 'number' }, target_date: { type: 'string' } }, required: ['name', 'target_amount'] } } },
  { type: 'function', function: { name: 'get_jar_balances', description: 'Get virtual jar balances.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'transfer_between_virtual_jars', description: 'Transfer between virtual jars. Requires confirmation.', parameters: { type: 'object', properties: { from_jar_id: { type: 'string' }, to_jar_id: { type: 'string' }, amount: { type: 'number' } }, required: ['from_jar_id', 'to_jar_id', 'amount'] } } },
  { type: 'function', function: { name: 'simulate_purchase', description: 'Simulate affordability of a purchase.', parameters: { type: 'object', properties: { amount: { type: 'number' }, category:{type:'string'} }, required: ['amount'] } } },
  { type: 'function', function: { name: 'generate_weekly_report', description: 'Generate weekly financial report.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'generate_monthly_report', description: 'Generate monthly financial report.', parameters: { type: 'object', properties: {}, required: [] } } },
];

const proposals = new Map();
const {z} = require('zod');
const amount = z.number().positive().multipleOf(0.01).max(9999999999.99);
const label = z.string().trim().min(1).max(150);
const schemas = {
  add_expense:z.object({amount,merchant:label.optional(),category:label.optional()}),
  update_transaction_category:z.object({transaction_id:z.string().uuid(),category:label}),
  update_budget:z.object({category:label,monthly_limit:amount.or(z.literal(0))}),
  create_savings_goal:z.object({name:label,target_amount:amount,target_date:z.string().date().optional()}),
  transfer_between_virtual_jars:z.object({from_jar_id:z.string().uuid(),to_jar_id:z.string().uuid(),amount}),
  simulate_purchase:z.object({amount,category:label.optional()}),
  get_transactions:z.object({limit:z.number().int().min(1).max(200).optional(),category:label.optional(),from:z.string().date().optional(),to:z.string().date().optional()})
};
const MUTATING = new Set(['add_expense', 'transfer_between_virtual_jars', 'update_budget', 'create_savings_goal', 'update_transaction_category']);

async function executeTool(userId, name, args, { confirmed }) {
  switch (name) {
    case 'get_balance': return await transactionService.getBalance(userId);
    case 'get_spending_summary': return await reportService.weekly(userId);
    case 'get_transactions': {
      const txs = await transactionService.listTransactions(userId,args);
      return txs.slice(0, args.limit || 10);
    }
    case 'add_expense': {
      if (!confirmed) return { requiresConfirmation: true, action: name, args };
      const r = await transactionService.createTransaction(userId, {
        amount: args.amount, type: 'expense', merchant: args.merchant, category: args.category, source: 'agent',
      });
      return r;
    }
    case 'update_transaction_category': {
      const tx = await transactionService.updateTransaction(userId, args.transaction_id, { category: args.category });
      return tx;
    }
    case 'update_budget': {
      const cats = await (require('../categoryService')).listForUser(userId);
      const cat = cats.find(c => c.name.toLowerCase() === String(args.category).toLowerCase());
      if (!cat) throw new Error('Category not found');
      return await budgetService.upsert(userId, cat.id, args.monthly_limit);
    }
    case 'create_savings_goal': {
      return await goalService.create(userId, { name: args.name, target_amount: args.target_amount, target_date: args.target_date });
    }
    case 'get_jar_balances': return await jarService.list(userId);
    case 'transfer_between_virtual_jars': {
      if (!confirmed) return { requiresConfirmation: true, action: name, args };
      return await jarService.transfer(userId, args.from_jar_id, args.to_jar_id, args.amount, 'Agent transfer');
    }
    case 'simulate_purchase': return await simulationService.simulate(userId, args.amount,args.category);
    case 'generate_weekly_report': return await reportService.weekly(userId);
    case 'generate_monthly_report': return await reportService.monthly(userId);
    default: throw new Error('Unknown tool: ' + name);
  }
}

async function handle(userId, message, { confirmed = false, pendingAction = null, language } = {}) {
  if (!hasKey()) {
    // Fallback: simple keyword handling
    return { reply: 'AI is not configured. Set SARVAM_API_KEY to enable the voice agent. You can still use the app manually.', toolResults: [] };
  }

  if (confirmed) {
    const proposal = proposals.get(userId);
    if (!proposal || proposal.id !== pendingAction?.id || proposal.expires < Date.now()) throw Object.assign(new Error('Confirmation expired. Ask again.'),{status:409});
    proposals.delete(userId);
    const result = await executeTool(userId, proposal.name, proposal.args, { confirmed:true });
    return {reply:'Confirmed and saved.', toolResults:[result]};
  }
  if (typeof message !== 'string' || !message.trim() || message.length>4000) throw Object.assign(new Error('Enter a message under 4000 characters'),{status:400});
  proposals.delete(userId);
  const systemPrompt = `You are PAISA, an AI personal finance assistant for Indian college students. You help with balance, spending, budgets, savings jars, and purchase decisions. Use tools for real data. Never invent financial numbers. Confirm before mutating actions. Reply in ${["en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN"].includes(language) ? language : "the user's language"}.`;

  const recent=await history(userId,6);
  const messages = [{role:'system',content:systemPrompt+' Today is '+new Date().toISOString().slice(0,10)+'. Use an ISO date range for this week.'}];
  for (const turn of recent) messages.push({role:'user',content:turn.question},{role:'assistant',content:turn.answer});
  messages.push({role:'user',content:message});
  const toolResults=[];
  for (let step=0;step<5;step++) {
    const response=await chat(messages,{tools:TOOLS,tool_choice:'auto'});
    const msg=response.choices?.[0]?.message;
    if (!msg) throw Object.assign(new Error('Empty assistant response'),{status:502});
    if (!msg.tool_calls?.length) return {reply:msg.content || 'Please rephrase your question.',toolResults};
    messages.push(msg);
    if (msg.tool_calls.filter(tc=>MUTATING.has(tc.function.name)).length>1) return {reply:'Please request one financial change at a time.',toolResults};
    for (const call of msg.tool_calls) {
      const name=call.function.name;
      if(!TOOLS.some(t=>t.function.name===name)) return {reply:'Please clarify which action you want.',toolResults};
      let args;
      try {args=(schemas[name] || z.object({})).strict().parse(JSON.parse(call.function.arguments || '{}'));}
      catch {return {reply:'Please clarify the amount, category or account for that request.',toolResults};}
      if (MUTATING.has(name)) {
        let summary;
        if(name==='transfer_between_virtual_jars') {
          const jars=await jarService.list(userId);
          const from=jars.find(j=>j.id===args.from_jar_id),to=jars.find(j=>j.id===args.to_jar_id);
          if(!from || !to || from.id===to.id) return {reply:'Which jars should the money move between?',toolResults};
          summary='Move ₹'+args.amount+' from '+from.name+' to '+to.name;
        } else if(name==='add_expense') summary='Record ₹'+args.amount+' as an expense'+(args.merchant?' at '+args.merchant:'')+(args.category?' in '+args.category:'');
        else if(name==='update_budget') summary='Set the monthly '+args.category+' budget to ₹'+args.monthly_limit;
        else if(name==='create_savings_goal') summary='Create '+args.name+' with a target of ₹'+args.target_amount+(args.target_date?' by '+args.target_date:'');
        else summary='Change transaction '+args.transaction_id+' to '+args.category;
        const pendingConfirmation={id:require('node:crypto').randomUUID(),name,args,summary};
        proposals.set(userId,{...pendingConfirmation,expires:Date.now()+300000});
        return {reply:summary+'?',pendingConfirmation,toolResults};
      }
      const result=await executeTool(userId,name,args,{confirmed:false});
      toolResults.push(result);
      messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(result)});
    }
  }
  return {reply:'Could you narrow that request to one balance, category or date range?',toolResults};
}

async function history(userId,limit=50) {
  const {rows}=await require('../../db/pool').query('SELECT question,answer FROM conversation_turns WHERE user_id=$1 ORDER BY id DESC LIMIT $2',[userId,limit]);
  return rows.reverse();
}
module.exports = {handle,TOOLS,history};
