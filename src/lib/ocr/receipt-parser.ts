import { format, isAfter, isValid, parse, subYears } from 'date-fns';
import type { PaymentMethod } from '@/lib/types/models';
import type { ParsedReceiptFields } from '@/lib/types/integrations';
import { resolveCategoryMetadata } from '@/lib/automation/expense-pipeline';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  extension: 'JPG' | 'PNG' | 'PDF' | '';
}

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'pdf']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

/**
 * Validates file extension, MIME type, size bounds, and actual binary magic bytes.
 */
export function validateReceiptBuffer(
  fileName: string,
  mimeType: string,
  buffer: Uint8Array
): FileValidationResult {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      error: 'Unsupported file type. Please upload JPG, JPEG, PNG, or PDF receipts only.',
      extension: '',
    };
  }

  if (!buffer || buffer.byteLength < 8) {
    return {
      valid: false,
      error: 'Invalid or empty file: file header is missing or corrupted.',
      extension: '',
    };
  }

  if (buffer.byteLength > 5 * 1024 * 1024) {
    return {
      valid: false,
      error: 'File exceeds the 5MB maximum upload limit.',
      extension: '',
    };
  }

  // Verify binary magic bytes against claimed type
  const isJpegBytes = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPngBytes =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isPdfBytes =
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d;

  if ((ext === 'jpg' || ext === 'jpeg' || mimeType.includes('jpeg')) && !isJpegBytes) {
    return {
      valid: false,
      error: 'Invalid JPEG image: file signature failed integrity check.',
      extension: '',
    };
  }

  if ((ext === 'png' || mimeType === 'image/png') && !isPngBytes) {
    return {
      valid: false,
      error: 'Invalid PNG image: file signature failed integrity check.',
      extension: '',
    };
  }

  if ((ext === 'pdf' || mimeType === 'application/pdf') && !isPdfBytes) {
    return {
      valid: false,
      error: 'Invalid PDF document: file signature failed integrity check.',
      extension: '',
    };
  }

  const normalizedExt: FileValidationResult['extension'] =
    ext === 'pdf' ? 'PDF' : ext === 'png' ? 'PNG' : 'JPG';

  const warning =
    buffer.byteLength > 1024 * 1024
      ? 'File exceeds 1MB; OCR.space free tier enforces a 1MB limit per scan and may reject large uploads.'
      : undefined;

  return { valid: true, extension: normalizedExt, warning };
}

function isNoiseHeaderLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  if (l.length < 2 || l.length > 60) return true;
  if (/^[\d\W_]+$/.test(l)) return true;
  return (
    l.includes('tax invoice') ||
    l.includes('cash memo') ||
    l.includes('receipt') ||
    l.includes('gstin') ||
    l.includes('gst no') ||
    l.includes('invoice') ||
    l.includes('welcome') ||
    l.includes('tel:') ||
    l.includes('phone:') ||
    l.includes('date:') ||
    l.includes('bill no')
  );
}

function extractBestDate(
  text: string,
  referenceDate = new Date()
): { date: string; invalidFound: boolean } {
  const patterns: Array<{ regex: RegExp; formats: string[] }> = [
    { regex: /\b(\d{4}[-/]\d{1,2}[-/]\d{1,2})\b/g, formats: ['yyyy-MM-dd', 'yyyy/MM/dd', 'yyyy-M-d'] },
    { regex: /\b(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\b/g, formats: ['dd/MM/yyyy', 'dd-MM-yyyy', 'dd/MM/yy', 'dd-MM-yy', 'd/M/yyyy'] },
    { regex: /\b(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})\b/g, formats: ['dd MMM yyyy', 'd MMM yyyy', 'dd MMMM yyyy', 'dd MMM yy'] },
  ];

  let sawDateToken = false;
  const maxAllowed = new Date(referenceDate.getTime() + 86_400_000 * 2);
  const minAllowed = subYears(referenceDate, 2);

  for (const { regex, formats } of patterns) {
    const matches = text.match(regex);
    if (!matches) continue;
    for (const token of matches) {
      sawDateToken = true;
      for (const fmt of formats) {
        const parsed = parse(token, fmt, referenceDate);
        if (isValid(parsed) && !isAfter(parsed, maxAllowed) && isAfter(parsed, minAllowed)) {
          return { date: format(parsed, 'yyyy-MM-dd'), invalidFound: false };
        }
      }
    }
  }

  return { date: '', invalidFound: sawDateToken };
}

