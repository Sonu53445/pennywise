import { format, getDaysInMonth, subMonths } from 'date-fns';
import type {
  Budget,
  CategoryBudget,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
} from '@/lib/types/models';
import type { CategoryForecast, SpendingForecast } from '@/lib/types/automation';
import { addMoney, subtractMoney } from '@/lib/utils/currency';

const DISCRETIONARY_CATEGORIES = new Set([
  'Food & Canteen',
  'Entertainment & Outings',
  'Shopping & Outfits',
  'Subscriptions (OTT / Apps)',
]);

/**
 * Computes transparent financial projections explicitly separated from actual recorded totals.
 */
export function generateSpendingForecast(
  transactions: Transaction[],
  budget: Budget | null,
  categoryBudgets: CategoryBudget[],
  recurringList: RecurringTransaction[],
  savingsGoals: SavingsGoal[],
  referenceDate = new Date()
): SpendingForecast {
  const currentMonth = format(referenceDate, 'yyyy-MM');
  const prevMonth = format(subMonths(referenceDate, 1), 'yyyy-MM');
  const todayDay = referenceDate.getDate();
  const totalDaysInMonth = getDaysInMonth(referenceDate);
  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  const monthEndStr = `${currentMonth}-${String(totalDaysInMonth).padStart(2, '0')}`;

  const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth));
  const prevMonthTx = transactions.filter((t) => t.date.startsWith(prevMonth) && t.type === 'expense');

  let actualSpentMTD = 0;
  let actualIncomeMTD = 0;
  const currentCatSpend: Record<string, number> = {};
  const dailySpendMap: Record<number, number> = {};

  for (const t of monthTx) {
    if (t.type === 'income') {
      actualIncomeMTD = addMoney(actualIncomeMTD, t.amount);
    } else {
      actualSpentMTD = addMoney(actualSpentMTD, t.amount);
      const cat = t.category_name || 'Other Expenses';
      currentCatSpend[cat] = addMoney(currentCatSpend[cat] || 0, t.amount);
      const dayNum = parseInt(t.date.slice(8, 10), 10);
      if (!isNaN(dayNum)) {
        dailySpendMap[dayNum] = addMoney(dailySpendMap[dayNum] || 0, t.amount);
      }
    }
  }

  let previousMonthTotalSpend = 0;
  const prevCatSpend: Record<string, number> = {};
  for (const t of prevMonthTx) {
    previousMonthTotalSpend = addMoney(previousMonthTotalSpend, t.amount);
    const cat = t.category_name || 'Other Expenses';
    prevCatSpend[cat] = addMoney(prevCatSpend[cat] || 0, t.amount);
  }

  // Upcoming active recurring commitments still remaining in this calendar month
  let upcomingRecurringExpenses = 0;
  let upcomingRecurringIncome = 0;
  for (const rec of recurringList) {
    if (rec.status !== 'active') continue;
    if (rec.next_due_date >= todayStr && rec.next_due_date <= monthEndStr) {
      if (rec.type === 'expense') {
        upcomingRecurringExpenses = addMoney(upcomingRecurringExpenses, rec.amount);
      } else {
        upcomingRecurringIncome = addMoney(upcomingRecurringIncome, rec.amount);
      }
    }
  }

  const daysElapsed = Math.max(1, todayDay);
  const daysRemaining = Math.max(0, totalDaysInMonth - todayDay);

  // Separate one-off fixed big spikes (rent/fees) from daily variable run-rate for realistic forecast
  const fixedSpend = addMoney(
    currentCatSpend['Hostel & PG Rent'] || 0,
    currentCatSpend['College Fees'] || 0
  );
  const variableSpentMTD = Math.max(0, subtractMoney(actualSpentMTD, fixedSpend));
  const dailyRunRate = Math.round((variableSpentMTD / daysElapsed) * 100) / 100;

  const estimatedVariableRemaining = Math.round(dailyRunRate * daysRemaining);
  const estimatedMonthEndSpend = addMoney(
    addMoney(actualSpentMTD, estimatedVariableRemaining),
    upcomingRecurringExpenses
  );
  const estimatedMonthEndIncome = addMoney(actualIncomeMTD, upcomingRecurringIncome);
  const estimatedMonthEndBalance = subtractMoney(estimatedMonthEndIncome, estimatedMonthEndSpend);

  const monthlyBudgetVal = budget?.total_budget || 0;
  const projectedBudgetVariance =
    monthlyBudgetVal > 0 ? subtractMoney(monthlyBudgetVal, estimatedMonthEndSpend) : 0;

  const monthOverMonthDeltaPercent =
    previousMonthTotalSpend > 0
      ? Math.round(((estimatedMonthEndSpend - previousMonthTotalSpend) / previousMonthTotalSpend) * 100)
      : null;

  let overspendingRisk: SpendingForecast['overspendingRisk'] = 'low';
  if (monthlyBudgetVal > 0) {
    const projectedRatio = estimatedMonthEndSpend / monthlyBudgetVal;
    if (projectedRatio >= 1.0) overspendingRisk = 'high';
    else if (projectedRatio >= 0.85) overspendingRisk = 'moderate';
  } else if (estimatedMonthEndBalance < 0) {
    overspendingRisk = 'high';
  }

  // Category-wise forecasts
  const allCategoryNames = new Set([
    ...Object.keys(currentCatSpend),
    ...Object.keys(prevCatSpend),
    ...categoryBudgets.map((cb) => cb.category_name || '').filter(Boolean),
  ]);

  const categoryForecasts: CategoryForecast[] = Array.from(allCategoryNames)
    .map((cat) => {
      const actual = currentCatSpend[cat] || 0;
      const prev = prevCatSpend[cat] || 0;
      const cb = categoryBudgets.find((b) => b.category_name === cat);
      const limit = cb ? cb.limit_amount : null;
      const isFixed = cat === 'Hostel & PG Rent' || cat === 'College Fees';
      const projected = isFixed
        ? actual
        : Math.round((actual / daysElapsed) * totalDaysInMonth);
      const deltaPercent =
        prev > 0 ? Math.round(((projected - prev) / prev) * 100) : null;

      let risk: CategoryForecast['risk'] = 'safe';
      if (limit && limit > 0) {
        if (actual >= limit || projected > limit * 1.05) risk = 'high_risk';
        else if (projected >= limit * 0.85) risk = 'watch';
      } else if (deltaPercent !== null && deltaPercent > 30 && projected > 500) {
        risk = 'watch';
      }

      return {
        category: cat,
        actualSpent: actual,
        categoryLimit: limit,
        projectedMonthEnd: projected,
        previousMonthSpent: prev,
        deltaPercent,
        risk,
      };
    })
    .filter((cf) => cf.actualSpent > 0 || cf.categoryLimit !== null)
    .sort((a, b) => b.projectedMonthEnd - a.projectedMonthEnd);

  // Recommend realistic monthly savings target based on estimated surplus & active goals
  const goalMonthlyNeed = savingsGoals
    .filter((g) => g.status === 'active')
    .reduce((sum, g) => addMoney(sum, g.monthly_contribution || 0), 0);

  const positiveSurplus = Math.max(0, estimatedMonthEndBalance);
  const recommendedMonthlySavingsTarget =
    goalMonthlyNeed > 0
      ? Math.min(goalMonthlyNeed, Math.max(500, Math.round(positiveSurplus * 0.75)))
      : Math.round(Math.max(500, positiveSurplus * 0.5));

  // Unnecessary / optimizable spend candidates from actual discretionary categories
  const unnecessarySpendCandidates = categoryForecasts
    .filter((cf) => DISCRETIONARY_CATEGORIES.has(cf.category) && cf.actualSpent > 200)
    .slice(0, 3)
    .map((cf) => {
      const potentialTrim = Math.round(cf.projectedMonthEnd * 0.2);
      return {
        category: cf.category,
        amount: cf.actualSpent,
        suggestion: `Trimming 20% of projected ${cf.category} spend could save an estimated ₹${potentialTrim.toLocaleString('en-IN')} this month.`,
      };
    });

  // Cumulative trend points distinguishing historical actuals vs future projections
  const trendPoints: SpendingForecast['trendPoints'] = [];
  let runningActual = 0;
  let runningEstimated = 0;

  for (let d = 1; d <= totalDaysInMonth; d++) {
    if (d <= todayDay) {
      runningActual = addMoney(runningActual, dailySpendMap[d] || 0);
      runningEstimated = runningActual;
      trendPoints.push({
        day: d,
        label: `${d} ${format(referenceDate, 'MMM')}`,
        actualCumulative: runningActual,
        estimatedCumulative: d === todayDay ? runningActual : null,
      });
    } else {
      runningEstimated = addMoney(runningEstimated, Math.round(dailyRunRate));
      trendPoints.push({
        day: d,
        label: `${d} ${format(referenceDate, 'MMM')}`,
        actualCumulative: null,
        estimatedCumulative: runningEstimated,
      });
    }
  }

  return {
    month: currentMonth,
    isEstimate: true,
    disclaimer:
      'Projections are estimates derived from your recorded month-to-date spending pace and active recurring schedules, and are not guaranteed outcomes.',
    actualSpentMTD,
    actualIncomeMTD,
    upcomingRecurringExpenses,
    upcomingRecurringIncome,
    estimatedMonthEndSpend,
    estimatedMonthEndIncome,
    estimatedMonthEndBalance,
    projectedBudgetVariance,
    dailyRunRate,
    previousMonthTotalSpend,
    monthOverMonthDeltaPercent,
    overspendingRisk,
    recommendedMonthlySavingsTarget,
    unnecessarySpendCandidates,
    categoryForecasts,
    trendPoints,
  };
}
