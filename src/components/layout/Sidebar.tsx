'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Sparkles, LogOut } from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { useAuth } from '../providers/AuthProvider';
import { DASHBOARD_NAV_ITEMS, getInitials } from '@/lib/constants/navigation';

export function Sidebar({ onOpenQuickAdd }: { onOpenQuickAdd?: () => void }) {
  const pathname = usePathname();
  const { profile, openQuickAdd } = useData();
  const { signOut } = useAuth();

  const handleQuickAdd = () => {
    if (onOpenQuickAdd) onOpenQuickAdd();
    else openQuickAdd();
  };

  return (
    <aside className="hidden md:flex flex-col w-60 xl:w-64 shrink-0 bg-transparent h-screen sticky top-0 z-30 select-none px-3.5 py-5">
      {/* Centered Profile Avatar Hero (matches reference sidebar header) */}
      <div className="flex flex-col items-center text-center px-2 pt-1 pb-5">
        <Link href="/settings" className="relative group" title="Edit student profile">
          <div className="w-[70px] h-[70px] rounded-full p-1 bg-gradient-to-br from-emerald-500/25 via-teal-500/20 to-emerald-600/30 ring-1 ring-emerald-500/25 shadow-sm transition-transform group-hover:scale-105">
            {profile.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt={profile.full_name || 'Sonu'}
                width={70}
                height={70}
                unoptimized
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <div className="w-full h-full rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white font-extrabold text-xl tracking-tight shadow-inner">
                {getInitials(profile.full_name)}
              </div>
            )}
          </div>
          <span
            title="PennyWise Student"
            className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center ring-2 ring-slate-100 dark:ring-slate-950 shadow-xs"
          >
            ₹
          </span>
        </Link>

        <div className="mt-3 min-w-0 max-w-full">
          <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
            <span className="truncate">{profile.full_name || 'Sonu'}</span>
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400">
              Student
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px] mt-0.5">
            {profile.college ? profile.college.split(',')[0] : 'Campus Finance'}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-1 space-y-1 overflow-y-auto custom-scrollbar">
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-[13px] font-medium transition-all group ${
                isActive
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 font-semibold shadow-xs border border-emerald-200/70 dark:border-emerald-800/50'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/70 dark:hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                  }`}
                />
                <span className="truncate">{item.name}</span>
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

      {/* Bottom Quick Add & Sign Out */}
      <div className="pt-3 mt-2 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2 px-1">
        <button
          onClick={handleQuickAdd}
          className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Quick Add (+₹)</span>
        </button>

        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}
