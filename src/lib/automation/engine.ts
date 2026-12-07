import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  format,
  getISOWeek,
  parseISO,
  subDays,
} from 'date-fns';
import type {
  Budget,
  CategoryBudget,
  Notification,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
  UserPreferences,
} from '@/lib/types/models';
import type {
  AiAuditLogEntry,
  AutomationRule,
  AutomationRun,
  AutopilotExecutionResult,
  GeneratedReport,
  SpendingAnomaly,
} from '@/lib/types/automation';
import { addMoney, formatINR } from '@/lib/utils/currency';
import { generateSpendingForecast } from './forecasting';

export function buildDefaultAutomationRules(userId = 'student-demo-user'): AutomationRule[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'rule-food-80',
      user_id: userId,
      name: 'Food Budget 80% Guard',
      description: 'Notify me when Food & Canteen spending reaches 80% of its monthly budget.',
      trigger_type: 'category_threshold',
      condition: { category: 'Food & Canteen', threshold_percent: 80 },
      action_type: 'notify',
      enabled: true,
      is_default: true,
      trigger_count: 0,
      created_at: now,
    },
    {
      id: 'rule-high-spend-500',
      user_id: userId,
      name: 'High Single Expense Watch (> ₹500)',
      description: 'Notify me whenever a single expense exceeds ₹500.',
      trigger_type: 'transaction_amount',
      condition: { amount_gt: 500 },
      action_type: 'notify',
      enabled: true,
      is_default: true,
      trigger_count: 0,
      created_at: now,
    },
    {
      id: 'rule-weekly-sunday',
      user_id: userId,
      name: 'Sunday Weekly Spending Report',
      description: 'Every Sunday, generate my weekly spending summary report and notify me.',
      trigger_type: 'schedule_weekly',
      condition: { day_of_week: 0 },
      action_type: 'generate_report',
      enabled: true,
      is_default: true,
      trigger_count: 0,
      created_at: now,
    },
    {
      id: 'rule-monthly-savings',
      user_id: userId,
      name: 'Monthly Health & Savings Check',
      description: 'Every month, calculate savings progress and produce a financial health summary.',
      trigger_type: 'schedule_monthly',
      condition: { day_of_month: 1 },
      action_type: 'generate_report',
      enabled: true,
      is_default: true,
      trigger_count: 0,
      created_at: now,
    },
    {
      id: 'rule-unusual-spend',
      user_id: userId,
      name: 'Unusual Spend Anomaly Detector',
      description: 'Alert me automatically if any category or expense spikes far above my historical baseline.',
      trigger_type: 'unusual_spend',
      condition: {},
      action_type: 'notify',
      enabled: true,
      is_default: true,
      trigger_count: 0,
      created_at: now,
    },
  ];
}

export function processDueRecurringItems(
  recurringList: RecurringTransaction[],
  todayStr = format(new Date(), 'yyyy-MM-dd')
): {
  generatedTransactions: Transaction[];
  updatedRecurring: RecurringTransaction[];
} {
  const generatedTransactions: Transaction[] = [];
  const updatedRecurring: RecurringTransaction[] = recurringList.map((item) => ({ ...item }));

  for (let i = 0; i < updatedRecurring.length; i++) {
    const item = updatedRecurring[i];
    if (item.status !== 'active' || !item.auto_generate) continue;
    if (item.next_due_date > todayStr || item.last_processed_date === todayStr) continue;

    const newTx: Transaction = {
      id: `tx-rec-${item.id}-${item.next_due_date}`,
      user_id: item.user_id,
      type: item.type,
      amount: item.amount,
      category_id: item.category_id || undefined,
      category_name: item.category_name || 'Recurring Payment',
      category_icon: item.type === 'income' ? 'Wallet' : 'Repeat',
      category_color: item.type === 'income' ? '#10b981' : '#6366f1',
      date: item.next_due_date,
      payment_method: item.payment_method,
      merchant: item.title,
      description: `Auto-generated recurring: ${item.title}`,
      is_recurring: true,
      recurring_id: item.id,
      created_at: new Date().toISOString(),
    };
    generatedTransactions.push(newTx);

    const currentDue = parseISO(item.next_due_date);
    let nextDue: Date;
    switch (item.frequency) {
      case 'daily':
        nextDue = addDays(currentDue, 1);
        break;
      case 'weekly':
        nextDue = addWeeks(currentDue, 1);
        break;
      case 'yearly':
        nextDue = addYears(currentDue, 1);
        break;
      case 'monthly':
      default:
        nextDue = addMonths(currentDue, 1);
        break;
    }

    const nextDueStr = format(nextDue, 'yyyy-MM-dd');
    const isCompleted = Boolean(item.end_date && nextDueStr > item.end_date);

    updatedRecurring[i] = {
      ...item,
      next_due_date: nextDueStr,
      last_processed_date: todayStr,
      status: isCompleted ? 'completed' : 'active',
      updated_at: new Date().toISOString(),
    };
  }

  return { generatedTransactions, updatedRecurring };
}

