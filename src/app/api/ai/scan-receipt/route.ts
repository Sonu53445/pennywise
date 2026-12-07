import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { executeWithAiFallback, getProviderCapabilities } from '@/lib/ai/service';
import { runExpensePipeline } from '@/lib/automation/expense-pipeline';
import { extractReceiptWithOcrSpace } from '@/lib/ocr/ocr-space';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import type { Budget, Category, CategoryBudget, Transaction } from '@/lib/types/models';

const AiCategoryRefineSchema = z.object({
  category: z.string(),
  merchant: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const txRaw = formData.get('transactions') as string | null;
    const budgetRaw = formData.get('budget') as string | null;
    const cbRaw = formData.get('categoryBudgets') as string | null;
    const catsRaw = formData.get('categories') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No receipt file uploaded' }, { status: 400 });
    }

    let existingTransactions: Transaction[] = [];
    let budget: Budget | null = null;
    let categoryBudgets: CategoryBudget[] = [];
    let categories: Category[] = [];
    try {
      if (txRaw) existingTransactions = JSON.parse(txRaw);
      if (budgetRaw) budget = JSON.parse(budgetRaw);
      if (cbRaw) categoryBudgets = JSON.parse(cbRaw);
      if (catsRaw) categories = JSON.parse(catsRaw);
    } catch {
      // Ignore invalid optional JSON metadata
    }

    const arrayBuffer = await file.arrayBuffer();
    let buffer: Uint8Array | null = new Uint8Array(arrayBuffer);

    const ocrResult = await extractReceiptWithOcrSpace({
      userId: actor.userId,
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    // Clear reference immediately to ensure temporary file bytes are not retained
    buffer = null;

    // Optional Step 7: Use AI classifier ONLY on sanitized merchant + item labels if deterministic category is generic
    let refinedCategory = ocrResult.parsed.category;
    let refinedMerchant = ocrResult.parsed.merchant;
    let aiUsage = null;
    const aiCaps = getProviderCapabilities();

    if (
      ocrResult.success &&
      ocrResult.parsed.category === 'Other Expenses' &&
      (aiCaps.gemini || aiCaps.claude || aiCaps.openai) &&
      (ocrResult.parsed.merchant || ocrResult.parsed.items.length > 0)
    ) {
      const catAi = await executeWithAiFallback({
        userId: actor.userId,
        feature: 'scan_receipt',
        schema: AiCategoryRefineSchema,
        prompt: `Classify this Indian student expense into one category from: Food & Canteen, Transport & Metro, Books & Stationery, College Fees, Hostel & PG Rent, Mobile Recharge & WiFi, Shopping & Outfits, Entertainment & Outings, Healthcare & Fitness, Utility & Electricity, Subscriptions (OTT / Apps), Other Expenses.
Merchant: "${ocrResult.parsed.merchant}"
Items: ${JSON.stringify(ocrResult.parsed.items.slice(0, 6))}
Return strict JSON {"category": "...", "merchant": "..."}.`,
        deterministicFallback: () => ({
          category: ocrResult.parsed.category,
          merchant: ocrResult.parsed.merchant,
        }),
      });
      aiUsage = catAi.usage;
      if (catAi.isLlmGenerated && catAi.data.category) {
        refinedCategory = catAi.data.category;
      }
      if (catAi.data.merchant && !refinedMerchant) {
        refinedMerchant = catAi.data.merchant;
      }
    }

    // Run duplicate & budget impact pipeline if amount was found
    const pipeline =
      ocrResult.parsed.amount && ocrResult.parsed.amount > 0
        ? runExpensePipeline(
            {
              type: 'expense',
              amount: ocrResult.parsed.amount,
              date: ocrResult.parsed.date || undefined,
              merchant: refinedMerchant || undefined,
              category_name: refinedCategory,
              payment_method: ocrResult.parsed.payment_method || undefined,
              confidence: ocrResult.parsed.confidence ?? undefined,
              providerUsed: 'deterministic',
            },
            { existingTransactions, budget, categoryBudgets, categories }
          )
        : null;

    // Log privacy-safe OCR telemetry metadata in Supabase if configured
    if (isSupabaseConfigured() && actor.mode === 'supabase') {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        await supabase.from('ocr_scan_logs').insert({
          user_id: actor.userId,
          file_name: ocrResult.telemetryLog.file_name,
          mime_type: ocrResult.telemetryLog.mime_type,
          file_size: ocrResult.telemetryLog.file_size,
          provider: ocrResult.telemetryLog.provider,
          ocr_engine: ocrResult.telemetryLog.ocr_engine,
          status: ocrResult.telemetryLog.status,
          confidence: ocrResult.telemetryLog.confidence,
          error_message: ocrResult.telemetryLog.error_message || null,
          temp_purged: true,
        });
      }
    }

    const responseStatus =
      ocrResult.status === 'invalid_file'
        ? 400
        : ocrResult.status === 'quota_exceeded'
        ? 429
        : 200;

    return NextResponse.json(
      {
        success: ocrResult.success,
        extractionStatus: ocrResult.status,
        message: ocrResult.errorMessage || ocrResult.parsed.warnings[0] || undefined,
        data: {
          merchant: refinedMerchant,
          amount: ocrResult.parsed.amount,
          date: ocrResult.parsed.date,
          currency: ocrResult.parsed.currency,
          category: pipeline?.category_name || refinedCategory,
          items: ocrResult.parsed.items,
          payment_method: ocrResult.parsed.payment_method || 'UPI',
          confidence: ocrResult.parsed.confidence,
          candidateAmounts: ocrResult.parsed.candidateAmounts,
          uncertainFields: ocrResult.parsed.uncertainFields,
          warnings: ocrResult.parsed.warnings,
        },
        pipeline,
        telemetryLog: ocrResult.telemetryLog,
        tempPurged: ocrResult.tempPurged,
        provider: 'OCR.space Engine 2',
        usage: aiUsage,
      },
      { status: responseStatus }
    );
  } catch (error) {
    console.error('Receipt scanner error:', error);
    return NextResponse.json(
      { error: 'Failed to process receipt upload' },
      { status: 500 }
    );
  }
}
