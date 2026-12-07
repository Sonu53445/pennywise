'use client';

import React from 'react';
import { useData } from '@/components/providers/DataProvider';
import { HeroStatusBanner } from '@/components/dashboard/HeroStatusBanner';
import { KpiTripleStrip } from '@/components/dashboard/KpiTripleStrip';
import { RecentActivityBento } from '@/components/dashboard/RecentActivityBento';
import { PerformancePanel } from '@/components/dashboard/PerformancePanel';
import { ExpenseChart } from '@/components/dashboard/ExpenseChart';
import { CategoryPieChart } from '@/components/dashboard/CategoryPieChart';
import { HeaderActions } from '@/components/layout/HeaderActions';
import { formatHeaderDate } from '@/lib/utils/dates';

export default function OverviewPage() {
  const { summary, transactions, savingsGoals, profile, forecast } = useData();
  const firstName = profile.full_name?.split(' ')[0] || 'Sonu';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Primary Reference-Style 2-Column Cockpit: Center Bento + Full-Height Right Performance Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Center Column */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5 min-w-0">
          {/* Desktop Top Greeting Row (Mobile uses sticky Header) */}
          <div className="hidden md:flex items-center justify-between gap-4 pt-1">
            <div className="min-w-0">
              <h1 className="text-2xl xl:text-[26px] font-black tracking-tight text-slate-900 dark:text-white truncate">
                Welcome back, {firstName}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                {formatHeaderDate()}
              </p>
            </div>

            <HeaderActions showProfileOnMobile={false} />
          </div>

          {/* Emerald Hero Banner */}
          <HeroStatusBanner summary={summary} profile={profile} />

          {/* 3 Clean Centered KPI Tiles */}
          <KpiTripleStrip summary={summary} />

          {/* Asymmetric Recent Activity Bento */}
          <RecentActivityBento summary={summary} transactions={transactions} />
        </div>

        {/* Full-Height Right Performance Panel */}
        <div className="lg:col-span-5 xl:col-span-4 min-w-0">
          <PerformancePanel
            summary={summary}
            savingsGoals={savingsGoals}
            transactions={transactions}
            forecast={forecast}
          />
        </div>
      </div>

      {/* Analytics Row: Daily Cash Flow + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
        <div className="lg:col-span-8 min-w-0">
          <ExpenseChart transactions={transactions} />
        </div>
        <div className="lg:col-span-4 min-w-0">
          <CategoryPieChart summary={summary} />
        </div>
      </div>
    </div>
  );
}
