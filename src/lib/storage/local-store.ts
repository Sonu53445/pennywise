import { 
  Transaction, 
  Budget, 
  CategoryBudget, 
  SavingsGoal, 
  SavingsContribution, 
  RecurringTransaction, 
  Category, 
  Profile, 
  Notification, 
  UserPreferences,
  AiChatMessage
} from '../types/models';
import {
  AutomationRule,
  AutomationRun,
  PendingAiAction,
  AiAuditLogEntry,
  AiUsageLogEntry,
  GeneratedReport,
} from '../types/automation';
import type { EmailDeliveryLog, OcrScanLog } from '../types/integrations';
import { buildDefaultAutomationRules } from '../automation/engine';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, DEFAULT_ACHIEVEMENTS, DEFAULT_CHALLENGES } from '../constants/defaults';
import { getTodayDateString, getCurrentMonthString } from '../utils/dates';
import { toCents, fromCents } from '../utils/currency';

const STORAGE_KEYS = {
  PROFILE: 'pw_student_profile',
  TRANSACTIONS: 'pw_student_transactions',
  CATEGORIES: 'pw_student_categories',
  BUDGETS: 'pw_student_budgets',
  CATEGORY_BUDGETS: 'pw_student_category_budgets',
  SAVINGS_GOALS: 'pw_student_savings_goals',
  SAVINGS_CONTRIBUTIONS: 'pw_student_savings_contributions',
  RECURRING: 'pw_student_recurring',
  NOTIFICATIONS: 'pw_student_notifications',
  PREFERENCES: 'pw_student_preferences',
  USER_ACHIEVEMENTS: 'pw_student_user_achievements',
  USER_CHALLENGES: 'pw_student_user_challenges',
  AUTOMATION_RULES: 'pw_student_automation_rules',
  AUTOMATION_RUNS: 'pw_student_automation_runs',
  PENDING_ACTIONS: 'pw_student_pending_actions',
  AUDIT_LOGS: 'pw_student_audit_logs',
  AI_USAGE_LOGS: 'pw_student_ai_usage_logs',
  GENERATED_REPORTS: 'pw_student_generated_reports',
  AI_CHAT_HISTORY: 'pw_student_ai_chat_history',
  EMAIL_LOGS: 'pw_student_email_logs',
  OCR_SCAN_LOGS: 'pw_student_ocr_scan_logs',
};

const DEFAULT_PROFILE: Profile = {
  id: 'student-demo-user',
  email: 'sonu@college.edu',
  full_name: 'Sonu',
  college: 'Indian Institute of Technology (IIT) Delhi',
  course: 'B.Tech (Computer Science)',
  year_of_study: '2nd Year',
  monthly_pocket_money: 8000,
  preferred_monthly_budget: 6500,
  income_sources: ['Pocket Money', 'Freelancing & Projects'],
  financial_goals: ['Buy a new coding laptop', 'Emergency medical fund'],
  spending_preferences: ['Track daily mess & canteen', 'Alert at 80% budget'],
  currency: 'INR',
  onboarded: true,
  saving_streak: 5,
  last_streak_date: getTodayDateString(),
};

const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'pref-1',
  user_id: 'student-demo-user',
  theme: 'system',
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
  weekly_report_day: 0,
  ai_autopilot_enabled: true,
  preferred_ai_provider: 'auto',
};

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('LocalStore write error:', err);
  }
}