export function detectSpendingAnomalies(
  transactions: Transaction[],
  referenceDate = new Date(),
  highSpendThreshold = 500
): SpendingAnomaly[] {
  const currentMonth = format(referenceDate, 'yyyy-MM');
  const expenses = transactions.filter((t) => t.type === 'expense');
  const monthExpenses = expenses.filter((t) => t.date.startsWith(currentMonth));

  const anomalies: SpendingAnomaly[] = [];
  const catHistory: Record<string, number[]> = {};

  for (const t of expenses) {
    const cat = t.category_name || 'Other Expenses';
    if (!catHistory[cat]) catHistory[cat] = [];
    catHistory[cat].push(t.amount);
  }

  for (const tx of monthExpenses) {
    const cat = tx.category_name || 'Other Expenses';
    const history = catHistory[cat] || [tx.amount];
    const avg = history.reduce((s, v) => s + v, 0) / Math.max(1, history.length);

    // 1. Statistical single-transaction spike (>= 2x category baseline and >= 300)
    if (history.length >= 2 && tx.amount >= avg * 2 && tx.amount >= 300) {
      anomalies.push({
        id: `anom-spike-${tx.id}`,
        type: 'spike_transaction',
        severity: 'warning',
        title: `Unusual ${cat} Expense`,
        description: `${tx.merchant || cat} on ${tx.date} (${formatINR(tx.amount)}) is ${Math.round((tx.amount / avg) * 10) / 10}x your usual ${cat} average (${formatINR(Math.round(avg))}).`,
        category: cat,
        actualAmount: tx.amount,
        baselineAmount: Math.round(avg),
        transactionId: tx.id,
        date: tx.date,
      });
    } else if (tx.amount > highSpendThreshold && cat !== 'Hostel & PG Rent' && cat !== 'College Fees') {
      anomalies.push({
        id: `anom-high-${tx.id}`,
        type: 'high_spend_threshold',
        severity: 'info',
        title: `High Spend Over ${formatINR(highSpendThreshold)}`,
        description: `${tx.merchant || cat} recorded ${formatINR(tx.amount)} on ${tx.date}.`,
        category: cat,
        actualAmount: tx.amount,
        baselineAmount: highSpendThreshold,
        transactionId: tx.id,
        date: tx.date,
      });
    }
  }

  // Deduplicate keeping highest severity
  const seenTx = new Set<string>();
  return anomalies.filter((a) => {
    const key = a.transactionId || a.id;
    if (seenTx.has(key)) return false;
    seenTx.add(key);
    return true;
  });
}

