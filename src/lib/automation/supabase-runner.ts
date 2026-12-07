import { createServiceRoleClient } from '@/lib/supabase/auth-guard';
import {
  Budget,
  CategoryBudget,
  Notification,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
  UserPreferences,
} from '@/lib/types/models';
import { AutomationRule, AutomationRun, GeneratedReport } from '@/lib/types/automation';
import type { EmailCategory, EmailDeliveryLog } from '@/lib/types/integrations';
import { buildDefaultAutomationRules, runFinancialAutopilot } from './engine';
import { getCurrentMonthString } from '@/lib/utils/dates';
import { calculateDashboardSummary } from '@/lib/utils/calculations';
import { formatINR } from '@/lib/utils/currency';
import { sendPennyWiseEmail } from '@/lib/email/resend-service';
import {
  buildFinancialReportEmailTemplate,
  buildSmartNotificationEmailTemplate,
} from '@/lib/email/templates';

export interface CloudAutopilotSummary {
  configured: boolean;
  usersProcessed: number;
  recurringGenerated: number;
  notificationsSent: number;
  reportsGenerated: number;
  errors: string[];
}

/**
 * Executes the Financial Autopilot across all onboarded users in Supabase PostgreSQL
 * using the service-role client (strictly per user_id isolation).
 */
