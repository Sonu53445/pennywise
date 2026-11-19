-- PennyWise Student: Initial Seed Data & Storage Bucket Configuration

-- 1. PREDEFINED SYSTEM EXPENSE CATEGORIES
INSERT INTO public.categories (name, type, icon, color, is_default, is_custom) VALUES
('Food & Canteen', 'expense', 'Utensils', '#f97316', true, false),
('Transport & Metro', 'expense', 'Bus', '#3b82f6', true, false),
('Education & Tuition', 'expense', 'GraduationCap', '#8b5cf6', true, false),
('College Fees', 'expense', 'Building2', '#6366f1', true, false),
('Books & Study Material', 'expense', 'BookOpen', '#06b6d4', true, false),
('Stationery & Prints', 'expense', 'PenTool', '#14b8a6', true, false),
('Hostel & PG Rent', 'expense', 'Home', '#ec4899', true, false),
('Mobile Recharge & WiFi', 'expense', 'Wifi', '#10b981', true, false),
('Shopping & Clothes', 'expense', 'ShoppingBag', '#f43f5e', true, false),
('Entertainment & Movies', 'expense', 'Film', '#a855f7', true, false),
('Healthcare & Medicine', 'expense', 'HeartPulse', '#ef4444', true, false),
('Utility Bills & Electricity', 'expense', 'Zap', '#eab308', true, false),
('Subscriptions (OTT / Software)', 'expense', 'Tv', '#84cc16', true, false),
('Personal Care & Grooming', 'expense', 'Sparkles', '#d946ef', true, false),
('Other Expenses', 'expense', 'MoreHorizontal', '#64748b', true, false)
ON CONFLICT DO NOTHING;

-- 2. PREDEFINED SYSTEM INCOME CATEGORIES
INSERT INTO public.categories (name, type, icon, color, is_default, is_custom) VALUES
('Pocket Money', 'income', 'Wallet', '#10b981', true, false),
('Scholarship', 'income', 'Award', '#3b82f6', true, false),
('Freelancing & Projects', 'income', 'Laptop', '#8b5cf6', true, false),
('Internship Stipend', 'income', 'Briefcase', '#06b6d4', true, false),
('Part-time Job', 'income', 'Clock', '#f59e0b', true, false),
('Family Support', 'income', 'Users', '#ec4899', true, false),
('Gifts & Cashbacks', 'income', 'Gift', '#14b8a6', true, false),
('Other Income', 'income', 'PlusCircle', '#64748b', true, false)
ON CONFLICT DO NOTHING;

-- 3. PREDEFINED SYSTEM ACHIEVEMENTS
INSERT INTO public.achievements (code, title, description, badge_icon, points, tier) VALUES
('first_expense', 'First Step Forward', 'Recorded your very first expense in PennyWise.', 'Receipt', 20, 'bronze'),
('first_income', 'Money Maker', 'Added your first source of income or pocket money.', 'Coins', 20, 'bronze'),
('first_goal', 'Dream Builder', 'Set up your first personal savings goal.', 'Target', 30, 'bronze'),
('streak_3', 'Consistency Novice', 'Maintained a 3-day active savings or logging streak.', 'Flame', 40, 'bronze'),
('streak_7', '7-Day Saving Streak', 'Kept your streak alive for a whole week.', 'Zap', 75, 'silver'),
('streak_30', 'Financial Disciplinarian', 'Achieved a remarkable 30-day streak.', 'Crown', 200, 'gold'),
('budget_master', 'Budget Master', 'Stayed within your monthly budget without crossing 100%.', 'ShieldCheck', 100, 'silver'),
('receipt_pro', 'Paperless Scholar', 'Scanned and attached 5 digital receipts.', 'Scan', 50, 'silver'),
('century_saver', 'Super Saver', 'Successfully reached 100% of a savings goal.', 'Trophy', 150, 'gold'),
('smart_spender', 'Smart Spender', 'Used the AI Financial Assistant for custom spending insights.', 'Bot', 50, 'bronze')
ON CONFLICT (code) DO NOTHING;

-- 4. PREDEFINED STUDENT CHALLENGES
INSERT INTO public.challenges (code, title, description, reward_points, target_type, target_amount, duration_days) VALUES
('save_500_week', 'Save ₹500 This Week', 'Cut back on non-essential spending and deposit ₹500 into any savings goal.', 60, 'save_amount', 500.00, 7),
('zero_unnecessary_3d', '3-Day No-Junk Challenge', 'Spend ₹0 on entertainment and impulse shopping for 3 consecutive days.', 50, 'no_spend_days', 3.00, 3),
('stay_within_food_budget', 'Mess & Canteen Champion', 'Keep food expenses within your weekly food allowance.', 70, 'stay_within_budget', 1200.00, 7),
('save_1000_fortnight', 'Fortnight Sprint: Save ₹1,000', 'Save ₹1,000 towards your long-term goal over the next 14 days.', 120, 'save_amount', 1000.00, 14)
ON CONFLICT (code) DO NOTHING;

-- 5. STORAGE BUCKET CONFIGURATION (Run in Supabase SQL editor)
-- Create buckets for receipts and user avatars
INSERT INTO storage.buckets (id, name, public) VALUES 
('receipts', 'receipts', false),
('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: receipts bucket (authenticated students access only their own uploads)
CREATE POLICY "Students can upload own receipts"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Students can view own receipts"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Students can delete own receipts"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Storage RLS: avatars bucket (public view, user update)
CREATE POLICY "Avatars are publicly readable"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'avatars');

CREATE POLICY "Students can upload own avatar"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Students can update own avatar"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
