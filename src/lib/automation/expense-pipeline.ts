import { differenceInCalendarDays, parseISO } from 'date-fns';
import type {
  Budget,
  Category,
  CategoryBudget,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '@/lib/types/models';
import type {
  AiProviderId,
  BudgetImpactPreview,
  DuplicateMatch,
  ExpensePipelineResult,
} from '@/lib/types/automation';
import { addMoney, subtractMoney } from '@/lib/utils/currency';
import { getCurrentMonthString, getTodayDateString } from '@/lib/utils/dates';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaults';

export interface RawExpenseInput {
  type?: TransactionType;
  amount: number;
  category_name?: string;
  date?: string;
  payment_method?: PaymentMethod;
  merchant?: string;
  description?: string;
  confidence?: number;
  providerUsed?: AiProviderId;
}

const KEYWORD_CATEGORY_RULES: Array<{
  keywords: string[];
  category_name: string;
  category_icon: string;
  category_color: string;
  type: TransactionType;
}> = [
  {
    keywords: ['canteen', 'mess', 'lunch', 'dinner', 'breakfast', 'swiggy', 'zomato', 'chai', 'tea', 'coffee', 'maggi', 'samosa', 'pizza', 'burger', 'biryani', 'cafe', 'restaurant'],
    category_name: 'Food & Canteen',
    category_icon: 'Utensils',
    category_color: '#f97316',
    type: 'expense',
  },
  {
    keywords: ['metro', 'dmrc', 'uber', 'ola', 'rapido', 'auto', 'bus', 'rickshaw', 'train', 'irctc', 'petrol', 'fuel', 'cab'],
    category_name: 'Transport & Metro',
    category_icon: 'Bus',
    category_color: '#3b82f6',
    type: 'expense',
  },
  {
    keywords: ['book', 'xerox', 'print', 'stationery', 'pen', 'notebook', 'lab', 'journal', 'paper', 'amazon books'],
    category_name: 'Books & Stationery',
    category_icon: 'BookOpen',
    category_color: '#06b6d4',
    type: 'expense',
  },
  {
    keywords: ['fee', 'tuition', 'exam', 'semester', 'library', 'college', 'registration'],
    category_name: 'College Fees',
    category_icon: 'Building2',
    category_color: '#6366f1',
    type: 'expense',
  },
  {
    keywords: ['hostel', 'pg', 'rent', 'room', 'landlord', 'maintenance'],
    category_name: 'Hostel & PG Rent',
    category_icon: 'Home',
    category_color: '#ec4899',
    type: 'expense',
  },
  {
    keywords: ['jio', 'airtel', 'vi', 'recharge', 'wifi', 'broadband', 'internet', 'mobile'],
    category_name: 'Mobile Recharge & WiFi',
    category_icon: 'Wifi',
    category_color: '#10b981',
    type: 'expense',
  },
  {
    keywords: ['spotify', 'netflix', 'prime', 'youtube', 'hotstar', 'subscription', 'chatgpt', 'apple'],
    category_name: 'Subscriptions (OTT / Apps)',
    category_icon: 'Repeat',
    category_color: '#0ea5e9',
    type: 'expense',
  },
  {
    keywords: ['movie', 'pvr', 'inox', 'cinema', 'game', 'outing', 'bowling', 'concert'],
    category_name: 'Entertainment & Outings',
    category_icon: 'Film',
    category_color: '#a855f7',
    type: 'expense',
  },
  {
    keywords: ['myntra', 'ajio', 'flipkart', 'amazon', 'shirt', 'shoes', 'clothes', 'shopping'],
    category_name: 'Shopping & Outfits',
    category_icon: 'ShoppingBag',
    category_color: '#eab308',
    type: 'expense',
  },
  {
    keywords: ['pharmacy', 'medical', 'medicine', 'clinic', 'doctor', 'gym', 'health'],
    category_name: 'Healthcare & Fitness',
    category_icon: 'HeartPulse',
    category_color: '#ef4444',
    type: 'expense',
  },
  {
    keywords: ['electricity', 'water', 'bill', 'gas'],
    category_name: 'Utility & Electricity',
    category_icon: 'Zap',
    category_color: '#f59e0b',
    type: 'expense',
  },
  {
    keywords: ['pocket money', 'parents', 'papa', 'mom', 'dad', 'allowance', 'family'],
    category_name: 'Pocket Money',
    category_icon: 'Wallet',
    category_color: '#10b981',
    type: 'income',
  },
  {
    keywords: ['stipend', 'internship', 'intern'],
    category_name: 'Internship Stipend',
    category_icon: 'Briefcase',
    category_color: '#06b6d4',
    type: 'income',
  },
  {
    keywords: ['freelance', 'client', 'project', 'bounty'],
    category_name: 'Freelancing & Projects',
    category_icon: 'Laptop',
    category_color: '#8b5cf6',
    type: 'income',
  },
  {
    keywords: ['scholarship', 'grant'],
    category_name: 'Scholarship',
    category_icon: 'Award',
    category_color: '#3b82f6',
    type: 'income',
  },
];

export function resolveCategoryMetadata(
  candidateName: string | undefined,
  textHint: string,
  type: TransactionType,
  userCategories: Category[] = []
): { name: string; icon: string; color: string; matchedConfidence: number } {
  const allCats = [
    ...userCategories,
    ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ ...c, id: `def-exp-${i}` })),
    ...DEFAULT_INCOME_CATEGORIES.map((c, i) => ({ ...c, id: `def-inc-${i}` })),
  ];

  // 1. Direct exact/partial match on category name
  if (candidateName && candidateName.trim()) {
    const norm = candidateName.trim().toLowerCase();
    const direct = allCats.find(
      (c) => c.type === type && (c.name.toLowerCase() === norm || c.name.toLowerCase().includes(norm) || norm.includes(c.name.toLowerCase().split(' ')[0]))
    );
    if (direct) {
      return { name: direct.name, icon: direct.icon, color: direct.color, matchedConfidence: 0.96 };
    }
  }

  // 2. Keyword inference from merchant / description text
  const lower = textHint.toLowerCase();
  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (rule.type === type && rule.keywords.some((k) => lower.includes(k))) {
      return {
        name: rule.category_name,
        icon: rule.category_icon,
        color: rule.category_color,
        matchedConfidence: 0.9,
      };
    }
  }

  // 3. Safe fallback category
  if (type === 'income') {
    return { name: 'Other Income', icon: 'PlusCircle', color: '#64748b', matchedConfidence: 0.6 };
  }
  return { name: 'Other Expenses', icon: 'MoreHorizontal', color: '#64748b', matchedConfidence: 0.55 };
}

