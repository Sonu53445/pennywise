-- PennyWise Student: AI Financial Automation Upgrade Schema & RLS
-- Extends 20261119_initial_schema.sql safely and idempotently

-- 1. EXTEND NOTIFICATIONS WITH DEDUPLICATION & EXPANDED TYPES
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS dedupe_key TEXT;

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('budget_warning', 'reminder', 'recurring', 'achievement', 'system', 'anomaly', 'summary'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_dedupe
  ON public.notifications(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

-- 2. EXTEND USER PREFERENCES FOR SMART NOTIFICATIONS & AI AUTOPILOT
ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS unusual_spend_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS recurring_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS savings_milestone_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS alert_thresholds INTEGER[] NOT NULL DEFAULT ARRAY[50, 75, 90, 100]::INTEGER[],
  ADD COLUMN IF NOT EXISTS weekly_report_day INTEGER NOT NULL DEFAULT 0 CHECK (weekly_report_day BETWEEN 0 AND 6),
  ADD COLUMN IF NOT EXISTS ai_autopilot_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS preferred_ai_provider TEXT NOT NULL DEFAULT 'auto' CHECK (preferred_ai_provider IN ('auto', 'gemini', 'claude', 'openai', 'deterministic'));

-- 3. ADD CATEGORY SNAPSHOT NAME ON RECURRING TRANSACTIONS FOR BACKGROUND RUNS
ALTER TABLE public.recurring_transactions
  ADD COLUMN IF NOT EXISTS category_name TEXT DEFAULT 'Recurring Payment';

-- 4. PERSONALIZED AUTOMATION RULES
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  trigger_type TEXT NOT NULL CHECK (
    trigger_type IN (
      'budget_threshold',
      'category_threshold',
      'transaction_amount',
      'schedule_weekly',
      'schedule_monthly',
      'receipt_upload',
      'recurring_due',
      'unusual_spend'
    )
  ),
  condition JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_type TEXT NOT NULL CHECK (
    action_type IN ('notify', 'generate_report', 'extract_receipt', 'update_forecast', 'flag_review')
  ),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  trigger_count INTEGER NOT NULL DEFAULT 0,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AUTOMATION SCHEDULED & MANUAL JOB RUNS (WITH IDEMPOTENCY)
CREATE TABLE IF NOT EXISTS public.automation_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_name TEXT NOT NULL,
  run_type TEXT NOT NULL CHECK (run_type IN ('scheduled', 'manual', 'event')),
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed', 'skipped')),
  summary TEXT NOT NULL DEFAULT '',
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT unique_automation_run_idempotency UNIQUE (user_id, idempotency_key)
);

-- 6. PENDING AI ACTIONS (USER CONFIRMATION QUEUE)
CREATE TABLE IF NOT EXISTS public.pending_ai_actions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (
    action_type IN (
      'add_transaction',
      'update_budget',
      'update_category_budget',
      'delete_transaction',
      'create_savings_goal',
      'create_rule'
    )
  ),
  title TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  source TEXT NOT NULL DEFAULT 'chat' CHECK (source IN ('chat', 'autopilot', 'receipt', 'csv')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- 7. IMMUTABLE AI AUDIT TRAIL
CREATE TABLE IF NOT EXISTS public.ai_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor TEXT NOT NULL CHECK (
    actor IN ('penny_ai', 'automation_rule', 'cron_scheduler', 'user_approved', 'safety_guard')
  ),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  authorized BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. AI PROVIDER USAGE, TOKENS & COST TRACKING
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('gemini', 'claude', 'openai', 'deterministic')),
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_inr NUMERIC(10, 4) NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'fallback', 'error', 'rate_limited')),
  cached BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. GENERATED WEEKLY & MONTHLY REPORTS
CREATE TABLE IF NOT EXISTS public.generated_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL CHECK (
    report_type IN ('weekly_summary', 'monthly_health', 'budget_performance', 'savings_progress', 'recurring_audit')
  ),
  period_key TEXT NOT NULL,
  title TEXT NOT NULL,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_user_report_period UNIQUE (user_id, report_type, period_key)
);

-- ==========================================
-- INDEXES
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_automation_rules_user ON public.automation_rules(user_id, enabled);
CREATE INDEX IF NOT EXISTS idx_automation_runs_user_started ON public.automation_runs(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_ai_actions_user_status ON public.pending_ai_actions(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_audit_logs_user_created ON public.ai_audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_created ON public.ai_usage_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_generated_reports_user_created ON public.generated_reports(user_id, created_at DESC);

-- ==========================================
-- ROW LEVEL SECURITY (STRICT ISOLATION)
-- ==========================================
ALTER TABLE public.automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_ai_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own automation rules" ON public.automation_rules
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own automation runs" ON public.automation_runs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own pending AI actions" ON public.pending_ai_actions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit logs: read & insert only (immutable per safety spec)
CREATE POLICY "Users can view own audit logs" ON public.ai_audit_logs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own audit logs" ON public.ai_audit_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own AI usage logs" ON public.ai_usage_logs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own AI usage logs" ON public.ai_usage_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own generated reports" ON public.generated_reports
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
