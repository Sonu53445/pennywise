'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  ChevronRight, 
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
  Tag
} from 'lucide-react';
import { Transaction } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';
import { formatFriendlyDate } from '@/lib/utils/dates';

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

export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  const getIcon = (iconName: string) => {
    const IconComp = ICON_MAP[iconName] || Tag;
    return <IconComp className="w-4 h-4" />;
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Recent Transactions
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your latest campus payments & deposits
          </p>
        </div>
        <Link
          href="/transactions"
          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1"
        >
          <span>View all</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {transactions.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            <Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No transactions recorded yet.</p>
          </div>
        ) : (
          transactions.map((tx) => {
            const isIncome = tx.type === 'income';
            return (
              <div
                key={tx.id}
                className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/60 dark:hover:bg-slate-800/40 px-1 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs text-white"
                    style={{ backgroundColor: tx.category_color || '#10b981' }}
                  >
                    {getIcon(tx.category_icon)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {tx.merchant || tx.category_name}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{formatFriendlyDate(tx.date)}</span>
                      <span>•</span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-medium">
                        {tx.payment_method}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-xs sm:text-sm font-bold flex items-center justify-end gap-0.5 ${
                      isIncome
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <span>{isIncome ? '+' : '-'}</span>
                    <span>{formatINR(tx.amount)}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 capitalize">
                    {tx.category_name}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
