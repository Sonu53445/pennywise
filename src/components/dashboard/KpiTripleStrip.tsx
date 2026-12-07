'use client';

import React from 'react';
import { DashboardSummary } from '@/lib/types/models';
import { formatCompactINR, formatINR } from '@/lib/utils/currency';

/**
 * Three minimal centered KPI tiles positioned directly beneath the hero banner.
 */
export function KpiTripleStrip({ summary }: { summary: DashboardSummary }) {
  const cards = [
    {
      label: 'Monthly Income',
      sublabel: 'Deposits & Allowance',
      compactValue: `+${formatCompactINR(summary.totalIncome)}`,
      fullValue: `+${formatINR(summary.totalIncome)}`,
      dotClass: 'bg-emerald-500',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Total Spent',
      sublabel: `${summary.budgetUtilization}% of budget`,
      compactValue: formatCompactINR(summary.totalExpenses),
      fullValue: formatINR(summary.totalExpenses),
      dotClass: 'bg-rose-500',
      accentText: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'Daily Safe',
      sublabel: `${summary.daysRemainingInMonth} days left`,
      compactValue: `${formatCompactINR(summary.dailyAllowance)}/d`,
      fullValue: `${formatINR(summary.dailyAllowance)}/d`,
      dotClass: 'bg-indigo-500',
      accentText: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
      {cards.map((item) => (
        <div
          key={item.label}
          className="rounded-[22px] bg-white dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 px-2.5 py-4 sm:p-5 text-center shadow-xs hover:shadow-sm hover:border-emerald-200 dark:hover:border-emerald-800/70 transition-all"
        >
          <div className="text-base sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
            <span className="sm:hidden">{item.compactValue}</span>
            <span className="hidden sm:inline">{item.fullValue}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.dotClass}`} />
            <span className="truncate">{item.label}</span>
          </div>
          <p className={`hidden sm:block text-[10px] font-medium mt-0.5 truncate ${item.accentText}`}>
            {item.sublabel}
          </p>
        </div>
      ))}
    </div>
  );
}
