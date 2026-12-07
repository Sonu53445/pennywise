import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseAndEnrichCsv } from '@/lib/automation/csv-import';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { Budget, Category, CategoryBudget, Transaction } from '@/lib/types/models';

const CsvBatchSchema = z.object({
  csvContent: z.string().min(5).max(500_000),
  transactions: z.array(z.record(z.string(), z.unknown())).optional(),
  budget: z.record(z.string(), z.unknown()).nullable().optional(),
  categoryBudgets: z.array(z.record(z.string(), z.unknown())).optional(),
  categories: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    const raw = await req.json();
    const parsed = CsvBatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid CSV text content is required' },
        { status: 400 }
      );
    }

    const rows = parseAndEnrichCsv(parsed.data.csvContent, {
      existingTransactions: (parsed.data.transactions as unknown as Transaction[]) || [],
      budget: (parsed.data.budget as unknown as Budget | null) || null,
      categoryBudgets: (parsed.data.categoryBudgets as unknown as CategoryBudget[]) || [],
      categories: (parsed.data.categories as unknown as Category[]) || [],
    });

    const duplicateCount = rows.filter((r) => r.duplicateCheck.isDuplicate).length;
    const totalExpense = rows
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + r.amount, 0);
    const totalIncome = rows
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + r.amount, 0);

    return NextResponse.json({
      success: true,
      rowCount: rows.length,
      duplicateCount,
      totalExpense,
      totalIncome,
      rows,
    });
  } catch (error) {
    console.error('CSV batch enrichment error:', error);
    return NextResponse.json(
      { error: 'Failed to process CSV batch' },
      { status: 500 }
    );
  }
}
