import test from 'node:test';
import assert from 'node:assert/strict';

import { runExpensePipeline } from '@/lib/automation/expense-pipeline';
import { parseAndEnrichCsv } from '@/lib/automation/csv-import';
import { generateSpendingForecast } from '@/lib/automation/forecasting';
import { buildDefaultAutomationRules, runFinancialAutopilot } from '@/lib/automation/engine';
import { evaluateNaturalLanguageIntent } from '@/lib/ai/intent';
import { checkRateLimit, executeWithAiFallback } from '@/lib/ai/service';
import type {
  Budget,
  Category,
  CategoryBudget,
  DashboardSummary,
  Profile,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
  UserPreferences,
} from '@/lib/types/models';

const sampleCategories: Category[] = [
  { id: 'cat-food', name: 'Food & Canteen', type: 'expense', icon: 'Utensils', color: '#f97316', is_default: true, is_custom: false },
  { id: 'cat-metro', name: 'Transport & Metro', type: 'expense', icon: 'Bus', color: '#3b82f6', is_default: true, is_custom: false },
  { id: 'cat-inc', name: 'Pocket Money', type: 'income', icon: 'Wallet', color: '#10b981', is_default: true, is_custom: false },
];

const refDate = new Date('2026-12-07T10:00:00+05:30');

const sampleBudget: Budget = {
  id: 'bgt-2026-12',
  user_id: 'sonu-1',
  month: '2026-12',
  total_budget: 6000,
  alert_50_sent: false,
  alert_75_sent: false,
  alert_90_sent: false,
  alert_100_sent: false,
};

const sampleCategoryBudgets: CategoryBudget[] = [
  {
    id: 'cb-food',
    user_id: 'sonu-1',
    budget_id: 'bgt-2026-12',
    category_id: 'cat-food',
    category_name: 'Food & Canteen',
    limit_amount: 2000,
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-inc-1',
    user_id: 'sonu-1',
    type: 'income',
    amount: 8000,
    category_name: 'Pocket Money',
    category_icon: 'Wallet',
    category_color: '#10b981',
    date: '2026-12-01',
    payment_method: 'Net Banking',
    merchant: 'Family',
  },
  {
    id: 'tx-exp-1',
    user_id: 'sonu-1',
    type: 'expense',
    amount: 1700,
    category_name: 'Food & Canteen',
    category_icon: 'Utensils',
    category_color: '#f97316',
    date: '2026-12-04',
    payment_method: 'UPI',
    merchant: 'Mess & Tiffin',
  },
  {
    id: 'tx-exp-2',
    user_id: 'sonu-1',
    type: 'expense',
    amount: 220,
    category_name: 'Food & Canteen',
    category_icon: 'Utensils',
    category_color: '#f97316',
    date: '2026-12-06',
    payment_method: 'UPI',
    merchant: 'Swiggy',
  },
  {
    id: 'tx-exp-prev',
    user_id: 'sonu-1',
    type: 'expense',
    amount: 3200,
    category_name: 'Food & Canteen',
    category_icon: 'Utensils',
    category_color: '#f97316',
    date: '2026-11-15',
    payment_method: 'UPI',
    merchant: 'College Mess',
  },
];

const sampleRecurring: RecurringTransaction[] = [
  {
    id: 'rec-due',
    user_id: 'sonu-1',
    type: 'expense',
    amount: 299,
    category_name: 'Mobile Recharge & WiFi',
    title: 'Jio 5G Plan',
    frequency: 'monthly',
    start_date: '2026-10-07',
    next_due_date: '2026-12-07',
    payment_method: 'UPI',
    auto_generate: true,
    status: 'active',
  },
  {
    id: 'rec-upcoming',
    user_id: 'sonu-1',
    type: 'expense',
    amount: 600,
    category_name: 'Subscriptions (OTT / Apps)',
    title: 'Cloud Lab Hosting',
    frequency: 'monthly',
    start_date: '2026-10-09',
    next_due_date: '2026-12-09',
    payment_method: 'Debit Card',
    auto_generate: true,
    status: 'active',
  },
];

const sampleGoals: SavingsGoal[] = [
  {
    id: 'goal-1',
    user_id: 'sonu-1',
    name: 'Laptop Fund',
    target_amount: 10000,
    current_saved: 5500,
    target_date: '2027-04-01',
    monthly_contribution: 1500,
    category: 'Gadgets',
    color: '#10b981',
    status: 'active',
  },
];

