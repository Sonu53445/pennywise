'use client';

import React from 'react';
import Link from 'next/link';
import { Flame, Scan, ArrowRight } from 'lucide-react';
import { DashboardSummary, Profile } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';

/**
 * Hero welcome banner inspired by clean curved SaaS layout using PennyWise's emerald-teal palette.
 */
export function HeroStatusBanner({
  summary,
  profile,
}: {
  summary: DashboardSummary;
  profile: Profile;
}) {
  const firstName = profile.full_name?.split(' ')[0] || 'Sonu';
  const headline =
    summary.budgetUtilization >= 100
      ? `Watch Out, ${firstName}!`
      : summary.budgetUtilization >= 85
      ? `Stay Sharp, ${firstName}!`
      : `Good Job, ${firstName}!`;

  return (
    <div className="relative overflow-hidden rounded-[24px] p-5 sm:p-6 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-md shadow-emerald-700/15">
      {/* Subtle ambient glow */}
      <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-12 left-1/3 w-36 h-36 rounded-full bg-teal-400/15 blur-2xl pointer-events-none" />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="space-y-2.5 max-w-lg">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              {headline}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-[11px] font-bold">
              <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>{profile.saving_streak || 5}d Streak</span>
            </span>
          </div>

          <p className="text-xs sm:text-[13px] text-emerald-50/95 leading-relaxed">
            You have <strong className="text-white">{formatINR(summary.remainingBudget)}</strong> left to spend this month. Stay under{' '}
            <strong className="text-white">{formatINR(summary.dailyAllowance)}/day</strong> to finish in surplus!
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/transactions"
              className="px-3.5 py-2 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
            >
              <span>Expenses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/scanner"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Scan className="w-3.5 h-3.5" />
              <span>Scan Bill</span>
            </Link>
          </div>
        </div>

        {/* Clean Vector Wallet & Savings Graphic (echoes reference hero illustration) */}
        <div className="hidden sm:flex shrink-0 items-center justify-center pr-1" aria-hidden="true">
          <svg
            viewBox="0 0 140 110"
            className="w-28 h-24 lg:w-32 lg:h-28 drop-shadow-md"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Floating Rupee Coin */}
            <circle cx="96" cy="22" r="14" fill="#FBBF24" />
            <circle cx="96" cy="22" r="10.5" stroke="#FEF3C7" strokeWidth="1.5" strokeDasharray="2 2" />
            <text
              x="96"
              y="27"
              textAnchor="middle"
              fill="#78350F"
              fontSize="13"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              ₹
            </text>

            {/* Secondary Accent Card */}
            <rect
              x="20"
              y="32"
              width="86"
              height="52"
              rx="12"
              transform="rotate(-8 20 32)"
              fill="#A7F3D0"
              fillOpacity="0.35"
            />

            {/* Main Wallet Card */}
            <rect
              x="24"
              y="38"
              width="94"
              height="56"
              rx="14"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
            <rect x="34" y="49" width="22" height="15" rx="4" fill="#10B981" fillOpacity="0.22" />
            <rect x="34" y="72" width="44" height="6" rx="3" fill="#065F46" fillOpacity="0.25" />
            <rect x="34" y="82" width="28" height="4" rx="2" fill="#065F46" fillOpacity="0.15" />

            {/* Wallet Clasp */}
            <rect x="92" y="56" width="30" height="20" rx="8" fill="#059669" />
            <circle cx="102" cy="66" r="3.5" fill="#ECFDF5" />

            {/* Decorative Sparkles */}
            <circle cx="18" cy="26" r="3" fill="#6EE7B7" />
            <circle cx="126" cy="40" r="2.5" fill="#FDE68A" />
          </svg>
        </div>
      </div>
    </div>
  );
}
