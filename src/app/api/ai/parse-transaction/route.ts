import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseTransactionFromText } from '@/lib/ai/parser';
import { executeWithAiFallback, getProviderCapabilities } from '@/lib/ai/service';
import { runExpensePipeline, type RawExpenseInput } from '@/lib/automation/expense-pipeline';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { Budget, Category, CategoryBudget, Transaction } from '@/lib/types/models';

const ParseRequestSchema = z.object({
  text: z.string().min(1).max(500),
  transactions: z.array(z.record(z.string(), z.unknown())).optional(),
  budget: z.record(z.string(), z.unknown()).nullable().optional(),
  categoryBudgets: z.array(z.record(z.string(), z.unknown())).optional(),
  categories: z.array(z.record(z.string(), z.unknown())).optional(),
});

const LlmParsedSchema = z.object({
  amount: z.number().positive(),
  type: z.enum(['expense', 'income']),
  category_name: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  payment_method: z.enum(['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking', 'Other']).optional(),
  merchant: z.string().optional(),
  description: z.string(),
  confidence: z.number().min(0).max(1),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    const raw = await req.json();
    const valid = ParseRequestSchema.safeParse(raw);
    if (!valid.success) {
      return NextResponse.json({ error: 'Text prompt is required' }, { status: 400 });
    }

    const { text } = valid.data;
    const existingTransactions = (valid.data.transactions as unknown as Transaction[]) || [];
    const budget = (valid.data.budget as unknown as Budget | null) || null;
    const categoryBudgets = (valid.data.categoryBudgets as unknown as CategoryBudget[]) || [];
    const categories = (valid.data.categories as unknown as Category[]) || [];

    const localParsed = parseTransactionFromText(text);
    const caps = getProviderCapabilities();

    let rawCandidate: RawExpenseInput | null = localParsed
      ? {
          type: localParsed.type,
          amount: localParsed.amount,
          category_name: localParsed.category_name,
          date: localParsed.date,
          payment_method: localParsed.payment_method,
          merchant: localParsed.merchant,
          description: localParsed.description,
          confidence: localParsed.confidence,
          providerUsed: 'deterministic',
        }
      : null;

    let usageLog = null;

    // If deterministic regex didn't catch an ambiguous phrasing or external LLM is available & category fell back to Other Expenses:
    if ((!rawCandidate || rawCandidate.category_name === 'Other Expenses') && (caps.gemini || caps.claude || caps.openai)) {
      const today = new Date().toISOString().slice(0, 10);
      const llmRes = await executeWithAiFallback({
        userId: actor.userId,
        feature: 'parse_expense',
        schema: LlmParsedSchema,
        prompt: `Extract structured expense/income JSON from this Indian student note (today is ${today}). Return strict JSON matching:
{"amount": number, "type": "expense"|"income", "category_name": string, "date": "YYYY-MM-DD", "payment_method": "UPI"|"Cash"|"Debit Card"|"Credit Card"|"Net Banking"|"Other", "merchant": string, "description": string, "confidence": number}
Text: "${text}"`,
        deterministicFallback: () => ({
          amount: rawCandidate?.amount || 0,
          type: rawCandidate?.type || 'expense',
          category_name: rawCandidate?.category_name || 'Other Expenses',
          date: rawCandidate?.date || today,
          payment_method: rawCandidate?.payment_method || 'UPI',
          merchant: rawCandidate?.merchant,
          description: rawCandidate?.description || text,
          confidence: rawCandidate?.confidence || 0.4,
        }),
      });

      usageLog = llmRes.usage;
      if (llmRes.data.amount > 0) {
        rawCandidate = {
          ...llmRes.data,
          providerUsed: llmRes.provider,
        };
      }
    }

    if (!rawCandidate || rawCandidate.amount <= 0) {
      return NextResponse.json(
        {
          error: 'Could not extract a valid INR amount. Example: "Spent ₹150 on canteen lunch today".',
        },
        { status: 422 }
      );
    }

    const pipeline = runExpensePipeline(rawCandidate, {
      existingTransactions,
      budget,
      categoryBudgets,
      categories,
    });

    return NextResponse.json({
      success: true,
      transaction: pipeline,
      usage: usageLog,
    });
  } catch (error) {
    console.error('Parse transaction error:', error);
    return NextResponse.json(
      { error: 'Failed to parse natural language transaction' },
      { status: 500 }
    );
  }
}
