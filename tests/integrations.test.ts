import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clearEmailServiceTestState,
  sendPennyWiseEmail,
  shouldSendEmailForCategory,
} from '@/lib/email/resend-service';
import {
  buildFinancialReportEmailTemplate,
  buildSmartNotificationEmailTemplate,
  buildWelcomeEmailTemplate,
} from '@/lib/email/templates';
import { extractReceiptWithOcrSpace } from '@/lib/ocr/ocr-space';
import { parseReceiptTextDeterministically } from '@/lib/ocr/receipt-parser';
import { detectDuplicateTransaction } from '@/lib/automation/expense-pipeline';
import type { Transaction, UserPreferences } from '@/lib/types/models';

const basePrefs: Partial<UserPreferences> = {
  email_notifications: true,
  weekly_summary: true,
  monthly_summary: true,
  budget_alerts_enabled: true,
  recurring_reminders_enabled: true,
  savings_milestone_alerts: true,
};

const VALID_PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const VALID_JPG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const REF_DATE = new Date('2026-12-07T12:00:00+05:30');

// ==================== RESEND EMAIL TESTS ====================

test('Resend: Welcome email template renders PennyWise branding & delivers cleanly', async () => {
  clearEmailServiceTestState();
  const tpl = buildWelcomeEmailTemplate({ name: 'Sonu Kumar', appUrl: 'https://pennywise.app' });
  assert.match(tpl.subject, /Welcome to PennyWise Student, Sonu!/);
  assert.match(tpl.html, /OCR\.space/);

  const res = await sendPennyWiseEmail({
    userId: 'u-welcome',
    recipientEmail: 'sonu@example.com',
    emailType: 'welcome',
    subject: tpl.subject,
    html: tpl.html,
    transportOverride: async (payload) => {
      assert.deepEqual(payload.to, ['sonu@example.com']);
      return { data: { id: 'msg_welcome_001' }, error: null };
    },
  });

  assert.equal(res.sent, true);
  assert.equal(res.status, 'sent');
  assert.equal(res.log.resend_message_id, 'msg_welcome_001');
});

test('Resend: Weekly report email delivers & respects user weekly preference', async () => {
  clearEmailServiceTestState();
  const tpl = buildFinancialReportEmailTemplate({
    name: 'Sonu',
    reportType: 'weekly_report',
    periodLabel: '1 Dec - 7 Dec 2026',
    totalIncomeFormatted: '₹8,000',
    totalExpensesFormatted: '₹1,450',
    remainingBudgetFormatted: '₹5,050',
    budgetUtilization: 22,
    savingsFormatted: '₹2,500',
    topCategory: 'Food & Canteen',
    highlights: ['Mess & canteen down 12% vs last week'],
    appUrl: 'https://pennywise.app',
  });

  assert.match(tpl.subject, /Weekly Spending Summary/);
  assert.match(tpl.html, /₹1,450/);

  const res = await sendPennyWiseEmail({
    userId: 'u-weekly',
    recipientEmail: 'sonu@example.com',
    emailType: 'weekly_report',
    subject: tpl.subject,
    html: tpl.html,
    preferences: basePrefs,
    transportOverride: async () => ({ data: { id: 'msg_weekly_001' }, error: null }),
  });

  assert.equal(res.sent, true);
  assert.equal(res.status, 'sent');

  const disabledRes = await sendPennyWiseEmail({
    userId: 'u-weekly',
    recipientEmail: 'sonu@example.com',
    emailType: 'weekly_report',
    subject: tpl.subject,
    html: tpl.html,
    preferences: { ...basePrefs, weekly_summary: false },
    transportOverride: async () => ({ data: { id: 'should_not_send' }, error: null }),
  });

  assert.equal(disabledRes.sent, false);
  assert.equal(disabledRes.status, 'skipped');
});

