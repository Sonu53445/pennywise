import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Transaction, DashboardSummary, Profile } from '../types/models';
import { formatINR } from './currency';

export function exportFinancialsToPDF(
  transactions: Transaction[],
  summary: DashboardSummary,
  profile: Profile | null,
  periodName = 'Current Month'
) {
  const doc = new jsPDF();

  // Header Banner
  doc.setFillColor(5, 150, 105); // Emerald-600
  doc.rect(0, 0, 210, 36, 'F');

  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('PennyWise Student', 14, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Personal Finance Statement & Expense Report', 14, 26);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 140, 26);

  // Student Info Card
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Profile', 14, 46);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Name: ${profile?.full_name || 'Student'}`, 14, 53);
  doc.text(`College: ${profile?.college || 'University'}`, 14, 59);
  doc.text(`Course: ${profile?.course || 'Degree'} (${profile?.year_of_study || 'Year 1'})`, 14, 65);
  doc.text(`Report Period: ${periodName}`, 120, 53);
  doc.text(`Currency: INR (Rs.)`, 120, 59);

  // Summary Metrics Table
  autoTable(doc, {
    startY: 72,
    head: [['Financial Metric', 'Amount (INR)', 'Status / Note']],
    body: [
      ['Total Income', formatINR(summary.totalIncome), 'Deposits & Pocket Money'],
      ['Total Expenses', formatINR(summary.totalExpenses), 'Outgoing Payments'],
      ['Monthly Budget', formatINR(summary.totalBudget), `${summary.budgetUtilization}% utilized`],
      ['Remaining Budget', formatINR(summary.remainingBudget), 'Available to spend this month'],
      ['Daily Recommended Allowance', formatINR(summary.dailyAllowance), `Safe daily spend allowance`],
      ['Total Savings in Goals', formatINR(summary.currentSavings), 'Across all active targets'],
      ['Net Available Balance', formatINR(summary.availableBalance), 'Surplus balance'],
    ],
    theme: 'striped',
    headStyles: { fillColor: [5, 150, 105] },
  });

  // Category Breakdown Table
  const lastY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Category-Wise Expense Breakdown', 14, lastY);

  const categoryRows = summary.topCategories.map(c => [
    c.name,
    formatINR(c.amount),
    `${c.percentage}%`,
  ]);

  autoTable(doc, {
    startY: lastY + 4,
    head: [['Category', 'Amount Spent (INR)', 'Share of Budget']],
    body: categoryRows.length > 0 ? categoryRows : [['No expenses recorded', 'Rs. 0', '0%']],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42] },
  });

  // Recent Transactions on New Page
  doc.addPage();
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Transaction Details', 14, 18);

  const txRows = transactions.slice(0, 40).map(t => [
    t.date,
    t.type.toUpperCase(),
    t.category_name,
    t.merchant || '-',
    t.payment_method,
    formatINR(t.amount),
  ]);

  autoTable(doc, {
    startY: 24,
    head: [['Date', 'Type', 'Category', 'Merchant', 'Method', 'Amount']],
    body: txRows.length > 0 ? txRows : [['-', '-', 'No transactions', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [5, 150, 105] },
  });

  doc.save(`pennywise-financial-statement-${new Date().toISOString().slice(0, 10)}.pdf`);
}
