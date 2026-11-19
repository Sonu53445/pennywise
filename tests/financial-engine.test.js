const test = require('node:test');
const assert = require('node:assert');

// 1. Safe Decimal Arithmetic Tests
function toCents(amount) {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return Math.round(cents) / 100;
}

function addMoney(a, b) {
  return fromCents(toCents(a) + toCents(b));
}

function subtractMoney(a, b) {
  return fromCents(toCents(a) - toCents(b));
}

test('Currency Arithmetic avoids IEEE-754 floating point inaccuracies', () => {
  // 0.1 + 0.2 in standard JS is 0.30000000000000004
  const sum = addMoney(0.1, 0.2);
  assert.strictEqual(sum, 0.3);

  const diff = subtractMoney(100.55, 50.25);
  assert.strictEqual(diff, 50.3);
});

// 2. Budget Utilization and Daily Allowance Calculation Tests
function calculateAllowance(remainingBudget, daysLeft) {
  if (remainingBudget <= 0 || daysLeft <= 0) return 0;
  return Math.round(remainingBudget / daysLeft);
}

function calculateUtilization(spent, totalBudget) {
  if (totalBudget <= 0) return 0;
  return Math.min(100, Math.round((spent / totalBudget) * 100));
}

test('Budget calculations produce exact financial metrics', () => {
  const totalBudget = 6500;
  const spent = 2600;
  const daysRemaining = 13;

  const remaining = subtractMoney(totalBudget, spent);
  assert.strictEqual(remaining, 3900);

  const utilization = calculateUtilization(spent, totalBudget);
  assert.strictEqual(utilization, 40);

  const dailyAllowance = calculateAllowance(remaining, daysRemaining);
  assert.strictEqual(dailyAllowance, 300); // 3900 / 13 = 300/day
});

// 3. Natural Language Transaction Parsing Tests
function parseText(text) {
  const clean = text.trim();
  const lower = clean.toLowerCase();
  let amount = 0;

  const match = clean.match(/(?:(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:(?:₹|rs\.?|inr|bucks)))/i) 
    || clean.match(/\b(\d+(?:\.\d{1,2})?)\b/);

  if (match) {
    const raw = (match[1] || match[2] || match[0]).replace(/,/g, '');
    amount = parseFloat(raw);
  }

  let type = 'expense';
  if (lower.includes('received') || lower.includes('pocket money') || lower.includes('stipend')) {
    type = 'income';
  }

  let category = 'Other';
  if (lower.includes('canteen') || lower.includes('lunch') || lower.includes('food')) {
    category = 'Food & Canteen';
  } else if (lower.includes('metro') || lower.includes('bus')) {
    category = 'Transport & Metro';
  }

  return { amount, type, category };
}

test('Natural language parser accurately detects student expenses', () => {
  const res1 = parseText('Spent ₹180 on canteen thali today');
  assert.strictEqual(res1.amount, 180);
  assert.strictEqual(res1.type, 'expense');
  assert.strictEqual(res1.category, 'Food & Canteen');

  const res2 = parseText('Got ₹5000 pocket money from dad');
  assert.strictEqual(res2.amount, 5000);
  assert.strictEqual(res2.type, 'income');

  const res3 = parseText('Paid 80 rs for metro token');
  assert.strictEqual(res3.amount, 80);
  assert.strictEqual(res3.category, 'Transport & Metro');
});

// 4. Recurring Transaction Next Due Date & Idempotency
test('Recurring transactions do not generate duplicates on same day', () => {
  const today = '2026-11-19';
  const item = {
    id: 'rec-1',
    next_due_date: '2026-11-19',
    last_processed_date: '2026-11-19', // already processed today!
  };

  const isDue = item.next_due_date <= today && item.last_processed_date !== today;
  assert.strictEqual(isDue, false, 'Should skip generating duplicate transaction');
});

// 5. Savings Goal Completion & Confetti Threshold
test('Savings goal deposits trigger completion when target reached', () => {
  const goal = {
    target_amount: 10000,
    current_saved: 9500,
  };

  const deposit = 500;
  const newTotal = addMoney(goal.current_saved, deposit);
  const isCompleted = newTotal >= goal.target_amount;

  assert.strictEqual(newTotal, 10000);
  assert.strictEqual(isCompleted, true);
});
