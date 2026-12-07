import type { PaymentMethod, TransactionType } from '../types/models';
import { getTodayDateString } from '../utils/dates';
import { subDays, format } from 'date-fns';

export interface ParsedTransactionResult {
  amount: number;
  type: TransactionType;
  category_name: string;
  category_icon: string;
  category_color: string;
  payment_method: PaymentMethod;
  date: string;
  merchant?: string;
  description: string;
  confidence: number;
}

/**
 * Intelligent natural language transaction parser
 * Parses amounts, dates (today, yesterday, specific dates), categories, and payment methods.
 */
export function parseTransactionFromText(text: string): ParsedTransactionResult | null {
  if (!text || text.trim().length === 0) return null;

  const clean = text.trim();
  const lower = clean.toLowerCase();

  // 1. Amount extraction
  // Matches ₹150, Rs 150, Rs. 150, 150 rs, 150 bucks, or bare numbers like 150
  let amount = 0;
  const amountMatch = clean.match(/(?:(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:(?:₹|rs\.?|inr|bucks)))/i) 
    || clean.match(/\b(\d+(?:\.\d{1,2})?)\b/);

  if (amountMatch) {
    const rawNum = (amountMatch[1] || amountMatch[2] || amountMatch[0]).replace(/,/g, '');
    amount = parseFloat(rawNum);
  }

  if (!amount || isNaN(amount) || amount <= 0) {
    return null;
  }

  // 2. Type: income vs expense
  let type: TransactionType = 'expense';
  if (
    lower.includes('received') ||
    lower.includes('got') ||
    lower.includes('pocket money') ||
    lower.includes('stipend') ||
    lower.includes('salary') ||
    lower.includes('freelance') ||
    lower.includes('cashback') ||
    lower.includes('gift from') ||
    lower.includes('credited')
  ) {
    type = 'income';
  }

  // 3. Date detection
  let date = getTodayDateString();
  if (lower.includes('yesterday')) {
    date = format(subDays(new Date(), 1), 'yyyy-MM-dd');
  } else if (lower.includes('day before yesterday')) {
    date = format(subDays(new Date(), 2), 'yyyy-MM-dd');
  }

  // 4. Payment method detection
  let payment_method: PaymentMethod = 'UPI';
  if (lower.includes('cash')) {
    payment_method = 'Cash';
  } else if (lower.includes('debit card') || lower.includes('card')) {
    payment_method = 'Debit Card';
  } else if (lower.includes('credit card')) {
    payment_method = 'Credit Card';
  } else if (lower.includes('net banking') || lower.includes('bank transfer')) {
    payment_method = 'Net Banking';
  }

  // 5. Category & Merchant resolution
  let category_name = 'Other Expenses';
  let category_icon = 'MoreHorizontal';
  let category_color = '#64748b';
  let merchant = '';

  if (type === 'income') {
    if (lower.includes('pocket money') || lower.includes('parents') || lower.includes('papa') || lower.includes('mom')) {
      category_name = 'Pocket Money';
      category_icon = 'Wallet';
      category_color = '#10b981';
      merchant = 'Family';
    } else if (lower.includes('stipend') || lower.includes('intern')) {
      category_name = 'Internship Stipend';
      category_icon = 'Briefcase';
      category_color = '#06b6d4';
    } else if (lower.includes('freelance') || lower.includes('client') || lower.includes('project')) {
      category_name = 'Freelancing & Projects';
      category_icon = 'Laptop';
      category_color = '#8b5cf6';
    } else {
      category_name = 'Other Income';
      category_icon = 'PlusCircle';
      category_color = '#64748b';
    }
  } else {
    if (lower.includes('lunch') || lower.includes('dinner') || lower.includes('breakfast') || lower.includes('canteen') || lower.includes('mess') || lower.includes('samosa') || lower.includes('chai') || lower.includes('food') || lower.includes('swiggy') || lower.includes('zomato')) {
      category_name = 'Food & Canteen';
      category_icon = 'Utensils';
      category_color = '#f97316';
      if (lower.includes('swiggy')) merchant = 'Swiggy';
      else if (lower.includes('zomato')) merchant = 'Zomato';
      else if (lower.includes('canteen')) merchant = 'College Canteen';
      else if (lower.includes('mess')) merchant = 'Hostel Mess';
    } else if (lower.includes('metro') || lower.includes('bus') || lower.includes('auto') || lower.includes('uber') || lower.includes('ola') || lower.includes('rapido') || lower.includes('travel') || lower.includes('train')) {
      category_name = 'Transport & Metro';
      category_icon = 'Bus';
      category_color = '#3b82f6';
      if (lower.includes('metro')) merchant = 'Metro Rail';
      else if (lower.includes('uber')) merchant = 'Uber';
      else if (lower.includes('ola')) merchant = 'Ola';
      else if (lower.includes('rapido')) merchant = 'Rapido';
    } else if (lower.includes('book') || lower.includes('stationery') || lower.includes('print') || lower.includes('xerox') || lower.includes('notebook') || lower.includes('pen')) {
      category_name = 'Books & Stationery';
      category_icon = 'BookOpen';
      category_color = '#06b6d4';
      if (lower.includes('xerox') || lower.includes('print')) merchant = 'Campus Xerox Center';
    } else if (lower.includes('rent') || lower.includes('hostel') || lower.includes('pg') || lower.includes('room rent')) {
      category_name = 'Hostel & PG Rent';
      category_icon = 'Home';
      category_color = '#ec4899';
      merchant = 'Hostel / Landlord';
    } else if (lower.includes('recharge') || lower.includes('jio') || lower.includes('airtel') || lower.includes('wifi') || lower.includes('data')) {
      category_name = 'Mobile Recharge & WiFi';
      category_icon = 'Wifi';
      category_color = '#10b981';
      if (lower.includes('jio')) merchant = 'Jio';
      else if (lower.includes('airtel')) merchant = 'Airtel';
    } else if (lower.includes('movie') || lower.includes('cinema') || lower.includes('pvr') || lower.includes('game') || lower.includes('outing')) {
      category_name = 'Entertainment & Outings';
      category_icon = 'Film';
      category_color = '#a855f7';
      if (lower.includes('pvr')) merchant = 'PVR';
    } else if (lower.includes('fee') || lower.includes('exam fee') || lower.includes('tuition')) {
      category_name = 'College Fees';
      category_icon = 'Building2';
      category_color = '#6366f1';
      merchant = 'College Accounts';
    } else if (lower.includes('medicine') || lower.includes('pharmacy') || lower.includes('doctor')) {
      category_name = 'Healthcare & Fitness';
      category_icon = 'HeartPulse';
      category_color = '#ef4444';
    }
  }

  return {
    amount,
    type,
    category_name,
    category_icon,
    category_color,
    payment_method,
    date,
    merchant: merchant || undefined,
    description: clean,
    confidence: 0.95,
  };
}
