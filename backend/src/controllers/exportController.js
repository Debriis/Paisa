const ExcelJS = require('exceljs');
const pool = require('../db/pool');
const transactionService = require('../services/transactionService');
const reportService = require('../services/reportService');

async function exportXlsx(req, res, next) {
  try {
    const userId = req.userId;
    const wb = new ExcelJS.Workbook();
    // Transactions
    const ws1 = wb.addWorksheet('Transactions');
    ws1.columns = [
      { header: 'Date', key: 'occurred_at', width: 22 },
      { header: 'Type', key: 'type', width: 12 },
      { header: 'Merchant', key: 'merchant', width: 24 },
      { header: 'Category', key: 'category_name', width: 16 },
      { header: 'Amount', key: 'amount', width: 14 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Reference', key: 'payment_reference', width: 20 },
    ];
    const txs = await transactionService.listTransactions(userId, {}, true);
    txs.forEach(t => ws1.addRow({...t,amount:Number(t.amount)}));
    ws1.getRow(1).font = { bold: true };

    // Category summary
    const monthly = await reportService.monthly(userId);
    const ws2 = wb.addWorksheet('Category Summary');
    ws2.columns = [{ header: 'Category', key: 'name', width: 20 }, { header: 'Spent', key: 'spent', width: 14 }];
    monthly.categories.forEach(c => ws2.addRow(c));
    ws2.getRow(1).font = { bold: true };

    // Monthly summary
    const ws3 = wb.addWorksheet('Monthly Summary');
    ws3.addRow(['Metric', 'Value']);
    ws3.addRow(['Income', monthly.income]);
    ws3.addRow(['Expense', monthly.expense]);
    ws3.addRow(['Savings', monthly.savings]);
    ws3.addRow(['Savings Rate %', monthly.savingsRate]);
    ws3.addRow(['Projected Month-End Expense', monthly.projectedMonthEndExpense]);

    // Weekly summary
    const weekly = await reportService.weekly(userId);
    const ws4 = wb.addWorksheet('Weekly Summary');
    ws4.addRow(['Metric', 'Value']);
    ws4.addRow(['Income', weekly.income]);
    ws4.addRow(['Expense', weekly.expense]);
    ws4.addRow(['Savings', weekly.savings]);
    ws4.addRow(['Prev Week Expense', weekly.previousWeekExpense]);
    ws4.addRow(['Change', weekly.change]);

    // Budgets
    const budgetService = require('../services/budgetService');
    const budgets = await budgetService.list(userId);
    const ws5 = wb.addWorksheet('Budgets');
    ws5.columns = [{ header: 'Category', key: 'category_name', width: 20 }, { header: 'Limit', key: 'monthly_limit', width: 14 }, { header: 'Spent', key: 'spent', width: 14 }, { header: 'Remaining', key: 'remaining', width: 14 }];
    budgets.forEach(b => ws5.addRow(b));
    ws5.getRow(1).font = { bold: true };

    // Savings goals
    const goalService = require('../services/goalService');
    const goals = await goalService.list(userId);
    const ws6 = wb.addWorksheet('Savings Goals');
    ws6.columns = [{ header: 'Name', key: 'name', width: 24 }, { header: 'Target', key: 'target_amount', width: 14 }, { header: 'Current', key: 'current_amount', width: 14 }, { header: 'Target Date', key: 'target_date', width: 14 }];
    goals.forEach(g => ws6.addRow(g));
    ws6.getRow(1).font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="paisa-export.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (e) { next(e); }
}

module.exports = { exportXlsx };