test('Resend: Monthly report email builds & delivers accurately', async () => {
  clearEmailServiceTestState();
  const tpl = buildFinancialReportEmailTemplate({
    name: 'Sonu',
    reportType: 'monthly_report',
    periodLabel: 'December 2026',
    totalIncomeFormatted: '₹10,000',
    totalExpensesFormatted: '₹6,200',
    remainingBudgetFormatted: '₹300',
    budgetUtilization: 95,
    savingsFormatted: '₹3,800',
    topCategory: 'Hostel & PG Rent',
    highlights: ['95% of budget utilized'],
    appUrl: 'https://pennywise.app',
  });

  assert.match(tpl.subject, /Monthly Financial Health Report/);
  const res = await sendPennyWiseEmail({
    userId: 'u-monthly',
    recipientEmail: 'sonu@example.com',
    emailType: 'monthly_report',
    subject: tpl.subject,
    html: tpl.html,
    preferences: basePrefs,
    transportOverride: async () => ({ data: { id: 'msg_monthly_001' }, error: null }),
  });

  assert.equal(res.sent, true);
  assert.equal(res.log.email_type, 'monthly_report');
});

test('Resend: Budget alert respects toggles and triggers accurately', async () => {
  clearEmailServiceTestState();
  assert.equal(shouldSendEmailForCategory('budget_alert', { ...basePrefs, budget_alerts_enabled: false }), false);
  assert.equal(shouldSendEmailForCategory('recurring_reminder', { ...basePrefs, recurring_reminders_enabled: false }), false);

  const tpl = buildSmartNotificationEmailTemplate({
    name: 'Sonu',
    alertType: 'budget_alert',
    title: 'Budget Warning: 82% Reached',
    message: 'You have spent ₹5,330 of ₹6,500 monthly budget.',
    metricLabel: 'Utilization',
    metricValue: '82%',
    appUrl: 'https://pennywise.app',
  });

  const res = await sendPennyWiseEmail({
    userId: 'u-alert',
    recipientEmail: 'sonu@example.com',
    emailType: 'budget_alert',
    subject: tpl.subject,
    html: tpl.html,
    preferences: basePrefs,
    transportOverride: async () => ({ data: { id: 'msg_alert_001' }, error: null }),
  });

  assert.equal(res.sent, true);
  assert.match(tpl.html, /82%/);
});

test('Resend: Handles missing/invalid API key cleanly without exposing secrets', async () => {
  clearEmailServiceTestState();
  const res = await sendPennyWiseEmail({
    userId: 'u-bad-key',
    recipientEmail: 'sonu@example.com',
    emailType: 'welcome',
    subject: 'Test Key Check',
    html: '<p>Hi</p>',
    apiKeyOverride: '',
  });

  assert.equal(res.sent, false);
  assert.equal(res.status, 'failed');
  assert.match(res.log.error_message || '', /not configured/i);
});

test('Resend: Handles email delivery failure & redacts secret tokens in errors', async () => {
  clearEmailServiceTestState();
  const res = await sendPennyWiseEmail({
    userId: 'u-fail',
    recipientEmail: 'other@example.com',
    emailType: 'budget_alert',
    subject: 'Alert',
    html: '<p>Test</p>',
    transportOverride: async () => ({
      data: null,
      error: { message: '403 domain unverified using key re_secretToken12345' },
    }),
  });

  assert.equal(res.sent, false);
  assert.equal(res.status, 'failed');
  assert.ok((res.log.error_message || '').includes('re_***'));
  assert.equal((res.log.error_message || '').includes('re_secretToken12345'), false);
});

