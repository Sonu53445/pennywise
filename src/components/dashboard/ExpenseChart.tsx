'use client';

import React, { useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  CartesianGrid 
} from 'recharts';
import { Transaction } from '@/lib/types/models';
import { formatCompactINR, formatINR } from '@/lib/utils/currency';
import { format } from 'date-fns';
import { getCurrentMonthString } from '@/lib/utils/dates';

export function ExpenseChart({ transactions }: { transactions: Transaction[] }) {
  const chartData = useMemo(() => {
    const currentMonth = getCurrentMonthString();
    const monthLabel = format(new Date(), 'MMM');
    const monthTx = transactions.filter(t => t.date.startsWith(currentMonth));

    // Aggregate daily expenses & income
    const dailyMap: Record<string, { day: string; expense: number; income: number }> = {};
    
    // Default current month days
    for (let i = 1; i <= 31; i++) {
      const dayStr = i < 10 ? `0${i}` : `${i}`;
      dailyMap[dayStr] = { day: `${dayStr} ${monthLabel}`, expense: 0, income: 0 };
    }

    monthTx.forEach(t => {
      const day = t.date.slice(8, 10);
      if (dailyMap[day]) {
        if (t.type === 'expense') {
          dailyMap[day].expense += t.amount;
        } else {
          dailyMap[day].income += t.amount;
        }
      }
    });

    return Object.values(dailyMap);
  }, [transactions]);

  return (
    <div className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col h-80">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Daily Cash Flow
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily income vs expenses for this month
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-slate-600 dark:text-slate-400 font-medium">Expense</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-600 dark:text-slate-400 font-medium">Income</span>
          </div>
        </div>
      </div>

      <div className="flex-1 w-full min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.4} />
            <XAxis 
              dataKey="day" 
              tick={{ fontSize: 10, fill: '#94a3b8' }} 
              tickLine={false} 
              axisLine={false}
              interval={4}
            />
            <YAxis 
              tick={{ fontSize: 10, fill: '#94a3b8' }} 
              tickLine={false} 
              axisLine={false}
              tickFormatter={val => formatCompactINR(val)}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="bg-slate-900/95 text-white p-3 rounded-xl shadow-lg border border-slate-800 text-xs space-y-1">
                      <p className="font-bold text-slate-300">{label}</p>
                      <p className="text-rose-400 font-semibold">
                        Expense: {formatINR(Number(payload[0]?.value || 0))}
                      </p>
                      <p className="text-emerald-400 font-semibold">
                        Income: {formatINR(Number(payload[1]?.value || 0))}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#f43f5e"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#expenseGrad)"
            />
            <Area
              type="monotone"
              dataKey="income"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#incomeGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
