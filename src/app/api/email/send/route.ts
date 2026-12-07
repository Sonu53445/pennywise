import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { sendPennyWiseEmail } from '@/lib/email/resend-service';
import {
  buildAccountEmailTemplate,
  buildFinancialReportEmailTemplate,
  buildSmartNotificationEmailTemplate,
  buildWelcomeEmailTemplate,
} from '@/lib/email/templates';
import { formatINR } from '@/lib/utils/currency';
import type { EmailDeliveryLog } from '@/lib/types/integrations';

const SendEmailSchema = z.object({
  recipientEmail: z.string().email(),
  recipientName: z.string().optional(),
  emailType: z.enum([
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
    'verification',
  ]),
  dedupeKey: z.string().optional(),
  bypassPreferenceCheck: z.boolean().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  existingLogs: z.array(z.record(z.string(), z.unknown())).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    const raw = await req.json();
    const parsed = SendEmailSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid email payload' },
        { status: 400 }
      );
    }

    const { recipientEmail, recipientName, emailType, dedupeKey, preferences, existingLogs, data } =
      parsed.data;

    // Require authentication for non-welcome/verification automated notifications when Supabase Auth is active
    if (!actor.authorized && emailType !== 'welcome' && emailType !== 'verification') {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    const userId = actor.userId || 'student-demo-user';
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const name = recipientName || 'Sonu';
    const d = (data || {}) as Record<string, unknown>;

    let template: { subject: string; html: string };

    if (emailType === 'welcome') {
      template = buildWelcomeEmailTemplate({ name, appUrl });
    } else if (
      emailType === 'weekly_report' ||
      emailType === 'monthly_report' ||
      emailType === 'savings_progress' ||
      emailType === 'budget_performance'
    ) {
      template = buildFinancialReportEmailTemplate({
        name,
        reportType: emailType,
        periodLabel: String(d.periodLabel || 'Current Period'),
        totalIncomeFormatted: formatINR(Number(d.totalIncome || 0)),
        totalExpensesFormatted: formatINR(Number(d.totalExpenses || 0)),
        remainingBudgetFormatted: formatINR(Number(d.remainingBudget || 0)),
        budgetUtilization: Number(d.budgetUtilization || 0),
        savingsFormatted: formatINR(Number(d.currentSavings || 0)),
        topCategory: String(d.topCategory || 'Food & Canteen'),
        highlights: Array.isArray(d.highlights) ? d.highlights.map(String) : [],
        appUrl,
      });
    } else if (emailType === 'security_alert' || emailType === 'verification') {
      template = buildAccountEmailTemplate({
        name,
        accountType: emailType,
        title: String(d.title || (emailType === 'verification' ? 'Verify your email' : 'Account security notice')),
        detail: String(
          d.detail ||
            'Your PennyWise Student account settings were accessed cleanly. No unauthorized changes occurred.'
        ),
        actionUrl: d.actionUrl ? String(d.actionUrl) : undefined,
        appUrl,
      });
    } else {
      template = buildSmartNotificationEmailTemplate({
        name,
        alertType: emailType,
        title: String(d.title || 'PennyWise Smart Budget Notification'),
        message: String(d.message || 'Check your PennyWise budget and upcoming payments.'),
        metricLabel: d.metricLabel ? String(d.metricLabel) : undefined,
        metricValue: d.metricValue ? String(d.metricValue) : undefined,
        ctaPath: d.ctaPath ? String(d.ctaPath) : '/budgets',
        appUrl,
      });
    }

    const result = await sendPennyWiseEmail({
      userId,
      recipientEmail,
      emailType,
      subject: template.subject,
      html: template.html,
      dedupeKey,
      preferences: preferences as Record<string, never> | undefined,
      existingLogs: existingLogs as unknown as EmailDeliveryLog[] | undefined,
      bypassPreferenceCheck: Boolean(parsed.data.bypassPreferenceCheck),
    });

    // Record status to Supabase email_logs when authenticated session is configured
    if (isSupabaseConfigured() && actor.mode === 'supabase') {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        await supabase.from('email_logs').insert({
          user_id: userId,
          recipient_email: result.log.recipient_email,
          email_type: result.log.email_type,
          subject: result.log.subject,
          dedupe_key: result.log.dedupe_key || null,
          resend_message_id: result.log.resend_message_id || null,
          status: result.log.status,
          error_message: result.log.error_message || null,
        });
      }
    }

    const httpStatus =
      result.status === 'rate_limited'
        ? 429
        : result.status === 'failed'
        ? 502
        : 200;

    return NextResponse.json(result, { status: httpStatus });
  } catch (error) {
    console.error('Resend send route error:', error);
    return NextResponse.json(
      { error: 'Failed to process email dispatch request' },
      { status: 500 }
    );
  }
}