test('Resend: Prevents duplicate scheduled notifications & enforces rate limits', async () => {
  clearEmailServiceTestState();
  const first = await sendPennyWiseEmail({
    userId: 'u-dedupe',
    recipientEmail: 'sonu@example.com',
    emailType: 'weekly_report',
    subject: 'Weekly Summary',
    html: '<p>Week 1</p>',
    dedupeKey: 'weekly-2026-49',
    transportOverride: async () => ({ data: { id: 'msg_w49' }, error: null }),
  });
  assert.equal(first.sent, true);

  const duplicate = await sendPennyWiseEmail({
    userId: 'u-dedupe',
    recipientEmail: 'sonu@example.com',
    emailType: 'weekly_report',
    subject: 'Weekly Summary',
    html: '<p>Week 1</p>',
    dedupeKey: 'weekly-2026-49',
    existingLogs: [first.log],
    transportOverride: async () => ({ data: { id: 'msg_w49_dup' }, error: null }),
  });
  assert.equal(duplicate.sent, false);
  assert.equal(duplicate.status, 'skipped');
  assert.match(duplicate.log.error_message || '', /Duplicate prevented/i);

  // Burst 11 calls within 60s -> 11th should hit rate limiter (max 10/min)
  let rateLimitedCount = 0;
  for (let i = 0; i < 11; i++) {
    const burst = await sendPennyWiseEmail({
      userId: 'u-ratelimit',
      recipientEmail: 'sonu@example.com',
      emailType: 'budget_alert',
      subject: `Alert ${i}`,
      html: '<p>Alert</p>',
      transportOverride: async () => ({ data: { id: `msg_b_${i}` }, error: null }),
    });
    if (burst.status === 'rate_limited') rateLimitedCount++;
  }
  assert.ok(rateLimitedCount >= 1);
});

// ==================== OCR.SPACE & PARSER TESTS ====================

test('OCR: Clear receipt extracts merchant, amount, date, category, items & payment method', async () => {
  const ocrText = [
    'Sagar Ratna Campus Canteen',
    'Date: 05/12/2026',
    'Masala Dosa 80.00',
    'Cold Coffee 60.00',
    'Sub Total 140.00',
    'Grand Total: ₹140.00',
    'Paid via Google Pay UPI',
  ].join('\n');

  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-clear',
    fileName: 'canteen.png',
    mimeType: 'image/png',
    buffer: VALID_PNG_BYTES,
    apiKeyOverride: 'K87testkey123',
    fetchOverride: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        IsErroredOnProcessing: false,
        ParsedResults: [{ ParsedText: ocrText }],
      }),
    }),
  });

  assert.equal(res.success, true);
  assert.equal(res.status, 'extracted');
  assert.equal(res.tempPurged, true);
  assert.equal(res.parsed.merchant, 'Sagar Ratna Campus Canteen');
  assert.equal(res.parsed.amount, 140);
  assert.equal(res.parsed.date, '2026-12-05');
  assert.equal(res.parsed.category, 'Food & Canteen');
  assert.equal(res.parsed.payment_method, 'UPI');
  assert.ok(res.parsed.items.length >= 2);
  assert.ok((res.parsed.confidence || 0) >= 0.85);
});

test('OCR: Blurry or noisy receipt lowers confidence and flags uncertainty instead of auto-saving', async () => {
  const blurryText = '%%% ### @@ Cafe ?? 9x.. !@#';
  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-blur',
    fileName: 'blur.jpg',
    mimeType: 'image/jpeg',
    buffer: VALID_JPG_BYTES,
    apiKeyOverride: 'K87testkey123',
    fetchOverride: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        IsErroredOnProcessing: false,
        ParsedResults: [{ ParsedText: blurryText }],
      }),
    }),
  });

  assert.equal(res.success, true);
  assert.equal(res.status, 'uncertain');
  assert.ok((res.parsed.confidence ?? 1) <= 0.45);
  assert.ok(res.parsed.warnings.some((w) => /blurry|fragmented|signal/i.test(w)));
});

test('OCR: Invalid corrupted image fails magic-byte integrity validation', async () => {
  const fakePng = Buffer.from('THIS_IS_NOT_A_VALID_PNG_IMAGE');
  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-bad-img',
    fileName: 'corrupt.png',
    mimeType: 'image/png',
    buffer: new Uint8Array(fakePng),
    apiKeyOverride: 'K87testkey123',
  });

  assert.equal(res.success, false);
  assert.equal(res.status, 'invalid_file');
  assert.match(res.errorMessage || '', /signature failed integrity check/i);
});

