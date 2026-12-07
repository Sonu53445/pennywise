import type { PaymentMethod, Transaction, TransactionType } from './models';

export type AiProviderId = 'gemini' | 'claude' | 'openai' | 'deterministic';

export type AiFeatureName =
  | 'chat'
  | 'parse_expense'
  | 'scan_receipt'
  | 'csv_enrich'
  | 'autopilot'
  | 'forecast';

export type AutomationRuleTriggerType =
  | 'budget_threshold'
  | 'category_threshold'
  | 'transaction_amount'
  | 'schedule_weekly'
  | 'schedule_monthly'
  | 'receipt_upload'
  | 'recurring_due'
  | 'unusual_spend';

export type AutomationRuleActionType =
  | 'notify'
  | 'generate_report'
  | 'extract_receipt'
  | 'update_forecast'
  | 'flag_review';

export interface AutomationRuleCondition {
  category?: string;
  threshold_percent?: number;
  amount_gt?: number;
  day_of_week?: number; // 0 = Sunday .. 6 = Saturday
  day_of_month?: number; // 1 .. 31
  days_before_due?: number;
}

export interface AutomationRule {
  id: string;
  user_id: string;
  name: string;
  description: string;
  trigger_type: AutomationRuleTriggerType;
  condition: AutomationRuleCondition;
  action_type: AutomationRuleActionType;
  enabled: boolean;
  is_default?: boolean;
  trigger_count: number;
  last_triggered_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AutomationRun {
  id: string;
  user_id: string;
  job_name: string;
  run_type: 'scheduled' | 'manual' | 'event';
  idempotency_key: string;
  status: 'running' | 'completed' | 'failed' | 'skipped';
  summary: string;
  metrics: {
    recurringProcessed: number;
    alertsTriggered: number;
    anomaliesDetected: number;
    rulesTriggered: number;
    reportsGenerated: number;
    notificationsSent: number;
  };
  error_message?: string | null;
  started_at: string;
  completed_at?: string | null;
}

export type PendingAiActionType =
  | 'add_transaction'
  | 'update_budget'
  | 'update_category_budget'
  | 'delete_transaction'
  | 'create_savings_goal'
  | 'create_rule';

export interface PendingAiAction {
  id: string;
  user_id: string;
  action_type: PendingAiActionType;
  title: string;
  reason: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  source: 'chat' | 'autopilot' | 'receipt' | 'csv';
  created_at: string;
  resolved_at?: string | null;
}

export interface AiAuditLogEntry {
  id: string;
  user_id: string;
  actor: 'penny_ai' | 'automation_rule' | 'cron_scheduler' | 'user_approved' | 'safety_guard';
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details: Record<string, unknown>;
  authorized: boolean;
  created_at: string;
}

export interface AiUsageLogEntry {
  id: string;
  user_id: string;
  feature: AiFeatureName;
  provider: AiProviderId;
  model: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_inr: number;
  latency_ms: number;
  status: 'success' | 'fallback' | 'error' | 'rate_limited';
  cached: boolean;
  error_message?: string | null;
  created_at: string;
}

export type GeneratedReportType =
  | 'weekly_summary'
  | 'monthly_health'
  | 'budget_performance'
  | 'savings_progress'
  | 'recurring_audit';

export interface GeneratedReport {
  id: string;
  user_id: string;
  report_type: GeneratedReportType;
  period_key: string;
  title: string;
  summary: {
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
    budgetUtilization: number;
    topCategory: string;
    topCategoryAmount: number;
    transactionCount: number;
    highlights: string[];
  };
  created_at: string;
}

export interface DuplicateMatch {
  isDuplicate: boolean;
  confidence: number;
  matchingTransactionId?: string;
  reason?: string;
}

export interface BudgetImpactPreview {
  monthlyBudget: number;
  spentBefore: number;
  spentAfter: number;
  utilizationBefore: number;
  utilizationAfter: number;
  remainingAfter: number;
  crossesThreshold?: number | null;
  categoryName: string;
  categoryLimit?: number;
  categorySpentAfter?: number;
  categoryUtilizationAfter?: number;
}

export interface ExpensePipelineResult {
  type: TransactionType;
  amount: number;
  category_name: string;
  category_icon: string;
  category_color: string;
  payment_method: PaymentMethod;
  date: string;
  merchant?: string;
  description: string;
  confidence: number;
  requiresConfirmation: boolean;
  uncertainFields: string[];
  duplicateCheck: DuplicateMatch;
  budgetImpact?: BudgetImpactPreview;
  providerUsed: AiProviderId;
}

export interface SpendingAnomaly {
  id: string;
  type: 'spike_transaction' | 'category_surge' | 'high_spend_threshold';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  category: string;
  actualAmount: number;
  baselineAmount: number;
  transactionId?: string;
  date: string;
}

export interface CategoryForecast {
  category: string;
  actualSpent: number;
  categoryLimit: number | null;
  projectedMonthEnd: number;
  previousMonthSpent: number;
  deltaPercent: number | null;
  risk: 'safe' | 'watch' | 'high_risk';
}

export interface SpendingForecast {
  month: string;
  isEstimate: true;
  disclaimer: string;
  actualSpentMTD: number;
  actualIncomeMTD: number;
  upcomingRecurringExpenses: number;
  upcomingRecurringIncome: number;
  estimatedMonthEndSpend: number;
  estimatedMonthEndIncome: number;
  estimatedMonthEndBalance: number;
  projectedBudgetVariance: number;
  dailyRunRate: number;
  previousMonthTotalSpend: number;
  monthOverMonthDeltaPercent: number | null;
  overspendingRisk: 'low' | 'moderate' | 'high';
  recommendedMonthlySavingsTarget: number;
  unnecessarySpendCandidates: {
    category: string;
    amount: number;
    suggestion: string;
  }[];
  categoryForecasts: CategoryForecast[];
  trendPoints: {
    day: number;
    label: string;
    actualCumulative: number | null;
    estimatedCumulative: number | null;
  }[];
}

export interface AutopilotExecutionResult {
  run: AutomationRun;
  forecast: SpendingForecast;
  anomalies: SpendingAnomaly[];
  generatedTransactions: Transaction[];
  newNotificationsCount: number;
  generatedReportsCount: number;
  rulesTriggeredIds: string[];
  auditLogsAdded: AiAuditLogEntry[];
}