const samplePrefs: UserPreferences = {
  id: 'pref-1',
  user_id: 'sonu-1',
  theme: 'light',
  currency: 'INR',
  date_format: 'DD/MM/YYYY',
  email_notifications: true,
  push_notifications: true,
  budget_alerts_enabled: true,
  daily_spending_reminder: true,
  weekly_summary: true,
  monthly_summary: true,
  unusual_spend_alerts: true,
  recurring_reminders_enabled: true,
  savings_milestone_alerts: true,
  alert_thresholds: [50, 75, 90, 100],
};

test('Expense pipeline classifies merchant, detects duplicates, and computes budget impact', () => {
  const res = runExpensePipeline(
    {
      type: 'expense',
      amount: 220,
      date: '2026-12-06',
      merchant: 'Swiggy',
      description: 'Dinner from Swiggy',
    },
    {
      existingTransactions: sampleTransactions,
      budget: sampleBudget,
      categoryBudgets: sampleCategoryBudgets,
      categories: sampleCategories,
    }
  );

  assert.equal(res.category_name, 'Food & Canteen');
  assert.equal(res.duplicateCheck.isDuplicate, true);
  assert.equal(res.requiresConfirmation, true);
  assert.ok(res.budgetImpact);
  assert.equal(res.budgetImpact?.spentBefore, 1920);
  assert.equal(res.budgetImpact?.spentAfter, 2140);
});

test('CSV batch importer parses rows, detects duplicates, and excludes duplicates from default selection', () => {
  const csv = [
    'Date,Description,Type,Amount,Method',
    '2026-12-06,UPI/Swiggy Order,Expense,220,UPI',
    '2026-12-07,DMRC Metro Ride,Expense,80,UPI',
  ].join('\n');

  const rows = parseAndEnrichCsv(csv, {
    existingTransactions: sampleTransactions,
    budget: sampleBudget,
    categoryBudgets: sampleCategoryBudgets,
    categories: sampleCategories,
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].duplicateCheck.isDuplicate, true);
  assert.equal(rows[0].selected, false);
  assert.equal(rows[1].category_name, 'Transport & Metro');
  assert.equal(rows[1].selected, true);
});

test('Forecasting computes actuals vs estimated month-end totals cleanly', () => {
  const fc = generateSpendingForecast(
    sampleTransactions,
    sampleBudget,
    sampleCategoryBudgets,
    sampleRecurring,
    sampleGoals,
    refDate
  );

  assert.equal(fc.isEstimate, true);
  assert.equal(fc.actualSpentMTD, 1920);
  assert.equal(fc.actualIncomeMTD, 8000);
  assert.equal(fc.upcomingRecurringExpenses, 899); // 299 + 600
  assert.ok(fc.estimatedMonthEndSpend > fc.actualSpentMTD);
  assert.ok(fc.trendPoints.length === 31);
});

test('Financial Autopilot processes due recurring items idempotently and evaluates user rules', () => {
  const rules = buildDefaultAutomationRules('sonu-1');
  const firstRun = runFinancialAutopilot({
    userId: 'sonu-1',
    transactions: sampleTransactions,
    budget: sampleBudget,
    categoryBudgets: sampleCategoryBudgets,
    recurring: sampleRecurring,
    savingsGoals: sampleGoals,
    rules,
    preferences: samplePrefs,
    existingNotifications: [],
    existingReports: [],
    existingRuns: [],
    runType: 'scheduled',
    referenceDate: refDate,
  });

  assert.equal(firstRun.result.run.status, 'completed');
  assert.equal(firstRun.result.generatedTransactions.length, 1);
  assert.equal(firstRun.result.generatedTransactions[0].amount, 299);
  assert.ok(firstRun.result.rulesTriggeredIds.includes('rule-food-80')); // 1920 / 2000 = 96% >= 80%
  assert.ok(firstRun.generatedReports.length === 2);

  // Re-run scheduled autopilot same day -> safely skipped with 0 duplicates!
  const secondRun = runFinancialAutopilot({
    userId: 'sonu-1',
    transactions: [...firstRun.result.generatedTransactions, ...sampleTransactions],
    budget: firstRun.updatedBudget,
    categoryBudgets: sampleCategoryBudgets,
    recurring: firstRun.updatedRecurring,
    savingsGoals: sampleGoals,
    rules: firstRun.updatedRules,
    preferences: samplePrefs,
    existingNotifications: firstRun.newNotifications,
    existingReports: firstRun.generatedReports,
    existingRuns: [firstRun.result.run],
    runType: 'scheduled',
    referenceDate: refDate,
  });

  assert.equal(secondRun.result.run.status, 'skipped');
  assert.equal(secondRun.result.generatedTransactions.length, 0);
});