test('OCR: Unsupported file type is rejected before hitting external OCR API', async () => {
  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-unsup',
    fileName: 'script.exe',
    mimeType: 'application/x-msdownload',
    buffer: new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
    apiKeyOverride: 'K87testkey123',
  });

  assert.equal(res.success, false);
  assert.equal(res.status, 'invalid_file');
  assert.match(res.errorMessage || '', /Unsupported file type/i);
});

test('OCR: Empty OCR response handles zero-text gracefully with retry prompt', async () => {
  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-empty',
    fileName: 'blank.png',
    mimeType: 'image/png',
    buffer: VALID_PNG_BYTES,
    apiKeyOverride: 'K87testkey123',
    fetchOverride: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        IsErroredOnProcessing: false,
        ParsedResults: [{ ParsedText: '   \n  ' }],
      }),
    }),
  });

  assert.equal(res.success, true);
  assert.equal(res.status, 'empty');
  assert.equal(res.parsed.amount, null);
  assert.match(res.errorMessage || '', /empty or unreadable/i);
});

test('OCR: Multiple detected amounts expose candidateAmounts and flag ambiguity', () => {
  const text = [
    'College Bookstore',
    '04/12/2026',
    'Physics Record 120.00',
    'Lab Coat 450.00',
    'Carry Bag 15.00',
  ].join('\n');

  const parsed = parseReceiptTextDeterministically(text, REF_DATE);
  assert.ok(parsed.candidateAmounts.length >= 3);
  assert.ok(parsed.uncertainFields.includes('amount'));
  assert.ok(parsed.warnings.some((w) => /Multiple amounts/i.test(w)));
});

test('OCR: Incorrect or out-of-range future date flags date field for review', () => {
  const text = [
    'Metro Feeder Bus',
    'Date: 2035-08-19',
    'Grand Total: ₹40.00',
  ].join('\n');

  const parsed = parseReceiptTextDeterministically(text, REF_DATE);
  assert.equal(parsed.date, '');
  assert.ok(parsed.uncertainFields.includes('date'));
  assert.ok(parsed.warnings.some((w) => /date/i.test(w)));
});

test('OCR: Duplicate receipt detector catches matching merchant, amount, and date', () => {
  const existing: Transaction[] = [
    {
      id: 'tx-prev-1',
      user_id: 'u-ocr-dup',
      type: 'expense',
      amount: 140,
      category_name: 'Food & Canteen',
      category_icon: 'Utensils',
      category_color: '#f97316',
      payment_method: 'UPI',
      date: '2026-12-05',
      merchant: 'Sagar Ratna Campus Canteen',
      created_at: '2026-12-05T14:00:00Z',
    },
  ];

  const dup = detectDuplicateTransaction(
    {
      amount: 140,
      date: '2026-12-05',
      type: 'expense',
      merchant: 'Sagar Ratna Campus Canteen',
      category_name: 'Food & Canteen',
    },
    existing
  );

  assert.equal(dup.isDuplicate, true);
  assert.ok(dup.confidence >= 0.85);
});

test('OCR: API quota exceeded returns quota_exceeded and redacts API key from telemetry', async () => {
  const res = await extractReceiptWithOcrSpace({
    userId: 'u-ocr-quota',
    fileName: 'receipt.png',
    mimeType: 'image/png',
    buffer: VALID_PNG_BYTES,
    apiKeyOverride: 'K87testkey123',
    fetchOverride: async () => ({
      ok: false,
      status: 429,
      json: async () => ({
        IsErroredOnProcessing: true,
        ErrorMessage: ['E216: Maximum number of requests quota reached for key K87999888777666'],
      }),
    }),
  });

  assert.equal(res.success, false);
  assert.equal(res.status, 'quota_exceeded');
  assert.ok((res.errorMessage || '').includes('K***'));
  assert.equal((res.errorMessage || '').includes('K87999888777666'), false);
});
