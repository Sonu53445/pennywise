'use client';

import React from 'react';
import Link from 'next/link';
import { Target, Receipt, Repeat, TrendingUp, TrendingDown, Sparkles, ArrowRight, Bot, Lightbulb } from 'lucide-react';
import { DashboardSummary, SavingsGoal, Transaction } from '@/lib/types/models';
import { SpendingForecast } from '@/lib/types/automation';
import { formatINR } from '@/lib/utils/currency';
import { getCurrentMonthString } from '@/lib/utils/dates';

/**
 * Full-height right Performance panel inspired by the reference UI, styled strictly
 * in PennyWise's soft emerald & slate palette with crisp floating white progress cards.
 */
export function PerformancePanel({
  summary,
  savingsGoals,
  transactions,
  forecast,
}: {
  summary: DashboardSummary;
  savingsGoals: SavingsGoal[];
  transactions: Transaction[];
  forecast?: SpendingForecast;
}) {
  const currentMonth = getCurrentMonthString();
  const monthTxCount = transactions.filter((t) => t.date.startsWith(currentMonth)).length;

  const totalGoalTarget = savingsGoals.reduce((sum, g) => sum + (g.target_amount || 0), 0);
  const totalGoalPct =
    totalGoalTarget > 0
      ? Math.min(100, Math.round((summary.currentSavings / totalGoalTarget) * 100))
      : 0;

  const balancePct =
    summary.totalIncome > 0
      ? Math.max(0, Math.min(100, Math.round((summary.availableBalance / summary.totalIncome) * 100)))
      : 0;

  const budgetBarColor =
    summary.budgetUtilization >= 100
      ? 'bg-rose-500'
      : summary.budgetUtilization >= 85
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const progressCards = [
    {
      title: 'Monthly Budget',
      value: formatINR(summary.totalBudget),
      progress: Math.min(100, summary.budgetUtilization),
      barColor: budgetBarColor,
      metaIcon: Receipt,
      metaText: `${monthTxCount} txns · ${formatINR(summary.totalExpenses)} spent`,
      badgePositive: summary.budgetUtilization < 100,
      badgeText:
        summary.budgetUtilization >= 100
          ? `${summary.budgetUtilization}%`
          : `${Math.max(0, 100 - summary.budgetUtilization)}% left`,
      href: '/budgets',
    },
    {
      title: 'Savings Goals',
      value: formatINR(summary.currentSavings),
      progress: totalGoalPct,
      barColor: 'bg-emerald-500',
      metaIcon: Target,
      metaText: `${savingsGoals.length} active goals`,
      badgePositive: true,
      badgeText: `${totalGoalPct}%`,
      href: '/savings',
    },
    {
      title: 'Available Balance',
      value: formatINR(summary.availableBalance),
      progress: balancePct,
      barColor: summary.availableBalance >= 0 ? 'bg-indigo-500' : 'bg-rose-500',
      metaIcon: Repeat,
      metaText: `${summary.upcomingRecurring.length} recurring due`,
      badgePositive: summary.availableBalance >= 0,
      badgeText: summary.availableBalance >= 0 ? `${balancePct}%` : 'Deficit',
      href: '/recurring',
    },
  ];

  const topCat = summary.topCategories[0];

  return (
    <aside className="rounded-[26px] bg-emerald-50/85 dark:bg-slate-800/45 border border-emerald-200/70 dark:border-slate-800 p-5 flex flex-col gap-5 h-full">
      {/* Top Heading */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Performance
        </h2>
        <Link
          href="/automation"
          className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/90 dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-slate-700 hover:border-emerald-400 transition-colors"
        >
          Autopilot →
        </Link>
      </div>

      {/* 4-Circle Savings Goals Medallion Strip (mirrors "New clients" 4-avatar strip) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Savings goals ({savingsGoals.length})
          </span>
          <Link
            href="/savings"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            see all
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {savingsGoals.slice(0, 4).map((goal) => {
            const pct = Math.min(
              100,
              Math.round((goal.current_saved / (goal.target_amount || 1)) * 100)
            );
            return (
              <Link
                key={goal.id}
                href="/savings"
                className="flex flex-col items-center text-center group"
                title={`${goal.name}: ${formatINR(goal.current_saved)} / ${formatINR(goal.target_amount)}`}
              >
                <div
                  className="w-12 h-12 rounded-full bg-white dark:bg-slate-900 shadow-xs flex flex-col items-center justify-center ring-2 transition-transform group-hover:scale-105"
                  style={{ '--tw-ring-color': goal.color || '#10b981' } as React.CSSProperties}
                >
                  <span
                    className="text-[11px] font-black leading-none"
                    style={{ color: goal.color || '#059669' }}
                  >
                    {pct}%
                  </span>
                </div>
                <span className="mt-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full">
                  {goal.name.split(' ')[0]}
                </span>
              </Link>
            );
          })}

          {savingsGoals.length < 4 && (
            <Link
              href="/savings"
              className="flex flex-col items-center text-center group"
              title="Add new savings goal"
            >
              <div className="w-12 h-12 rounded-full bg-white/80 dark:bg-slate-900/70 border-2 border-dashed border-emerald-400/80 dark:border-emerald-600/70 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold text-lg group-hover:scale-105 group-hover:bg-white transition-all">
                +
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 truncate max-w-full">
                New Goal
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* "Your progress" Stacked White Cards (mirrors the 3 crisp white progress cards) */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
          Your progress
        </h3>

        <div className="space-y-3">
          {progressCards.map((card) => {
            const MetaIcon = card.metaIcon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="block rounded-[20px] bg-white dark:bg-slate-900 p-4 shadow-xs border border-emerald-100/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all space-y-2.5"
              >
                {/* Row 1: Title & Bold Currency Value */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {card.title}
                  </span>
                  <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                    {card.value}
                  </span>
                </div>

                {/* Row 2: Sleek Progress Track */}
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${card.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(4, card.progress))}%` }}
                  />
                </div>

                {/* Row 3: Count Meta + Tinted Percentage Pill */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    <MetaIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{card.metaText}</span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                      card.badgePositive
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {card.badgePositive ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    <span>{card.badgeText}</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* PennyWise Smart AI Card (preserves existing indigo-900/950 signature gradient) */}
      <div className="mt-auto p-4 rounded-[22px] bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white shadow-md relative overflow-hidden border border-indigo-800/40">
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between mb-2 relative z-10">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
              Penny AI Insights
            </span>
          </div>
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/20">
            Smart
          </span>
        </div>

        <p className="text-[11px] text-indigo-100 leading-relaxed relative z-10">
          {topCat ? (
            <>
              Top category is <strong className="text-white">{topCat.name}</strong> ({formatINR(topCat.amount)} · {topCat.percentage}%).
            </>
          ) : (
            <>Start logging daily spends to unlock personalized student saving strategies.</>
          )}
        </p>

        <div className="mt-2.5 p-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-[11px] text-indigo-200 relative z-10">
          <span className="flex items-center gap-1.5 truncate">
            <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              Safe cap: <strong className="text-white">{formatINR(summary.dailyAllowance)}/day</strong>
            </span>
          </span>
          {forecast && (
            <span className="text-[10px] font-semibold text-indigo-300 shrink-0">
              Est. {formatINR(forecast.estimatedMonthEndSpend)}
            </span>
          )}
        </div>

        <Link
          href="/ai-assistant"
          className="mt-3 w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors relative z-10"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Ask Penny AI</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </aside>
  );
}
