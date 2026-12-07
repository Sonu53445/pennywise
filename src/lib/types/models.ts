export type TransactionType = 'expense' | 'income';

export type PaymentMethod = 'UPI' | 'Cash' | 'Debit Card' | 'Credit Card' | 'Net Banking' | 'Other';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  college: string;
  course: string;
  year_of_study: string;
  monthly_pocket_money: number;
  preferred_monthly_budget: number;
  income_sources: string[];
  financial_goals: string[];
  spending_preferences: string[];
  currency: string;
  onboarded: boolean;
  saving_streak: number;
  last_streak_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  user_id?: string | null;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_default: boolean;
  is_custom: boolean;
  created_at?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category_id?: string | null;
  category_name: string;
  category_icon: string;
  category_color: string;
  date: string; // YYYY-MM-DD
  payment_method: PaymentMethod;
  description?: string | null;
  merchant?: string | null;
  receipt_url?: string | null;
  receipt_id?: string | null;
  is_recurring?: boolean;
  recurring_id?: string | null;
  created_at?: string;
  updated_at?: string;
  is_offline_draft?: boolean;
}

export interface Budget {
  id: string;
  user_id: string;
  month: string; // YYYY-MM
  total_budget: number;
  alert_50_sent: boolean;
  alert_75_sent: boolean;
  alert_90_sent: boolean;
  alert_100_sent: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CategoryBudget {
  id: string;
  user_id: string;
  budget_id: string;
  category_id: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  limit_amount: number;
  spent_amount?: number;
  created_at?: string;
  updated_at?: string;
}

export interface BudgetAlert {
  id: string;
  user_id: string;
  budget_id?: string | null;
  category_id?: string | null;
  threshold_percentage: number;
  message: string;
  triggered_at: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type RecurringStatus = 'active' | 'paused' | 'completed';

export interface RecurringTransaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category_id?: string | null;
  category_name?: string;
  title: string;
  description?: string | null;
  frequency: RecurringFrequency;
  start_date: string; // YYYY-MM-DD
  end_date?: string | null;
  next_due_date: string; // YYYY-MM-DD
  payment_method: PaymentMethod;
  auto_generate: boolean;
  status: RecurringStatus;
  last_processed_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  current_saved: number;
  target_date: string; // YYYY-MM-DD
  monthly_contribution: number;
  category: string;
  color: string;
  status: 'active' | 'completed';
  created_at?: string;
  updated_at?: string;
}

export interface SavingsContribution {
  id: string;
  user_id: string;
  goal_id: string;
  amount: number;
  type: 'deposit' | 'withdrawal';
  note?: string | null;
  date: string;
  created_at?: string;
}

export interface Receipt {
  id: string;
  user_id: string;
  file_name: string;
  file_url: string;
  file_size: number;
  mime_type: string;
  extracted_amount?: number | null;
  extracted_date?: string | null;
  extracted_merchant?: string | null;
  extracted_category?: string | null;
  raw_extracted_text?: string | null;
  status: 'pending' | 'processed' | 'failed';
  created_at: string;
}

export type NotificationType = 'budget_warning' | 'reminder' | 'recurring' | 'achievement' | 'system' | 'anomaly' | 'summary';

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  link?: string | null;
  dedupe_key?: string;
  created_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  badge_icon: string;
  points: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  unlocked?: boolean;
  unlocked_at?: string | null;
}

export interface Challenge {
  id: string;
  code: string;
  title: string;
  description: string;
  reward_points: number;
  target_type: 'save_amount' | 'no_spend_days' | 'stay_within_budget';
  target_amount: number;
  duration_days: number;
  status?: 'active' | 'completed' | 'expired';
  current_progress?: number;
  end_date?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  theme: 'light' | 'dark' | 'system';
  currency: string;
  date_format: string;
  email_notifications: boolean;
  push_notifications: boolean;
  budget_alerts_enabled: boolean;
  daily_spending_reminder: boolean;
  weekly_summary: boolean;
  monthly_summary: boolean;
  unusual_spend_alerts?: boolean;
  recurring_reminders_enabled?: boolean;
  savings_milestone_alerts?: boolean;
  alert_thresholds?: number[];
  weekly_report_day?: number;
  ai_autopilot_enabled?: boolean;
  preferred_ai_provider?: 'auto' | 'gemini' | 'claude' | 'openai' | 'deterministic';
}

export interface DashboardSummary {
  totalIncome: number;
  totalExpenses: number;
  remainingBudget: number;
  totalBudget: number;
  budgetUtilization: number;
  dailyAllowance: number;
  daysRemainingInMonth: number;
  currentSavings: number;
  availableBalance: number;
  savingStreak: number;
  recentTransactions: Transaction[];
  topCategories: { name: string; amount: number; percentage: number; color: string; icon: string }[];
  upcomingRecurring: RecurringTransaction[];
  savingsGoals: SavingsGoal[];
}
