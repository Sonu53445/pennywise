import type { DashboardSummary, Profile, Transaction } from '../types/models';
import { formatINR } from '../utils/currency';

export interface AssistantResponse {
  message: string;
  isAiGenerated: boolean;
  provider?: string;
  suggestedQuestions?: string[];
  metricsContext?: {
    totalSpent: number;
    remainingBudget: number;
    topCategory: string;
  };
}

export function generateGroundTruthFinancialAdvice(
  question: string,
  summary: DashboardSummary,
  profile: Profile | null,
  _transactions: Transaction[] = []
): AssistantResponse {
  const q = question.toLowerCase();

  // Extract core ground-truth facts
  const totalSpent = summary.totalExpenses;
  const totalIncome = summary.totalIncome;
  const budget = summary.totalBudget;
  const remaining = summary.remainingBudget;
  const utilization = summary.budgetUtilization;
  const dailyAllowance = summary.dailyAllowance;
  const daysLeft = summary.daysRemainingInMonth;
  const topCat = summary.topCategories[0] || { name: 'Food & Canteen', amount: 0, percentage: 0 };
  const topCategoriesList = summary.topCategories.slice(0, 3);
  const studentName = profile?.full_name?.split(' ')[0] || 'Friend';

  const defaultFollowUps = [
    'Where did most of my money go this month?',
    'How much can I safely spend each day?',
    'Am I overspending on food or outings?',
    'How can I save ₹2,000 next month?',
  ];

  // 1. Where did most of my money go?
  if (q.includes('where') || q.includes('most') || q.includes('highest') || q.includes('category') || q.includes('increasing')) {
    const breakdown = topCategoriesList
      .map(c => `• **${c.name}**: ${formatINR(c.amount)} (${c.percentage}% of your expenses)`)
      .join('\n');

    return {
      message: `Hey ${studentName}! Based on your recorded transactions for this month:\n\nMost of your spending went to **${topCat.name}**, accounting for **${topCat.percentage}%** of your total monthly expenditure (${formatINR(topCat.amount)}).\n\nHere is your top spending breakdown:\n${breakdown}\n\n💡 *Actionable Student Tip:* Cutting back just one meal out or switching to campus mess for 4 days could save you ~₹500!`,
      isAiGenerated: false,
      suggestedQuestions: defaultFollowUps,
      metricsContext: { totalSpent, remainingBudget: remaining, topCategory: topCat.name },
    };
  }

  // 2. How much did I spend this month?
  if (q.includes('how much') && (q.includes('spend') || q.includes('spent') || q.includes('expense'))) {
    return {
      message: `So far this month, you have spent **${formatINR(totalSpent)}** out of your **${formatINR(budget)}** monthly budget.\n\n• **Budget Utilization:** ${utilization}%\n• **Remaining Budget:** ${formatINR(remaining)}\n• **Days remaining in month:** ${daysLeft} days\n• **Net Balance (Income minus Expenses):** ${formatINR(summary.availableBalance)}\n\n${utilization > 85 ? '⚠️ *Watch out:* You have used over 85% of your planned budget. Try sticking strictly to essentials for the remaining days.' : '✅ *Great pace:* You are currently well within your budget target!' }`,
      isAiGenerated: false,
      suggestedQuestions: defaultFollowUps,
      metricsContext: { totalSpent, remainingBudget: remaining, topCategory: topCat.name },
    };
  }

  // 3. Daily / Weekly Safe Spending
  if (q.includes('safely spend') || q.includes('daily allowance') || q.includes('per day') || q.includes('this week')) {
    const weeklyAllowance = dailyAllowance * 7;
    return {
      message: `Here is your calculated safe spending allowance for the rest of the month:\n\n• **Daily Safe Allowance:** **${formatINR(dailyAllowance)} / day**\n• **Weekly Safe Allowance:** **${formatINR(weeklyAllowance)} / week**\n\n*Calculation details:* You have **${formatINR(remaining)}** remaining in your budget with **${daysLeft} days** left in the current calendar month.\n\nIf you keep your daily spending below ${formatINR(dailyAllowance)}, you will finish the month comfortably in surplus!`,
      isAiGenerated: false,
      suggestedQuestions: defaultFollowUps,
    };
  }

  // 4. How can I save ₹2,000 next month?
  if (q.includes('save') && (q.includes('2000') || q.includes('more') || q.includes('strategy') || q.includes('plan'))) {
    return {
      message: `Here is a practical 3-step strategy to save an extra **₹2,000 next month** based on your current expense habits:\n\n1. **Food & Snacks (Save ~₹900):** You spent ${formatINR(topCat.amount)} on ${topCat.name}. Preparing 3 breakfasts in your hostel room or reducing food delivery app orders will easily trim ₹900.\n2. **Metro / Commute Optimization (Save ~₹400):** Recharge monthly student passes or pool auto rides with campus peers.\n3. **Unused Subscriptions & Recharges (Save ~₹300):** Audit active OTT apps and switch to student discounts (e.g. Spotify student at ₹59/mo instead of ₹119).\n4. **The ₹40/day Micro-deposit (Save ~₹400):** Deposit just ₹40 every evening into your "Emergency Fund" or "Dream Laptop" savings goal in PennyWise!\n\n*Estimated Savings: ₹2,000/month.* (Note: These are estimates based on your spending distribution).`,
      isAiGenerated: false,
      suggestedQuestions: defaultFollowUps,
    };
  }

  // 5. Am I spending too much on food?
  if (q.includes('food') || q.includes('canteen') || q.includes('mess') || q.includes('swiggy') || q.includes('zomato')) {
    const foodCat = summary.topCategories.find(c => c.name.toLowerCase().includes('food')) || topCat;
    return {
      message: `Let's look specifically at your food spending:\n\n• Total spent on Food & Canteen: **${formatINR(foodCat.amount)}**\n• Share of your total expenditure: **${foodCat.percentage}%**\n\nFor college students living on campus or in PGs, financial advisors recommend keeping dining out and food delivery under **30-35%** of monthly discretionary budget. At **${foodCat.percentage}%**, ${foodCat.percentage > 35 ? 'you are slightly above the recommended benchmark. Consider eating at the campus mess more often on weekdays.' : 'your food expenses are reasonable and well-balanced!'}`,
      isAiGenerated: false,
      suggestedQuestions: defaultFollowUps,
    };
  }

  // Default intelligent financial summary
  return {
    message: `Hello ${studentName}! I am your PennyWise Financial Assistant.\n\nHere is a quick snapshot of your finances today:\n• **Income Recorded:** ${formatINR(totalIncome)}\n• **Spent So Far:** ${formatINR(totalSpent)} (${utilization}% of your ₹${budget.toLocaleString('en-IN')} budget)\n• **Safe Daily Spend:** ${formatINR(dailyAllowance)} / day for the remaining ${daysLeft} days\n• **Active Savings:** ${formatINR(summary.currentSavings)} across your goals\n\nAsk me anything about your spending trends, budget limits, or how to save for your goals!`,
    isAiGenerated: false,
    suggestedQuestions: defaultFollowUps,
  };
}
