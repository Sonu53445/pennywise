'use client';

import React, { useState } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  PieChart, 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  Edit3, 
  Check, 
  Plus, 
  Sparkles,
  TrendingDown,
  Calendar,
  Clock
} from 'lucide-react';
import { formatINR } from '@/lib/utils/currency';
import { getCurrentMonthString } from '@/lib/utils/dates';

export default function BudgetsPage() {
  const { budget, categoryBudgets, summary, saveMonthlyBudget, transactions, categories } = useData();

  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [newBudgetVal, setNewBudgetVal] = useState(budget ? budget.total_budget.toString() : '6500');

  const handleSaveBudget = async () => {
    const val = parseFloat(newBudgetVal);
    if (!isNaN(val) && val >= 0) {
      await saveMonthlyBudget(val);
      setIsEditingBudget(false);
    }
  };

  // Calculate actual spending per category this month
  const currentMonth = getCurrentMonthString();
  const monthExpenses = transactions.filter(t => t.date.startsWith(currentMonth) && t.type === 'expense');

  const categorySpentMap: Record<string, number> = {};
  monthExpenses.forEach(t => {
    const name = t.category_name || 'Other';
    categorySpentMap[name] = (categorySpentMap[name] || 0) + t.amount;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Budget Management & Spending Limits
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control your monthly, category, and daily student allowances
          </p>
        </div>

        <button
          onClick={() => setIsEditingBudget(true)}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Adjust Monthly Budget</span>
        </button>
      </div>

      {/* 3 Budgeting Systems Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Monthly Budget */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Overall Monthly Budget</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <PieChart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {formatINR(summary.totalBudget)}
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Spent: {formatINR(summary.totalExpenses)}</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{summary.budgetUtilization}% used</span>
          </div>
        </div>

        {/* 2. Remaining Budget */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Remaining to Spend</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {formatINR(summary.remainingBudget)}
          </div>
          <div className="text-xs text-slate-500">
            For the remaining {summary.daysRemainingInMonth} days this month
          </div>
        </div>

        {/* 3. Daily Recommended Budget Allowance */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Daily Spending Allowance</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
            {formatINR(summary.dailyAllowance)}
            <span className="text-xs font-normal text-slate-400 ml-1">/ day</span>
          </div>
          <div className="text-xs text-slate-500">
            Recommended cap to stay completely within budget
          </div>
        </div>
      </div>

      {/* Alert Thresholds Visual Bar */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Configured Budget Alert Milestones
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            PennyWise actively monitors spending and notifies you before thresholds are breached
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: '50% Threshold', desc: 'Mid-month check-in', reached: summary.budgetUtilization >= 50, color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
            { label: '75% Threshold', desc: 'Discretionary caution', reached: summary.budgetUtilization >= 75, color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' },
            { label: '90% Threshold', desc: 'High alert warning', reached: summary.budgetUtilization >= 90, color: 'text-orange-500 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800' },
            { label: '100% Threshold', desc: 'Budget breach notice', reached: summary.budgetUtilization >= 100, color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800' },
          ].map(m => (
            <div
              key={m.label}
              className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${
                m.reached ? m.color : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span>{m.label}</span>
                {m.reached ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              </div>
              <span className="text-[11px] mt-1">{m.desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Category Budgets Grid */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Category Budget Limits
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track individual allowances for Food, Transport, Books, Outings, and Telecom
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categoryBudgets.map((cb) => {
            const spent = categorySpentMap[cb.category_name || ''] || 0;
            const pct = Math.min(100, Math.round((spent / (cb.limit_amount || 1)) * 100));
            const isExceeded = spent > cb.limit_amount;

            return (
              <div
                key={cb.id}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: cb.category_color || '#10b981' }}
                    />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {cb.category_name}
                    </span>
                  </div>
                  <span className={`text-xs font-bold ${isExceeded ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'}`}>
                    {pct}%
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Spent: {formatINR(spent)}</span>
                  <span>Limit: {formatINR(cb.limit_amount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Adjust Budget Modal */}
      {isEditingBudget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Set Monthly Spending Limit
            </h3>
            <p className="text-xs text-slate-500">
              Enter your targeted budget limit for {currentMonth}:
            </p>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">₹</span>
              <input
                type="number"
                step="100"
                autoFocus
                value={newBudgetVal}
                onChange={e => setNewBudgetVal(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-lg font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingBudget(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBudget}
                className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                Save Limit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
