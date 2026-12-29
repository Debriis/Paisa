const { z } = require('zod');
const { paise } = require('../utils/money');
const sarvam = require('../services/sarvam/sarvamClient');

const rules = require('node:fs').readFileSync(
  require('node:path').join(__dirname, '../services/sarvam/student-onboarding-agent.txt'), 'utf8'
);

const fields = ['monthly_income', 'next_income_date', 'current_balance', 'fixed_expenses', 'rent', 'groceries', 'electricity', 'other_essentials', 'savings_floor', 'food', 'travel', 'fun', 'savings_target', 'daily_limit'];
const request = z.object({
  field: z.enum(fields),
  message: z.string().trim().min(1).max(600),
  question: z.string().max(220),
  language: z.enum(['en-IN','hi-IN','te-IN','ta-IN','bn-IN','gu-IN','kn-IN','ml-IN','mr-IN','od-IN','pa-IN']).default('en-IN'),
});
const output = z.object({
  value: z.string().max(20).nullable(),
  reply: z.string().trim().min(1).max(220),
});

function valid(field, value) {
  if (!value) return false;
  if (field === 'next_income_date') {
    const date = new Date(value);
    return /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(+date) &&
      date.toISOString().slice(0,10) === value && date > new Date();
  }
  try { paise(value, true); return true; } catch { return false; }
}

// Only accept complete, explicitly labelled clauses; free-form speech still goes to Sarvam.
const labels = {
  rent: 'rent', groceries: 'groceries', electricity: 'electricity',
  'other essentials': 'other_essentials', 'savings target': 'savings_target',
  'minimum savings': 'savings_floor', 'savings floor': 'savings_floor',
};
function labelledEstimates(message) {
  const updates = {};
  const seen = new Set();
  const clauses = message.toLowerCase().replace(/(?<=\d),(?=\d)/g, '').split(/[,;]|\s+and\s+/);
  for (const clause of clauses) {
    const match = /^([a-z ]+?)(?:\s+is|\s+about|\s+around)?[\s:=]+₹?\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:rupees|rs))?[.!]?$/.exec(clause.trim());
    if (!match || !Object.hasOwn(labels, match[1])) continue;
    const field = labels[match[1]];
    if (!valid(field, match[2])) continue;
    if (seen.has(field)) delete updates[field];
    else updates[field] = match[2];
    seen.add(field);
  }
  return updates;
}

async function turn(req, res, next) {
  try {
    const { field, message, question, language } = request.parse(req.body);
    const direct = message.replace(/[,₹]/g,'').trim();
    const amount = direct.match(/^(?:i (?:get|receive|have|spend|save) |about |around )?(\d+(?:\.\d{1,2})?)(?: rupees)?$/i);
    const statedAmounts = [...message.matchAll(/₹\s*([\d,]+(?:\.\d{1,2})?)/g)]
      .map(match => match[1].replace(/,/g, ''));
    const uniqueStatedAmount = statedAmounts.length === 1 ? statedAmounts[0] : null;
    const candidate = field === 'next_income_date' ? direct : amount?.[1] || uniqueStatedAmount;
    const updates = labelledEstimates(message);
    const fallback = updates[field] ?? (valid(field, candidate) ? candidate : null);
    if (!sarvam.hasKey()) return res.json({ value: fallback, updates });
    try {
      const response = await sarvam.chat([
        { role: 'system', content: rules },
        { role: 'user', content: JSON.stringify({ field, today: new Date().toISOString().slice(0,10), language, nextQuestion: question }) },
        { role: 'user', content: message },
      ], { temperature: 0.2, timeout: 12000 });
      const raw = response.choices?.[0]?.message?.content;
      const result = output.parse(JSON.parse(raw));
      const value = fallback || (valid(field, result.value) ? result.value : null);
      const reply = result.reply.replace(/\p{Extended_Pictographic}/gu, '').trim();
      return res.json({ value, updates, reply: value === result.value ? reply : null });
    } catch {
      return res.json({ value: fallback, updates });
    }
  } catch (error) { next(error); }
}
module.exports = { turn };
