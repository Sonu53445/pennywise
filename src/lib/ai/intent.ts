import { format, subDays } from 'date-fns';
import type {
  Budget,
  Category,
  CategoryBudget,
  DashboardSummary,
  Profile,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
} from '@/lib/types/models';
import type { PendingAiAction } from '@/lib/types/automation';
import { addMoney, formatINR } from '@/lib/utils/currency';
import { getCurrentMonthString } from '@/lib/utils/dates';
import { parseTransactionFromText } from './parser';
import { runExpensePipeline } from '@/lib/automation/expense-pipeline';
import { generateSpendingForecast } from '@/lib/automation/forecasting';

export interface AssistantIntentResult {
  handledDeterministically: boolean;
  safetyBlocked?: boolean;
  message: string;
  proposedAction?: Omit<PendingAiAction, 'id' | 'created_at' | 'status'>;
  suggestedQuestions: string[];
}

const PROHIBITED_FINANCIAL_PATTERNS: RegExp[] = [
  /\b(send|transfer|wire|remit|execute|initiate|make|move)\b.{0,30}\b(money|payment|upi|bank|fund|funds|rupees)\b/i,
  /\b(send|transfer|wire|remit)\b.{0,25}(?:₹|rs\.?|inr)\s*\d+/i,
  /\bpay\b.{0,25}\b(via upi|upi|online|to [a-z]+|friend)\b/i,
  /\b(connect bank|bank password|bank login|debit my account|upi pin)\b/i,
];

function isProhibitedFinancialRequest(text: string): boolean {
  return PROHIBITED_FINANCIAL_PATTERNS.some((pattern) => pattern.test(text));
}

function extractRupeeAmount(text: string): number | null {
  const match =
    text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupees|bucks)/i) ||
    text.match(/\b(\d[\d,]*(?:\.\d{1,2})?)\b/);
  if (!match) return null;
  const val = parseFloat((match[1] || '').replace(/,/g, ''));
  return !isNaN(val) && val > 0 ? val : null;
}

/**
 * Classifies natural-language student finance commands & questions into safe ground-truth
 * responses or confirmation-required pending actions.
 */
