'use client';

import React from 'react';
import { ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import { DashboardSummary } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';

export function BudgetProgressBar({ summary }: { summary: DashboardSummary }) {
  const { totalBudget, totalExpenses, remainingBudget, budgetUtilization } = summary;

  const getBarColor = (pct: number) => {
    if (pct >= 100) return 'bg-rose-500';
    if (pct >= 90) return 'bg-amber-500';
    if (pct >= 75) return 'bg-yellow-500';
    return 'bg-emerald-500';
  };

  const getStatusBadge = (pct: number) => {
    if (pct >= 100) {
      return (
        <span className="flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 rounded-full border border-rose-200/50 dark:border-rose-800/50">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Budget Exceeded</span>
        </span>
      );
    }
    if (pct >= 90) {
      return (
        <span className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200/50 dark:border-amber-800/50">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>90% Critical Threshold</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200/50 dark:border-emerald-800/50">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Within Safe Limit</span>
      </span>
    );
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Monthly Budget Health
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Spent {formatINR(totalExpenses)} of {formatINR(totalBudget)}
          </p>
        </div>
        <div>
          {getStatusBadge(budgetUtilization)}
        </div>
      </div>

      {/* Progress Bar Container */}
      <div className="relative pt-1 pb-2">
        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          <div
            className={`h-full rounded-full transition-all duration-500 ${getBarColor(budgetUtilization)}`}
            style={{ width: `${Math.min(100, budgetUtilization)}%` }}
          />
        </div>

        {/* Milestone Threshold markers (50%, 75%, 90%, 100%) */}
        <div className="flex justify-between text-[10px] text-slate-400 font-medium mt-2 px-1">
          <span>0%</span>
          <span>50%</span>
          <span>75%</span>
          <span>90%</span>
          <span>100%</span>
        </div>
      </div>

      {/* Bottom Summary Stats */}
      <div className="grid grid-cols-2 gap-4 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        <div>
          <span className="text-slate-400 block text-[11px]">Remaining This Month</span>
          <span className="font-bold text-sm text-slate-900 dark:text-white">
            {formatINR(remainingBudget)}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Recommended Daily Spend</span>
          <span className="font-bold text-sm text-indigo-600 dark:text-indigo-400">
            {formatINR(summary.dailyAllowance)} / day
          </span>
        </div>
      </div>
    </div>
  );
}
