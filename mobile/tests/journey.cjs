// Run against the local Expo web server and PAISA development database.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:393,height:852}});
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>console.error('Page error:',e.message.slice(0,180)));
  const button=name=>page.getByRole('button',{name,exact:true});
  const input=name=>page.getByLabel(name,{exact:true});
  const base=process.env.PAISA_METRO_URL || 'http://localhost:8081';
  const tab=async(name)=>{await page.getByRole('tab',{name:new RegExp(name,'i')}).click();};
  try {
    await page.goto(base+'/account',{waitUntil:'domcontentloaded',timeout:120000});
    await input('Email').fill('ui'+Date.now()+'@paisa.dev');
    await input('Password').fill('Paisa-test-145!');
    await button('Register').click();
    await input('Monthly income (₹)').fill('2000');
    await input('Current balance (₹)').fill('2000');
    await input('Fixed monthly expenses (₹)').fill('300');
    await input('Savings target (₹)').fill('200');
    await input('Daily spending limit (₹)').fill('100');
    await button('Create my plan').click();
    await page.getByText('₹1,500',{exact:true}).waitFor();
    await tab('Transactions');
    await input('Amount (₹)').fill('50');
    await input('Merchant').fill('Zomato');
    await button('Add').click();
    await page.getByText('Zomato',{exact:true}).waitFor();
    await tab('Jars');
    await button('Spendable').first().click();
    await button('Savings').last().click();
    await input('Amount (₹)').fill('100');
    await button('Transfer').click();
    await page.getByText('₹1,350',{exact:true}).waitFor();
    await tab('Budgets');
    await input('Limit (₹)').fill('200');
    await button('Save').click();
    await page.getByText(/Remaining ₹150/).waitFor();
    await tab('Home');
    await page.getByText('₹1,350',{exact:true}).waitFor();
    await tab('Assistant');
    await input('Message').waitFor();
    await button('Record message').waitFor();
    await tab('Settings');
    await button('Switch to dark mode').click();
    await button('Switch to light mode').waitFor();
    await button('Reports, export and statements').click();
    await button('Weekly report').click();
    await page.getByText('weekly summary').waitFor();
    assert.ok(await page.getByText(/Expenses ₹50/).count());
    console.log('PASS: register, onboard, dashboard, transaction, allocation, budget, assistant controls, theme, settings and weekly report at 393x852.');
  } catch(e) {
    console.error('Current route:',new URL(page.url()).pathname);
    console.error((await page.locator('body').innerText()).slice(0,700));
    throw e;
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
