'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight, Bot, Lightbulb } from 'lucide-react';
import { DashboardSummary } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';

export function AiInsightsCard({ summary }: { summary: DashboardSummary }) {
  const topCat = summary.topCategories[0];

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white shadow-lg relative overflow-hidden border border-indigo-800/40">
      {/* Decorative gradient glow */}
      <div className="absolute -top-12 -right-12 w-40 h-40 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center justify-between mb-3 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-500/30 text-indigo-300 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-indigo-300" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            PennyWise Smart Insights
          </span>
        </div>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/20">
          AI Engine
        </span>
      </div>

      <div className="space-y-2 relative z-10 text-xs text-indigo-100">
        {topCat ? (
          <p>
            You spent <strong className="text-white">{formatINR(topCat.amount)}</strong> on{' '}
            <strong className="text-indigo-200">{topCat.name}</strong> this month (
            {topCat.percentage}% of all expenses). Switching 2 meals to the mess could save you ~₹400.
          </p>
        ) : (
          <p>
            Start recording your daily campus expenses to receive personalized savings suggestions and budget forecasts!
          </p>
        )}

        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2 text-[11px] text-indigo-200">
          <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            Safe daily allowance: <strong className="text-white">{formatINR(summary.dailyAllowance)}/day</strong> keeps you right on track for the remaining {summary.daysRemainingInMonth} days.
          </span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between relative z-10">
        <span className="text-[11px] text-indigo-300">
          Need a personalized budget check?
        </span>
        <Link
          href="/ai-assistant"
          className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Ask Penny AI</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