export async function runSupabaseCloudAutopilot(force = false): Promise<CloudAutopilotSummary> {
  const supabase = createServiceRoleClient();
  if (!supabase) {
    return {
      configured: false,
      usersProcessed: 0,
      recurringGenerated: 0,
      notificationsSent: 0,
      reportsGenerated: 0,
      errors: ['Supabase service role credentials not configured.'],
    };
  }

  const currentMonth = getCurrentMonthString();
  const { data: profiles, error: profError } = await supabase
    .from('profiles')
    .select('id, email, full_name');

  if (profError || !profiles) {
    return {
      configured: true,
      usersProcessed: 0,
      recurringGenerated: 0,
      notificationsSent: 0,
      reportsGenerated: 0,
      errors: [profError?.message || 'Unable to query profiles'],
    };
  }

  let usersProcessed = 0;
  let recurringGenerated = 0;
  let notificationsSent = 0;
  let reportsGenerated = 0;
  const errors: string[] = [];

  for (const prof of profiles) {
    const userId = prof.id as string;
    const userEmail = (prof as { email?: string | null }).email || '';
    const userFullName = (prof as { full_name?: string | null }).full_name || 'Student';
    try {
      const [txRes, bgtRes, recRes, goalRes, ruleRes, prefRes, notifRes, repRes, runRes, emailLogRes] =
        await Promise.all([
          supabase.from('transactions').select('*').eq('user_id', userId).order('date', { ascending: false }).limit(250),
          supabase.from('budgets').select('*').eq('user_id', userId).eq('month', currentMonth).maybeSingle(),
          supabase.from('recurring_transactions').select('*').eq('user_id', userId),
          supabase.from('savings_goals').select('*').eq('user_id', userId),
          supabase.from('automation_rules').select('*').eq('user_id', userId),
          supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
          supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
          supabase.from('generated_reports').select('*').eq('user_id', userId).limit(30),
          supabase.from('automation_runs').select('*').eq('user_id', userId).order('started_at', { ascending: false }).limit(10),
          supabase.from('email_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
        ]);

      const budget = (bgtRes.data as Budget | null) || null;
      let categoryBudgets: CategoryBudget[] = [];
      if (budget?.id) {
        const cbRes = await supabase
          .from('category_budgets')
          .select('*')
          .eq('user_id', userId)
          .eq('budget_id', budget.id);
        categoryBudgets = (cbRes.data as CategoryBudget[]) || [];
      }

      const rules =
        ruleRes.data && ruleRes.data.length > 0
          ? (ruleRes.data as AutomationRule[])
          : buildDefaultAutomationRules(userId);

      const prefs: UserPreferences = (prefRes.data as UserPreferences | null) || {
        id: 'default',
        user_id: userId,
        theme: 'system',
        currency: 'INR',
        date_format: 'DD/MM/YYYY',
        email_notifications: true,
        push_notifications: true,
        budget_alerts_enabled: true,
        daily_spending_reminder: true,
        weekly_summary: true,
        monthly_summary: true,
      };

      const {
        result,
        updatedBudget,
        updatedRecurring,
        newNotifications,
        generatedReports,
      } = runFinancialAutopilot({
        userId,
        transactions: (txRes.data as Transaction[]) || [],
        budget,
        categoryBudgets,
        recurring: (recRes.data as RecurringTransaction[]) || [],
        savingsGoals: (goalRes.data as SavingsGoal[]) || [],
        rules,
        preferences: prefs,
        existingNotifications: (notifRes.data as Notification[]) || [],
        existingReports: (repRes.data as GeneratedReport[]) || [],
        existingRuns: (runRes.data as AutomationRun[]) || [],
        runType: 'scheduled',
        force,
      });

      if (result.run.status !== 'skipped') {
        if (result.generatedTransactions.length > 0) {
          await supabase.from('transactions').insert(
            result.generatedTransactions.map((t) => ({
              user_id: userId,
              type: t.type,
              amount: t.amount,
              category_id: t.category_id || null,
              category_name: t.category_name,
              category_icon: t.category_icon,
              category_color: t.category_color,
              date: t.date,
              payment_method: t.payment_method,
              description: t.description,
              merchant: t.merchant,
              is_recurring: true,
              recurring_id: t.recurring_id,
            }))
          );
          recurringGenerated += result.generatedTransactions.length;
        }

        for (const rec of updatedRecurring) {
          await supabase
            .from('recurring_transactions')
            .update({
              next_due_date: rec.next_due_date,
              last_processed_date: rec.last_processed_date,
              status: rec.status,
              updated_at: new Date().toISOString(),
            })
            .eq('id', rec.id)
            .eq('user_id', userId);
        }

        if (updatedBudget?.id) {
          await supabase
            .from('budgets')
            .update({
              alert_50_sent: updatedBudget.alert_50_sent,
              alert_75_sent: updatedBudget.alert_75_sent,
              alert_90_sent: updatedBudget.alert_90_sent,
              alert_100_sent: updatedBudget.alert_100_sent,
              updated_at: new Date().toISOString(),
            })
            .eq('id', updatedBudget.id)
            .eq('user_id', userId);
        }

        if (newNotifications.length > 0) {
          await supabase.from('notifications').upsert(
            newNotifications.map((n) => ({
              user_id: userId,
              title: n.title,
              message: n.message,
              type: n.type,
              is_read: false,
              link: n.link || null,
              dedupe_key: n.dedupe_key || null,
            })),
            { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
          );
          notificationsSent += newNotifications.length;
        }

        if (generatedReports.length > 0) {
          await supabase.from('generated_reports').upsert(
            generatedReports.map((r) => ({
              user_id: userId,
              report_type: r.report_type,
              period_key: r.period_key,
              title: r.title,
              summary: r.summary,
            })),
            { onConflict: 'user_id,report_type,period_key', ignoreDuplicates: true }
          );
          reportsGenerated += generatedReports.length;
        }

        // Send deduplicated smart alert & report emails via Resend
        if (userEmail && prefs.email_notifications) {
          const existingEmailLogs = ((emailLogRes.data || []) as EmailDeliveryLog[]);
          const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

          for (const notif of newNotifications.slice(0, 2)) {
            let alertType:
              | Extract<EmailCategory, 'budget_alert' | 'budget_exceeded' | 'recurring_reminder' | 'savings_milestone'>
              | null = null;
            if (notif.type === 'budget_warning' || notif.type === 'anomaly') {
              alertType =
                notif.title.toLowerCase().includes('exceeded') || notif.message.includes('100%')
                  ? 'budget_exceeded'
                  : 'budget_alert';
            } else if (notif.type === 'recurring') {
              alertType = 'recurring_reminder';
            } else if (notif.type === 'achievement') {
              alertType = 'savings_milestone';
            }
            if (!alertType) continue;

            const dKey = notif.dedupe_key ? `email-${notif.dedupe_key}` : undefined;
            const tpl = buildSmartNotificationEmailTemplate({
              name: userFullName,
              alertType,
              title: notif.title,
              message: notif.message,
              ctaPath: alertType === 'recurring_reminder' ? '/recurring' : '/budgets',
              appUrl,
            });
            const emailRes = await sendPennyWiseEmail({
              userId,
              recipientEmail: userEmail,
              emailType: alertType,
              subject: tpl.subject,
              html: tpl.html,
              dedupeKey: dKey,
              preferences: prefs,
              existingLogs: existingEmailLogs,
            });
            await supabase.from('email_logs').insert({
              user_id: userId,
              recipient_email: emailRes.log.recipient_email,
              email_type: emailRes.log.email_type,
              subject: emailRes.log.subject,
              dedupe_key: emailRes.log.dedupe_key || null,
              resend_message_id: emailRes.log.resend_message_id || null,
              status: emailRes.log.status,
              error_message: emailRes.log.error_message || null,
            });
          }

          if (generatedReports.length > 0) {
            const rep = generatedReports[0];
            const reportType =
              rep.report_type === 'monthly_health'
                ? 'monthly_report'
                : rep.report_type === 'savings_progress'
                ? 'savings_progress'
                : rep.report_type === 'budget_performance'
                ? 'budget_performance'
                : 'weekly_report';
            const repSummary = calculateDashboardSummary(
              (txRes.data || []) as Transaction[],
              updatedBudget || budget,
              (goalRes.data || []) as SavingsGoal[],
              updatedRecurring,
              currentMonth
            );
            const tpl = buildFinancialReportEmailTemplate({
              name: userFullName,
              reportType,
              periodLabel: rep.period_key,
              totalIncomeFormatted: formatINR(rep.summary.totalIncome),
              totalExpensesFormatted: formatINR(rep.summary.totalExpenses),
              remainingBudgetFormatted: formatINR(repSummary.remainingBudget),
              budgetUtilization: rep.summary.budgetUtilization,
              savingsFormatted: formatINR(repSummary.currentSavings),
              topCategory: rep.summary.topCategory || 'Food & Canteen',
              highlights: rep.summary.highlights.slice(0, 3),
              appUrl,
            });
            const emailRes = await sendPennyWiseEmail({
              userId,
              recipientEmail: userEmail,
              emailType: reportType,
              subject: tpl.subject,
              html: tpl.html,
              dedupeKey: `email-report-${rep.id}`,
              preferences: prefs,
              existingLogs: existingEmailLogs,
            });
            await supabase.from('email_logs').insert({
              user_id: userId,
              recipient_email: emailRes.log.recipient_email,
              email_type: emailRes.log.email_type,
              subject: emailRes.log.subject,
              dedupe_key: emailRes.log.dedupe_key || null,
              resend_message_id: emailRes.log.resend_message_id || null,
              status: emailRes.log.status,
              error_message: emailRes.log.error_message || null,
            });
          }
        }

        if (result.auditLogsAdded.length > 0) {
          await supabase.from('ai_audit_logs').insert(
            result.auditLogsAdded.map((a) => ({
              user_id: userId,
              actor: a.actor,
              action: a.action,
              resource_type: a.resource_type,
              resource_id: a.resource_id || null,
              details: a.details,
              authorized: a.authorized,
            }))
          );
        }

        await supabase.from('automation_runs').upsert(
          {
            user_id: userId,
            job_name: result.run.job_name,
            run_type: result.run.run_type,
            idempotency_key: result.run.idempotency_key,
            status: result.run.status,
            summary: result.run.summary,
            metrics: result.run.metrics,
            started_at: result.run.started_at,
            completed_at: result.run.completed_at,
          },
          { onConflict: 'user_id,idempotency_key', ignoreDuplicates: true }
        );
      }

      usersProcessed++;
    } catch (userErr) {
      errors.push(`${userId}: ${userErr instanceof Error ? userErr.message : String(userErr)}`);
    }
  }

  return {
    configured: true,
    usersProcessed,
    recurringGenerated,
    notificationsSent,
    reportsGenerated,
    errors,
  };
}
