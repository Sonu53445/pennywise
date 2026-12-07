import { Resend } from 'resend';
import type { UserPreferences } from '@/lib/types/models';
import type { EmailCategory, EmailDeliveryLog } from '@/lib/types/integrations';

export interface EmailSendRequest {
  userId: string;
  recipientEmail: string;
  emailType: EmailCategory;
  subject: string;
  html: string;
  dedupeKey?: string | null;
  preferences?: Partial<UserPreferences>;
  existingLogs?: EmailDeliveryLog[];
  bypassPreferenceCheck?: boolean;
  // Optional override for deterministic unit testing
  apiKeyOverride?: string;
  transportOverride?: (payload: {
    from: string;
    to: string[];
    subject: string;
    html: string;
  }) => Promise<{ data: { id: string } | null; error: { message?: string; name?: string } | null }>;
}

export interface EmailSendResult {
  sent: boolean;
  status: EmailDeliveryLog['status'];
  log: EmailDeliveryLog;
  domainWarning?: string;
}

const emailRateMap = new Map<string, number[]>();
const memorySentDedupe = new Set<string>();
const MAX_EMAILS_PER_MINUTE = 10;

export function clearEmailServiceTestState() {
  emailRateMap.clear();
  memorySentDedupe.clear();
}

export function getResendConfigStatus() {
  const rawKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || 'PennyWise Student <onboarding@resend.dev>';
  const configured = rawKey.length > 8 && rawKey.startsWith('re_');
  const usingSandboxSender = fromEmail.includes('onboarding@resend.dev');

  return {
    configured,
    fromEmail,
    usingSandboxSender,
    domainWarning: usingSandboxSender
      ? 'Using Resend sandbox sender (onboarding@resend.dev). Verify a custom domain in Resend Dashboard before sending to arbitrary external recipients.'
      : null,
  };
}

export function shouldSendEmailForCategory(
  emailType: EmailCategory,
  prefs?: Partial<UserPreferences>
): boolean {
  // Account security & verification emails should always deliver when triggered
  if (emailType === 'security_alert' || emailType === 'verification' || emailType === 'welcome') {
    return true;
  }

  if (!prefs) return true;
  if (prefs.email_notifications === false) return false;

  switch (emailType) {
    case 'weekly_report':
      return prefs.weekly_summary !== false;
    case 'monthly_report':
    case 'budget_performance':
      return prefs.monthly_summary !== false;
    case 'budget_alert':
    case 'budget_exceeded':
      return prefs.budget_alerts_enabled !== false;
    case 'recurring_reminder':
      return prefs.recurring_reminders_enabled !== false;
    case 'savings_milestone':
    case 'savings_progress':
      return prefs.savings_milestone_alerts !== false;
    default:
      return true;
  }
}

function checkEmailRateLimit(key: string): boolean {
  const now = Date.now();
  const timestamps = (emailRateMap.get(key) || []).filter((ts) => now - ts < 60_000);
  if (timestamps.length >= MAX_EMAILS_PER_MINUTE) {
    emailRateMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  emailRateMap.set(key, timestamps);
  return true;
}

function sanitizeErrorMessage(msg: string): string {
  return msg.replace(/re_[A-Za-z0-9_]+/g, 're_***').slice(0, 300);
}

/**
 * Server-side Resend transactional email dispatcher:
 * enforces preferences, deduplication keys, rate limits, and sanitized error telemetry.
 */
export async function sendPennyWiseEmail(req: EmailSendRequest): Promise<EmailSendResult> {
  const makeLog = (
    status: EmailDeliveryLog['status'],
    extra?: Partial<EmailDeliveryLog>
  ): EmailDeliveryLog => ({
    id: `email-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user_id: req.userId,
    recipient_email: req.recipientEmail,
    email_type: req.emailType,
    subject: req.subject,
    dedupe_key: req.dedupeKey || null,
    resend_message_id: null,
    status,
    error_message: null,
    created_at: new Date().toISOString(),
    ...extra,
  });

  if (!req.recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.recipientEmail.trim())) {
    return {
      sent: false,
      status: 'failed',
      log: makeLog('failed', { error_message: 'Valid recipient email address is required.' }),
    };
  }

  // 1. Respect user notification preferences
  if (!req.bypassPreferenceCheck && !shouldSendEmailForCategory(req.emailType, req.preferences)) {
    return {
      sent: false,
      status: 'skipped',
      log: makeLog('skipped', {
        error_message: `Skipped: user disabled ${req.emailType} email notifications.`,
      }),
    };
  }

  // 2. Prevent duplicate scheduled/automated emails
  if (req.dedupeKey) {
    const compositeKey = `${req.userId}:${req.dedupeKey}`;
    const duplicateInLogs = (req.existingLogs || []).some(
      (l) => l.dedupe_key === req.dedupeKey && l.status === 'sent'
    );
    if (memorySentDedupe.has(compositeKey) || duplicateInLogs) {
      return {
        sent: false,
        status: 'skipped',
        log: makeLog('skipped', {
          error_message: `Duplicate prevented for dedupeKey "${req.dedupeKey}".`,
        }),
      };
    }
  }

  // 3. Per-user sliding window rate limiter
  if (!checkEmailRateLimit(req.userId || req.recipientEmail)) {
    return {
      sent: false,
      status: 'rate_limited',
      log: makeLog('rate_limited', {
        error_message: 'Email rate limit exceeded (max 10 emails/minute).',
      }),
    };
  }

  const apiKey = (req.apiKeyOverride ?? process.env.RESEND_API_KEY ?? '').trim();
  const cfg = getResendConfigStatus();

  if (!req.transportOverride && (!apiKey || apiKey.length < 8)) {
    return {
      sent: false,
      status: 'failed',
      log: makeLog('failed', {
        error_message: 'RESEND_API_KEY is not configured on the server.',
      }),
      domainWarning: cfg.domainWarning || undefined,
    };
  }

  try {
    const resendClient = req.transportOverride ? null : new Resend(apiKey);
    const payload = {
      from: cfg.fromEmail,
      to: [req.recipientEmail.trim()],
      subject: req.subject,
      html: req.html,
    };

    const { data, error } = req.transportOverride
      ? await req.transportOverride(payload)
      : await resendClient!.emails.send(payload);

    if (error) {
      const msg = sanitizeErrorMessage(error.message || error.name || 'Resend API rejected request');
      return {
        sent: false,
        status: 'failed',
        log: makeLog('failed', { error_message: msg }),
        domainWarning: cfg.domainWarning || undefined,
      };
    }

    if (req.dedupeKey) {
      memorySentDedupe.add(`${req.userId}:${req.dedupeKey}`);
    }

    return {
      sent: true,
      status: 'sent',
      log: makeLog('sent', { resend_message_id: data?.id || null }),
      domainWarning: cfg.domainWarning || undefined,
    };
  } catch (err) {
    const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err));
    return {
      sent: false,
      status: 'failed',
      log: makeLog('failed', { error_message: msg }),
      domainWarning: cfg.domainWarning || undefined,
    };
  }
}
