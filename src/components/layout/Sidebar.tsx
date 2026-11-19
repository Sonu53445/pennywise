'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Receipt, 
  PieChart, 
  Target, 
  CalendarDays, 
  Repeat, 
  FileBarChart2, 
  Bot, 
  Trophy, 
  Settings, 
  Scan,
  Sparkles,
  GraduationCap
} from 'lucide-react';
import { useData } from '../providers/DataProvider';

const NAV_ITEMS = [
  { name: 'Overview', href: '/', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: Receipt },
  { name: 'Budgets', href: '/budgets', icon: PieChart },
  { name: 'Savings Goals', href: '/savings', icon: Target },
  { name: 'Calendar', href: '/calendar', icon: CalendarDays },
  { name: 'Recurring', href: '/recurring', icon: Repeat },
  { name: 'Reports', href: '/reports', icon: FileBarChart2 },
  { name: 'AI Assistant', href: '/ai-assistant', icon: Bot, badge: 'Smart' },
  { name: 'Receipt Scanner', href: '/scanner', icon: Scan },
  { name: 'Achievements', href: '/achievements', icon: Trophy },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar({ onOpenQuickAdd }: { onOpenQuickAdd?: () => void }) {
  const pathname = usePathname();
  const { profile } = useData();

  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-screen sticky top-0 z-30 select-none">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-100 dark:border-slate-800/80">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 font-bold text-xl">
          ₹
        </div>
        <div>
          <div className="font-bold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
            PennyWise
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400">
              Student
            </span>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-[140px]">
            {profile.college ? profile.college.split(',')[0] : 'Campus Finance'}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                  }`}
                />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Quick Add Action Banner */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50">
        <button
          onClick={onOpenQuickAdd}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-medium flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/30 transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Quick Add (+₹)</span>
        </button>

        {/* User Student Badge */}
        <div className="mt-3 flex items-center gap-2.5 px-2 py-1 text-slate-500 dark:text-slate-400 text-xs">
          <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">{profile.course || 'Student Account'}</span>
        </div>
      </div>
    </aside>
  );
}
