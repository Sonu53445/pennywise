'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Plus,
  Scan,
  Receipt,
  Utensils,
  Bus,
  BookOpen,
  Wifi,
  Film,
  Building2,
  Wallet,
  Laptop,
  HeartPulse,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { DashboardSummary, Transaction } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';
import { formatFriendlyDate, getCurrentMonthString } from '@/lib/utils/dates';
import { useData } from '../providers/DataProvider';

const ICON_MAP: Record<string, React.ElementType> = {
  Utensils,
  Bus,
  BookOpen,
  Wifi,
  Film,
  Building2,
  Wallet,
  Laptop,
  HeartPulse,
  Tag,
};

function renderCategoryIcon(iconName?: string, className = 'w-4 h-4') {
  const IconComp = (iconName && ICON_MAP[iconName]) || Tag;
  return <IconComp className={className} />;
}

/**
 * Asymmetric "Recent Activity" bento section matching the reference's bottom-center grid:
 * Left: Featured recent transactions card.
 * Right: 2 square quick-action icon tiles stacked above a tinted top-category summary pill.
 */
export function RecentActivityBento({
  summary,
  transactions,
}: {
  summary: DashboardSummary;
  transactions: Transaction[];
}) {
  const { openQuickAdd } = useData();
  const recentItems = summary.recentTransactions.slice(0, 4);
  const topCat = summary.topCategories[0];
  const currentMonth = getCurrentMonthString();
  const topCatCount = topCat
    ? transactions.filter(
        (t) => t.date.startsWith(currentMonth) && t.type === 'expense' && t.category_name === topCat.name
      ).length
    : 0;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
          Recent Activity
        </h3>
        <Link
          href="/transactions"
          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-0.5"
        >
          <span>See all</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
        {/* Left Featured Activity Showcase Card */}
        <div className="sm:col-span-7 rounded-[24px] bg-slate-50/75 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between">
          {recentItems.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="font-medium">No transactions recorded yet.</p>
              <button
                onClick={openQuickAdd}
                className="mt-2.5 text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                + Record your first expense
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Spotlight top card for latest transaction */}
              {(() => {
                const lead = recentItems[0];
                const isIncome = lead.type === 'income';
                return (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white shadow-xs"
                        style={{ backgroundColor: lead.category_color || '#10b981' }}
                      >
                        {renderCategoryIcon(lead.category_icon, 'w-5 h-5')}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {lead.merchant || lead.category_name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {formatFriendlyDate(lead.date)} · {lead.payment_method}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-sm font-black ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(lead.amount)}
                      </span>
                      <p className="text-[10px] text-slate-400 capitalize">{lead.category_name}</p>
                    </div>
                  </div>
                );
              })()}

              {/* Compact follow-up rows */}
              <div className="divide-y divide-slate-200/60 dark:divide-slate-800/80 px-1">
                {recentItems.slice(1).map((tx) => {
                  const isIncome = tx.type === 'income';
                  return (
                    <div
                      key={tx.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: tx.category_color || '#10b981' }}
                        >
                          {renderCategoryIcon(tx.category_icon, 'w-3.5 h-3.5')}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {tx.merchant || tx.category_name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {formatFriendlyDate(tx.date)} · {tx.payment_method}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Sub-Bento: 2 Quick Action Icon Tiles + Bottom Category Pill */}
        <div className="sm:col-span-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3.5">
            {/* Tile 1: Quick Add Expense */}
            <button
              onClick={openQuickAdd}
              className="rounded-[22px] bg-slate-50/85 dark:bg-slate-800/50 border border-slate-200/75 dark:border-slate-800 p-4 flex flex-col items-center justify-center gap-2 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/30 hover:border-emerald-300/70 transition-all cursor-pointer group"
            >
              <div className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/25 group-hover:scale-105 transition-transform">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                Add Entry
              </span>
            </button>

            {/* Tile 2: Scan Receipt */}
            <Link
              href="/scanner"
              className="rounded-[22px] bg-slate-50/85 dark:bg-slate-800/50 border border-slate-200/75 dark:border-slate-800 p-4 flex flex-col items-center justify-center gap-2 hover:bg-indigo-50/80 dark:hover:bg-indigo-950/30 hover:border-indigo-300/70 transition-all group"
            >
              <div className="w-11 h-11 rounded-full bg-indigo-900 dark:bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-900/20 group-hover:scale-105 transition-transform">
                <Scan className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                Scan Bill
              </span>
            </Link>
          </div>

          {/* Bottom Tinted Highlight Pill Card (Top Category) */}
          <Link
            href="/budgets"
            className="flex-1 rounded-[22px] p-4 bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200/75 dark:border-emerald-800/50 flex items-center justify-between gap-3 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <TrendingUp className="w-3 h-3" />
                <span>Top Spend</span>
              </div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                {topCat ? topCat.name : 'No Spends Yet'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {topCat ? `${topCatCount} txns · ${topCat.percentage}% share` : 'Track a purchase'}
              </p>
            </div>

            <div className="text-right shrink-0">
              <p className="text-base font-black text-emerald-800 dark:text-emerald-300">
                {topCat ? formatINR(topCat.amount) : '₹0'}
              </p>
              <p className="text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-400/80">
                this month
              </p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
