import { Transaction, Budget, SavingsGoal, RecurringTransaction, DashboardSummary } from '../types/models';
import { addMoney, subtractMoney } from './currency';
import { getDaysRemainingInMonth, getCurrentMonthString } from './dates';

export function calculateDashboardSummary(
  transactions: Transaction[],
  budget: Budget | null,
  savingsGoals: SavingsGoal[],
  recurringList: RecurringTransaction[],
  currentMonth: string = getCurrentMonthString()
): DashboardSummary {
  // Filter transactions for the requested month
  const monthTransactions = transactions.filter(t => t.date.startsWith(currentMonth));

  let totalIncome = 0;
  let totalExpenses = 0;
  const categoryMap: Record<string, { amount: number; color: string; icon: string }> = {};

  for (const t of monthTransactions) {
    if (t.type === 'income') {
      totalIncome = addMoney(totalIncome, t.amount);
    } else {
      totalExpenses = addMoney(totalExpenses, t.amount);
      const catKey = t.category_name || 'Other';
      if (!categoryMap[catKey]) {
        categoryMap[catKey] = {
          amount: 0,
          color: t.category_color || '#10b981',
          icon: t.category_icon || 'Tag',
        };
      }
      categoryMap[catKey].amount = addMoney(categoryMap[catKey].amount, t.amount);
    }
  }

  const totalBudgetValue = budget ? budget.total_budget : 0;
  const remainingBudget = Math.max(0, subtractMoney(totalBudgetValue, totalExpenses));
  const budgetUtilization = totalBudgetValue > 0 
    ? Math.min(100, Math.round((totalExpenses / totalBudgetValue) * 100)) 
    : 0;

  const daysRemaining = getDaysRemainingInMonth();
  const dailyAllowance = daysRemaining > 0 && remainingBudget > 0
    ? Math.round(remainingBudget / daysRemaining)
    : 0;

  // Savings total across active goals
  const currentSavings = savingsGoals.reduce((sum, g) => addMoney(sum, g.current_saved || 0), 0);
  
  // Available balance
  const availableBalance = subtractMoney(totalIncome, totalExpenses);

  // Top categories sorted by spending
  const topCategories = Object.entries(categoryMap)
    .map(([name, data]) => ({
      name,
      amount: data.amount,
      percentage: totalExpenses > 0 ? Math.round((data.amount / totalExpenses) * 100) : 0,
      color: data.color,
      icon: data.icon,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Upcoming recurring items
  const upcomingRecurring = recurringList
    .filter(r => r.status === 'active')
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
    .slice(0, 5);

  // Recent transactions sorted by date and created_at
  const recentTransactions = [...transactions]
    .sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return (b.created_at || '').localeCompare(a.created_at || '');
    })
    .slice(0, 8);

  return {
    totalIncome,
    totalExpenses,
    remainingBudget,
    totalBudget: totalBudgetValue,
    budgetUtilization,
    dailyAllowance,
    daysRemainingInMonth: daysRemaining,
    currentSavings,
    availableBalance,
    savingStreak: 5, // fallback or passed from profile
    recentTransactions,
    topCategories,
    upcomingRecurring,
    savingsGoals,
  };
}
