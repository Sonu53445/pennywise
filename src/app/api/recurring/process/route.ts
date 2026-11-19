import { NextRequest, NextResponse } from 'next/server';
import { addDays, addWeeks, addMonths, addYears, format, parseISO } from 'date-fns';
import { RecurringTransaction, Transaction } from '@/lib/types/models';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const secret = process.env.CRON_SECRET || 'dev_local_cron_secret';

    if (authHeader && authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized recurring execution' }, { status: 401 });
    }

    const { recurringItems } = await req.json() as { recurringItems: RecurringTransaction[] };
    if (!recurringItems || !Array.isArray(recurringItems)) {
      return NextResponse.json({ error: 'recurringItems array is required' }, { status: 400 });
    }

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const generatedTransactions: Partial<Transaction>[] = [];
    const updatedRecurring: RecurringTransaction[] = [];

    for (const item of recurringItems) {
      if (item.status !== 'active') continue;

      // Check if item is due today or in the past and hasn't been processed today
      if (item.next_due_date <= todayStr && item.last_processed_date !== todayStr) {
        // Generate new transaction
        const newTx: Partial<Transaction> = {
          user_id: item.user_id,
          type: item.type,
          amount: item.amount,
          category_id: item.category_id,
          category_name: item.category_name || 'Recurring Payment',
          date: item.next_due_date,
          payment_method: item.payment_method,
          description: `Auto-generated recurring: ${item.title}`,
          is_recurring: true,
          recurring_id: item.id,
        };
        generatedTransactions.push(newTx);

        // Compute next due date
        const currentDue = parseISO(item.next_due_date);
        let nextDue: Date;
        switch (item.frequency) {
          case 'daily':
            nextDue = addDays(currentDue, 1);
            break;
          case 'weekly':
            nextDue = addWeeks(currentDue, 1);
            break;
          case 'monthly':
            nextDue = addMonths(currentDue, 1);
            break;
          case 'yearly':
            nextDue = addYears(currentDue, 1);
            break;
          default:
            nextDue = addMonths(currentDue, 1);
        }

        const nextDueStr = format(nextDue, 'yyyy-MM-dd');
        const isCompleted = item.end_date && nextDueStr > item.end_date;

        updatedRecurring.push({
          ...item,
          next_due_date: nextDueStr,
          last_processed_date: todayStr,
          status: isCompleted ? 'completed' : 'active',
        });
      }
    }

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
