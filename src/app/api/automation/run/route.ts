import { NextRequest, NextResponse } from 'next/server';
import { runFinancialAutopilot } from '@/lib/automation/engine';
import { runSupabaseCloudAutopilot } from '@/lib/automation/supabase-runner';
import { isValidCronAuth, resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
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

export async function POST(req: NextRequest) {
  try {
    const isCron = isValidCronAuth(req);
    const actor = await resolveAuthorizedActor(req);

    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    // If triggered by cron without client payload, execute across Supabase database users
    if (isCron && !Array.isArray(body.transactions)) {
      const cloudResult = await runSupabaseCloudAutopilot(Boolean(body.force));
      return NextResponse.json({
        success: true,
        mode: 'supabase_cloud_cron',
        ...cloudResult,
      });
    }

    // Otherwise run autopilot cleanly on authenticated payload
    const output = runFinancialAutopilot({
      userId: actor.userId,
      transactions: (body.transactions as Transaction[]) || [],
      budget: (body.budget as Budget | null) || null,
      categoryBudgets: (body.categoryBudgets as CategoryBudget[]) || [],
      recurring: (body.recurring as RecurringTransaction[]) || [],
      savingsGoals: (body.savingsGoals as SavingsGoal[]) || [],
      rules: (body.rules as AutomationRule[]) || [],
      preferences: (body.preferences as UserPreferences) || {
        id: 'pref-1',
        user_id: actor.userId,
        theme: 'system',
        currency: 'INR',
        date_format: 'DD/MM/YYYY',
        email_notifications: true,
        push_notifications: true,
        budget_alerts_enabled: true,
        daily_spending_reminder: true,
        weekly_summary: true,
        monthly_summary: true,
      },
      existingNotifications: (body.existingNotifications as Notification[]) || [],
      existingReports: (body.existingReports as GeneratedReport[]) || [],
      existingRuns: (body.existingRuns as AutomationRun[]) || [],
      runType: isCron ? 'scheduled' : 'manual',
      force: Boolean(body.force),
    });

    return NextResponse.json({
      success: true,
      mode: 'stateless_engine',
      ...output,
    });
  } catch (error) {
    console.error('Automation run endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to execute automation pipeline' },
      { status: 500 }
    );
  }
}
