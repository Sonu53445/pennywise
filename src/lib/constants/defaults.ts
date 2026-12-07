import type { Category, Achievement, Challenge } from '../types/models';

export const DEFAULT_EXPENSE_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Food & Canteen', type: 'expense', icon: 'Utensils', color: '#f97316', is_default: true, is_custom: false },
  { name: 'Transport & Metro', type: 'expense', icon: 'Bus', color: '#3b82f6', is_default: true, is_custom: false },
  { name: 'Education & Tuition', type: 'expense', icon: 'GraduationCap', color: '#8b5cf6', is_default: true, is_custom: false },
  { name: 'College Fees', type: 'expense', icon: 'Building2', color: '#6366f1', is_default: true, is_custom: false },
  { name: 'Books & Stationery', type: 'expense', icon: 'BookOpen', color: '#06b6d4', is_default: true, is_custom: false },
  { name: 'Hostel & PG Rent', type: 'expense', icon: 'Home', color: '#ec4899', is_default: true, is_custom: false },
  { name: 'Mobile Recharge & WiFi', type: 'expense', icon: 'Wifi', color: '#10b981', is_default: true, is_custom: false },
  { name: 'Shopping & Outfits', type: 'expense', icon: 'ShoppingBag', color: '#f43f5e', is_default: true, is_custom: false },
  { name: 'Entertainment & Outings', type: 'expense', icon: 'Film', color: '#a855f7', is_default: true, is_custom: false },
  { name: 'Healthcare & Fitness', type: 'expense', icon: 'HeartPulse', color: '#ef4444', is_default: true, is_custom: false },
  { name: 'Utility & Electricity', type: 'expense', icon: 'Zap', color: '#eab308', is_default: true, is_custom: false },
  { name: 'Subscriptions (OTT / Apps)', type: 'expense', icon: 'Tv', color: '#84cc16', is_default: true, is_custom: false },
  { name: 'Personal Care & Grooming', type: 'expense', icon: 'Sparkles', color: '#d946ef', is_default: true, is_custom: false },
  { name: 'Other Expenses', type: 'expense', icon: 'MoreHorizontal', color: '#64748b', is_default: true, is_custom: false },
];

export const DEFAULT_INCOME_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Pocket Money', type: 'income', icon: 'Wallet', color: '#10b981', is_default: true, is_custom: false },
  { name: 'Scholarship', type: 'income', icon: 'Award', color: '#3b82f6', is_default: true, is_custom: false },
  { name: 'Freelancing & Projects', type: 'income', icon: 'Laptop', color: '#8b5cf6', is_default: true, is_custom: false },
  { name: 'Internship Stipend', type: 'income', icon: 'Briefcase', color: '#06b6d4', is_default: true, is_custom: false },
  { name: 'Part-time Job', type: 'income', icon: 'Clock', color: '#f59e0b', is_default: true, is_custom: false },
  { name: 'Family Support', type: 'income', icon: 'Users', color: '#ec4899', is_default: true, is_custom: false },
  { name: 'Gifts & Cashbacks', type: 'income', icon: 'Gift', color: '#14b8a6', is_default: true, is_custom: false },
  { name: 'Other Income', type: 'income', icon: 'PlusCircle', color: '#64748b', is_default: true, is_custom: false },
];