test('Natural Language Intent Engine enforces safety guardrails and confirmation cards', () => {
  const summary: DashboardSummary = {
    totalIncome: 8000,
    totalExpenses: 1920,
    remainingBudget: 4080,
    totalBudget: 6000,
    budgetUtilization: 32,
    dailyAllowance: 170,
    daysRemainingInMonth: 24,
    currentSavings: 5500,
    availableBalance: 6080,
    savingStreak: 5,
    recentTransactions: sampleTransactions,
    topCategories: [{ name: 'Food & Canteen', amount: 1920, percentage: 100, color: '#f97316', icon: 'Utensils' }],
    upcomingRecurring: sampleRecurring,
    savingsGoals: sampleGoals,
  };
  const profile: Profile = {
    id: 'sonu-1',
    email: 'sonu@college.edu',
    full_name: 'Sonu',
    college: 'IIT Delhi',
    course: 'B.Tech',
    year_of_study: '2nd Year',
    monthly_pocket_money: 8000,
    preferred_monthly_budget: 6000,
    income_sources: ['Pocket Money'],
    financial_goals: ['Laptop'],
    spending_preferences: [],
    currency: 'INR',
    onboarded: true,
    saving_streak: 5,
  };

  // Prohibited payment attempt must be strictly blocked
  const unsafe = evaluateNaturalLanguageIntent('Send ₹500 via UPI to my friend', {
    userId: 'sonu-1',
    summary,
    profile,
    transactions: sampleTransactions,
    budget: sampleBudget,
    categoryBudgets: sampleCategoryBudgets,
    categories: sampleCategories,
    recurring: sampleRecurring,
    savingsGoals: sampleGoals,
    referenceDate: refDate,
  });
  assert.equal(unsafe.safetyBlocked, true);

  // Add expense command -> requires confirmation
  const addCmd = evaluateNaturalLanguageIntent('Add ₹250 for lunch.', {
    userId: 'sonu-1',
    summary,
    profile,
    transactions: sampleTransactions,
    budget: sampleBudget,
    categoryBudgets: sampleCategoryBudgets,
    categories: sampleCategories,
    recurring: sampleRecurring,
    savingsGoals: sampleGoals,
    referenceDate: refDate,
  });
  assert.ok(addCmd.proposedAction);
  assert.equal(addCmd.proposedAction?.action_type, 'add_transaction');
  assert.equal(addCmd.proposedAction?.payload.amount, 250);

  // Weekly spend query -> ground-truth calculation (1700 + 220 = 1920)
  const weekly = evaluateNaturalLanguageIntent('How much did I spend this week?', {
    userId: 'sonu-1',
    summary,
    profile,
    transactions: sampleTransactions,
    budget: sampleBudget,
    categoryBudgets: sampleCategoryBudgets,
    categories: sampleCategories,
    recurring: sampleRecurring,
    savingsGoals: sampleGoals,
    referenceDate: refDate,
  });
  assert.equal(weekly.handledDeterministically, true);
  assert.ok(weekly.message.includes('1,920'));
});

test('Centralized AI service falls back deterministically, caches results, and rate-limits', async () => {
  const first = await executeWithAiFallback({
    userId: 'rate-test-user',
    feature: 'chat',
    prompt: 'Analyze student spending snapshot v1',
    preferredProvider: 'deterministic',
    enableCache: true,
    deterministicFallback: () => 'Deterministic Verified Summary',
  });

  assert.equal(first.provider, 'deterministic');
  assert.equal(first.cached, false);

  const cached = await executeWithAiFallback({
    userId: 'rate-test-user',
    feature: 'chat',
    prompt: 'Analyze student spending snapshot v1',
    preferredProvider: 'deterministic',
    enableCache: true,
    deterministicFallback: () => 'Should come from cache',
  });

  assert.equal(cached.cached, true);
  assert.equal(cached.data, 'Deterministic Verified Summary');

  for (let i = 0; i < 30; i++) {
    checkRateLimit('burst-user');
  }
  const blocked = checkRateLimit('burst-user');
  assert.equal(blocked.allowed, false);
});
