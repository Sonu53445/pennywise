'use client';

import React, { useState, useMemo } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  FileBarChart2, 
  Download, 
  FileText, 
  Sheet, 
  Table, 
  Calendar, 
  PieChart, 
  TrendingUp, 
  TrendingDown,
  Target,
  Mail,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { exportFinancialsToPDF } from '@/lib/utils/export-pdf';
import { exportFinancialsToExcel } from '@/lib/utils/export-excel';
import { exportTransactionsToCSV } from '@/lib/utils/export-csv';
import { formatINR } from '@/lib/utils/currency';
import { subDays, subMonths, format, parseISO, isAfter } from 'date-fns';

type TimeFilter = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all';

export default function ReportsPage() {
  const { transactions, summary, profile, sendEmailNotification } = useData();
  const [filter, setFilter] = useState<TimeFilter>('this_month');
  const [emailSending, setEmailSending] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Filter transactions based on selected timeframe
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    return transactions.filter(t => {
      const d = parseISO(t.date);
      if (filter === 'this_month') {
        return t.date.startsWith(format(now, 'yyyy-MM'));
      }
      if (filter === 'last_month') {
        const lastM = subMonths(now, 1);
        return t.date.startsWith(format(lastM, 'yyyy-MM'));
      }
      if (filter === 'last_3_months') {
        const cutoff = subMonths(now, 3);
        return isAfter(d, cutoff);
      }
      if (filter === 'this_year') {
        return t.date.startsWith(format(now, 'yyyy'));
      }
      return true;
    });
  }, [transactions, filter]);

  // Aggregate metrics for filtered period
  const totalIncome = filteredTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filteredTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavings = totalIncome - totalExpense;

  // Category breakdown for filtered period
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions.filter(t => t.type === 'expense').forEach(t => {
      const name = t.category_name || 'Other';
      map[name] = (map[name] || 0) + t.amount;
    });

    return Object.entries(map).map(([name, amount]) => ({
      name,
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions, totalExpense]);

  const getPeriodLabel = () => {
    switch (filter) {
      case 'this_month': return 'This Month';
      case 'last_month': return 'Last Month';
      case 'last_3_months': return 'Past 3 Months';
      case 'this_year': return 'Year to Date (2026)';
      default: return 'All Recorded History';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-emerald-600" />
            <span>Financial Statements & Analytics</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate verifiable statements for parent reimbursement, budget audits, and savings review
          </p>
        </div>

        {/* 3 Export Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => exportFinancialsToPDF(filteredTransactions, summary, profile, getPeriodLabel())}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          <button
            onClick={() => exportFinancialsToExcel(filteredTransactions, summary, profile)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Sheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            onClick={() => exportTransactionsToCSV(filteredTransactions)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Table className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV</span>
          </button>

          <button
            disabled={emailSending}
            onClick={async () => {
              setEmailSending(true);
              setEmailFeedback(null);
              const res = await sendEmailNotification({
                emailType: filter === 'this_month' || filter === 'last_month' ? 'monthly_report' : 'weekly_report',
                bypassPreferenceCheck: true,
                data: {
                  periodLabel: getPeriodLabel(),
                  totalIncome,
                  totalExpenses: totalExpense,
                  remainingBudget: summary.remainingBudget,
                  budgetUtilization: summary.budgetUtilization,
                  currentSavings: summary.currentSavings,
                  topCategory: categoryBreakdown[0]?.name || 'Food & Canteen',
                  highlights: categoryBreakdown
                    .slice(0, 3)
                    .map((c) => `${c.name}: ${formatINR(c.amount)} (${c.percentage}%)`),
                },
              });
              setEmailSending(false);
              if (res.sent) {
                setEmailFeedback({
                  ok: true,
                  text: `Financial report emailed to ${profile.email || 'your account'} via Resend.`,
                });
              } else {
                setEmailFeedback({
                  ok: false,
                  text: res.error || 'Unable to deliver report email.',
                });
              }
            }}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            {emailSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Mail className="w-3.5 h-3.5" />
            )}
            <span>Email Report</span>
          </button>
        </div>
      </div>

      {emailFeedback && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
            emailFeedback.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
          }`}
        >
          {emailFeedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{emailFeedback.text}</span>
        </div>
      )}

      {/* Date Filter Tabs */}
      <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs max-w-fit overflow-x-auto">
        {[
          { key: 'this_month', label: 'This Month' },
          { key: 'last_month', label: 'Last Month' },
          { key: 'last_3_months', label: 'Past 3 Months' },
          { key: 'this_year', label: 'This Year' },
          { key: 'all', label: 'All Records' },
        ].map(item => (
          <button
            key={item.key}
            onClick={() => setFilter(item.key as TimeFilter)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              filter === item.key
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Metric Highlights for Selected Period */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-400">Total Inflow / Income</span>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatINR(totalIncome)}
          </div>
          <span className="text-xs text-slate-500">{filteredTransactions.filter(t => t.type === 'income').length} deposits</span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-400">Total Outflow / Spent</span>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {formatINR(totalExpense)}
          </div>
          <span className="text-xs text-slate-500">{filteredTransactions.filter(t => t.type === 'expense').length} transactions</span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-400">Net Surplus / Savings</span>
          <div className={`text-2xl font-black mt-1 ${netSavings >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
            {formatINR(netSavings)}
          </div>
          <span className="text-xs text-slate-500">
            {netSavings >= 0 ? 'Surplus retained' : 'Deficit / overspend'}
          </span>
        </div>
      </div>

      {/* Category Breakdown Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Category Spending Breakdown ({getPeriodLabel()})
            </h3>
            <p className="text-xs text-slate-500">
              Where your college funds were distributed
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No expenses in this period.</p>
          ) : (
            categoryBreakdown.map((cat) => (
              <div key={cat.name} className="space-y-1 text-xs">
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-800 dark:text-slate-200">{cat.name}</span>
                  <span className="text-slate-900 dark:text-white">
                    {formatINR(cat.amount)}{' '}
                    <span className="text-slate-400 font-normal">({cat.percentage}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
