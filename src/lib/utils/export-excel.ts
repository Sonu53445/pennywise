import * as XLSX from 'xlsx';
import { Transaction, DashboardSummary, Profile } from '../types/models';

export function exportFinancialsToExcel(
  transactions: Transaction[],
  summary: DashboardSummary,
  profile: Profile | null,
  filename = 'pennywise-student-financial-report.xlsx'
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary Overview
  const summaryData = [
    ['PennyWise Student - Personal Finance Report'],
    ['Generated on:', new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })],
    ['Student Name:', profile?.full_name || 'Student'],
    ['College / University:', profile?.college || 'Not specified'],
    ['Course / Year:', `${profile?.course || ''} (${profile?.year_of_study || ''})`],
    [],
    ['Financial Metric', 'Amount (INR)'],
    ['Total Income', summary.totalIncome],
    ['Total Expenses', summary.totalExpenses],
    ['Monthly Budget', summary.totalBudget],
    ['Remaining Budget', summary.remainingBudget],
    ['Budget Utilization', `${summary.budgetUtilization}%`],
    ['Recommended Daily Allowance', summary.dailyAllowance],
    ['Current Total Savings', summary.currentSavings],
    ['Net Available Balance', summary.availableBalance],
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive Summary');

  // Sheet 2: All Transactions
  const txData = transactions.map(t => ({
    Date: t.date,
    Type: t.type.toUpperCase(),
    Category: t.category_name,
    'Amount (₹)': t.amount,
    'Payment Method': t.payment_method,
    Merchant: t.merchant || '-',
    Description: t.description || '-',
  }));
  const txSheet = XLSX.utils.json_to_sheet(txData);
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  // Sheet 3: Category Breakdown
  const catData = summary.topCategories.map(c => ({
    Category: c.name,
    'Total Spent (₹)': c.amount,
    'Share of Spending (%)': `${c.percentage}%`,
  }));
  const catSheet = XLSX.utils.json_to_sheet(catData);
  XLSX.utils.book_append_sheet(wb, catSheet, 'Category Breakdown');

  // Sheet 4: Savings Goals
  const savingsData = summary.savingsGoals.map(g => ({
    'Goal Name': g.name,
    'Target Amount (₹)': g.target_amount,
    'Current Saved (₹)': g.current_saved,
    'Progress (%)': `${Math.min(100, Math.round((g.current_saved / (g.target_amount || 1)) * 100))}%`,
    'Target Date': g.target_date,
    Status: g.status.toUpperCase(),
  }));
  const savingsSheet = XLSX.utils.json_to_sheet(savingsData);
  XLSX.utils.book_append_sheet(wb, savingsSheet, 'Savings Goals');

  // Sheet 5: Recurring Commitments
  const recurringData = (summary.upcomingRecurring || []).map(r => ({
    Title: r.title,
    Type: r.type.toUpperCase(),
    'Amount (₹)': r.amount,
    Frequency: r.frequency,
    'Next Due Date': r.next_due_date,
    'Payment Method': r.payment_method,
    Status: r.status.toUpperCase(),
  }));
  const recurringSheet = XLSX.utils.json_to_sheet(
    recurringData.length > 0 ? recurringData : [{ Status: 'No active recurring items' }]
  );
  XLSX.utils.book_append_sheet(wb, recurringSheet, 'Recurring Payments');

  XLSX.writeFile(wb, filename);
}
