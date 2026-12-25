const fs = require('fs');
const { docAiParse, hasKey } = require('./sarvam/sarvamClient');

function parseCSV(buffer) {
  const text = buffer.toString('utf8').replace(/^\uFEFF/,'');
  if (text.includes('\0')) throw Object.assign(new Error('Expected a UTF-8 CSV statement'),{status:400});
  const records=[];
  let record=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){
      if(quoted && text[i+1]==='"'){cell+='"';i++;} else quoted=!quoted;
    } else if(!quoted && ch===','){record.push(cell.trim());cell='';}
    else if(!quoted && ch==='\n'){record.push(cell.trim());if(record.some(Boolean))records.push(record);record=[];cell='';}
    else cell+=ch;
  }
  if(quoted)throw Object.assign(new Error('Unclosed CSV quote'),{status:400});
  record.push(cell.trim());if(record.some(Boolean))records.push(record);
  const headers=(records.shift() || []).map(h=>h.toLowerCase().replace(/\s+/g,'_'));
  if (!headers.some(h=>['debit','credit','withdrawal','deposit','dr','cr'].includes(h))) throw Object.assign(new Error('Statement requires debit or credit columns'),{status:422});
  const rows=[];
  for(const cols of records){
    if(cols.length!==headers.length)throw Object.assign(new Error('CSV column count differs from header'),{status:422});
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = cols[idx]; });
    rows.push({
      date: obj.date || obj.transaction_date || obj.value_date,
      description: obj.description || obj.narration || obj.particulars || obj.details,
      debit: obj.debit || obj.withdrawal || obj.dr,
      credit: obj.credit || obj.deposit || obj.cr,
      balance: obj.balance || obj.closing_balance,
      reference: obj.reference || obj.reference_number || obj.ref || obj.rrn || obj.utr,
    });
  }
  return rows;
}

function normalizeRow(row) {
  const invalid = () => Object.assign(new Error('Check statement date, description and debit/credit columns'),{status:400});
  const money = value => require('../utils/money').paise(String(value || 0).replace(/,/g,''),true);
  const debit = money(row.debit), credit = money(row.credit);
  if ((!debit === !credit) || !row.description?.trim()) throw invalid();
  let date = String(row.date || '').trim();
  const indian = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(date);
  if (indian) date = [indian[3],indian[2],indian[1]].join('-');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) throw invalid();
  const key = JSON.stringify([date,row.description.trim(),debit,credit,row.reference || '',row.balance || '']);
  return {occurred_at:date,merchant:row.description.trim(),amount:(debit || credit)/100,type:credit?'income':'expense',
    payment_reference:row.reference || null,external_id:require('node:crypto').createHash('sha256').update(key).digest('hex'),
    source:'statement_import',status:'USER_CONFIRMED'};
}
async function parsePDF(filePath) {
  if (!hasKey()) throw Object.assign(new Error('Document AI requires Sarvam configuration'),{status:503});
  const data = await docAiParse(filePath);
  const tables = [];
  function visit(value) {
    if (typeof value === 'string') {
      if (/<table\b/i.test(value)) {
        const records=Array.from(value.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi),row=>
          Array.from(row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi),cell=>
            '"'+cell[1].replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim().replace(/"/g,'""')+'"').join(','));
        if(records.length>1) tables.push(...parseCSV(Buffer.from(records.join('\n'))));
        return;
      }
      let headers;
      for (const line of value.split(/\r?\n/)) {
        if (!line.includes('|')) { headers=null; continue; }
        const cells=line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
        if (cells.every(x=>/^[: -]+$/.test(x))) continue;
        if (cells.some(x=>/^(debit|credit|withdrawal|deposit)$/i.test(x))) { headers=cells; continue; }
        if (headers && cells.length===headers.length) {
          const quote=x=>'"'+x.replace(/"/g,'""')+'"';
          tables.push(...parseCSV(Buffer.from([headers,cells].map(r=>r.map(quote).join(',')).join('\n'))));
        }
      }
    } else if (value && typeof value==='object') Object.values(value).forEach(visit);
  }
  visit(data);
  if (!tables.length) throw Object.assign(new Error('No structured transaction table found. Import a CSV statement.'),{status:422});
  return {rows:tables,count:tables.length};
}
module.exports = { parseCSV, parsePDF, normalizeRow };