export function detectDuplicateTransaction(
  candidate: {
    amount: number;
    date: string;
    type: TransactionType;
    merchant?: string;
    category_name: string;
  },
  existingTransactions: Transaction[]
): DuplicateMatch {
  const normMerchant = (candidate.merchant || '').trim().toLowerCase();

  for (const tx of existingTransactions) {
    if (tx.type !== candidate.type) continue;
    if (Math.abs(tx.amount - candidate.amount) > 0.01) continue;

    let dayDiff = 99;
    try {
      dayDiff = Math.abs(differenceInCalendarDays(parseISO(tx.date), parseISO(candidate.date)));
    } catch {
      dayDiff = tx.date === candidate.date ? 0 : 99;
    }

    if (dayDiff > 2) continue;

    const existingMerchant = (tx.merchant || '').trim().toLowerCase();
    const sameMerchant = normMerchant.length > 0 && existingMerchant === normMerchant;
    const sameCategory = tx.category_name === candidate.category_name;

    if (dayDiff === 0 && (sameMerchant || sameCategory)) {
      return {
        isDuplicate: true,
        confidence: sameMerchant ? 0.97 : 0.85,
        matchingTransactionId: tx.id,
        reason: `Matches existing ₹${tx.amount} ${tx.category_name} entry on ${tx.date}${tx.merchant ? ` (${tx.merchant})` : ''}.`,
      };
    }

    if (dayDiff <= 2 && sameMerchant && sameCategory) {
      return {
        isDuplicate: true,
        confidence: 0.8,
        matchingTransactionId: tx.id,
        reason: `Possible duplicate of ₹${tx.amount} at ${tx.merchant} recorded ${dayDiff} day(s) ago.`,
      };
    }
  }

  return { isDuplicate: false, confidence: 0 };
}