export const LocalStore = {
  getProfile(): Profile {
    const prof = safeGet<Profile>(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
    if (!prof.full_name || prof.full_name === 'Arjun Sharma') {
      prof.full_name = 'Sonu';
      prof.email = 'sonu@college.edu';
      safeSet(STORAGE_KEYS.PROFILE, prof);
    }
    return prof;
  },

  updateProfile(updates: Partial<Profile>): Profile {
    const current = this.getProfile();
    const updated = { ...current, ...updates, updated_at: new Date().toISOString() };
    safeSet(STORAGE_KEYS.PROFILE, updated);
    return updated;
  },

  getCategories(): Category[] {
    const defaultList: Category[] = [
      ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ ...c, id: `exp-cat-${i}` })),
      ...DEFAULT_INCOME_CATEGORIES.map((c, i) => ({ ...c, id: `inc-cat-${i}` })),
    ];
    return safeGet<Category[]>(STORAGE_KEYS.CATEGORIES, defaultList);
  },

  addCategory(category: Omit<Category, 'id'>): Category {
    const list = this.getCategories();
    const newCat: Category = {
      ...category,
      id: `custom-cat-${Date.now()}`,
      is_custom: true,
      created_at: new Date().toISOString(),
    };
    list.push(newCat);
    safeSet(STORAGE_KEYS.CATEGORIES, list);
    return newCat;
  },

  deleteCategory(id: string): void {
    const list = this.getCategories().filter(c => c.id !== id);
    safeSet(STORAGE_KEYS.CATEGORIES, list);
  },

  getTransactions(): Transaction[] {
    const today = getTodayDateString();
    const currentMonth = getCurrentMonthString();
    const defaultTx: Transaction[] = [
      {
        id: 'tx-1',
        user_id: 'student-demo-user',
        type: 'income',
        amount: 8000,
        category_name: 'Pocket Money',
        category_icon: 'Wallet',
        category_color: '#10b981',
        date: `${currentMonth}-01`,
        payment_method: 'Net Banking',
        description: 'Monthly pocket money from parents',
        merchant: 'Family Transfer',
        created_at: `${currentMonth}-01T09:00:00Z`,
      },
      {
        id: 'tx-2',
        user_id: 'student-demo-user',
        type: 'income',
        amount: 3500,
        category_name: 'Freelancing & Projects',
        category_icon: 'Laptop',
        category_color: '#8b5cf6',
        date: `${currentMonth}-05`,
        payment_method: 'UPI',
        description: 'Frontend landing page freelance milestone',
        merchant: 'Client Payment',
        created_at: `${currentMonth}-05T14:30:00Z`,
      },
      {
        id: 'tx-3',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 180,
        category_name: 'Food & Canteen',
        category_icon: 'Utensils',
        category_color: '#f97316',
        date: today,
        payment_method: 'UPI',
        description: 'Canteen thali lunch with batchmates',
        merchant: 'College Central Mess',
        created_at: `${today}T13:15:00Z`,
      },
      {
        id: 'tx-4',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 80,
        category_name: 'Transport & Metro',
        category_icon: 'Bus',
        category_color: '#3b82f6',
        date: today,
        payment_method: 'UPI',
        description: 'Metro card topup for campus commute',
        merchant: 'Delhi Metro (DMRC)',
        created_at: `${today}T08:45:00Z`,
      },
      {
        id: 'tx-5',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 450,
        category_name: 'Books & Stationery',
        category_icon: 'BookOpen',
        category_color: '#06b6d4',
        date: `${currentMonth}-08`,
        payment_method: 'UPI',
        description: 'Algorithm textbook & lab journals',
        merchant: 'Campus Bookstore',
        created_at: `${currentMonth}-08T16:00:00Z`,
      },
      {
        id: 'tx-6',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 299,
        category_name: 'Mobile Recharge & WiFi',
        category_icon: 'Wifi',
        category_color: '#10b981',
        date: `${currentMonth}-10`,
        payment_method: 'UPI',
        description: 'Monthly 2GB/day student data plan',
        merchant: 'Jio Prepaid',
        created_at: `${currentMonth}-10T11:20:00Z`,
      },
      {
        id: 'tx-7',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 250,
        category_name: 'Entertainment & Outings',
        category_icon: 'Film',
        category_color: '#a855f7',
        date: `${currentMonth}-12`,
        payment_method: 'Debit Card',
        description: 'Weekend movie ticket with friends',
        merchant: 'PVR Cinemas',
        created_at: `${currentMonth}-12T19:30:00Z`,
      },
    ];
    return safeGet<Transaction[]>(STORAGE_KEYS.TRANSACTIONS, defaultTx);
  },

  addTransaction(tx: Omit<Transaction, 'id' | 'created_at'>): Transaction {
    const list = this.getTransactions();
    const newTx: Transaction = {
      ...tx,
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    list.unshift(newTx);
    safeSet(STORAGE_KEYS.TRANSACTIONS, list);

    // Check budget alert
    this.evaluateBudgetAlerts(newTx);
    return newTx;
  },

  updateTransaction(id: string, updates: Partial<Transaction>): Transaction | null {
    const list = this.getTransactions();
    const index = list.findIndex(t => t.id === id);
    if (index === -1) return null;
    const updated = { ...list[index], ...updates, updated_at: new Date().toISOString() };
    list[index] = updated;
    safeSet(STORAGE_KEYS.TRANSACTIONS, list);
    return updated;
  },

  deleteTransaction(id: string): boolean {
    const list = this.getTransactions();
    const filtered = list.filter(t => t.id !== id);
    if (filtered.length === list.length) return false;
    safeSet(STORAGE_KEYS.TRANSACTIONS, filtered);
    return true;
  },

  getBudget(monthStr: string = getCurrentMonthString()): Budget {
    const defaultBudget: Budget = {
      id: `bgt-${monthStr}`,
      user_id: 'student-demo-user',
      month: monthStr,
      total_budget: 6500,
      alert_50_sent: false,
      alert_75_sent: false,
      alert_90_sent: false,
      alert_100_sent: false,
    };
    const list = safeGet<Budget[]>(STORAGE_KEYS.BUDGETS, [defaultBudget]);
    const found = list.find(b => b.month === monthStr);
    if (found) return found;
    list.push(defaultBudget);
    safeSet(STORAGE_KEYS.BUDGETS, list);
    return defaultBudget;
  },

  saveBudget(monthStr: string, totalBudget: number, flags?: Partial<Pick<Budget, 'alert_50_sent' | 'alert_75_sent' | 'alert_90_sent' | 'alert_100_sent'>>): Budget {
    const list = safeGet<Budget[]>(STORAGE_KEYS.BUDGETS, []);
    const index = list.findIndex(b => b.month === monthStr);
    if (index >= 0) {
      list[index] = {
        ...list[index],
        total_budget: totalBudget,
        ...flags,
        updated_at: new Date().toISOString(),
      };
      safeSet(STORAGE_KEYS.BUDGETS, list);
      return list[index];
    }
    const newBudget: Budget = {
      id: `bgt-${monthStr}`,
      user_id: 'student-demo-user',
      month: monthStr,
      total_budget: totalBudget,
      alert_50_sent: flags?.alert_50_sent ?? false,
      alert_75_sent: flags?.alert_75_sent ?? false,
      alert_90_sent: flags?.alert_90_sent ?? false,
      alert_100_sent: flags?.alert_100_sent ?? false,
      created_at: new Date().toISOString(),
    };
    list.push(newBudget);
    safeSet(STORAGE_KEYS.BUDGETS, list);
    return newBudget;
  },

  getCategoryBudgets(budgetId: string): CategoryBudget[] {
    const defaultCategoryBudgets: CategoryBudget[] = [
      { id: 'cb-1', user_id: 'student-demo-user', budget_id: budgetId, category_id: 'exp-cat-0', category_name: 'Food & Canteen', limit_amount: 2500, category_icon: 'Utensils', category_color: '#f97316' },
      { id: 'cb-2', user_id: 'student-demo-user', budget_id: budgetId, category_id: 'exp-cat-1', category_name: 'Transport & Metro', limit_amount: 1000, category_icon: 'Bus', category_color: '#3b82f6' },
      { id: 'cb-3', user_id: 'student-demo-user', budget_id: budgetId, category_id: 'exp-cat-4', category_name: 'Books & Stationery', limit_amount: 800, category_icon: 'BookOpen', category_color: '#06b6d4' },
      { id: 'cb-4', user_id: 'student-demo-user', budget_id: budgetId, category_id: 'exp-cat-8', category_name: 'Entertainment & Outings', limit_amount: 800, category_icon: 'Film', category_color: '#a855f7' },
      { id: 'cb-5', user_id: 'student-demo-user', budget_id: budgetId, category_id: 'exp-cat-6', category_name: 'Mobile Recharge & WiFi', limit_amount: 500, category_icon: 'Wifi', category_color: '#10b981' },
    ];
    return safeGet<CategoryBudget[]>(STORAGE_KEYS.CATEGORY_BUDGETS, defaultCategoryBudgets);
  },

  saveCategoryBudgets(items: CategoryBudget[]): void {
    safeSet(STORAGE_KEYS.CATEGORY_BUDGETS, items);
  },

  getSavingsGoals(): SavingsGoal[] {
    const defaultGoals: SavingsGoal[] = [
      {
        id: 'goal-1',
        user_id: 'student-demo-user',
        name: 'M2 MacBook Air / Coding Laptop',
        target_amount: 65000,
        current_saved: 24500,
        target_date: '2027-04-30',
        monthly_contribution: 4000,
        category: 'Gadgets',
        color: '#3b82f6',
        status: 'active',
      },
      {
        id: 'goal-2',
        user_id: 'student-demo-user',
        name: 'Goa Campus Trip With Friends',
        target_amount: 8000,
        current_saved: 5200,
        target_date: '2027-01-15',
        monthly_contribution: 1500,
        category: 'Travel',
        color: '#10b981',
        status: 'active',
      },
      {
        id: 'goal-3',
        user_id: 'student-demo-user',
        name: 'Emergency Fund',
        target_amount: 5000,
        current_saved: 3500,
        target_date: '2026-12-31',
        monthly_contribution: 1000,
        category: 'Emergency',
        color: '#f59e0b',
        status: 'active',
      },
    ];
    return safeGet<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, defaultGoals);
  },

  addSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'current_saved' | 'status'>): SavingsGoal {
    const list = this.getSavingsGoals();
    const newGoal: SavingsGoal = {
      ...goal,
      id: `goal-${Date.now()}`,
      current_saved: 0,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    list.push(newGoal);
    safeSet(STORAGE_KEYS.SAVINGS_GOALS, list);
    return newGoal;
  },

  contributeToGoal(goalId: string, amount: number, type: 'deposit' | 'withdrawal', note?: string): SavingsGoal | null {
    const list = this.getSavingsGoals();
    const index = list.findIndex(g => g.id === goalId);
    if (index === -1) return null;

    const goal = list[index];
    const newSaved = type === 'deposit' 
      ? fromCents(toCents(goal.current_saved) + toCents(amount))
      : Math.max(0, fromCents(toCents(goal.current_saved) - toCents(amount)));

    goal.current_saved = newSaved;
    if (goal.current_saved >= goal.target_amount) {
      goal.status = 'completed';
    } else {
      goal.status = 'active';
    }
    goal.updated_at = new Date().toISOString();
    list[index] = goal;
    safeSet(STORAGE_KEYS.SAVINGS_GOALS, list);

    // Save contribution log
    const contributions = safeGet<SavingsContribution[]>(STORAGE_KEYS.SAVINGS_CONTRIBUTIONS, []);
    contributions.push({
      id: `contrib-${Date.now()}`,
      user_id: 'student-demo-user',
      goal_id: goalId,
      amount,
      type,
      note,
      date: getTodayDateString(),
      created_at: new Date().toISOString(),
    });
    safeSet(STORAGE_KEYS.SAVINGS_CONTRIBUTIONS, contributions);

    // Check streak
    if (type === 'deposit') {
      this.incrementSavingStreak();
    }

    return goal;
  },

  getRecurringTransactions(): RecurringTransaction[] {
    const defaultRecurring: RecurringTransaction[] = [
      {
        id: 'rec-1',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 299,
        category_name: 'Mobile Recharge & WiFi',
        title: 'Jio 5G Student Recharge',
        description: 'Monthly unlimited data recharge',
        frequency: 'monthly',
        start_date: '2026-08-01',
        next_due_date: '2026-11-28',
        payment_method: 'UPI',
        auto_generate: true,
        status: 'active',
      },
      {
        id: 'rec-2',
        user_id: 'student-demo-user',
        type: 'expense',
        amount: 199,
        category_name: 'Subscriptions (OTT / Apps)',
        title: 'Spotify Student Premium',
        description: 'Half-price student music streaming',
        frequency: 'monthly',
        start_date: '2026-06-15',
        next_due_date: '2026-12-05',
        payment_method: 'Debit Card',
        auto_generate: true,
        status: 'active',
      },
      {
        id: 'rec-3',
        user_id: 'student-demo-user',
        type: 'income',
        amount: 8000,
        category_name: 'Pocket Money',
        title: 'Monthly Pocket Money',
        description: 'Allowance from family',
        frequency: 'monthly',
        start_date: '2026-01-01',
        next_due_date: '2026-12-01',
        payment_method: 'Net Banking',
        auto_generate: true,
        status: 'active',
      },
    ];
    return safeGet<RecurringTransaction[]>(STORAGE_KEYS.RECURRING, defaultRecurring);
  },

  addRecurring(rec: Omit<RecurringTransaction, 'id'>): RecurringTransaction {
    const list = this.getRecurringTransactions();
    const newRec: RecurringTransaction = {
      ...rec,
      id: `rec-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    list.push(newRec);
    safeSet(STORAGE_KEYS.RECURRING, list);
    return newRec;
  },

  updateRecurring(id: string, updates: Partial<RecurringTransaction>): RecurringTransaction | null {
    const list = this.getRecurringTransactions();
    const index = list.findIndex(r => r.id === id);
    if (index === -1) return null;
    list[index] = { ...list[index], ...updates, updated_at: new Date().toISOString() };
    safeSet(STORAGE_KEYS.RECURRING, list);
    return list[index];
  },

  deleteRecurring(id: string): void {
    const list = this.getRecurringTransactions().filter(r => r.id !== id);
    safeSet(STORAGE_KEYS.RECURRING, list);
  },

  getNotifications(): Notification[] {
    const defaultNotifications: Notification[] = [
      {
        id: 'notif-1',
        user_id: 'student-demo-user',
        title: 'Monthly Pocket Money Received',
        message: '₹8,000 pocket money has been recorded for this month.',
        type: 'reminder',
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'notif-2',
        user_id: 'student-demo-user',
        title: 'Upcoming Bill Reminder',
        message: 'Jio 5G Student Recharge (₹299) is due in 9 days.',
        type: 'recurring',
        is_read: false,
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'notif-3',
        user_id: 'student-demo-user',
        title: '5-Day Streak Active! 🔥',
        message: 'You have actively logged your finances 5 days in a row.',
        type: 'achievement',
        is_read: true,
        created_at: new Date(Date.now() - 86400000).toISOString(),
      },
    ];
    return safeGet<Notification[]>(STORAGE_KEYS.NOTIFICATIONS, defaultNotifications);
  },

  markNotificationRead(id: string): void {
    const list = this.getNotifications();
    const item = list.find(n => n.id === id);
    if (item) item.is_read = true;
    safeSet(STORAGE_KEYS.NOTIFICATIONS, list);
  },

  markAllNotificationsRead(): void {
    const list = this.getNotifications().map(n => ({ ...n, is_read: true }));
    safeSet(STORAGE_KEYS.NOTIFICATIONS, list);
  },

  addNotification(notif: Omit<Notification, 'id' | 'created_at'>): Notification {
    const list = this.getNotifications();
    if (notif.dedupe_key) {
      const existing = list.find(n => n.dedupe_key === notif.dedupe_key);
      if (existing) return existing;
    }
    const newNotif: Notification = {
      ...notif,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    list.unshift(newNotif);
    safeSet(STORAGE_KEYS.NOTIFICATIONS, list.slice(0, 80));
    return newNotif;
  },

  evaluateBudgetAlerts(tx: Transaction): void {
    if (tx.type !== 'expense') return;
    const prefs = this.getPreferences();
    if (!prefs.budget_alerts_enabled) return;

    const currentMonth = getCurrentMonthString();
    const budget = this.getBudget(currentMonth);
    if (!budget || budget.total_budget <= 0) return;

    const allTx = this.getTransactions().filter(t => t.date.startsWith(currentMonth) && t.type === 'expense');
    const totalSpent = allTx.reduce((sum, t) => sum + t.amount, 0);
    const pct = Math.round((totalSpent / budget.total_budget) * 100);
    const thresholds = prefs.alert_thresholds || [50, 75, 90, 100];

    if (pct >= 100 && thresholds.includes(100) && !budget.alert_100_sent) {
      this.addNotification({
        user_id: 'student-demo-user',
        title: '100% Budget Exceeded!',
        message: `You have spent ₹${totalSpent.toLocaleString('en-IN')}, exceeding your monthly budget limit of ₹${budget.total_budget.toLocaleString('en-IN')}.`,
        type: 'budget_warning',
        is_read: false,
        dedupe_key: `bgt-100-${currentMonth}`,
        link: '/budgets',
      });
      this.saveBudget(currentMonth, budget.total_budget, { alert_100_sent: true });
    } else if (pct >= 90 && thresholds.includes(90) && !budget.alert_90_sent) {
      this.addNotification({
        user_id: 'student-demo-user',
        title: '90% Budget Alert',
        message: `You have utilized 90% of your monthly budget. Only ₹${Math.max(0, budget.total_budget - totalSpent).toLocaleString('en-IN')} remaining.`,
        type: 'budget_warning',
        is_read: false,
        dedupe_key: `bgt-90-${currentMonth}`,
        link: '/budgets',
      });
      this.saveBudget(currentMonth, budget.total_budget, { alert_90_sent: true });
    } else if (pct >= 75 && thresholds.includes(75) && !budget.alert_75_sent) {
      this.addNotification({
        user_id: 'student-demo-user',
        title: '75% Budget Utilized',
        message: `You've spent ₹${totalSpent.toLocaleString('en-IN')} out of your ₹${budget.total_budget.toLocaleString('en-IN')} budget.`,
        type: 'budget_warning',
        is_read: false,
        dedupe_key: `bgt-75-${currentMonth}`,
        link: '/budgets',
      });
      this.saveBudget(currentMonth, budget.total_budget, { alert_75_sent: true });
    } else if (pct >= 50 && thresholds.includes(50) && !budget.alert_50_sent) {
      this.addNotification({
        user_id: 'student-demo-user',
        title: 'Halfway Point Reached (50%)',
        message: `You have reached 50% of your monthly spending budget.`,
        type: 'budget_warning',
        is_read: false,
        dedupe_key: `bgt-50-${currentMonth}`,
        link: '/budgets',
      });
      this.saveBudget(currentMonth, budget.total_budget, { alert_50_sent: true });
    }
  },

  getAchievements() {
    const list = safeGet<{ code: string; unlocked_at: string }[]>(STORAGE_KEYS.USER_ACHIEVEMENTS, [
      { code: 'first_expense', unlocked_at: new Date(Date.now() - 86400000 * 5).toISOString() },
      { code: 'first_income', unlocked_at: new Date(Date.now() - 86400000 * 5).toISOString() },
      { code: 'first_goal', unlocked_at: new Date(Date.now() - 86400000 * 4).toISOString() },
      { code: 'streak_3', unlocked_at: new Date(Date.now() - 86400000 * 2).toISOString() },
    ]);

    return DEFAULT_ACHIEVEMENTS.map(ach => {
      const match = list.find(u => u.code === ach.code);
      return {
        ...ach,
        unlocked: !!match,
        unlocked_at: match ? match.unlocked_at : null,
      };
    });
  },

  getChallenges() {
    return safeGet(STORAGE_KEYS.USER_CHALLENGES, DEFAULT_CHALLENGES);
  },

  incrementSavingStreak(): void {
    const profile = this.getProfile();
    const today = getTodayDateString();
    if (profile.last_streak_date !== today) {
      profile.saving_streak = (profile.saving_streak || 0) + 1;
      profile.last_streak_date = today;
      this.updateProfile(profile);
    }
  },

  getPreferences(): UserPreferences {
    return safeGet<UserPreferences>(STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES);
  },

  updatePreferences(updates: Partial<UserPreferences>): UserPreferences {
    const current = this.getPreferences();
    const updated = { ...current, ...updates };
    safeSet(STORAGE_KEYS.PREFERENCES, updated);
    return updated;
  },

  getAutomationRules(): AutomationRule[] {
    return safeGet<AutomationRule[]>(
      STORAGE_KEYS.AUTOMATION_RULES,
      buildDefaultAutomationRules('student-demo-user')
    );
  },

  saveAutomationRules(rules: AutomationRule[]): void {
    safeSet(STORAGE_KEYS.AUTOMATION_RULES, rules);
  },

  getAutomationRuns(): AutomationRun[] {
    return safeGet<AutomationRun[]>(STORAGE_KEYS.AUTOMATION_RUNS, []);
  },

  saveAutomationRun(run: AutomationRun): AutomationRun[] {
    const runs = this.getAutomationRuns();
    const next = [run, ...runs].slice(0, 40);
    safeSet(STORAGE_KEYS.AUTOMATION_RUNS, next);
    return next;
  },

  getPendingActions(): PendingAiAction[] {
    return safeGet<PendingAiAction[]>(STORAGE_KEYS.PENDING_ACTIONS, []);
  },

  savePendingActions(actions: PendingAiAction[]): void {
    safeSet(STORAGE_KEYS.PENDING_ACTIONS, actions.slice(0, 50));
  },

  getAuditLogs(): AiAuditLogEntry[] {
    return safeGet<AiAuditLogEntry[]>(STORAGE_KEYS.AUDIT_LOGS, []);
  },

  appendAuditLogs(entries: AiAuditLogEntry[]): void {
    if (entries.length === 0) return;
    const current = this.getAuditLogs();
    safeSet(STORAGE_KEYS.AUDIT_LOGS, [...entries, ...current].slice(0, 100));
  },

  getAiUsageLogs(): AiUsageLogEntry[] {
    return safeGet<AiUsageLogEntry[]>(STORAGE_KEYS.AI_USAGE_LOGS, []);
  },

  appendAiUsageLog(entry: AiUsageLogEntry): void {
    const current = this.getAiUsageLogs();
    safeSet(STORAGE_KEYS.AI_USAGE_LOGS, [entry, ...current].slice(0, 100));
  },

  getGeneratedReports(): GeneratedReport[] {
    return safeGet<GeneratedReport[]>(STORAGE_KEYS.GENERATED_REPORTS, []);
  },

  saveGeneratedReports(reports: GeneratedReport[]): void {
    safeSet(STORAGE_KEYS.GENERATED_REPORTS, reports.slice(0, 40));
  },

  getChatHistory(): AiChatMessage[] {
    return safeGet<AiChatMessage[]>(STORAGE_KEYS.AI_CHAT_HISTORY, []);
  },

  saveChatHistory(messages: AiChatMessage[]): void {
    safeSet(STORAGE_KEYS.AI_CHAT_HISTORY, messages.slice(-60));
  },

  getEmailLogs(): EmailDeliveryLog[] {
    return safeGet<EmailDeliveryLog[]>(STORAGE_KEYS.EMAIL_LOGS, []);
  },

  appendEmailLog(entry: EmailDeliveryLog): EmailDeliveryLog[] {
    const current = this.getEmailLogs();
    const next = [entry, ...current].slice(0, 100);
    safeSet(STORAGE_KEYS.EMAIL_LOGS, next);
    return next;
  },

  getOcrScanLogs(): OcrScanLog[] {
    return safeGet<OcrScanLog[]>(STORAGE_KEYS.OCR_SCAN_LOGS, []);
  },

  appendOcrScanLog(entry: OcrScanLog): OcrScanLog[] {
    const current = this.getOcrScanLogs();
    const next = [entry, ...current].slice(0, 100);
    safeSet(STORAGE_KEYS.OCR_SCAN_LOGS, next);
    return next;
  },

  clearAllData(): void {
    if (typeof window === 'undefined') return;
    Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
  },
};