export function buildPeriodReports(
  transactions: Transaction[],
  budget: Budget | null,
  savingsGoals: SavingsGoal[],
  referenceDate = new Date(),
  userId = 'student-demo-user'
): GeneratedReport[] {
  const currentMonth = format(referenceDate, 'yyyy-MM');
  const weekNum = getISOWeek(referenceDate);
  const weekKey = `${format(referenceDate, 'yyyy')}-W${String(weekNum).padStart(2, '0')}`;
  const sevenDaysAgo = format(subDays(referenceDate, 6), 'yyyy-MM-dd');
  const todayStr = format(referenceDate, 'yyyy-MM-dd');

  const summarize = (list: Transaction[], periodLabel: string) => {
    let totalIncome = 0;
    let totalExpenses = 0;
    const catMap: Record<string, number> = {};

    for (const t of list) {
      if (t.type === 'income') {
        totalIncome = addMoney(totalIncome, t.amount);
      } else {
        totalExpenses = addMoney(totalExpenses, t.amount);
        const cat = t.category_name || 'Other Expenses';
        catMap[cat] = addMoney(catMap[cat] || 0, t.amount);
      }
    }

    const sortedCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    const top = sortedCats[0] || ['None', 0];
    const totalBudgetVal = budget?.total_budget || 0;
    const budgetUtilization =
      totalBudgetVal > 0 ? Math.round((totalExpenses / totalBudgetVal) * 100) : 0;

    return {
      totalIncome,
      totalExpenses,
      netSavings: totalIncome - totalExpenses,
      budgetUtilization,
      topCategory: top[0],
      topCategoryAmount: top[1],
      transactionCount: list.length,
      highlights: [
        `${periodLabel} expenses totaled ${formatINR(totalExpenses)} across ${list.filter((t) => t.type === 'expense').length} transactions.`,
        top[1] > 0
          ? `Highest spending category: ${top[0]} (${formatINR(top[1])}).`
          : 'No expenses logged in this period yet.',
        `Active goal savings across ${savingsGoals.length} targets: ${formatINR(savingsGoals.reduce((s, g) => addMoney(s, g.current_saved), 0))}.`,
      ],
    };
  };

  const weeklyTx = transactions.filter((t) => t.date >= sevenDaysAgo && t.date <= todayStr);
  const monthlyTx = transactions.filter((t) => t.date.startsWith(currentMonth));

  return [
    {
      id: `rep-weekly-${weekKey}`,
      user_id: userId,
      report_type: 'weekly_summary',
      period_key: weekKey,
      title: `Weekly Spending Summary (${sevenDaysAgo} to ${todayStr})`,
      summary: summarize(weeklyTx, 'Last 7 days'),
      created_at: new Date().toISOString(),
    },
    {
      id: `rep-monthly-${currentMonth}`,
      user_id: userId,
      report_type: 'monthly_health',
      period_key: currentMonth,
      title: `Monthly Financial Health Report (${format(referenceDate, 'MMMM yyyy')})`,
      summary: summarize(monthlyTx, format(referenceDate, 'MMMM')),
      created_at: new Date().toISOString(),
    },
  ];
}

export interface AutopilotContext {
  userId: string;
  transactions: Transaction[];
  budget: Budget | null;
  categoryBudgets: CategoryBudget[];
  recurring: RecurringTransaction[];
  savingsGoals: SavingsGoal[];
  rules: AutomationRule[];
  preferences: UserPreferences;
  existingNotifications: Notification[];
  existingReports: GeneratedReport[];
  existingRuns: AutomationRun[];
  runType?: 'scheduled' | 'manual' | 'event';
  referenceDate?: Date;
  force?: boolean;
}

/**
 * Full Financial Autopilot Orchestrator:
 * Executes recurring schedules, threshold checks, anomaly alerts, user automation rules,
 * periodic reports, forecast updates, smart deduplicated notifications, and immutable audit entries.
 */
