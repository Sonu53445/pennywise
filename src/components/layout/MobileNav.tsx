'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Receipt, Plus, PieChart, Bot } from 'lucide-react';

export function MobileNav({ onOpenQuickAdd }: { onOpenQuickAdd: () => void }) {
  const pathname = usePathname();

  const navItems = [
    { label: 'Overview', href: '/', icon: LayoutDashboard },
    { label: 'Transactions', href: '/transactions', icon: Receipt },
    { label: 'Budgets', href: '/budgets', icon: PieChart },
    { label: 'AI Assistant', href: '/ai-assistant', icon: Bot },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 px-3 py-2 flex items-center justify-around safe-area-bottom">
      {/* Overview */}
      <Link
        href="/"
        className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
          pathname === '/'
            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <LayoutDashboard className="w-5 h-5" />
        <span>Home</span>
      </Link>

      {/* Transactions */}
      <Link
        href="/transactions"
        className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
          pathname === '/transactions'
            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <Receipt className="w-5 h-5" />
        <span>Expenses</span>
      </Link>

      {/* Center Floating Quick Add */}
      <button
        onClick={onOpenQuickAdd}
        title="Add Expense or Income"
        className="w-12 h-12 -mt-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/40 active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>

      {/* Budgets */}
      <Link
        href="/budgets"
        className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
          pathname === '/budgets'
            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <PieChart className="w-5 h-5" />
        <span>Budgets</span>
      </Link>

      {/* AI Assistant */}
      <Link
        href="/ai-assistant"
        className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
          pathname === '/ai-assistant'
            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <Bot className="w-5 h-5" />
        <span>Assistant</span>
      </Link>
    </nav>
  );
}