export function computeBudgetImpact(
  candidate: { amount: number; type: TransactionType; category_name: string; date: string },
  existingTransactions: Transaction[],
  budget: Budget | null,
  categoryBudgets: CategoryBudget[] = []
): BudgetImpactPreview | undefined {
  if (candidate.type !== 'expense') return undefined;

  const targetMonth = candidate.date ? candidate.date.slice(0, 7) : getCurrentMonthString();
  const monthExpenses = existingTransactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(targetMonth)
  );

  const spentBefore = monthExpenses.reduce((s, t) => addMoney(s, t.amount), 0);
  const spentAfter = addMoney(spentBefore, candidate.amount);
  const monthlyBudget = budget?.total_budget || 0;

  const utilizationBefore =
    monthlyBudget > 0 ? Math.round((spentBefore / monthlyBudget) * 100) : 0;
  const utilizationAfter =
    monthlyBudget > 0 ? Math.round((spentAfter / monthlyBudget) * 100) : 0;
  const remainingAfter = Math.max(0, subtractMoney(monthlyBudget, spentAfter));

  const thresholds = [50, 75, 90, 100];
  let crossesThreshold: number | null = null;
  for (const th of thresholds) {
    if (utilizationBefore < th && utilizationAfter >= th) {
      crossesThreshold = th;
    }
  }

  const catBudget = categoryBudgets.find((cb) => cb.category_name === candidate.category_name);
  const catSpentBefore = monthExpenses
    .filter((t) => t.category_name === candidate.category_name)
    .reduce((s, t) => addMoney(s, t.amount), 0);
  const categorySpentAfter = addMoney(catSpentBefore, candidate.amount);

  return {
    monthlyBudget,
    spentBefore,
    spentAfter,
    utilizationBefore,
    utilizationAfter,
    remainingAfter,
    crossesThreshold,
    categoryName: candidate.category_name,
    categoryLimit: catBudget?.limit_amount,
    categorySpentAfter,
    categoryUtilizationAfter:
      catBudget && catBudget.limit_amount > 0
        ? Math.round((categorySpentAfter / catBudget.limit_amount) * 100)
        : undefined,
  };
}

/**
 * Full AI expense processing pipeline shared by manual entry, NL entry, receipt scanner, and CSV import.
 */
export function runExpensePipeline(
  input: RawExpenseInput,
  context: {
    existingTransactions: Transaction[];
    budget: Budget | null;
    categoryBudgets?: CategoryBudget[];
    categories?: Category[];
  }
): ExpensePipelineResult {
  const type: TransactionType = input.type || 'expense';
  const hint = `${input.merchant || ''} ${input.description || ''} ${input.category_name || ''}`;
  const catMeta = resolveCategoryMetadata(input.category_name, hint, type, context.categories);

  const date = input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : getTodayDateString();
  const payment_method: PaymentMethod = input.payment_method || 'UPI';

  // Build clean human-friendly short description
  const cleanDescription =
    input.description?.trim() ||
    (input.merchant ? `${catMeta.name} at ${input.merchant.trim()}` : `${catMeta.name} transaction`);

  const confidence = Math.min(
    1,
    Math.round(((input.confidence ?? catMeta.matchedConfidence) + (input.amount > 0 ? 0.05 : -0.4)) * 100) / 100
  );

  const uncertainFields: string[] = [];
  if (!input.amount || isNaN(input.amount) || input.amount <= 0) uncertainFields.push('amount');
  if (catMeta.matchedConfidence < 0.75) uncertainFields.push('category');
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) uncertainFields.push('date');

  const duplicateCheck =
    input.amount > 0
      ? detectDuplicateTransaction(
          {
            amount: input.amount,
            date,
            type,
            merchant: input.merchant,
            category_name: catMeta.name,
          },
          context.existingTransactions
        )
      : { isDuplicate: false, confidence: 0 };

  const budgetImpact =
    input.amount > 0
      ? computeBudgetImpact(
          {
            amount: input.amount,
            type,
            category_name: catMeta.name,
            date,
          },
          context.existingTransactions,
          context.budget,
          context.categoryBudgets
        )
      : undefined;

  const requiresConfirmation =
    duplicateCheck.isDuplicate ||
    uncertainFields.length > 0 ||
    confidence < 0.8 ||
    Boolean(budgetImpact?.crossesThreshold && budgetImpact.crossesThreshold >= 90);

  return {
    type,
    amount: isNaN(input.amount) ? 0 : Math.max(0, input.amount),
    category_name: catMeta.name,
    category_icon: catMeta.icon,
    category_color: catMeta.color,
    payment_method,
    date,
    merchant: input.merchant?.trim() || undefined,
    description: cleanDescription,
    confidence,
    requiresConfirmation,
    uncertainFields,
    duplicateCheck,
    budgetImpact,
    providerUsed: input.providerUsed || 'deterministic',
  };
}
