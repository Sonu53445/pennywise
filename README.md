# PennyWise Student 🎓💰
### AI-Powered Student Expense Tracker & Personal Finance Platform

PennyWise Student is a full-stack personal finance web application built specifically for college students in India. It combines modern fintech UX with strict decimal monetary safety, Supabase PostgreSQL Row Level Security (RLS), AI-powered expense extraction, receipt scanning, intelligent savings goals, recurring bills management, gamification, and full PWA offline support.

---

## 🌟 Key Features

1. **Dashboard & Cashflow Cockpit**
   - Live metrics: Total Income, Total Expenses, Remaining Monthly Budget, Daily Safe Spending Allowance, Total Savings, Net Balance.
   - Interactive Recharts cashflow graphs and category donut breakdown.
   - Real-time budget progress bar with 50%, 75%, 90%, and 100% threshold milestone warnings.

2. **Expense & Income Management**
   - **Quick 2-Click Entry:** Fast amount + category selection.
   - **Detailed Manual Entry:** Category, payment method (UPI, Cash, Debit Card, Credit Card, Net Banking), merchant name, description, date.
   - **AI Natural Language Entry:** Type *"Spent ₹180 on canteen thali today"* or *"Got ₹5000 pocket money from dad"* — parsed and presented for verification before saving.
   - Search, category filter, payment method filter, pagination, and CSV export.

3. **Multi-Tier Budgeting Systems**
   - **Monthly Budget:** Configurable spending cap for the current calendar month.
   - **Category Budgets:** Dedicated limits for Food & Canteen, Transport & Metro, Books, Outings, WiFi, etc.
   - **Daily Budget Allowance:** Auto-calculated safe daily spending allowance based on remaining funds and days left in the month.
   - Configurable alert thresholds with anti-duplication guards.

4. **Savings Goals & Celebrations**
   - Multiple goals with target dates, monthly contributions, and progress tracking (e.g. MacBook Air, Goa Semester Trip, Emergency Fund).
   - Deposit and withdrawal contributions with notes.
   - Visual confetti animation upon reaching 100% of a goal!

5. **AI Financial Assistant (Penny AI)**
   - Contextual chat assistant grounded strictly in the student's actual database numbers.
   - Answers questions like *"Where did most of my money go?"*, *"How can I save ₹2,000 next month?"*, *"Am I spending too much on food?"*.
   - Never hallucinates figures; clearly identifies forecasts as estimates.
   - Configurable AI providers: Google Gemini, Anthropic Claude, or deterministic local student finance engine.

6. **AI Receipt & Bill Scanner**
   - Upload canteen tokens, bookstore slips, mess bills, or UPI recharge screenshots (JPG, PNG, PDF).
   - Multimodal OCR vision extracts merchant, amount, date, and suggested category.
   - Review and edit interface before committing to the database.

7. **Monthly Financial Calendar**
   - Monthly grid with daily spending density indicators and income markers.
   - Click any date to view all transactions for that specific day.

8. **Recurring Payments & Subscriptions**
   - Schedule daily, weekly, monthly, and yearly recurring commitments (Hostel rent, mess fees, mobile data recharges, Spotify student plans).
   - Idempotent auto-generation engine preventing duplicate charges.

9. **Financial Reports & Multi-Format Exports**
   - Dynamic timeframe filters (This Month, Last Month, Past 3 Months, Year-to-Date, All).
   - Instant exports:
     - **PDF Statement** with student header, financial summary, and transaction tables (via `jspdf` & `jspdf-autotable`).
     - **Excel Workbook (.xlsx)** with separate sheets for Executive Summary, Transactions, Category Breakdown, and Savings Goals.
     - **CSV** raw data export.

10. **Student Gamification**
    - Active logging streaks (Flame badges).
    - Unlocked achievements: *First Step Forward, Money Maker, Dream Builder, 7-Day Saving Streak, Budget Master, Paperless Scholar, Super Saver*.
    - Weekly student challenges with point rewards.
    - Privacy-preserving campus consistency leaderboard.

11. **PWA & Offline-First Reliability**
    - Installable on desktop, Android, and iOS home screens.
    - Service Worker caching app shell and static resources.
    - IndexedDB transaction queue with background sync.

---

## 🛠 Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS (Tailwind v4)
- **Icons:** Lucide React
- **Visualizations:** Recharts
- **Database & Auth:** Supabase (PostgreSQL with Row Level Security)
- **Local / Offline Engine:** IndexedDB (`idb`) & LocalStore
- **Exports:** `jspdf`, `jspdf-autotable`, `xlsx`
- **Celebration:** `canvas-confetti`

---

## 🚀 Getting Started

### 1. Clone & Install Dependencies
```bash
git clone <repository-url>
cd "student expence tracker"
npm install
```

### 2. Environment Variables Setup
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Configure your credentials:
```env
# Supabase Database & Auth (Optional for local test mode)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Provider (Optional: Gemini, Claude, or OpenAI)
GEMINI_API_KEY=your-gemini-api-key

# Application Settings
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=pennywise_student_secure_cron_secret
```

> **Note:** PennyWise Student includes a built-in Dual-Mode Data Architecture. If Supabase or AI keys are not yet configured, the app immediately runs in full interactive offline mode using IndexedDB and local storage!

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Run Test Suite
```bash
npm test
```

### 5. Production Build
```bash
npm run build
npm start
```

---

## 🗄 Database & Supabase Setup

1. Open your Supabase Project Dashboard.
2. Go to the **SQL Editor**.
3. Run the migration script: [`supabase/migrations/20261119_initial_schema.sql`](supabase/migrations/20261119_initial_schema.sql).
4. Run the seed and storage script: [`supabase/seed.sql`](supabase/seed.sql).
5. All 18 tables with Row Level Security (RLS) policies, indexes, and automated triggers will be created.

---

## ☁️ Vercel Deployment

1. Push this repository to GitHub or GitLab.
2. In Vercel, click **Add New Project** and select the repository.
3. In **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` (or `CLAUDE_API_KEY`)
   - `CRON_SECRET`
4. Click **Deploy**. Vercel will build and serve the application automatically!
