'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { X, GraduationCap, Sparkles, Flame, LogOut } from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { useAuth } from '../providers/AuthProvider';
import { DASHBOARD_NAV_ITEMS, getInitials } from '@/lib/constants/navigation';

export function MobileDrawer({
  isOpen,
  onClose,
  onOpenQuickAdd,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenQuickAdd?: () => void;
}) {
  const pathname = usePathname();
  const { profile, openQuickAdd } = useData();
  const { signOut } = useAuth();

  if (!isOpen) return null;

  const handleQuickAdd = () => {
    onClose();
    if (onOpenQuickAdd) onOpenQuickAdd();
    else openQuickAdd();
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden flex animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Drawer Content */}
      <div className="relative w-4/5 max-w-xs bg-slate-50 dark:bg-slate-950 h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200 rounded-r-[28px] overflow-hidden">
        {/* Top Close & Centered Avatar Hero */}
        <div className="relative px-5 pt-4 pb-4 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            aria-label="Close Menu"
            className="absolute top-3.5 right-3.5 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center text-center pt-1">
            <div className="relative">
              <div className="w-16 h-16 rounded-full p-1 bg-emerald-500/20 ring-1 ring-emerald-500/25">
                {profile.avatar_url ? (
                  <Image
                    src={profile.avatar_url}
                    alt={profile.full_name || 'Sonu'}
                    width={64}
                    height={64}
                    unoptimized
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white font-extrabold text-lg">
                    {getInitials(profile.full_name)}
                  </div>
                )}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                ₹
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                {profile.full_name || 'Sonu'}
              </span>
              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                Student
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2 text-[11px]">
              <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{profile.college?.split(',')[0] || 'Campus Finance'}</span>
              </span>
              <span className="flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50">
                <Flame className="w-3 h-3 fill-amber-500" />
                {profile.saving_streak || 5}d
              </span>
            </div>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 font-bold shadow-xs border border-emerald-200/70 dark:border-emerald-800/50'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Quick Add & Sign Out */}
        <div className="p-3.5 border-t border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 space-y-2">
          <button
            onClick={handleQuickAdd}
            className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Add (+₹)</span>
          </button>

          <button
            onClick={() => {
              onClose();
              signOut();
            }}
            className="w-full py-2 px-3 rounded-2xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
