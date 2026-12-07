'use client';

import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { DashboardSummary } from '@/lib/types/models';
import { formatINR } from '@/lib/utils/currency';

export function CategoryPieChart({ summary }: { summary: DashboardSummary }) {
  const data = summary.topCategories.slice(0, 5);

  const fallbackData = [
    { name: 'No Expenses Yet', amount: 1, percentage: 100, color: '#94a3b8', icon: 'Tag' }
  ];

  const chartData = data.length > 0 ? data : fallbackData;

  return (
    <div className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col h-80">
      <div className="mb-2">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
          Where Money Goes
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Top spending categories this month
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center min-h-0 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              innerRadius={55}
              outerRadius={80}
              paddingAngle={4}
              dataKey="amount"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload;
                  return (
                    <div className="bg-slate-900/95 text-white p-2.5 rounded-xl shadow-lg border border-slate-800 text-xs">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-emerald-400 font-bold">{formatINR(item.amount)}</p>
                      <p className="text-slate-400">{item.percentage}% of expenses</p>
                    </div>
                  );
                }
                return null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Total</span>
          <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {formatINR(summary.totalExpenses)}
          </span>
        </div>
      </div>

      {/* Legend List */}
      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        {data.slice(0, 4).map((c) => (
          <div key={c.name} className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: c.color }}
            />
            <span className="truncate text-slate-600 dark:text-slate-400 font-medium">
              {c.name}
            </span>
            <span className="ml-auto font-semibold text-slate-900 dark:text-white">
              {c.percentage}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
