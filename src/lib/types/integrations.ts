import type { PaymentMethod } from './models';

export type EmailCategory =
  | 'welcome'
  | 'weekly_report'
  | 'monthly_report'
  | 'savings_progress'
  | 'budget_performance'
  | 'budget_alert'
  | 'budget_exceeded'
  | 'recurring_reminder'
  | 'savings_milestone'
  | 'security_alert'
  | 'verification';

export interface EmailDeliveryLog {
  id: string;
  user_id: string;
  recipient_email: string;
  email_type: EmailCategory;
  subject: string;
  dedupe_key?: string | null;
  resend_message_id?: string | null;
  status: 'sent' | 'failed' | 'skipped' | 'rate_limited';
  error_message?: string | null;
  created_at: string;
}

export type OcrScanStatus =
  | 'extracted'
  | 'uncertain'
  | 'empty'
  | 'failed'
  | 'quota_exceeded'
  | 'invalid_file';

export interface OcrScanLog {
  id: string;
  user_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  provider: 'ocr.space' | 'manual';
  ocr_engine: number;
  status: OcrScanStatus;
  confidence: number | null;
  error_message?: string | null;
  temp_purged: boolean;
  created_at: string;
}

export interface ParsedReceiptFields {
  merchant: string;
  amount: number | null;
  date: string;
  currency: 'INR';
  category: string;
  items: string[];
  payment_method: PaymentMethod | '';
  confidence: number | null;
  candidateAmounts: number[];
  uncertainFields: string[];
  warnings: string[];
}