function detectPaymentMethod(text: string): PaymentMethod | '' {
  const l = text.toLowerCase();
  if (l.includes('upi') || l.includes('gpay') || l.includes('google pay') || l.includes('phonepe') || l.includes('paytm') || l.includes('bhim')) {
    return 'UPI';
  }
  if (l.includes('credit card') || l.includes('visa credit') || l.includes('mastercard credit')) {
    return 'Credit Card';
  }
  if (l.includes('debit card') || l.includes('pos ') || l.includes('atm card') || /\bcard\b/.test(l)) {
    return 'Debit Card';
  }
  if (l.includes('net banking') || l.includes('neft') || l.includes('imps')) {
    return 'Net Banking';
  }
  if (/\bcash\b/.test(l) || l.includes('cash tendered')) {
    return 'Cash';
  }
  return '';
}

/**
 * Deterministically parses OCR extracted receipt text into structured transaction fields.
 * Flags ambiguity cleanly when multiple totals exist, dates are invalid, or scan text is blurry.
 */
export function parseReceiptTextDeterministically(
  rawText: string,
  referenceDate = new Date()
): ParsedReceiptFields {
  const cleanedText = (rawText || '').trim();
  const lines = cleanedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const warnings: string[] = [];
  const uncertainFields: string[] = [];

  if (lines.length === 0 || cleanedText.replace(/[^a-zA-Z0-9]/g, '').length < 4) {
    return {
      merchant: '',
      amount: null,
      date: '',
      currency: 'INR',
      category: 'Other Expenses',
      items: [],
      payment_method: '',
      confidence: 0,
      candidateAmounts: [],
      uncertainFields: ['merchant', 'amount', 'date', 'category'],
      warnings: ['OCR text is empty or unreadable. Please enter receipt details manually.'],
    };
  }

  // 1. Merchant detection from top clean lines
  let merchant = '';
  for (const line of lines.slice(0, 6)) {
    if (!isNoiseHeaderLine(line)) {
      merchant = line.replace(/[^a-zA-Z0-9&'.\-\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (merchant.length >= 3) break;
    }
  }
  if (!merchant) {
    uncertainFields.push('merchant');
  }

  // 2. Date extraction & validity verification
  const { date, invalidFound } = extractBestDate(cleanedText, referenceDate);
  if (!date) {
    uncertainFields.push('date');
    warnings.push(
      invalidFound
        ? 'Detected receipt date appears invalid or out of range. Please verify the transaction date.'
        : 'No valid date detected on receipt; please confirm before saving.'
    );
  }

  // 3. Amount scoring & multi-amount disambiguation
  const amountCandidates: Array<{ value: number; score: number; line: string }> = [];
  const items: string[] = [];

  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    // Skip GSTIN / invoice numbers / mobile numbers / dates
    if (lowerLine.includes('gstin') || lowerLine.includes('phone') || lowerLine.includes('tel:') || /\b\d{10}\b/.test(line)) {
      continue;
    }

    const numMatches = [...line.matchAll(/(?:₹|rs\.?|inr)?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?)/gi)];
    for (const m of numMatches) {
      const rawNum = m[1].replace(/,/g, '');
      const val = parseFloat(rawNum);
      if (isNaN(val) || val <= 0 || val > 500000) continue;
      // Ignore likely years like 2025, 2026 inside date strings
      if ((val >= 2020 && val <= 2035) && /\d{4}[-/]|[-/]\d{4}/.test(line)) continue;

      let score = 10;
      if (/(grand\s*total|net\s*payable|total\s*payable|amount\s*paid|bill\s*total|net\s*amount)/i.test(lowerLine)) {
        score += 120;
      } else if (/\btotal\b/i.test(lowerLine) && !/sub\s*total|subtotal/i.test(lowerLine)) {
        score += 75;
      } else if (/payable|paid|balance\s*due|upi\s*paid/i.test(lowerLine)) {
        score += 55;
      }

      if (/sub\s*total|subtotal|cgst|sgst|igst|gst|vat|tax|discount|round\s*off|change|qty/i.test(lowerLine)) {
        score -= 60;
      }
      if (m[0].includes('₹') || /rs\.?|inr/i.test(m[0])) {
        score += 15;
      }
      if (rawNum.includes('.')) {
        score += 10;
      }

      amountCandidates.push({ value: val, score, line });
    }

    // Collect line items formatted like "Masala Dosa  80.00"
    if (
      !/total|tax|gst|discount|change|cash|upi|date|invoice|thank/i.test(lowerLine) &&
      /^([A-Za-z][A-Za-z0-9\s\-&()]{2,35})\s+(?:₹|rs\.?)?\s*(\d+(?:\.\d{1,2})?)$/i.test(line)
    ) {
      items.push(line.replace(/\s+/g, ' '));
    }
  }

  amountCandidates.sort((a, b) => b.score - a.score || b.value - a.value);

  const uniqueCandidateAmounts: number[] = [];
  for (const c of amountCandidates) {
    if (!uniqueCandidateAmounts.includes(c.value)) {
      uniqueCandidateAmounts.push(c.value);
    }
  }

  let selectedAmount: number | null = null;
  if (amountCandidates.length > 0 && amountCandidates[0].score >= 15) {
    selectedAmount = amountCandidates[0].value;
  } else if (uniqueCandidateAmounts.length === 1) {
    selectedAmount = uniqueCandidateAmounts[0];
  }

  // Flag uncertainty if multiple unlabelled amounts exist without a clear winner
  if (selectedAmount === null) {
    uncertainFields.push('amount');
    warnings.push(
      uniqueCandidateAmounts.length > 1
        ? `Multiple amounts detected (${uniqueCandidateAmounts.slice(0, 4).join(', ')}) without a clear Grand Total. Select or enter the exact total.`
        : 'Could not detect a clear bill total on this receipt.'
    );
  } else if (
    amountCandidates.length >= 2 &&
    amountCandidates[0].score < 60 &&
    uniqueCandidateAmounts.length > 1
  ) {
    uncertainFields.push('amount');
    warnings.push('Multiple amounts detected; please confirm the extracted total matches your payment.');
  }

  // 4. Payment method & Category classification
  const paymentMethod = detectPaymentMethod(cleanedText);
  const catMeta = resolveCategoryMetadata(undefined, `${merchant} ${items.join(' ')} ${cleanedText}`, 'expense');
  if (catMeta.matchedConfidence < 0.7) {
    uncertainFields.push('category');
  }

  // 5. Confidence / Blur signal analysis
  const alphaChars = (cleanedText.match(/[a-zA-Z0-9]/g) || []).length;
  const symbolNoise = (cleanedText.match(/[^a-zA-Z0-9\s₹.,:/\-&()]/g) || []).length;
  const noiseRatio = alphaChars > 0 ? symbolNoise / alphaChars : 1;

  let confidence = 0.35;
  if (merchant) confidence += 0.2;
  if (selectedAmount !== null && !uncertainFields.includes('amount')) confidence += 0.25;
  else if (selectedAmount !== null) confidence += 0.1;
  if (date) confidence += 0.15;
  if (catMeta.matchedConfidence >= 0.85) confidence += 0.05;

  if (noiseRatio > 0.22 || alphaChars < 18) {
    confidence = Math.min(confidence, 0.45);
    warnings.push('Receipt text appears blurry or fragmented (low OCR signal quality). Review all fields carefully.');
  }

  confidence = Math.max(0.05, Math.min(0.98, Math.round(confidence * 100) / 100));

  return {
    merchant,
    amount: selectedAmount,
    date,
    currency: 'INR',
    category: catMeta.name,
    items: items.slice(0, 12),
    payment_method: paymentMethod,
    confidence,
    candidateAmounts: uniqueCandidateAmounts.slice(0, 5),
    uncertainFields: Array.from(new Set(uncertainFields)),
    warnings,
  };
}
