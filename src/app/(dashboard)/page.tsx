'use client';

import React from 'react';
import { useData } from '@/components/providers/DataProvider';
import { OverviewCards } from '@/components/dashboard/OverviewCards';
import { BudgetProgressBar } from '@/components/dashboard/BudgetProgressBar';
import { ExpenseChart } from '@/components/dashboard/ExpenseChart';
import { CategoryPieChart } from '@/components/dashboard/CategoryPieChart';
import { RecentTransactions } from '@/components/dashboard/RecentTransactions';
import { AiInsightsCard } from '@/components/dashboard/AiInsightsCard';
import { 
  Target, 
  Repeat, 
  Flame, 
  Scan, 
  Plus, 
  ArrowRight,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import Link from 'next/link';
import { formatINR } from '@/lib/utils/currency';

export default function OverviewPage() {
  const { summary, transactions, savingsGoals, recurring, profile } = useData();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-md shadow-emerald-700/20">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Hey, {profile.full_name?.split(' ')[0] || 'Student'}! 👋
            </h2>
            <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold">
              <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>{profile.saving_streak || 5} Day Streak</span>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-emerald-100 mt-1 max-w-xl">
            You have <strong className="text-white">{formatINR(summary.remainingBudget)}</strong> left to spend this month. Stick to <strong className="text-white">{formatINR(summary.dailyAllowance)}/day</strong> to finish the month in surplus!
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/scanner"
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-xs text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Scan className="w-4 h-4" />
            <span>Scan Bill</span>
          </Link>
          <Link
            href="/transactions"
            className="px-3.5 py-2 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
          >
            <span>Expenses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 4 Overview Metric Cards */}
      <OverviewCards summary={summary} />

      {/* Budget Progress Bar */}
      <BudgetProgressBar summary={summary} />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ExpenseChart transactions={transactions} />
        </div>
        <div>
          <CategoryPieChart summary={summary} />
        </div>
      </div>

      {/* Bottom Grid: Recent Transactions, AI Insights, Active Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions (2 cols on large screen) */}
        <div className="lg:col-span-2">
          <RecentTransactions transactions={summary.recentTransactions} />
        </div>

        {/* AI Insights & Goals Widget */}
        <div className="space-y-6">
          <AiInsightsCard summary={summary} />

          {/* Active Savings Goals Preview */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Savings Goals
                </h3>
              </div>
              <Link
                href="/savings"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="space-y-3">
              {savingsGoals.slice(0, 2).map((goal) => {
                const pct = Math.min(100, Math.round((goal.current_saved / (goal.target_amount || 1)) * 100));
                return (
                  <div key={goal.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {goal.name}
                      </span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: goal.color || '#10b981' }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                      <span>Saved {formatINR(goal.current_saved)}</span>
                      <span>Target {formatINR(goal.target_amount)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
