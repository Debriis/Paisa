function toNum(v) { return Number(v || 0); }
function round2(v) { return Math.round((Number(v) + Number.EPSILON) * 100) / 100; }
function formatINR(v) { return '₹' + round2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function paise(value, allowZero = false) {
  if (!['string','number'].includes(typeof value)) throw Object.assign(new Error('Invalid amount'),{status:400});
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(value));
  const cents = match && Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (cents === null || (!allowZero && cents === 0)) {
    throw Object.assign(new Error('Enter a valid rupee amount with up to two decimal places'), { status: 400 });
  }
  return cents;
}
module.exports = { paise, toNum, round2, formatINR };
