import { NextRequest, NextResponse } from 'next/server';
import { parseTransactionFromText } from '@/lib/ai/parser';

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    if (!text || typeof text !== 'string') {
      return NextResponse.json({ error: 'Text prompt is required' }, { status: 400 });
    }

    const parsed = parseTransactionFromText(text);
    if (!parsed) {
      return NextResponse.json(
        { error: 'Could not extract valid transaction amount. Please specify an amount like "Spent ₹150 on food today".' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      transaction: parsed,
    });
  } catch (error) {
    console.error('Parse transaction error:', error);
    return NextResponse.json(
      { error: 'Failed to parse natural language transaction' },
      { status: 500 }
    );
  }
}
