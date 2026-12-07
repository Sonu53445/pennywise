-- PennyWise Student: Resend Email & OCR.space Integration Telemetry Tables
-- Extends 20261207_ai_automation_upgrade.sql safely and idempotently

-- 1. EMAIL DELIVERY LOGS (with duplicate prevention key)
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  email_type TEXT NOT NULL CHECK (
    email_type IN (
      'welcome',
      'weekly_report',
      'monthly_report',
      'savings_progress',
      'budget_performance',
      'budget_alert',
      'budget_exceeded',
      'recurring_reminder',
      'savings_milestone',
      'security_alert',
      'verification'
    )
  ),
  subject TEXT NOT NULL,
  dedupe_key TEXT,
  resend_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped', 'rate_limited')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_logs_user_dedupe
  ON public.email_logs(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL AND status = 'sent';

CREATE INDEX IF NOT EXISTS idx_email_logs_user_created
  ON public.email_logs(user_id, created_at DESC);

-- 2. OCR SCAN TELEMETRY LOGS (privacy-safe: stores metadata only, never raw receipt images)
CREATE TABLE IF NOT EXISTS public.ocr_scan_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  provider TEXT NOT NULL DEFAULT 'ocr.space',
  ocr_engine INTEGER NOT NULL DEFAULT 2,
  status TEXT NOT NULL CHECK (
    status IN ('extracted', 'uncertain', 'empty', 'failed', 'quota_exceeded', 'invalid_file')
  ),
  confidence NUMERIC(4, 2),
  error_message TEXT,
  temp_purged BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ocr_scan_logs_user_created
  ON public.ocr_scan_logs(user_id, created_at DESC);

-- ==========================================
-- ROW LEVEL SECURITY
-- ==========================================
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ocr_scan_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own email logs" ON public.email_logs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own email logs" ON public.email_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own OCR scan logs" ON public.ocr_scan_logs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own OCR scan logs" ON public.ocr_scan_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);