export const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  { id: '1', code: 'first_expense', title: 'First Step Forward', description: 'Recorded your very first expense in PennyWise.', badge_icon: 'Receipt', points: 20, tier: 'bronze' },
  { id: '2', code: 'first_income', title: 'Money Maker', description: 'Added your first source of income or pocket money.', badge_icon: 'Coins', points: 20, tier: 'bronze' },
  { id: '3', code: 'first_goal', title: 'Dream Builder', description: 'Set up your first personal savings goal.', badge_icon: 'Target', points: 30, tier: 'bronze' },
  { id: '4', code: 'streak_3', title: 'Consistency Novice', description: 'Maintained a 3-day active savings or logging streak.', badge_icon: 'Flame', points: 40, tier: 'bronze' },
  { id: '5', code: 'streak_7', title: '7-Day Saving Streak', description: 'Kept your streak alive for a whole week.', badge_icon: 'Zap', points: 75, tier: 'silver' },
  { id: '6', code: 'streak_30', title: 'Financial Disciplinarian', description: 'Achieved a remarkable 30-day streak.', badge_icon: 'Crown', points: 200, tier: 'gold' },
  { id: '7', code: 'budget_master', title: 'Budget Master', description: 'Stayed within your monthly budget without crossing 100%.', badge_icon: 'ShieldCheck', points: 100, tier: 'silver' },
  { id: '8', code: 'receipt_pro', title: 'Paperless Scholar', description: 'Scanned and attached 5 digital receipts.', badge_icon: 'Scan', points: 50, tier: 'silver' },
  { id: '9', code: 'century_saver', title: 'Super Saver', description: 'Successfully reached 100% of a savings goal.', badge_icon: 'Trophy', points: 150, tier: 'gold' },
  { id: '10', code: 'smart_spender', title: 'Smart Spender', description: 'Used the AI Financial Assistant for custom spending insights.', badge_icon: 'Bot', points: 50, tier: 'bronze' },
];

export const DEFAULT_CHALLENGES: Challenge[] = [
  { id: 'c1', code: 'save_500_week', title: 'Save ₹500 This Week', description: 'Cut back on non-essential spending and deposit ₹500 into any savings goal.', reward_points: 60, target_type: 'save_amount', target_amount: 500, duration_days: 7, status: 'active', current_progress: 150 },
  { id: 'c2', code: 'zero_unnecessary_3d', title: '3-Day No-Junk Challenge', description: 'Spend ₹0 on entertainment and impulse food for 3 consecutive days.', reward_points: 50, target_type: 'no_spend_days', target_amount: 3, duration_days: 3, status: 'active', current_progress: 2 },
  { id: 'c3', code: 'stay_within_food_budget', title: 'Canteen Champion', description: 'Keep weekly food expenses strictly within your planned meal allowance.', reward_points: 70, target_type: 'stay_within_budget', target_amount: 1200, duration_days: 7, status: 'active', current_progress: 650 },
  { id: 'c4', code: 'save_1000_fortnight', title: 'Fortnight Sprint: Save ₹1,000', description: 'Save ₹1,000 towards your dream gadget or course over 14 days.', reward_points: 120, target_type: 'save_amount', target_amount: 1000, duration_days: 14, status: 'active', current_progress: 400 },
];

export const POPULAR_COLLEGES = [
  'Indian Institute of Technology (IIT) Bombay',
  'Indian Institute of Technology (IIT) Delhi',
  'Indian Institute of Technology (IIT) Madras',
  'BITS Pilani',
  'Delhi University (DU) - SRCC / St. Stephens / Hindu',
  'National Institute of Technology (NIT) Trichy',
  'Jawaharlal Nehru University (JNU), New Delhi',
  'Manipal Academy of Higher Education (MAHE)',
  'Vellore Institute of Technology (VIT) Vellore',
  'SRM Institute of Science and Technology',
  'Anna University, Chennai',
  'Jadavpur University, Kolkata',
  'Mumbai University (MU)',
  'Christ University, Bengaluru',
  'Symbiosis International University, Pune',
  'Amity University',
  'Chandigarh University',
  'Thapar Institute of Engineering and Technology',
  'Other / College not listed',
];

export const POPULAR_COURSES = [
  'B.Tech / B.E. (Computer Science / IT)',
  'B.Tech / B.E. (Mechanical / Civil / Electrical)',
  'B.Com / B.Com (Hons)',
  'B.Sc / B.Sc (Hons)',
  'BBA / BMS',
  'BA / BA (Hons) Economics / English',
  'MBBS / BDS / Allied Health',
  'LLB / BA LLB',
  'B.Des / Architecture (B.Arch)',
  'BCA / MCA',
  'MBA / PGDM',
  'M.Tech / M.Sc',
  'MA / M.Com',
  'Diploma / Polytechnic',
  'Other Degree / Course',
];