export function runFinancialAutopilot(ctx: AutopilotContext): {
  result: AutopilotExecutionResult;
  updatedBudget: Budget | null;
  updatedRecurring: RecurringTransaction[];
  newNotifications: Notification[];
  updatedRules: AutomationRule[];
  generatedReports: GeneratedReport[];
} {
  const refDate = ctx.referenceDate || new Date();
  const todayStr = format(refDate, 'yyyy-MM-dd');
  const currentMonth = format(refDate, 'yyyy-MM');
  const weekKey = `${format(refDate, 'yyyy')}-W${String(getISOWeek(refDate)).padStart(2, '0')}`;
  const runId = `run-${Date.now()}`;
  const runType = ctx.runType || 'manual';
  const idempotencyKey =
    runType === 'scheduled' ? `scheduled-${todayStr}` : `manual-${Date.now()}`;

  // If scheduled run already completed today and not forced, return skipped safely
  if (
    runType === 'scheduled' &&
    !ctx.force &&
    ctx.existingRuns.some(
      (r) => r.idempotency_key === idempotencyKey && r.status === 'completed'
    )
  ) {
    const forecast = generateSpendingForecast(
      ctx.transactions,
      ctx.budget,
      ctx.categoryBudgets,
      ctx.recurring,
      ctx.savingsGoals,
      refDate
    );
    return {
      result: {
        run: {
          id: runId,
          user_id: ctx.userId,
          job_name: 'Daily Financial Autopilot',
          run_type: runType,
          idempotency_key: idempotencyKey,
          status: 'skipped',
          summary: `Already completed scheduled run for ${todayStr}.`,
          metrics: {
            recurringProcessed: 0,
            alertsTriggered: 0,
            anomaliesDetected: 0,
            rulesTriggered: 0,
            reportsGenerated: 0,
            notificationsSent: 0,
          },
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        },
        forecast,
        anomalies: [],
        generatedTransactions: [],
        newNotificationsCount: 0,
        generatedReportsCount: 0,
        rulesTriggeredIds: [],
        auditLogsAdded: [],
      },
      updatedBudget: ctx.budget,
      updatedRecurring: ctx.recurring,
      newNotifications: [],
      updatedRules: ctx.rules,
      generatedReports: [],
    };
  }

  const auditLogsAdded: AiAuditLogEntry[] = [];
  const newNotifications: Notification[] = [];
  const existingDedupeKeys = new Set(
    ctx.existingNotifications.map((n) => n.dedupe_key).filter(Boolean) as string[]
  );

  const pushUniqueNotification = (
    dedupeKey: string,
    payload: Omit<Notification, 'id' | 'created_at' | 'dedupe_key'>
  ) => {
    if (existingDedupeKeys.has(dedupeKey)) return false;
    existingDedupeKeys.add(dedupeKey);
    newNotifications.push({
      ...payload,
      id: `notif-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dedupe_key: dedupeKey,
      created_at: new Date().toISOString(),
    });
    return true;
  };

  // 1. Process due recurring transactions idempotently
  const { generatedTransactions, updatedRecurring } = processDueRecurringItems(
    ctx.recurring,
    todayStr
  );
  const effectiveTransactions = [...generatedTransactions, ...ctx.transactions];

  for (const tx of generatedTransactions) {
    auditLogsAdded.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: ctx.userId,
      actor: runType === 'scheduled' ? 'cron_scheduler' : 'penny_ai',
      action: 'auto_record_recurring_transaction',
      resource_type: 'transaction',
      resource_id: tx.id,
      details: { amount: tx.amount, type: tx.type, category: tx.category_name, date: tx.date },
      authorized: true,
      created_at: new Date().toISOString(),
    });

    if (ctx.preferences.recurring_reminders_enabled !== false) {
      pushUniqueNotification(`rec-gen-${tx.recurring_id}-${tx.date}`, {
        user_id: ctx.userId,
        title: `Recurring ${tx.type === 'income' ? 'Income' : 'Bill'} Recorded`,
        message: `${tx.merchant || tx.category_name} (${formatINR(tx.amount)}) was automatically logged for ${tx.date}.`,
        type: 'recurring',
        is_read: false,
        link: '/transactions',
      });
    }
  }

  // 2. Upcoming recurring reminders (due within next 3 days)
  if (ctx.preferences.recurring_reminders_enabled !== false) {
    for (const rec of updatedRecurring) {
      if (rec.status !== 'active') continue;
      let diff = 99;
      try {
        diff = differenceInCalendarDays(parseISO(rec.next_due_date), refDate);
      } catch {
        continue;
      }
      if (diff >= 1 && diff <= 3) {
        pushUniqueNotification(`rec-due-${rec.id}-${rec.next_due_date}`, {
          user_id: ctx.userId,
          title: `Upcoming Payment in ${diff}d: ${rec.title}`,
          message: `${formatINR(rec.amount)} scheduled on ${rec.next_due_date} via ${rec.payment_method}.`,
          type: 'recurring',
          is_read: false,
          link: '/recurring',
        });
      }
    }
  }

  // 3. Monthly budget utilization checks & persistent flags
  const monthExpenses = effectiveTransactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(currentMonth)
  );
  const totalMonthSpent = monthExpenses.reduce((s, t) => addMoney(s, t.amount), 0);
  const updatedBudget = ctx.budget ? { ...ctx.budget } : null;
  let alertsTriggered = 0;

  if (updatedBudget && updatedBudget.total_budget > 0 && ctx.preferences.budget_alerts_enabled) {
    const pct = Math.round((totalMonthSpent / updatedBudget.total_budget) * 100);
    const thresholds = ctx.preferences.alert_thresholds || [50, 75, 90, 100];

    if (pct >= 100 && thresholds.includes(100) && !updatedBudget.alert_100_sent) {
      updatedBudget.alert_100_sent = true;
      alertsTriggered++;
      pushUniqueNotification(`bgt-100-${currentMonth}`, {
        user_id: ctx.userId,
        title: 'Monthly Budget Exceeded (100%)',
        message: `Spent ${formatINR(totalMonthSpent)} against your ${formatINR(updatedBudget.total_budget)} budget.`,
        type: 'budget_warning',
        is_read: false,
        link: '/budgets',
      });
    } else if (pct >= 90 && thresholds.includes(90) && !updatedBudget.alert_90_sent) {
      updatedBudget.alert_90_sent = true;
      alertsTriggered++;
      pushUniqueNotification(`bgt-90-${currentMonth}`, {
        user_id: ctx.userId,
        title: '90% Budget Limit Reached',
        message: `Only ${formatINR(Math.max(0, updatedBudget.total_budget - totalMonthSpent))} left for the rest of the month.`,
        type: 'budget_warning',
        is_read: false,
        link: '/budgets',
      });
    } else if (pct >= 75 && thresholds.includes(75) && !updatedBudget.alert_75_sent) {
      updatedBudget.alert_75_sent = true;
      alertsTriggered++;
      pushUniqueNotification(`bgt-75-${currentMonth}`, {
        user_id: ctx.userId,
        title: '75% Budget Utilized',
        message: `You have spent ${formatINR(totalMonthSpent)} of ${formatINR(updatedBudget.total_budget)}.`,
        type: 'budget_warning',
        is_read: false,
        link: '/budgets',
      });
    } else if (pct >= 50 && thresholds.includes(50) && !updatedBudget.alert_50_sent) {
      updatedBudget.alert_50_sent = true;
      alertsTriggered++;
      pushUniqueNotification(`bgt-50-${currentMonth}`, {
        user_id: ctx.userId,
        title: 'Halfway Budget Checkpoint (50%)',
        message: `You are at ${pct}% utilization (${formatINR(totalMonthSpent)} spent).`,
        type: 'budget_warning',
        is_read: false,
        link: '/budgets',
      });
    }
  }

  // 4. Anomaly detection
  const highSpendRule = ctx.rules.find(
    (r) => r.enabled && r.trigger_type === 'transaction_amount' && r.condition.amount_gt
  );
  const anomalies = detectSpendingAnomalies(
    effectiveTransactions,
    refDate,
    highSpendRule?.condition.amount_gt || 500
  );

  // 5. Evaluate personalized user automation rules
  const updatedRules = ctx.rules.map((r) => ({ ...r }));
  const rulesTriggeredIds: string[] = [];

  for (let i = 0; i < updatedRules.length; i++) {
    const rule = updatedRules[i];
    if (!rule.enabled) continue;

    let triggered = false;
    let message = '';
    let dedupeKey = '';
    let link = '/automation';

    if (rule.trigger_type === 'category_threshold' && rule.condition.category) {
      const cat = rule.condition.category;
      const th = rule.condition.threshold_percent || 80;
      const catBudget = ctx.categoryBudgets.find((cb) => cb.category_name === cat);
      const catSpent = monthExpenses
        .filter((t) => t.category_name === cat)
        .reduce((s, t) => addMoney(s, t.amount), 0);

      if (catBudget && catBudget.limit_amount > 0) {
        const catPct = Math.round((catSpent / catBudget.limit_amount) * 100);
        if (catPct >= th) {
          triggered = true;
          dedupeKey = `rule-${rule.id}-${currentMonth}-${th}`;
          message = `${cat} reached ${catPct}% (${formatINR(catSpent)} of ${formatINR(catBudget.limit_amount)}).`;
          link = '/budgets';
        }
      }
    } else if (rule.trigger_type === 'budget_threshold' && updatedBudget?.total_budget) {
      const th = rule.condition.threshold_percent || 80;
      const pct = Math.round((totalMonthSpent / updatedBudget.total_budget) * 100);
      if (pct >= th) {
        triggered = true;
        dedupeKey = `rule-${rule.id}-${currentMonth}-${th}`;
        message = `Monthly spending reached ${pct}% (${formatINR(totalMonthSpent)} / ${formatINR(updatedBudget.total_budget)}).`;
        link = '/budgets';
      }
    } else if (rule.trigger_type === 'transaction_amount') {
      const limit = rule.condition.amount_gt || 500;
      const matched = monthExpenses.filter(
        (t) => t.amount > limit && t.category_name !== 'Hostel & PG Rent' && t.category_name !== 'College Fees'
      );
      if (matched.length > 0) {
        const latest = matched[0];
        triggered = true;
        dedupeKey = `rule-${rule.id}-${latest.id}`;
        message = `${latest.merchant || latest.category_name} spent ${formatINR(latest.amount)} on ${latest.date} (over ${formatINR(limit)}).`;
        link = '/transactions';
      }
    } else if (rule.trigger_type === 'unusual_spend' && ctx.preferences.unusual_spend_alerts !== false) {
      const spike = anomalies.find((a) => a.type === 'spike_transaction');
      if (spike) {
        triggered = true;
        dedupeKey = `rule-${rule.id}-${spike.id}`;
        message = spike.description;
        link = '/transactions';
      }
    } else if (rule.trigger_type === 'schedule_weekly') {
      const targetDay = rule.condition.day_of_week ?? 0;
      if (refDate.getDay() === targetDay || runType === 'manual') {
        triggered = true;
        dedupeKey = `rule-${rule.id}-${weekKey}`;
        message = `Weekly spending report ready for ${weekKey}.`;
        link = '/reports';
      }
    } else if (rule.trigger_type === 'schedule_monthly') {
      const targetDom = rule.condition.day_of_month ?? 1;
      if (refDate.getDate() === targetDom || runType === 'manual') {
        triggered = true;
        dedupeKey = `rule-${rule.id}-${currentMonth}`;
        message = `Monthly financial health & savings report compiled for ${format(refDate, 'MMMM yyyy')}.`;
        link = '/reports';
      }
    }

    if (triggered && dedupeKey) {
      const added = pushUniqueNotification(dedupeKey, {
        user_id: ctx.userId,
        title: rule.name,
        message,
        type: rule.trigger_type === 'unusual_spend' ? 'anomaly' : rule.action_type === 'generate_report' ? 'summary' : 'budget_warning',
        is_read: false,
        link,
      });

      if (added) {
        rulesTriggeredIds.push(rule.id);
        updatedRules[i] = {
          ...rule,
          trigger_count: (rule.trigger_count || 0) + 1,
          last_triggered_at: new Date().toISOString(),
        };
        auditLogsAdded.push({
          id: `audit-rule-${Date.now()}-${i}`,
          user_id: ctx.userId,
          actor: 'automation_rule',
          action: `triggered_rule_${rule.trigger_type}`,
          resource_type: 'automation_rule',
          resource_id: rule.id,
          details: { ruleName: rule.name, message },
          authorized: true,
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  // 6. Savings goal milestone notifications
  if (ctx.preferences.savings_milestone_alerts !== false) {
    for (const goal of ctx.savingsGoals) {
      const pct = Math.round((goal.current_saved / (goal.target_amount || 1)) * 100);
      const milestone = pct >= 100 ? 100 : pct >= 75 ? 75 : pct >= 50 ? 50 : 0;
      if (milestone > 0) {
        pushUniqueNotification(`goal-m-${goal.id}-${milestone}`, {
          user_id: ctx.userId,
          title:
            milestone === 100
              ? `Goal Achieved: ${goal.name}!`
              : `${milestone}% Milestone: ${goal.name}`,
          message: `Saved ${formatINR(goal.current_saved)} of ${formatINR(goal.target_amount)}.`,
          type: 'achievement',
          is_read: false,
          link: '/savings',
        });
      }
    }
  }

  // 7. Compile automated periodic reports (deduplicated by period_key + report_type)
  const candidateReports = buildPeriodReports(
    effectiveTransactions,
    updatedBudget,
    ctx.savingsGoals,
    refDate,
    ctx.userId
  );
  const existingReportKeys = new Set(
    ctx.existingReports.map((r) => `${r.report_type}:${r.period_key}`)
  );
  const generatedReports = candidateReports.filter(
    (r) => !existingReportKeys.has(`${r.report_type}:${r.period_key}`)
  );

  for (const rep of generatedReports) {
    auditLogsAdded.push({
      id: `audit-rep-${Date.now()}-${rep.report_type}`,
      user_id: ctx.userId,
      actor: runType === 'scheduled' ? 'cron_scheduler' : 'penny_ai',
      action: `generated_${rep.report_type}`,
      resource_type: 'generated_report',
      resource_id: rep.id,
      details: { periodKey: rep.period_key, totalExpenses: rep.summary.totalExpenses },
      authorized: true,
      created_at: new Date().toISOString(),
    });
  }

  // 8. Refresh forecast
  const forecast = generateSpendingForecast(
    effectiveTransactions,
    updatedBudget,
    ctx.categoryBudgets,
    updatedRecurring,
    ctx.savingsGoals,
    refDate
  );

  const run: AutomationRun = {
    id: runId,
    user_id: ctx.userId,
    job_name: 'Financial Autopilot Engine',
    run_type: runType,
    idempotency_key: idempotencyKey,
    status: 'completed',
    summary: `Processed ${generatedTransactions.length} recurring items, evaluated ${ctx.rules.filter((r) => r.enabled).length} active rules, detected ${anomalies.length} spending anomalies, generated ${generatedReports.length} reports.`,
    metrics: {
      recurringProcessed: generatedTransactions.length,
      alertsTriggered,
      anomaliesDetected: anomalies.length,
      rulesTriggered: rulesTriggeredIds.length,
      reportsGenerated: generatedReports.length,
      notificationsSent: newNotifications.length,
    },
    started_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  };

  return {
    result: {
      run,
      forecast,
      anomalies,
      generatedTransactions,
      newNotificationsCount: newNotifications.length,
      generatedReportsCount: generatedReports.length,
      rulesTriggeredIds,
      auditLogsAdded,
    },
    updatedBudget,
    updatedRecurring,
    newNotifications,
    updatedRules,
    generatedReports,
  };
}
