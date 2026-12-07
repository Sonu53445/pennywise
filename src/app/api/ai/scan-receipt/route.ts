import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { executeWithAiFallback, getProviderCapabilities } from '@/lib/ai/service';
import { runExpensePipeline } from '@/lib/automation/expense-pipeline';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';
import { Budget, CategoryBudget, Transaction } from '@/lib/types/models';

const VisionReceiptSchema = z.object({
  merchant: z.string().min(1),
  amount: z.number().nonnegative(),
  date: z.string().nullable().optional(),
  category: z.string(),
  payment_method: z.enum(['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking', 'Other']).optional(),
  confidence: z.number().min(0).max(1),
  items: z.array(z.string()).optional(),
  summary: z.string().optional(),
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

    if (!file) {
      return NextResponse.json({ error: 'No receipt file uploaded' }, { status: 400 });
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file format. Please upload JPG, PNG, WEBP, or PDF.' },
        { status: 400 }
      );
    }

    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size exceeds 8MB limit. Please upload a smaller file.' },
        { status: 400 }
      );
    }

    let existingTransactions: Transaction[] = [];
    let budget: Budget | null = null;
    let categoryBudgets: CategoryBudget[] = [];
    try {
      if (txRaw) existingTransactions = JSON.parse(txRaw);
      if (budgetRaw) budget = JSON.parse(budgetRaw);
      if (cbRaw) categoryBudgets = JSON.parse(cbRaw);
    } catch {
      // Ignore optional context parse errors safely
    }

    const caps = getProviderCapabilities();
    const hasVisionProvider = caps.gemini || caps.claude || caps.openai;

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    if (hasVisionProvider && file.type.startsWith('image/')) {
      const res = await executeWithAiFallback({
        userId: actor.userId,
        feature: 'scan_receipt',
        timeoutMs: 20_000,
        image: { mimeType: file.type, base64: base64Data },
        schema: VisionReceiptSchema,
        prompt: `You are an honest receipt OCR extraction engine for a student expense tracker in India.
Inspect this image carefully and return ONLY valid JSON:
{
  "merchant": "exact merchant or store name (or 'Unreadable Merchant')",
  "amount": numeric total paid in INR (0 if completely unreadable, NEVER guess randomly),
  "date": "YYYY-MM-DD" or null if unreadable,
  "category": "Food & Canteen" | "Transport & Metro" | "Books & Stationery" | "Hostel & PG Rent" | "Mobile Recharge & WiFi" | "Shopping & Outfits" | "Entertainment & Outings" | "Healthcare & Fitness" | "Utility & Electricity" | "Subscriptions (OTT / Apps)" | "Other Expenses",
  "payment_method": "UPI" | "Cash" | "Debit Card" | "Credit Card" | "Net Banking" | "Other",
  "confidence": number 0..1,
  "items": ["item 1"],
  "summary": "Brief 1-line summary"
}`,
        deterministicFallback: () => ({
          merchant: '',
          amount: 0,
          date: null,
          category: 'Other Expenses',
          confidence: 0,
          items: [],
          summary: 'Vision extraction failed; manual verification required.',
        }),
      });

      if (res.isLlmGenerated && res.data.amount > 0) {
        const pipeline = runExpensePipeline(
          {
            type: 'expense',
            amount: res.data.amount,
            date: res.data.date || undefined,
            merchant: res.data.merchant,
            category_name: res.data.category,
            payment_method: res.data.payment_method,
            description: res.data.summary,
            confidence: res.data.confidence,
            providerUsed: res.provider,
          },
          { existingTransactions, budget, categoryBudgets }
        );

        return NextResponse.json({
          success: true,
          extractionStatus: 'extracted',
          data: {
            merchant: pipeline.merchant || res.data.merchant,
            amount: pipeline.amount,
            date: pipeline.date,
            category: pipeline.category_name,
            payment_method: pipeline.payment_method,
            confidence: pipeline.confidence,
            items: res.data.items || [],
            summary: pipeline.description,
          },
          pipeline,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type,
          provider: res.provider,
          usage: res.usage,
        });
      }
    }

    // Honest non-fabricated response when no vision LLM key is set or PDF requires manual review
    const setupMessage = !hasVisionProvider
      ? 'Automatic AI receipt OCR is waiting for a server AI key (GEMINI_API_KEY, CLAUDE_API_KEY, or OPENAI_API_KEY). Enter the receipt amount & merchant below — PennyWise will still check duplicates and calculate budget impact.'
      : file.type === 'application/pdf'
      ? 'PDF receipt attached safely. Please verify or enter the total amount and merchant below before saving.'
      : 'Could not confidently read all fields from this image. Please enter or verify details below before saving.';

    return NextResponse.json({
      success: true,
      extractionStatus: hasVisionProvider ? 'manual_review' : 'needs_setup',
      message: setupMessage,
      data: {
        merchant: '',
        amount: null,
        date: new Date().toISOString().slice(0, 10),
        category: 'Other Expenses',
        payment_method: 'UPI',
        confidence: 0,
        items: [],
        summary: `Receipt attached: ${file.name}`,
      },
      uncertainFields: ['merchant', 'amount', 'category'],
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type,
      provider: 'manual-verification',
    });
  } catch (error) {
    console.error('Receipt scanner error:', error);
    return NextResponse.json(
      { error: 'Failed to process receipt upload' },
      { status: 500 }
    );
  }
}
