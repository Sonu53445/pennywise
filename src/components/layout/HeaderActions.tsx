'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Moon,
  Sun,
  WifiOff,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { useTheme } from '../providers/ThemeProvider';
import { NotificationCenter } from './NotificationCenter';
import { getInitials } from '@/lib/constants/navigation';

export function HeaderActions({
  onOpenQuickAdd,
  showProfileOnMobile = true,
  compact = false,
}: {
  onOpenQuickAdd?: () => void;
  showProfileOnMobile?: boolean;
  compact?: boolean;
}) {
  const { profile, isOnline, pendingSyncCount, refreshData, unreadNotificationCount, openQuickAdd } = useData();
  const { resolvedTheme, setTheme } = useTheme();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualSync = () => {
    setIsRefreshing(true);
    refreshData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleQuickAdd = () => {
    if (onOpenQuickAdd) onOpenQuickAdd();
    else openQuickAdd();
  };

  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
      {/* Sync & Connectivity Status */}
      {!compact && (
        <div className="flex items-center">
          {isOnline ? (
            <div
              title="Online: Cloud sync active"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold border border-emerald-200/50 dark:border-emerald-800/40"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden lg:inline">Online</span>
            </div>
          ) : (
            <div
              title="Offline: Saved locally"
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-[11px] font-semibold border border-amber-200/50 dark:border-amber-800/40"
            >
              <WifiOff className="w-3 h-3" />
              <span className="hidden sm:inline">Offline</span>
            </div>
          )}

          {pendingSyncCount > 0 && (
            <span className="ml-1 text-[10px] text-amber-600 dark:text-amber-400 font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950">
              {pendingSyncCount}
            </span>
          )}
        </div>
      )}

      {/* Quick Refresh */}
      <button
        onClick={handleManualSync}
        title="Refresh Financial Data"
        className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
      </button>

      {/* Theme Switcher */}
      <button
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        title="Toggle Theme"
        className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        {resolvedTheme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      {/* Notification Bell */}
      <div className="relative">
        <button
          onClick={() => setShowNotifications(!showNotifications)}
          title="Notifications"
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors relative cursor-pointer"
        >
          <Bell className="w-[18px] h-[18px]" />
          {unreadNotificationCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
          )}
        </button>

        {showNotifications && (
          <NotificationCenter onClose={() => setShowNotifications(false)} />
        )}
      </div>

      {/* Add Expense Pill */}
      <button
        onClick={handleQuickAdd}
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Add ₹</span>
      </button>

      {/* Mobile Profile Pill */}
      {showProfileOnMobile && (
        <Link
          href="/settings"
          className="md:hidden flex items-center pl-1"
          title="Profile Settings"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white text-xs font-bold flex items-center justify-center shadow-xs ring-2 ring-emerald-500/20">
            {getInitials(profile.full_name)}
          </div>
        </Link>
      )}
    </div>
  );
}