export function evaluateNaturalLanguageIntent(
  input: string,
  ctx: {
    userId: string;
    summary: DashboardSummary;
    profile: Profile | null;
    transactions: Transaction[];
    budget: Budget | null;
    categoryBudgets: CategoryBudget[];
    categories: Category[];
    recurring: RecurringTransaction[];
    savingsGoals: SavingsGoal[];
    referenceDate?: Date;
  }
): AssistantIntentResult {
  const clean = input.trim();
  const q = clean.toLowerCase();
  const refDate = ctx.referenceDate || new Date();
  const firstName = ctx.profile?.full_name?.split(' ')[0] || 'Sonu';

  const defaultSuggestions = [
    'How much did I spend this week?',
    'How much can I safely spend today?',
    'Show my highest expenses this month.',
    'Remind me about my upcoming subscriptions.',
    'Why am I spending more this month?',
  ];

  // 0. Strict Safety Guard: NEVER perform payments, transfers, UPI execution, or bank access
  if (isProhibitedFinancialRequest(clean)) {
    return {
      handledDeterministically: true,
      safetyBlocked: true,
      message:
        'For your security, Penny AI is strictly prohibited from executing payments, UPI transfers, moving money, or accessing bank accounts. I can record transactions, monitor budgets, forecast spending, and prepare savings plans with your confirmation.',
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 1. Delete command -> ALWAYS requires explicit user confirmation
  if (q.includes('delete') && (q.includes('transaction') || q.includes('expense') || q.includes('last'))) {
    const latest = [...ctx.transactions].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!latest) {
      return {
        handledDeterministically: true,
        message: 'You currently have no recorded transactions to delete.',
        suggestedQuestions: defaultSuggestions,
      };
    }

    return {
      handledDeterministically: true,
      message: `Please confirm before deleting this transaction:\n• **${latest.merchant || latest.category_name}** — ${formatINR(latest.amount)} on ${latest.date}`,
      proposedAction: {
        user_id: ctx.userId,
        action_type: 'delete_transaction',
        title: `Delete ₹${latest.amount} (${latest.merchant || latest.category_name})`,
        reason: 'User requested transaction deletion via Penny AI (confirmation required).',
        source: 'chat',
        payload: {
          transactionId: latest.id,
          amount: latest.amount,
          merchant: latest.merchant || latest.category_name,
          date: latest.date,
        },
      },
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 2. Budget creation / update command -> confirmation required
  if (
    (q.includes('create') || q.includes('set') || q.includes('update')) &&
    q.includes('budget')
  ) {
    const amount = extractRupeeAmount(clean);
    if (!amount) {
      return {
        handledDeterministically: true,
        message: 'Please include a valid amount in INR, for example: "Create a monthly food budget of ₹3,000."',
        suggestedQuestions: defaultSuggestions,
      };
    }

    const expenseCats = ctx.categories.filter((c) => c.type === 'expense');
    const matchedCat = expenseCats.find((c) => {
      const firstWord = c.name.toLowerCase().split(' ')[0];
      return q.includes(firstWord);
    });

    if (matchedCat) {
      return {
        handledDeterministically: true,
        message: `I prepared a category budget update for **${matchedCat.name}** at **${formatINR(amount)}/month**. Review and approve below to apply.`,
        proposedAction: {
          user_id: ctx.userId,
          action_type: 'update_category_budget',
          title: `Set ${matchedCat.name} Budget to ${formatINR(amount)}`,
          reason: `Requested via command: "${clean}"`,
          source: 'chat',
          payload: {
            category_id: matchedCat.id,
            category_name: matchedCat.name,
            category_icon: matchedCat.icon,
            category_color: matchedCat.color,
            limit_amount: amount,
          },
        },
        suggestedQuestions: defaultSuggestions,
      };
    }

    return {
      handledDeterministically: true,
      message: `I prepared a monthly total budget update to **${formatINR(amount)}**. Confirm below to save this change.`,
      proposedAction: {
        user_id: ctx.userId,
        action_type: 'update_budget',
        title: `Set Monthly Budget to ${formatINR(amount)}`,
        reason: `Requested via command: "${clean}"`,
        source: 'chat',
        payload: { total_budget: amount },
      },
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 3. Automation Rule creation command -> confirmation required
  if (
    (q.includes('notify me') || q.includes('remind me') || q.includes('every sunday') || q.includes('every month')) &&
    (q.includes('spend more than') || q.includes('reaches') || q.includes('report'))
  ) {
    const amt = extractRupeeAmount(clean);
    if (q.includes('spend more than') && amt) {
      return {
        handledDeterministically: true,
        message: `I created a rule draft: **Notify when any single expense exceeds ${formatINR(amt)}**. Approve below to activate.`,
        proposedAction: {
          user_id: ctx.userId,
          action_type: 'create_rule',
          title: `Alert when spend > ${formatINR(amt)}`,
          reason: `Rule created from chat prompt: "${clean}"`,
          source: 'chat',
          payload: {
            name: `High Spend Guard (> ${formatINR(amt)})`,
            description: `Notify me automatically when any single expense exceeds ${formatINR(amt)}.`,
            trigger_type: 'transaction_amount',
            condition: { amount_gt: amt },
            action_type: 'notify',
          },
        },
        suggestedQuestions: defaultSuggestions,
      };
    }
  }

  // 4. Add expense / income command -> parsed via expense pipeline + confirmation required
  if (
    /^(add|log|record|spent|paid|got|received)\b/i.test(clean) &&
    extractRupeeAmount(clean) !== null
  ) {
    const parsed = parseTransactionFromText(clean);
    if (parsed) {
      const pipeline = runExpensePipeline(
        { ...parsed, providerUsed: 'deterministic' },
        {
          existingTransactions: ctx.transactions,
          budget: ctx.budget,
          categoryBudgets: ctx.categoryBudgets,
          categories: ctx.categories,
        }
      );

      const dupNotice = pipeline.duplicateCheck.isDuplicate
        ? `\n\n⚠️ **Possible Duplicate Detected:** ${pipeline.duplicateCheck.reason}`
        : '';
      const impactNotice = pipeline.budgetImpact
        ? `\n• **Budget Impact:** ${pipeline.budgetImpact.utilizationBefore}% → **${pipeline.budgetImpact.utilizationAfter}%** (${formatINR(pipeline.budgetImpact.remainingAfter)} left)`
        : '';

      return {
        handledDeterministically: true,
        message: `Ready to record this ${pipeline.type}:\n• **Amount:** ${formatINR(pipeline.amount)}\n• **Category:** ${pipeline.category_name}\n• **Date:** ${pipeline.date}\n• **Method:** ${pipeline.payment_method}${pipeline.merchant ? `\n• **Merchant:** ${pipeline.merchant}` : ''}${impactNotice}${dupNotice}\n\nPlease confirm below before I save it.`,
        proposedAction: {
          user_id: ctx.userId,
          action_type: 'add_transaction',
          title: `Add ${pipeline.type === 'income' ? '+' : '-'}${formatINR(pipeline.amount)} · ${pipeline.category_name}`,
          reason: pipeline.duplicateCheck.isDuplicate
            ? 'Requires confirmation (possible duplicate detected)'
            : 'Requires user confirmation before saving transaction',
          source: 'chat',
          payload: {
            type: pipeline.type,
            amount: pipeline.amount,
            category_name: pipeline.category_name,
            category_icon: pipeline.category_icon,
            category_color: pipeline.category_color,
            payment_method: pipeline.payment_method,
            date: pipeline.date,
            merchant: pipeline.merchant,
            description: pipeline.description,
            isDuplicate: pipeline.duplicateCheck.isDuplicate,
          },
        },
        suggestedQuestions: defaultSuggestions,
      };
    }
  }

  // 5. "How much did I spend this week?"
  if (q.includes('this week') && (q.includes('spend') || q.includes('spent') || q.includes('expense'))) {
    const todayStr = format(refDate, 'yyyy-MM-dd');
    const weekStartStr = format(subDays(refDate, 6), 'yyyy-MM-dd');
    const weekExpenses = ctx.transactions.filter(
      (t) => t.type === 'expense' && t.date >= weekStartStr && t.date <= todayStr
    );
    const weekTotal = weekExpenses.reduce((s, t) => addMoney(s, t.amount), 0);
    const catTotals: Record<string, number> = {};
    for (const t of weekExpenses) {
      catTotals[t.category_name] = addMoney(catTotals[t.category_name] || 0, t.amount);
    }
    const topWeekCats = Object.entries(catTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amt]) => `• **${name}:** ${formatINR(amt)}`)
      .join('\n');

    return {
      handledDeterministically: true,
      message: `In the last 7 days (${weekStartStr} to ${todayStr}), you spent **${formatINR(weekTotal)}** across **${weekExpenses.length}** expense(s).\n\n${topWeekCats ? `**Top categories this week:**\n${topWeekCats}` : 'No expenses recorded in the last 7 days.'}\n\nYour safe daily cap for the rest of the month is **${formatINR(ctx.summary.dailyAllowance)}/day**.`,
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 6. "How much can I safely spend today?"
  if (q.includes('safely spend') || q.includes('safe spend') || q.includes('today')) {
    return {
      handledDeterministically: true,
      message: `Hey ${firstName}! Based on your actual budget balances:\n• **Safe Daily Spend Today:** **${formatINR(ctx.summary.dailyAllowance)} / day**\n• **Remaining Monthly Budget:** ${formatINR(ctx.summary.remainingBudget)} across ${ctx.summary.daysRemainingInMonth} remaining day(s)\n• **Budget Used:** ${ctx.summary.budgetUtilization}% (${formatINR(ctx.summary.totalExpenses)} of ${formatINR(ctx.summary.totalBudget)})`,
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 7. "Show my highest expenses this month"
  if (q.includes('highest') || q.includes('biggest') || q.includes('largest') || q.includes('top expense')) {
    const currentMonth = getCurrentMonthString();
    const topTx = ctx.transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    if (topTx.length === 0) {
      return {
        handledDeterministically: true,
        message: 'No expenses recorded this month yet.',
        suggestedQuestions: defaultSuggestions,
      };
    }

    const lines = topTx
      .map(
        (t, idx) =>
          `${idx + 1}. **${t.merchant || t.category_name}** — **${formatINR(t.amount)}** (${t.category_name}, ${t.date})`
      )
      .join('\n');

    return {
      handledDeterministically: true,
      message: `Here are your highest expenses this month:\n\n${lines}`,
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 8. "Remind me about my upcoming subscriptions"
  if (q.includes('subscription') || q.includes('upcoming') || q.includes('recurring') || q.includes('bill')) {
    const activeRec = ctx.recurring
      .filter((r) => r.status === 'active')
      .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));

    if (activeRec.length === 0) {
      return {
        handledDeterministically: true,
        message: 'You have no active recurring bills or subscriptions scheduled.',
        suggestedQuestions: defaultSuggestions,
      };
    }

    const lines = activeRec
      .map(
        (r) =>
          `• **${r.title}** (${r.type === 'income' ? '+' : '-'}${formatINR(r.amount)}/${r.frequency}) — Next due **${r.next_due_date}** via ${r.payment_method}`
      )
      .join('\n');

    return {
      handledDeterministically: true,
      message: `Here are your active recurring payments & credits:\n\n${lines}`,
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 9. "Why am I spending more this month?" / Forecasting queries
  if (
    q.includes('why') ||
    q.includes('spending more') ||
    q.includes('forecast') ||
    q.includes('predict') ||
    q.includes('end of month')
  ) {
    const forecast = generateSpendingForecast(
      ctx.transactions,
      ctx.budget,
      ctx.categoryBudgets,
      ctx.recurring,
      ctx.savingsGoals,
      refDate
    );

    const deltaText =
      forecast.monthOverMonthDeltaPercent !== null
        ? `Estimated month-end spend (${formatINR(forecast.estimatedMonthEndSpend)}) is **${forecast.monthOverMonthDeltaPercent >= 0 ? '+' : ''}${forecast.monthOverMonthDeltaPercent}%** vs last month (${formatINR(forecast.previousMonthTotalSpend)}).`
        : `You have spent **${formatINR(forecast.actualSpentMTD)}** month-to-date (~${formatINR(forecast.dailyRunRate)}/day variable pace).`;

    const risingCats = forecast.categoryForecasts
      .filter((c) => c.deltaPercent !== null && c.deltaPercent > 0)
      .slice(0, 3)
      .map(
        (c) =>
          `• **${c.category}:** ${formatINR(c.actualSpent)} actual → est. ${formatINR(c.projectedMonthEnd)} (+${c.deltaPercent}% vs last month)`
      )
      .join('\n');

    return {
      handledDeterministically: true,
      message: `${deltaText}\n\n• **Actual Spent MTD:** ${formatINR(forecast.actualSpentMTD)}\n• **Upcoming Recurring Due:** ${formatINR(forecast.upcomingRecurringExpenses)}\n• **Estimated Month-End Spend:** ${formatINR(forecast.estimatedMonthEndSpend)} *(Estimate)*\n• **Estimated Month-End Balance:** ${formatINR(forecast.estimatedMonthEndBalance)} *(Estimate)*\n\n${risingCats ? `**Drivers / Rising Categories:**\n${risingCats}\n\n` : ''}*Note: ${forecast.disclaimer}*`,
      suggestedQuestions: defaultSuggestions,
    };
  }

  // 10. "Help me save ₹5,000 in three months" -> Plan + optional Goal approval card
  if (q.includes('save') && extractRupeeAmount(clean)) {
    const targetAmt = extractRupeeAmount(clean) || 5000;
    let months = 3;
    if (q.includes('one month') || q.includes('1 month') || q.includes('next month')) months = 1;
    else if (q.includes('two month') || q.includes('2 month')) months = 2;
    else if (q.includes('six month') || q.includes('6 month')) months = 6;

    const monthlyContribution = Math.ceil(targetAmt / months);
    const dailyTarget = Math.ceil(monthlyContribution / 30);
    const forecast = generateSpendingForecast(
      ctx.transactions,
      ctx.budget,
      ctx.categoryBudgets,
      ctx.recurring,
      ctx.savingsGoals,
      refDate
    );

    const trimLines = forecast.unnecessarySpendCandidates
      .map((u) => `• ${u.suggestion}`)
      .join('\n');

    return {
      handledDeterministically: true,
      message: `To save **${formatINR(targetAmt)}** in **${months} month(s)**, you need **${formatINR(monthlyContribution)}/month** (~**${formatINR(dailyTarget)}/day**).\n\n• **Your Estimated Month-End Balance:** ${formatINR(forecast.estimatedMonthEndBalance)} *(Estimate)*\n${trimLines ? `\n**Where to find extra savings:**\n${trimLines}` : ''}\n\nWould you like me to create a tracked Savings Goal for this target? Confirm below!`,
      proposedAction: {
        user_id: ctx.userId,
        action_type: 'create_savings_goal',
        title: `Create Goal: Save ${formatINR(targetAmt)} in ${months} mo`,
        reason: `Monthly contribution: ${formatINR(monthlyContribution)}/mo`,
        source: 'chat',
        payload: {
          name: `Save ${formatINR(targetAmt)} Plan`,
          target_amount: targetAmt,
          monthly_contribution: monthlyContribution,
          months,
          category: 'Savings Plan',
          color: '#10b981',
        },
      },
      suggestedQuestions: defaultSuggestions,
    };
  }

  return {
    handledDeterministically: false,
    message: '',
    suggestedQuestions: defaultSuggestions,
  };
}
