import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateGroundTruthFinancialAdvice } from '@/lib/ai/assistant';
import { evaluateNaturalLanguageIntent } from '@/lib/ai/intent';
import { executeWithAiFallback } from '@/lib/ai/service';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { generateSpendingForecast } from '@/lib/automation/forecasting';
import {
  Budget,
  Category,
  CategoryBudget,
  DashboardSummary,
  Profile,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
} from '@/lib/types/models';

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(1500),
  preferredProvider: z.enum(['auto', 'gemini', 'claude', 'openai', 'deterministic']).optional(),
  summary: z.record(z.string(), z.unknown()),
  profile: z.record(z.string(), z.unknown()).nullable().optional(),
  transactions: z.array(z.record(z.string(), z.unknown())).optional(),
  budget: z.record(z.string(), z.unknown()).nullable().optional(),
  categoryBudgets: z.array(z.record(z.string(), z.unknown())).optional(),
  categories: z.array(z.record(z.string(), z.unknown())).optional(),
  recurring: z.array(z.record(z.string(), z.unknown())).optional(),
  savingsGoals: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json();
    const parsed = ChatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid chat request payload', details: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const summary = body.summary as unknown as DashboardSummary;
    const profile = (body.profile as unknown as Profile | null) || null;
    const transactions = (body.transactions as unknown as Transaction[]) || [];
    const budget = (body.budget as unknown as Budget | null) || null;
    const categoryBudgets = (body.categoryBudgets as unknown as CategoryBudget[]) || [];
    const categories = (body.categories as unknown as Category[]) || [];
    const recurring = (body.recurring as unknown as RecurringTransaction[]) || [];
    const savingsGoals = (body.savingsGoals as unknown as SavingsGoal[]) || [];

    // 1. Evaluate Safety Guard, Intent Commands & Precision Queries First
    const intent = evaluateNaturalLanguageIntent(body.message, {
      userId: actor.userId,
      summary,
      profile,
      transactions,
      budget,
      categoryBudgets,
      categories,
      recurring,
      savingsGoals,
    });

    if (intent.safetyBlocked || intent.proposedAction || intent.handledDeterministically) {
      return NextResponse.json({
        message: intent.message,
        isAiGenerated: false,
        provider: 'deterministic',
        model: 'pennywise-intent-engine',
        safetyBlocked: Boolean(intent.safetyBlocked),
        proposedAction: intent.proposedAction || null,
        suggestedQuestions: intent.suggestedQuestions,
        usage: {
          id: `usage-${Date.now()}`,
          user_id: actor.userId,
          feature: 'chat',
          provider: 'deterministic',
          model: 'pennywise-intent-engine',
          input_tokens: Math.ceil(body.message.length / 4),
          output_tokens: Math.ceil(intent.message.length / 4),
          estimated_cost_inr: 0,
          latency_ms: 4,
          status: 'success',
          cached: false,
          created_at: new Date().toISOString(),
        },
      });
    }

    // 2. Open-ended Personalized Financial Coaching via Centralized AI Provider Service (with Fallback)
    const forecast = generateSpendingForecast(
      transactions,
      budget,
      categoryBudgets,
      recurring,
      savingsGoals
    );

    const prompt = `You are PennyWise Student AI, an empathetic, honest personal finance coach for Indian college students.
Strictly ground every number in the authenticated facts below. NEVER invent balances, transactions, or guarantees. Always mark forecasts as estimates.

Student Facts (INR ₹):
- Total Income MTD: ₹${summary.totalIncome}
- Total Expenses MTD: ₹${summary.totalExpenses}
- Monthly Budget: ₹${summary.totalBudget} (${summary.budgetUtilization}% utilized, ₹${summary.remainingBudget} remaining)
- Safe Daily Allowance: ₹${summary.dailyAllowance}/day (${summary.daysRemainingInMonth} days remaining)
- Savings in Goals: ₹${summary.currentSavings}
- Estimated Month-End Spend (Estimate): ₹${forecast.estimatedMonthEndSpend}
- Estimated Month-End Balance (Estimate): ₹${forecast.estimatedMonthEndBalance}
- Top Categories: ${JSON.stringify(summary.topCategories.slice(0, 5))}

Safety rules:
- Never suggest you can execute UPI payments, bank logins, or direct transfers.
- Clearly label predictions as estimates.

Question: "${body.message}"`;

    const aiRes = await executeWithAiFallback<string>({
      userId: actor.userId,
      feature: 'chat',
      prompt,
      preferredProvider: body.preferredProvider || 'auto',
      enableCache: true,
      deterministicFallback: () =>
        generateGroundTruthFinancialAdvice(body.message, summary, profile, transactions).message,
    });

    return NextResponse.json({
      message: aiRes.data,
      isAiGenerated: aiRes.isLlmGenerated,
      provider: aiRes.provider,
      model: aiRes.model,
      cached: aiRes.cached,
      suggestedQuestions: intent.suggestedQuestions,
      usage: aiRes.usage,
      fallbackErrors: aiRes.errors,
    });
  } catch (error) {
    console.error('AI chat endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to process financial assistant query' },
      { status: 500 }
    );
  }
}
