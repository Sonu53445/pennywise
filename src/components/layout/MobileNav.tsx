'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Receipt, Plus, PieChart, Bot, Menu } from 'lucide-react';

export function MobileNav({ 
  onOpenQuickAdd,
  onOpenMenu 
}: { 
  onOpenQuickAdd: () => void;
  onOpenMenu?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around safe-area-bottom shadow-lg">
      {/* Overview */}
      <Link
        href="/"
        className={`flex flex-col items-center gap-0.5 py-1 px-2 text-[10px] font-medium transition-colors ${
          pathname === '/'
            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <LayoutDashboard className="w-5 h-5" />
        <span>Home</span>
      </Link>

      {/* Transactions */}
      <Link
        href="/transactions"
        className={`flex flex-col items-center gap-0.5 py-1 px-2 text-[10px] font-medium transition-colors ${
          pathname === '/transactions'
            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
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
        className="w-12 h-12 -mt-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/40 active:scale-90 transition-transform cursor-pointer"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>

      {/* AI Assistant */}
      <Link
        href="/ai-assistant"
        className={`flex flex-col items-center gap-0.5 py-1 px-2 text-[10px] font-medium transition-colors ${
          pathname === '/ai-assistant'
            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <Bot className="w-5 h-5" />
        <span>Assistant</span>
      </Link>

      {/* More / Menu Drawer */}
      <button
        onClick={onOpenMenu}
        title="More Pages"
        className="flex flex-col items-center gap-0.5 py-1 px-2 text-[10px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
      >
        <Menu className="w-5 h-5" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
