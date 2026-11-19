import { Transaction } from '../types/models';

export function exportTransactionsToCSV(transactions: Transaction[], filename = 'pennywise-transactions.csv') {
  const headers = ['Date', 'Type', 'Category', 'Amount (INR)', 'Payment Method', 'Merchant', 'Description'];
  
  const rows = transactions.map(t => [
    `"${t.date}"`,
    `"${t.type.toUpperCase()}"`,
    `"${(t.category_name || '').replace(/"/g, '""')}"`,
    t.amount,
    `"${t.payment_method}"`,
    `"${(t.merchant || '').replace(/"/g, '""')}"`,
    `"${(t.description || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
