import { NextRequest, NextResponse } from 'next/server';
import { format } from 'date-fns';
import { RecurringTransaction } from '@/lib/types/models';
import { processDueRecurringItems } from '@/lib/automation/engine';
import { resolveAuthorizedActor } from '@/lib/supabase/auth-guard';

export async function POST(req: NextRequest) {
  try {
    const actor = await resolveAuthorizedActor(req);
    if (!actor.authorized) {
      return NextResponse.json({ error: actor.error || 'Unauthorized recurring execution' }, { status: 401 });
    }

    const { recurringItems } = (await req.json()) as { recurringItems: RecurringTransaction[] };
    if (!recurringItems || !Array.isArray(recurringItems)) {
      return NextResponse.json({ error: 'recurringItems array is required' }, { status: 400 });
    }

    // Scope strictly to authorized actor in Supabase mode
    const scopedItems = actor.isCron
      ? recurringItems
      : recurringItems.filter((item) => !item.user_id || item.user_id === actor.userId || actor.mode === 'local_demo');

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const { generatedTransactions, updatedRecurring } = processDueRecurringItems(scopedItems, todayStr);

    return NextResponse.json({
      success: true,
      processedCount: generatedTransactions.length,
      generatedTransactions,
      updatedRecurring,
    });
  } catch (error) {
    console.error('Error processing recurring payments:', error);
    return NextResponse.json({ error: 'Failed to process recurring transactions' }, { status: 500 });
  }
}
