const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sarvam = require('../src/services/sarvam/sarvamClient');
const statements = require('../src/services/statementService');
test.after(async()=>{
  await require('../src/db/pool').end();
  require('node:https').globalAgent.destroy();
  require('node:http').globalAgent.destroy();
});
const live = process.env.PAISA_LIVE_AI === '1';

function exampleStatement() {
  const headers=['Date','Description','Debit','Credit','Balance','Reference'];
  const values=['2026-12-01','Books','25.50','','974.50','ABC123'];
  const x=[30,115,235,295,355,425,530];
  const commands=['0.7 w'];
  for (const n of x) commands.push(n+' 680 m '+n+' 740 l S');
  for (const y of [680,710,740]) commands.push('30 '+y+' m 530 '+y+' l S');
  [headers,values].forEach((row,r)=>row.forEach((cell,c)=>commands.push('BT /F1 10 Tf '+(x[c]+3)+' '+(722-r*30)+' Td ('+cell+') Tj ET')));
  const stream=commands.join('\n');
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
  let pdf='%PDF-1.4\n';const offsets=[0];
  objects.forEach((body,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+body+'\nendobj\n';});
  const start=pdf.length;
  pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
  return Buffer.from(pdf+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF');
}
async function provider(fn) {
  try {return await fn();} catch(e) {throw new Error('Provider check failed: '+(e.response?.status || e.code || e.message));}
}
test('live 105B calls a balance tool',{skip:!live},async()=>{
  const result=await provider(()=>sarvam.chat([{role:'user',content:'Use get_balance to look up my balance.'}],{tools:require('../src/services/sarvam/agentService').TOOLS}));
  assert.equal(result.choices[0].message.tool_calls[0].function.name,'get_balance');
});
test('live Bulbul and Saaras audio round trip',{skip:!live},async()=>{
  const result=await provider(()=>sarvam.tts('Show my balance.'));
  const bytes=Buffer.from(result.audios[0],'base64');
  assert.ok(bytes.length>100);
  const transcript=await provider(()=>sarvam.stt(bytes));
  assert.ok(transcript.transcript.trim());
});
test('live Prism makes a structured category selection',{skip:!live},async()=>{
  const result=await provider(()=>sarvam.decide('Amazon purchase of fresh vegetables',{category:{type:'choice',instructions:'Choose a purchase category',criteria:{groceries:'Groceries',electronics:'Electronics'}}}));
  assert.equal(result.answers.category.choice,'groceries');
});
test('live Document AI extracts a reviewable example statement',{skip:!live},async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'paisa-doc-test-'));
  const file=path.join(dir,'statement.pdf');
  try {
    await fs.writeFile(file,exampleStatement());
    const result=await provider(()=>statements.parsePDF(file));
    assert.equal(statements.normalizeRow(result.rows[0]).amount,25.5);
  } finally {await fs.rm(file,{force:true});await fs.rmdir(dir);}
});
