import { parse, isValid, format } from 'date-fns';
import type { Budget, Category, CategoryBudget, PaymentMethod, Transaction, TransactionType } from '@/lib/types/models';
import type { ExpensePipelineResult } from '@/lib/types/automation';
import { runExpensePipeline } from './expense-pipeline';
import { getTodayDateString } from '@/lib/utils/dates';

export interface ParsedCsvRow extends ExpensePipelineResult {
  rowIndex: number;
  rawLine: string;
  selected: boolean;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result.map((s) => s.replace(/^"|"$/g, '').trim());
}

function normalizeCsvDate(rawDate: string): string {
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const formats = ['dd/MM/yyyy', 'dd-MM-yyyy', 'MM/dd/yyyy', 'yyyy/MM/dd', 'dd MMM yyyy'];
  for (const fmt of formats) {
    const parsed = parse(trimmed, fmt, new Date());
    if (isValid(parsed)) {
      return format(parsed, 'yyyy-MM-dd');
    }
  }
  return getTodayDateString();
}

function inferPaymentMethod(text: string): PaymentMethod {
  const l = text.toLowerCase();
  if (l.includes('upi') || l.includes('gpay') || l.includes('phonepe') || l.includes('paytm')) return 'UPI';
  if (l.includes('atm') || l.includes('cash')) return 'Cash';
  if (l.includes('credit')) return 'Credit Card';
  if (l.includes('debit') || l.includes('pos') || l.includes('card')) return 'Debit Card';
  if (l.includes('neft') || l.includes('imps') || l.includes('net banking')) return 'Net Banking';
  return 'UPI';
}

/**
 * Parses bank / UPI / expense CSV statements and runs each row through the AI expense pipeline.
 */
export function parseAndEnrichCsv(
  csvContent: string,
  context: {
    existingTransactions: Transaction[];
    budget: Budget | null;
    categoryBudgets?: CategoryBudget[];
    categories?: Category[];
  }
): ParsedCsvRow[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxDate = headers.findIndex((h) => h.includes('date'));
  const idxDesc = headers.findIndex(
    (h) => h.includes('desc') || h.includes('narration') || h.includes('note') || h.includes('merchant') || h.includes('particular')
  );
  const idxMerchant = headers.findIndex((h) => h.includes('merchant') || h.includes('payee'));
  const idxCategory = headers.findIndex((h) => h.includes('category'));
  const idxType = headers.findIndex((h) => h.includes('type'));
  const idxAmount = headers.findIndex((h) => h === 'amount' || h.includes('amount'));
  const idxDebit = headers.findIndex((h) => h.includes('debit') || h.includes('withdrawal'));
  const idxCredit = headers.findIndex((h) => h.includes('credit') || h.includes('deposit'));
  const idxMethod = headers.findIndex((h) => h.includes('method') || h.includes('mode'));

  const parsedRows: ParsedCsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) continue;

    let amount = 0;
    let type: TransactionType = 'expense';

    const cleanNum = (s: string | undefined) =>
      s ? parseFloat(s.replace(/[₹,rs\s]/gi, '')) : NaN;

    if (idxDebit >= 0 || idxCredit >= 0) {
      const debit = idxDebit >= 0 ? cleanNum(cols[idxDebit]) : NaN;
      const credit = idxCredit >= 0 ? cleanNum(cols[idxCredit]) : NaN;
      if (!isNaN(debit) && debit > 0) {
        amount = debit;
        type = 'expense';
      } else if (!isNaN(credit) && credit > 0) {
        amount = credit;
        type = 'income';
      }
    }

    if (amount <= 0 && idxAmount >= 0) {
      const rawAmt = cleanNum(cols[idxAmount]);
      if (!isNaN(rawAmt) && rawAmt !== 0) {
        amount = Math.abs(rawAmt);
        if (rawAmt < 0) type = 'expense';
      }
    }

    if (idxType >= 0 && cols[idxType]) {
      const rawT = cols[idxType].toLowerCase();
      if (rawT.includes('inc') || rawT.includes('cr')) type = 'income';
      else if (rawT.includes('exp') || rawT.includes('deb')) type = 'expense';
    }

    if (amount <= 0) continue;

    const rawDesc = idxDesc >= 0 ? cols[idxDesc] : cols.join(' ');
    const rawMerchant = idxMerchant >= 0 ? cols[idxMerchant] : undefined;
    const rawDate = idxDate >= 0 ? normalizeCsvDate(cols[idxDate]) : getTodayDateString();
    const rawCategory = idxCategory >= 0 ? cols[idxCategory] : undefined;
    const paymentMethod =
      idxMethod >= 0 && cols[idxMethod]
        ? inferPaymentMethod(cols[idxMethod])
        : inferPaymentMethod(rawDesc);

    const enriched = runExpensePipeline(
      {
        type,
        amount,
        date: rawDate,
        merchant: rawMerchant || rawDesc.split(/[-–/]/)[0]?.slice(0, 32),
        description: rawDesc,
        category_name: rawCategory,
        payment_method: paymentMethod,
      },
      context
    );

    parsedRows.push({
      ...enriched,
      rowIndex: i,
      rawLine: lines[i],
      selected: !enriched.duplicateCheck.isDuplicate,
    });
  }

  return parsedRows;
}
