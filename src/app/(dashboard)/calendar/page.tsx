'use client';

import React, { useState, useMemo } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Receipt, 
  Plus, 
  X,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  parseISO 
} from 'date-fns';
import { formatINR } from '@/lib/utils/currency';
import { Transaction } from '@/lib/types/models';

export default function CalendarPage() {
  const { transactions } = useData();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date());

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const calendarDays = useMemo(() => {
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [startDate, endDate]);

  // Aggregate daily expenses and incomes
  const dailyTotals = useMemo(() => {
    const map: Record<string, { expense: number; income: number; items: Transaction[] }> = {};
    transactions.forEach(t => {
      if (!map[t.date]) {
        map[t.date] = { expense: 0, income: 0, items: [] };
      }
      if (t.type === 'expense') {
        map[t.date].expense += t.amount;
      } else {
        map[t.date].income += t.amount;
      }
      map[t.date].items.push(t);
    });
    return map;
  }, [transactions]);

  const selectedDateStr = selectedDay ? format(selectedDay, 'yyyy-MM-dd') : '';
  const selectedDayData = selectedDateStr ? dailyTotals[selectedDateStr] : null;

  return (
    <div className="space-y-6">
      {/* Calendar Header with Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-emerald-600" />
            <span>Monthly Financial Calendar</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            View daily student spending density, rent deadlines, and pocket money credits
          </p>
        </div>

        {/* Month Switcher */}
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-2xl shadow-xs self-start sm:self-auto">
          <button
            onClick={() => setCurrentDate(subMonths(currentDate, 1))}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold px-3 text-slate-800 dark:text-slate-200 min-w-[110px] text-center">
            {format(currentDate, 'MMMM yyyy')}
          </span>
          <button
            onClick={() => setCurrentDate(addMonths(currentDate, 1))}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Calendar Grid */}
      <div className="p-3 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        {/* Days of week */}
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] sm:text-xs font-bold text-slate-400 mb-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
            <div key={d} className="py-0.5">{d}</div>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {calendarDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const data = dailyTotals[dateStr];
            const isCurrentMonth = isSameMonth(day, monthStart);
            const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;
            const isToday = isSameDay(day, new Date());

            return (
              <div
                key={dateStr}
                onClick={() => setSelectedDay(day)}
                className={`min-h-[52px] sm:min-h-[85px] p-1 sm:p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 shadow-xs'
                    : isCurrentMonth
                    ? 'border-slate-100 dark:border-slate-800/80 bg-slate-50/30 dark:bg-slate-800/20 hover:border-slate-300 dark:hover:border-slate-700'
                    : 'border-transparent opacity-35 bg-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] sm:text-xs font-bold ${
                      isToday
                        ? 'w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[9px] sm:text-[10px]'
                        : isSelected
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                  {data && data.items.length > 0 && (
                    <span className="text-[10px] text-slate-400 font-medium">
                      {data.items.length}
                    </span>
                  )}
                </div>

                {/* Day Financial Badges */}
                {data && (
                  <div className="space-y-0.5 text-[9px] sm:text-[10px] font-semibold">
                    {data.expense > 0 && (
                      <div className="text-rose-600 dark:text-rose-400 truncate">
                        -₹{Math.round(data.expense)}
                      </div>
                    )}
                    {data.income > 0 && (
                      <div className="text-emerald-600 dark:text-emerald-400 truncate">
                        +₹{Math.round(data.income)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Transactions Drawer */}
      {selectedDay && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Transactions on {format(selectedDay, 'EEEE, dd MMMM yyyy')}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedDayData
                  ? `Spent: ${formatINR(selectedDayData.expense)} • Received: ${formatINR(selectedDayData.income)}`
                  : 'No transactions recorded on this date.'}
              </p>
            </div>
          </div>

          {selectedDayData && selectedDayData.items.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDayData.items.map(t => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.category_color || '#10b981' }}
                    />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {t.merchant || t.category_name}
                      </p>
                      <p className="text-[11px] text-slate-400">{t.description || t.payment_method}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`font-bold ${t.type === 'income' ? 'text-emerald-600' : 'text-slate-900 dark:text-white'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatINR(t.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              Zero spending recorded on this day. Great job saving!
            </div>
          )}
        </div>
      )}
    </div>
  );
}
