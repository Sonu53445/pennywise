'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { ROUTE_TITLES } from '@/lib/constants/navigation';
import { formatHeaderDate } from '@/lib/utils/dates';
import { HeaderActions } from './HeaderActions';

export function Header({
  onOpenQuickAdd,
  onOpenMobileMenu,
}: {
  title?: string;
  subtitle?: string;
  onOpenQuickAdd?: () => void;
  onOpenMobileMenu?: () => void;
}) {
  const pathname = usePathname();
  const { profile } = useData();
  const isOverview = pathname === '/';
  const firstName = profile.full_name?.split(' ')[0] || 'Sonu';

  const routeMeta = ROUTE_TITLES[pathname];
  const displayTitle = isOverview
    ? `Welcome back, ${firstName}!`
    : routeMeta?.title || 'PennyWise Student';
  const displaySubtitle = isOverview
    ? formatHeaderDate()
    : routeMeta?.subtitle || 'Student Personal Finance';

  return (
    <header
      className={`sticky top-0 z-20 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-3.5 sm:px-6 lg:px-8 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 ${
        isOverview ? 'md:hidden' : ''
      }`}
    >
      {/* Left: Mobile Hamburger + Dynamic Route Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          title="Open Menu"
          className="md:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
            {displayTitle}
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
            {displaySubtitle}
          </p>
        </div>
      </div>

      {/* Right Utility Actions */}
      <HeaderActions onOpenQuickAdd={onOpenQuickAdd} />
    </header>
  );
}
